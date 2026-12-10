import { describe, expect, it } from "vitest";

import { GedcomLanguageService } from "../../languageService";
import type {
  EditRefusal,
  FamilyLink,
  FamilyRole,
  StructureEditResult,
} from "../../types";
import { applyEdits } from "../position/applyEdits";

const G7 = ["0 HEAD", "1 GEDC", "2 VERS 7.0"];

type Result = StructureEditResult | EditRefusal;

function accepted(result: Result): StructureEditResult {
  if (!result.ok) {
    throw new Error(`refused: ${result.code} ${result.message}`);
  }
  return result;
}

function refused(result: Result): EditRefusal {
  if (result.ok) {
    throw new Error("expected a refusal");
  }
  return result;
}

const link = (individual: string, family: string, role: FamilyRole) => ({
  individual,
  family,
  role,
});

function apply(
  lines: string[],
  act: (service: GedcomLanguageService) => Result,
): string {
  const text = lines.join("\n");
  return applyEdits(
    text,
    accepted(act(new GedcomLanguageService(text, 1))).edit.edits,
  );
}

const doc = (...records: string[]) => [...G7, ...records, "0 TRLR"];

describe("linking a person and a family", () => {
  it("writes a child on both sides", () => {
    expect(
      apply(doc("0 @I3@ INDI", "1 NAME C /D/", "0 @F1@ FAM"), (service) =>
        service.linkFamily(link("@I3@", "@F1@", "CHIL"), 1),
      ),
    ).toBe(
      doc(
        "0 @I3@ INDI",
        "1 NAME C /D/",
        "1 FAMC @F1@",
        "0 @F1@ FAM",
        "1 CHIL @I3@",
      ).join("\n"),
    );
  });

  it("writes a husband on both sides", () => {
    expect(
      apply(doc("0 @I1@ INDI", "0 @F1@ FAM"), (service) =>
        service.linkFamily(link("@I1@", "@F1@", "HUSB"), 1),
      ),
    ).toBe(
      doc("0 @I1@ INDI", "1 FAMS @F1@", "0 @F1@ FAM", "1 HUSB @I1@").join("\n"),
    );
  });

  it("places a child after the children already there", () => {
    expect(
      apply(
        doc(
          "0 @I1@ INDI",
          "0 @I2@ INDI",
          "0 @I4@ INDI",
          "0 @F1@ FAM",
          "1 CHIL @I1@",
          "1 CHIL @I2@",
          "2 PHRASE twin",
          "1 NOTE kept last",
        ),
        (service) => service.linkFamily(link("@I4@", "@F1@", "CHIL"), 1),
      ),
    ).toBe(
      doc(
        "0 @I1@ INDI",
        "0 @I2@ INDI",
        "0 @I4@ INDI",
        "1 FAMC @F1@",
        "0 @F1@ FAM",
        "1 CHIL @I1@",
        "1 CHIL @I2@",
        "2 PHRASE twin",
        "1 CHIL @I4@",
        "1 NOTE kept last",
      ).join("\n"),
    );
  });

  it("completes a one-sided link with the missing half only", () => {
    const text = doc("0 @I3@ INDI", "0 @F1@ FAM", "1 CHIL @I3@").join("\n");
    const { edit } = accepted(
      new GedcomLanguageService(text, 1).linkFamily(
        link("@I3@", "@F1@", "CHIL"),
        1,
      ),
    );

    expect(edit.edits).toHaveLength(1);
    expect(applyEdits(text, edit.edits)).toBe(
      doc("0 @I3@ INDI", "1 FAMC @F1@", "0 @F1@ FAM", "1 CHIL @I3@").join("\n"),
    );
  });

  it("answers an empty edit where both halves are there", () => {
    const service = new GedcomLanguageService(
      doc("0 @I3@ INDI", "1 FAMC @F1@", "0 @F1@ FAM", "1 CHIL @I3@").join("\n"),
      1,
    );

    expect(
      accepted(service.linkFamily(link("@I3@", "@F1@", "CHIL"), 1)).edit.edits,
    ).toEqual([]);
  });

  it("writes a wife on both sides in 5.5.1", () => {
    const G551 = [
      "0 HEAD",
      "1 GEDC",
      "2 VERS 5.5.1",
      "2 FORM LINEAGE-LINKED",
      "1 CHAR UTF-8",
    ];
    expect(
      apply([...G551, "0 @I2@ INDI", "0 @F1@ FAM", "0 TRLR"], (service) =>
        service.linkFamily(link("@I2@", "@F1@", "WIFE"), 1),
      ),
    ).toBe(
      [
        ...G551,
        "0 @I2@ INDI",
        "1 FAMS @F1@",
        "0 @F1@ FAM",
        "1 WIFE @I2@",
        "0 TRLR",
      ].join("\n"),
    );
  });

  it("leaves the child family of a birth alone", () => {
    expect(
      apply(
        doc("0 @I3@ INDI", "1 BIRT", "2 FAMC @F1@", "0 @F1@ FAM"),
        (service) => service.linkFamily(link("@I3@", "@F1@", "CHIL"), 1),
      ),
    ).toBe(
      doc(
        "0 @I3@ INDI",
        "1 BIRT",
        "2 FAMC @F1@",
        "1 FAMC @F1@",
        "0 @F1@ FAM",
        "1 CHIL @I3@",
      ).join("\n"),
    );
  });
});

