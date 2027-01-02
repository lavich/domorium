import {
  GedcomDocument,
  GedcomErrorCode,
  type ASTNode,
  type GedcomDialect,
} from "@domorium/validator";
import type {
  CodeAction,
  Diagnostic,
  DocumentVersion,
  EditRefusal,
  Range,
} from "../../types";
import type { ReferenceIndex } from "../references/referenceIndex";
import { lines, terminatorOf } from "../position/lineTerminators";
import { headerAction, trailerAction } from "./headerTrailer";
import { recordLabel } from "../symbols/recordLabel";
import { nearestXref } from "./nearestXref";
import { structureAt, structurePath } from "../structure/locate";
import { holderOf, pairOf } from "../structure/reciprocal";

/** The pointer 7.0 provides for a target deliberately left out. */
const VOID_POINTER = "@VOID@";

interface CodeActionContext {
  text: string;
  index: ReferenceIndex;
  currentDiagnostics: Diagnostic[];
  version: DocumentVersion;
  dialect: GedcomDialect | undefined;
  nodes: ASTNode[];
}

export function getCodeActions(
  context: CodeActionContext,
  range: Range,
  requestedDiagnostics: Diagnostic[],
  expectedVersion: DocumentVersion,
): CodeAction[] | EditRefusal {
  if (expectedVersion !== context.version) {
    return {
      ok: false,
      code: "stale-document",
      message: "The document changed before the quick fix could be applied.",
    };
  }

  const overlapping = requestedDiagnostics.filter((requested) =>
    overlaps(requested.range, range),
  );
  const current = keysOf(context.currentDiagnostics);
  const diagnostics = overlapping.filter((requested) =>
    current.has(diagnosticKey(requested)),
  );
  const shared = sharedLookups(context);

  return diagnostics.flatMap((diagnostic) => {
    if (diagnostic.code === "unresolved-xref") {
      return unresolvedXrefActions(context, shared, diagnostic);
    }
    if (diagnostic.data?.missingTag === "TRLR") {
      return trailerAction(context.text, context.version, diagnostic);
    }
    if (diagnostic.data?.missingHeader) {
      return headerAction(context.text, context.version, diagnostic);
    }
    if (
      diagnostic.code === "invalid-level" &&
      diagnostic.data?.expectedLevel !== undefined &&
      isSafeLevelFix(context, shared, diagnostic)
    ) {
      return [
        {
          title: `Change level to ${diagnostic.data.expectedLevel}`,
          kind: "quickfix" as const,
          diagnostics: [diagnostic],
          edit: {
            version: context.version,
            edits: [
              {
                range: diagnostic.range,
                newText: String(diagnostic.data.expectedLevel),
              },
            ],
          },
        },
      ];
    }
    return [];
  });
}

interface SharedLookups {
  documentLines: () => string[];
  recordStarts: () => number[];
  unresolvedLines: () => Set<number>;
  trailerLine: () => number;
  candidates: (recordTag: string) => string[];
  byXref: () => Map<string, ASTNode>;
}

function sharedLookups(context: CodeActionContext): SharedLookups {
  const documentLines = once(() => lines(context.text));
  const recordStarts = once(() =>
    documentLines().flatMap((line, index) =>
      /^\s*0(?:\s|$)/u.test(line) ? [index] : [],
    ),
  );
  const unresolvedLines = once(
    () =>
      new Set(
        context.currentDiagnostics
          .filter(({ code }) => code === "unresolved-xref")
          .map(({ range }) => range.start.line),
      ),
  );
  const trailerLine = once(() =>
    documentLines().findIndex((line) => /^0\s+TRLR(?:\s|$)/u.test(line)),
  );
  const byXref = once(
    () =>
      new Map(
        context.nodes.map((node) => [node.tokens.POINTER?.value ?? "", node]),
      ),
  );
  const declared = once(() =>
    Array.from(context.index.entries())
      .filter(({ declarations }) => declarations.length === 1)
      .map(({ declarations }) => declarations[0]),
  );
  const byTag = new Map<string, string[]>();
  const candidates = (recordTag: string) => {
    let ids = byTag.get(recordTag);
    if (!ids) {
      ids = declared()
        .filter((declaration) => declaration.recordTag === recordTag)
        .map((declaration) => declaration.id);
      byTag.set(recordTag, ids);
    }
    return ids;
  };
  return {
    documentLines,
    recordStarts,
    unresolvedLines,
    trailerLine,
    candidates,
    byXref,
  };
}

