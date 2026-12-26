import type { ASTNode, GedcomDialect } from "@domorium/validator";

import type {
  DocumentVersion,
  EditRefusal,
  FamilyLink,
  StructureEditResult,
  TextEdit,
} from "../../types";
import { terminatorOf } from "../position/lineTerminators";
import { refusal } from "./describe";
import {
  byMessage,
  gate,
  insertAfter,
  linesOf,
  verify,
  type EditContext,
} from "./edit";
import { subtreeEnd } from "./locate";
import { PERSON_POINTER } from "./reciprocal";
import { removeRuns, scanXrefs, type LineRun } from "./xrefs";

interface Pair {
  dialect: GedcomDialect;
  person: ASTNode;
  family: ASTNode;
  personTag: "FAMC" | "FAMS";
}

function resolve(
  context: EditContext,
  link: FamilyLink,
  expectedVersion: DocumentVersion,
): Pair | EditRefusal {
  const dialect = gate(context, expectedVersion);
  if (typeof dialect !== "string") {
    return dialect;
  }
  const personTag = Object.hasOwn(PERSON_POINTER, link.role)
    ? PERSON_POINTER[link.role]
    : undefined;
  if (!personTag) {
    return refusal(
      "unknown-field",
      `A person is linked to a family as CHIL, HUSB or WIFE, not ${link.role}.`,
    );
  }
  const { declarations } = scanXrefs(context.document.getNodes());
  const records: ASTNode[] = [];
  for (const [xref, tag] of [
    [link.individual, "INDI"],
    [link.family, "FAM"],
  ]) {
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
    if (declared[0].tokens.TAG?.value !== tag) {
      return refusal(
        "wrong-record-type",
        `${xref} is not ${tag === "INDI" ? "a person" : "a family"}.`,
      );
    }
    records.push(declared[0]);
  }
  const [person, family] = records;
  return { dialect, person, family, personTag };
}

const pointing = (parent: ASTNode, tag: string, xref: string) =>
  parent.children.filter(
    (child) =>
      child.tokens.TAG?.value === tag && child.tokens.XREF?.value === xref,
  );

const unchanged = (context: EditContext): StructureEditResult => ({
  ok: true,
  edit: { version: context.version, edits: [] },
  warnings: [],
});

function insertion(
  context: EditContext,
  dialect: GedcomDialect,
  parent: ASTNode,
  tag: string,
  xref: string,
): TextEdit {
  const terminator = terminatorOf(context.text);
  const sameTag = parent.children.filter(
    (child) => child.tokens.TAG?.value === tag,
  );
  const anchor = subtreeEnd(sameTag[sameTag.length - 1] ?? parent);
  return insertAfter(
    context.text,
    anchor.range.end,
    linesOf(
      context,
      dialect,
      [parent.tokens.TAG?.value ?? ""],
      1,
      tag,
      { pointer: xref },
      terminator,
    ),
    terminator,
  );
}

export function linkFamily(
  context: EditContext,
  link: FamilyLink,
  expectedVersion: DocumentVersion,
): StructureEditResult | EditRefusal {
  const pair = resolve(context, link, expectedVersion);
  if ("ok" in pair) {
    return pair;
  }
  const { dialect, person, family, personTag } = pair;
  const edits = [
    ...(pointing(family, link.role, link.individual).length
      ? []
      : [insertion(context, dialect, family, link.role, link.individual)]),
    ...(pointing(person, personTag, link.family).length
      ? []
      : [insertion(context, dialect, person, personTag, link.family)]),
  ];
  return edits.length ? verify(context, edits, undefined) : unchanged(context);
}

const runOf = (node: ASTNode): LineRun => [
  node.range.start.line,
  subtreeEnd(node).range.end.line,
];

export function unlinkFamily(
  context: EditContext,
  link: FamilyLink,
  expectedVersion: DocumentVersion,
): StructureEditResult | EditRefusal {
  const pair = resolve(context, link, expectedVersion);
  if ("ok" in pair) {
    return pair;
  }
  const { person, family, personTag } = pair;
  const otherSpouse = link.role === "HUSB" ? "WIFE" : "HUSB";
  const keepsSpouseFamily =
    personTag === "FAMS" &&
    pointing(family, otherSpouse, link.individual).length > 0;
  const lines = [
    ...pointing(family, link.role, link.individual),
    ...(keepsSpouseFamily ? [] : pointing(person, personTag, link.family)),
    ...(link.role === "CHIL"
      ? person.children.flatMap((event) => pointing(event, "FAMC", link.family))
      : []),
  ];
  return lines.length
    ? verify(
        context,
        removeRuns(context.text, lines.map(runOf)),
        undefined,
        byMessage,
      )
    : unchanged(context);
}