describe("a link that is refused", () => {
  const people = doc(
    "0 @I1@ INDI",
    "1 FAMS @F1@",
    "0 @I2@ INDI",
    "0 @I3@ INDI",
    "1 FAMS @F1@",
    "0 @F1@ FAM",
    "1 HUSB @I1@",
    "1 WIFE @I3@",
  );
  const attempt = (lines: string[], value: FamilyLink, version = 1) => {
    const result = new GedcomLanguageService(lines.join("\n"), 1).linkFamily(
      value,
      version,
    );
    expect(result).not.toHaveProperty("edit");
    return refused(result).code;
  };

  it.each([
    [
      "a family declared nowhere",
      link("@I2@", "@F9@", "CHIL"),
      "unresolved-declaration",
    ],
    [
      "a family where a person belongs",
      link("@F1@", "@F1@", "CHIL"),
      "wrong-record-type",
    ],
    [
      "a person where a family belongs",
      link("@I2@", "@I1@", "CHIL"),
      "wrong-record-type",
    ],
    ["a second husband", link("@I2@", "@F1@", "HUSB"), "cardinality-exceeded"],
    ["a second wife", link("@I2@", "@F1@", "WIFE"), "cardinality-exceeded"],
    [
      "a role that is not one",
      {
        individual: "@I2@",
        family: "@F1@",
        role: "SPOU",
      } as unknown as FamilyLink,
      "unknown-field",
    ],
  ])("refuses %s", (_name, value, code) => {
    expect(attempt(people, value)).toBe(code);
  });

  it("refuses a family declared twice", () => {
    expect(
      attempt(
        doc("0 @I1@ INDI", "0 @F1@ FAM", "0 @F1@ FAM"),
        link("@I1@", "@F1@", "CHIL"),
      ),
    ).toBe("duplicate-declaration");
  });

  it("refuses a stale version", () => {
    expect(attempt(people, link("@I2@", "@F1@", "CHIL"), 0)).toBe(
      "stale-document",
    );
  });

  it("refuses a document checked against no dialect", () => {
    const service = new GedcomLanguageService("0 @I1@ INDI\n0 @F1@ FAM\n", 1);

    expect(
      refused(service.linkFamily(link("@I1@", "@F1@", "CHIL"), 1)).code,
    ).toBe("no-dialect");
  });
});

describe("unlinking a person and a family", () => {
  it("removes a child with its pedigree", () => {
    expect(
      apply(
        doc(
          "0 @I3@ INDI",
          "1 FAMC @F1@",
          "2 PEDI BIRTH",
          "0 @F1@ FAM",
          "1 CHIL @I3@",
        ),
        (service) => service.unlinkFamily(link("@I3@", "@F1@", "CHIL"), 1),
      ),
    ).toBe(doc("0 @I3@ INDI", "0 @F1@ FAM").join("\n"));
  });

  it("removes the child family of a birth with the child", () => {
    expect(
      apply(
        doc(
          "0 @I3@ INDI",
          "1 FAMC @F1@",
          "1 BIRT",
          "2 FAMC @F1@",
          "2 DATE 1900",
          "0 @F1@ FAM",
          "1 CHIL @I3@",
        ),
        (service) => service.unlinkFamily(link("@I3@", "@F1@", "CHIL"), 1),
      ),
    ).toBe(
      doc("0 @I3@ INDI", "1 BIRT", "2 DATE 1900", "0 @F1@ FAM").join("\n"),
    );
  });

  it("removes a one-sided link", () => {
    expect(
      apply(doc("0 @I2@ INDI", "0 @F1@ FAM", "1 WIFE @I2@"), (service) =>
        service.unlinkFamily(link("@I2@", "@F1@", "WIFE"), 1),
      ),
    ).toBe(doc("0 @I2@ INDI", "0 @F1@ FAM").join("\n"));
  });

  it("keeps the spouse family of a person in the other role", () => {
    expect(
      apply(
        doc(
          "0 @I1@ INDI",
          "1 FAMS @F1@",
          "0 @F1@ FAM",
          "1 HUSB @I1@",
          "1 WIFE @I1@",
        ),
        (service) => service.unlinkFamily(link("@I1@", "@F1@", "HUSB"), 1),
      ),
    ).toBe(
      doc("0 @I1@ INDI", "1 FAMS @F1@", "0 @F1@ FAM", "1 WIFE @I1@").join("\n"),
    );
  });

  it("answers an empty edit where neither half is there", () => {
    const service = new GedcomLanguageService(
      doc("0 @I1@ INDI", "0 @F1@ FAM").join("\n"),
      1,
    );

    expect(
      accepted(service.unlinkFamily(link("@I1@", "@F1@", "CHIL"), 1)).edit
        .edits,
    ).toEqual([]);
  });

  it("removes touching lines at the end of a text with no trailer", () => {
    expect(
      apply(
        [
          ...G7,
          "0 @F1@ FAM",
          "1 CHIL @I3@",
          "0 @I3@ INDI",
          "1 FAMC @F1@",
          "1 FAMC @F1@",
        ],
        (service) => service.unlinkFamily(link("@I3@", "@F1@", "CHIL"), 1),
      ),
    ).toBe([...G7, "0 @F1@ FAM", "0 @I3@ INDI"].join("\n"));
  });
});

it("links and unlinks back to the first state", () => {
  const first = doc("0 @I3@ INDI", "1 NAME C /D/", "0 @F1@ FAM").join("\n");
  const service = new GedcomLanguageService(first, 1);
  const linked = applyEdits(
    first,
    accepted(service.linkFamily(link("@I3@", "@F1@", "CHIL"), 1)).edit.edits,
  );
  service.update(linked, 2);

  expect(service.getDiagnostics()).toEqual([]);
  expect(
    applyEdits(
      linked,
      accepted(service.unlinkFamily(link("@I3@", "@F1@", "CHIL"), 2)).edit
        .edits,
    ),
  ).toBe(first);
});