function once<T>(compute: () => T): () => T {
  let result: { value: T } | undefined;
  return () => (result ??= { value: compute() }).value;
}

function unresolvedXrefActions(
  context: CodeActionContext,
  shared: SharedLookups,
  diagnostic: Diagnostic,
): CodeAction[] {
  const xref = diagnostic.data?.xref;
  const recordTag = diagnostic.data?.requiredRecordTag;
  if (!xref || !recordTag) {
    return [];
  }

  const actions: CodeAction[] = [];

  // The author wrote an identifier for a record they mean to have, so this
  // reads their intent where a replacement can only guess at it. See #249.
  const trailerLine = shared.trailerLine();
  if (
    trailerLine >= 0 &&
    !context.index.get(xref)?.declarations.length &&
    canCreateBareRecord(context.dialect, recordTag)
  ) {
    const newline = terminatorOf(context.text);
    for (const { title, lines } of creations(context, xref, recordTag)) {
      actions.push({
        title,
        kind: "quickfix",
        diagnostics: [diagnostic],
        edit: {
          version: context.version,
          edits: [
            {
              range: {
                start: { line: trailerLine, character: 0 },
                end: { line: trailerLine, character: 0 },
              },
              newText: lines.join(newline) + newline,
            },
          ],
        },
      });
    }
  }

  const candidate = nearestXref(xref, shared.candidates(recordTag));
  if (candidate) {
    const label = labelOf(shared.byXref(), candidate);
    actions.push({
      title: label
        ? `Replace with ${candidate} — ${label}`
        : `Replace with ${candidate}`,
      kind: "quickfix",
      diagnostics: [diagnostic],
      edit: replacementEdit(context.version, diagnostic.range, candidate),
    });
  }

  // Last: it is the one action that discards the identifier the author wrote.
  if (context.dialect === "7.0") {
    actions.push({
      title: `Point at nothing (${VOID_POINTER})`,
      kind: "quickfix",
      diagnostics: [diagnostic],
      edit: replacementEdit(context.version, diagnostic.range, VOID_POINTER),
    });
  }

  return actions;
}

interface Half {
  tag: string;
  owner: string;
}

function rootOf(node: ASTNode): ASTNode {
  let root = node;
  while (root.parent) {
    root = root.parent;
  }
  return root;
}

/**
 * A `FAMS` does not say which spouse its person is: one gives a husband and a
 * wife action, and two give none, since both roles would be guessed.
 */
function creations(
  context: CodeActionContext,
  xref: string,
  recordTag: string,
): { title: string; lines: string[] }[] {
  const halves: Half[] = [];
  const spouses: string[] = [];
  for (const usage of context.index.get(xref)?.usages ?? []) {
    const node = structureAt(context.nodes, usage.range.start.line);
    const owner = node && rootOf(node).tokens.POINTER?.value;
    const pair =
      node && pairOf(structurePath(node).slice(0, -1), usage.fieldTag);
    if (!node || !pair || holderOf(pair[0]) !== recordTag) {
      continue;
    }
    if (!owner) {
      return [];
    }
    if (pair.length > 1) {
      if (!spouses.includes(owner)) {
        spouses.push(owner);
      }
    } else if (
      !halves.some((half) => half.tag === pair[0] && half.owner === owner)
    ) {
      halves.push({ tag: pair[0], owner });
    }
  }
  if (spouses.length > 1) {
    return [];
  }
  const head = `0 ${xref} ${recordTag}`;
  const line = (half: Half) => `1 ${half.tag} ${half.owner}`;
  const title = (owners: string[]) =>
    `Create ${recordTag} record ${xref}` +
    (owners.length ? ` linked from ${owners.join(", ")}` : "");
  const children = [...new Set(halves.map((half) => half.owner))];
  const [spouse] = spouses;
  const others = children.filter((owner) => owner !== spouse);
  if (!spouse) {
    return [{ title: title(children), lines: [head, ...halves.map(line)] }];
  }
  return (["HUSB", "WIFE"] as const).map((role) => ({
    title: title([
      `${spouse} (${role === "HUSB" ? "husband" : "wife"})`,
      ...others,
    ]),
    lines: [head, line({ tag: role, owner: spouse }), ...halves.map(line)],
  }));
}

