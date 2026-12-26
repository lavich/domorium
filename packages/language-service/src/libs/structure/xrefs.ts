import type { ASTNode } from "@domorium/validator";

import type { TextEdit } from "../../types";
import { LINE_TERMINATOR } from "../position/lineTerminators";
import { removeLines } from "./edit";

export interface XrefScan {
  declarations: Map<string, ASTNode[]>;
  pointers: ASTNode[];
}

export type LineRun = readonly [number, number];

/**
 * Every record that declares an identifier and every line that points at one,
 * whatever their tags: the reference index keeps only standard records and
 * pointers the schema types, and an identifier must not collide with the rest.
 */
export function scanXrefs(roots: ASTNode[]): XrefScan {
  const declarations = new Map<string, ASTNode[]>();
  const pointers: ASTNode[] = [];
  const visit = (node: ASTNode) => {
    if (node.tokens.XREF) {
      pointers.push(node);
    }
    for (const child of node.children) {
      visit(child);
    }
  };
  for (const root of roots) {
    const id = root.tokens.POINTER?.value;
    if (id) {
      declarations.set(id, [...(declarations.get(id) ?? []), root]);
    }
    visit(root);
  }
  return { declarations, pointers };
}

export function mergeRuns(runs: readonly LineRun[]): LineRun[] {
  const merged: [number, number][] = [];
  for (const [start, end] of [...runs].sort((a, b) => a[0] - b[0])) {
    const last = merged[merged.length - 1];
    if (last && start <= last[1] + 1) {
      last[1] = Math.max(last[1], end);
    } else {
      merged.push([start, end]);
    }
  }
  return merged;
}

/** Runs that touch are merged first: at the end of the text a removal takes the break before it. */
export function removeRuns(text: string, runs: readonly LineRun[]): TextEdit[] {
  const all = text.split(LINE_TERMINATOR);
  return mergeRuns(runs).map(([start, end]) =>
    removeLines(text, start, end, all),
  );
}
