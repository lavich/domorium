import type { FamilyRole } from "../../types";

const PAIRS: Record<string, Record<string, readonly string[]>> = {
  INDI: { FAMC: ["CHIL"], FAMS: ["HUSB", "WIFE"] },
  FAM: { CHIL: ["FAMC"], HUSB: ["FAMS"], WIFE: ["FAMS"] },
};

export const PERSON_POINTER: Record<FamilyRole, "FAMC" | "FAMS"> = {
  CHIL: "FAMC",
  HUSB: "FAMS",
  WIFE: "FAMS",
};

/**
 * The tags the record a pointer names may hold to point back. The `FAMC` of an
 * event is the same pair as that of a person.
 */
export function pairOf(
  structurePath: readonly string[],
  tag: string,
): readonly string[] | undefined {
  const [record, event] = structurePath;
  if (structurePath.length === 1) {
    const pairs = Object.hasOwn(PAIRS, record) ? PAIRS[record] : undefined;
    return pairs && Object.hasOwn(pairs, tag) ? pairs[tag] : undefined;
  }
  return structurePath.length === 2 &&
    record === "INDI" &&
    event !== undefined &&
    tag === "FAMC"
    ? PAIRS.INDI.FAMC
    : undefined;
}

export function holderOf(tag: string): string | undefined {
  return Object.keys(PAIRS).find((record) => Object.hasOwn(PAIRS[record], tag));
}

export function hasReciprocal(
  structurePath: readonly string[],
  tag: string,
): boolean {
  return pairOf(structurePath, tag) !== undefined;
}