function labelOf(
  byXref: Map<string, ASTNode>,
  xref: string,
): string | undefined {
  const record = byXref.get(xref);
  return record && recordLabel(record, (target) => byXref.get(target));
}

function canCreateBareRecord(
  dialect: GedcomDialect | undefined,
  recordTag: string,
): boolean {
  if (dialect === undefined) {
    return false;
  }
  const allowed =
    dialect === "5.5.1"
      ? new Set(["FAM", "INDI", "SOUR", "SUBN"])
      : new Set(["FAM", "INDI", "SOUR"]);
  return allowed.has(recordTag);
}

function replacementEdit(
  version: DocumentVersion,
  range: Range,
  newText: string,
) {
  return { version, edits: [{ range, newText }] };
}

const keys = new WeakMap<Diagnostic[], Set<string>>();

function keysOf(diagnostics: Diagnostic[]): Set<string> {
  let known = keys.get(diagnostics);
  if (!known) {
    known = new Set(diagnostics.map(diagnosticKey));
    keys.set(diagnostics, known);
  }
  return known;
}

function diagnosticKey(diagnostic: Diagnostic): string {
  return JSON.stringify([
    diagnostic.code,
    diagnostic.message,
    diagnostic.range,
    diagnostic.data,
  ]);
}

export function overlaps(left: Range, right: Range): boolean {
  if (comparePosition(left.start, left.end) === 0) {
    return (
      right.start.line <= left.start.line && left.start.line <= right.end.line
    );
  }
  return (
    comparePosition(left.end, right.start) > 0 &&
    comparePosition(right.end, left.start) > 0
  );
}

function isSafeLevelFix(
  context: CodeActionContext,
  shared: SharedLookups,
  diagnostic: Diagnostic,
): boolean {
  const expectedLevel = diagnostic.data?.expectedLevel;
  const documentLines = shared.documentLines();
  const lineIndex = diagnostic.range.start.line;
  const line = documentLines[lineIndex];
  if (
    expectedLevel === undefined ||
    line === undefined ||
    shared.unresolvedLines().has(lineIndex)
  ) {
    return false;
  }
  const starts = shared.recordStarts();
  const first = starts[lowerBound(starts, lineIndex) - 1] ?? 0;
  const next =
    starts[lowerBound(starts, lineIndex + 1)] ?? documentLines.length;

  const record = documentLines.slice(first, next);
  record[lineIndex - first] =
    line.slice(0, diagnostic.range.start.character) +
    String(expectedLevel) +
    line.slice(diagnostic.range.end.character);

  return !new GedcomDocument()
    .createDocument(record.join(terminatorOf(context.text)), {
      fragment: true,
      dialect: context.dialect,
    })
    .getErrors()
    .some(
      (error) =>
        error.code !== GedcomErrorCode.UndeterminedVersion &&
        error.range.start.line === lineIndex - first,
    );
}

function lowerBound(sorted: number[], value: number): number {
  let low = 0;
  let high = sorted.length;
  while (low < high) {
    const middle = (low + high) >> 1;
    if (sorted[middle] < value) {
      low = middle + 1;
    } else {
      high = middle;
    }
  }
  return low;
}

function comparePosition(
  left: { line: number; character: number },
  right: { line: number; character: number },
): number {
  return left.line - right.line || left.character - right.character;
}
