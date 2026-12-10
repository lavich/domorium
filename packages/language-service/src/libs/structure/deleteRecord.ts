import type { ASTNode } from "@domorium/validator";

import type {
  DocumentVersion,
  EditRefusal,
  RecordDeleteResult,
  RemovedPointer,
} from "../../types";
import { refusal } from "./describe";
import { byMessage, gate, verify, type EditContext } from "./edit";
import { subtreeEnd } from "./locate";
import { removeRuns, scanXrefs, type LineRun } from "./xrefs";

const runOf = (node: ASTNode): LineRun => [
  node.range.start.line,
  subtreeEnd(node).range.end.line,
];

const inside = ([start, end]: LineRun, [outerStart, outerEnd]: LineRun) =>
  start >= outerStart && end <= outerEnd;

function rootOf(node: ASTNode): ASTNode {
  let root = node;
  while (root.parent) {
    root = root.parent;
  }
  return root;
}

export function deleteRecord(
  context: EditContext,
  xref: string,
  expectedVersion: DocumentVersion,
): RecordDeleteResult | EditRefusal {
  const dialect = gate(context, expectedVersion);
  if (typeof dialect !== "string") {
    return dialect;
  }
  const { declarations, pointers } = scanXrefs(context.document.getNodes());
  const declared = declarations.get(xref) ?? [];
  if (declared.length === 0) {
    return refusal("unresolved-declaration", `No record declares ${xref}.`);
  }
  if (declared.length > 1) {
    return refusal(
      "duplicate-declaration",
      `More than one record declares ${xref}.`,
    );
  }

  const record = runOf(declared[0]);
  const holders: LineRun[] = [];
  const removed: RemovedPointer[] = [];
  for (const node of pointers) {
    const run = runOf(node);
    if (
      node.tokens.XREF?.value !== xref ||
      !node.parent ||
      inside(run, record) ||
      (holders.length > 0 && inside(run, holders[holders.length - 1]))
    ) {
      continue;
    }
    holders.push(run);
    const root = rootOf(node);
    removed.push({
      record: root.tokens.POINTER?.value ?? root.tokens.TAG?.value ?? "",
      tag: node.tokens.TAG?.value ?? "",
      range: node.range,
    });
  }

  const verified = verify(
    context,
    removeRuns(context.text, [record, ...holders]),
    undefined,
    byMessage,
  );
  return verified.ok ? { ...verified, removed } : verified;
}
