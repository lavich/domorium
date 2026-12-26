import type {
  DocumentVersion,
  EditRefusal,
  RecordCreateResult,
  StructureInput,
  TextEdit,
} from "../../types";
import { endOfText, terminatorOf } from "../position/lineTerminators";
import { refusal } from "./describe";
import {
  concatenates,
  gate,
  inputRefusal,
  linesOf,
  payloadOf,
  reciprocalIn,
  reciprocalRefusal,
  verify,
  type EditContext,
} from "./edit";
import { policyFor } from "./policies";
import { writeValueLines } from "./write";
import { scanXrefs } from "./xrefs";

const PREFIXES: Record<string, string> = {
  INDI: "I",
  FAM: "F",
  SOUR: "S",
  REPO: "R",
  OBJE: "O",
  NOTE: "N",
  SNOTE: "N",
  SUBM: "U",
};

const TAG = /^(?:_[A-Za-z0-9_]+|[A-Z][A-Z0-9_]*)$/u;

export function nextXref(context: EditContext, tag: string): string {
  const prefix = Object.hasOwn(PREFIXES, tag) ? PREFIXES[tag] : "X";
  const numbered = new RegExp(`^@${prefix}(\\d+)@$`, "u");
  const { declarations, pointers } = scanXrefs(context.document.getNodes());
  let highest = 0n;
  for (const id of [
    ...declarations.keys(),
    ...pointers.map((node) => node.tokens.XREF!.value),
  ]) {
    const digits = numbered.exec(id)?.[1];
    if (digits !== undefined && BigInt(digits) > highest) {
      highest = BigInt(digits);
    }
  }
  return `@${prefix}${highest + 1n}@`;
}

function recordInsertion(
  context: EditContext,
  lines: string[],
  terminator: string,
): TextEdit {
  const trailer = context.document
    .getNodes()
    .find((node) => node.tokens.TAG?.value === "TRLR");
  if (trailer) {
    const start = { line: trailer.range.start.line, character: 0 };
    return {
      range: { start, end: start },
      newText: lines.join(terminator) + terminator,
    };
  }
  const end = endOfText(context.text);
  return {
    range: { start: end, end },
    newText:
      end.character === 0
        ? lines.join(terminator) + terminator
        : terminator + lines.join(terminator),
  };
}

export function createRecord(
  context: EditContext,
  tag: string,
  input: StructureInput = {},
  expectedVersion: DocumentVersion,
): RecordCreateResult | EditRefusal {
  const dialect = gate(context, expectedVersion);
  if (typeof dialect !== "string") {
    return dialect;
  }
  const extension = tag.startsWith("_");
  const shape = extension
    ? undefined
    : context.document.getStructureShapeAtPath([tag]);
  if (
    !TAG.test(tag) ||
    tag === "HEAD" ||
    tag === "TRLR" ||
    (!extension && !shape)
  ) {
    return refusal(
      "unknown-field",
      `The ${dialect} dialect defines no ${tag} record that can be created.`,
    );
  }
  const paired = reciprocalIn([], tag, input);
  if (paired) {
    return reciprocalRefusal(paired);
  }
  const broken = inputRefusal(context.document, [], [], tag, input);
  if (broken) {
    return broken;
  }

  const xref = nextXref(context, tag);
  const terminator = terminatorOf(context.text);
  const { raw, kind } = payloadOf(input, shape?.payload.kind ?? "text");
  const lines = [
    ...writeValueLines(
      0,
      `${xref} ${tag}`,
      raw,
      kind,
      dialect,
      terminator,
      concatenates(shape, tag),
    ),
    ...(input.children ?? []).flatMap((child) =>
      linesOf(
        context,
        dialect,
        [tag],
        1,
        child.tag,
        policyFor([tag, child.tag])?.onAdd?.(child) ?? child,
        terminator,
      ),
    ),
  ];
  const verified = verify(
    context,
    [recordInsertion(context, lines, terminator)],
    undefined,
  );
  return verified.ok ? { ...verified, xref } : verified;
}
