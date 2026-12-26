import type {
  CodeAction,
  Diagnostic,
  DocumentVersion,
  EditRefusal,
  TextEdit,
} from "../../types";
import { applyEdits } from "../position/applyEdits";
import { HEADER_LINES, headerEdit, trailerEdit } from "./headerTrailer";

interface FixAllContext {
  text: string;
  version: DocumentVersion;
  diagnostics: Diagnostic[];
  revalidate: (text: string) => Pick<Diagnostic, "code" | "data" | "range">[];
}

export function isFixAllable(diagnostic: Diagnostic): boolean {
  return (
    diagnostic.data?.missingTag === "TRLR" ||
    diagnostic.data?.missingHeader === true ||
    (diagnostic.code === "invalid-level" &&
      diagnostic.data?.expectedLevel !== undefined)
  );
}

export function getFixAll(
  context: FixAllContext,
  expectedVersion: DocumentVersion,
): CodeAction[] | EditRefusal {
  if (expectedVersion !== context.version) {
    return {
      ok: false,
      code: "stale-document",
      message: "The document changed before the fix could be applied.",
    };
  }

  const fixable = context.diagnostics.filter(isFixAllable);
  const withoutLevels = fixable.filter((diagnostic) => !isLevel(diagnostic));
  const attempt =
    tryFixes(context, fixable) ??
    (withoutLevels.length < fixable.length
      ? tryFixes(context, withoutLevels)
      : undefined);
  if (!attempt) {
    return [];
  }
  return [
    {
      title: "Fix all safe problems",
      kind: "source.fixAll",
      diagnostics: [],
      edit: { version: context.version, edits: attempt },
    },
  ];
}

const MAX_LEVEL_ROUNDS = 8;

/**
 * A level fix can expose the next wrong level, so the level edits are grown
 * from each revalidation until none is left. They only replace a level token,
 * so a line keeps its position from round to round.
 */
function tryFixes(
  context: FixAllContext,
  fixable: Diagnostic[],
): TextEdit[] | undefined {
  const header = fixable.some((diagnostic) => diagnostic.data?.missingHeader);
  const trailer = fixable.some(isMissingTrailer);
  const shift = header ? HEADER_LINES : 0;
  const levels = new Map<number, TextEdit>();
  for (const diagnostic of fixable.filter(isLevel)) {
    levels.set(diagnostic.range.start.line, levelEdit(diagnostic));
  }
  const growsLevels = levels.size > 0;
  const unanswered = countLevels(context.diagnostics) - levels.size;
  if (!header && !trailer && !growsLevels) {
    return undefined;
  }

  for (let round = 0; round < MAX_LEVEL_ROUNDS; round += 1) {
    const edits = [
      ...(header ? [headerEdit(context.text)] : []),
      ...levels.values(),
      ...(trailer ? [trailerEdit(context.text)] : []),
    ];
    const after = context.revalidate(applyEdits(context.text, edits));
    const exposed = growsLevels ? after.filter(isFixableLevel) : [];
    if (exposed.length === 0) {
      if (countLevels(after) > unanswered) {
        return undefined;
      }
      const revealsTrailer = after.some(isMissingTrailer);
      return revealsTrailer && !trailer
        ? [...edits, trailerEdit(context.text)]
        : edits;
    }
    for (const diagnostic of exposed) {
      const line = diagnostic.range.start.line - shift;
      const range = levels.get(line)?.range ?? {
        start: { line, character: diagnostic.range.start.character },
        end: { line, character: diagnostic.range.end.character },
      };
      levels.set(line, { range, newText: levelEdit(diagnostic).newText });
    }
  }
  return undefined;
}

function levelEdit(diagnostic: Pick<Diagnostic, "range" | "data">): TextEdit {
  return {
    range: diagnostic.range,
    newText: String(diagnostic.data?.expectedLevel),
  };
}

const isLevel = (diagnostic: { code: string }) =>
  diagnostic.code === "invalid-level";

const isFixableLevel = (diagnostic: Pick<Diagnostic, "code" | "data">) =>
  isLevel(diagnostic) && diagnostic.data?.expectedLevel !== undefined;

const isMissingTrailer = (diagnostic: { data?: { missingTag?: string } }) =>
  diagnostic.data?.missingTag === "TRLR";

const countLevels = (diagnostics: { code: string }[]) =>
  diagnostics.filter(isLevel).length;
