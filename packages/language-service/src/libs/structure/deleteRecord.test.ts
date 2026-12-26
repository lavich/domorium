import { describe, expect, it } from "vitest";

import { GedcomLanguageService } from "../../languageService";
import type { EditRefusal, RecordDeleteResult } from "../../types";
import { applyEdits } from "../position/applyEdits";

const G7 = ["0 HEAD", "1 GEDC", "2 VERS 7.0"];
const G551 = [
  "0 HEAD",
  "1 GEDC",
  "2 VERS 5.5.1",
  "2 FORM LINEAGE-LINKED",
  "1 CHAR UTF-8",
];

type Result = RecordDeleteResult | EditRefusal;

function accepted(result: Result): RecordDeleteResult {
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

function remove(lines: string[], xref: string) {
  const text = lines.join("\n");
  const service = new GedcomLanguageService(text, 1);
  const result = service.deleteRecord(xref, 1);
  return {
    text,
    service,
    result,
    after: () => applyEdits(text, accepted(result).edit.edits),
  };
}

const family = [
  ...G7,
  "0 @I1@ INDI",
  "1 FAMS @F1@",
  "1 FAMC @F2@",
  "0 @I2@ INDI",
  "1 FAMS @F1@",
  "0 @I3@ INDI",
  "1 FAMC @F1@",
  "0 @F1@ FAM",
  "1 HUSB @I1@",
  "1 WIFE @I2@",
  "1 CHIL @I3@",
  "0 @F2@ FAM",
  "1 CHIL @I1@",
  "0 TRLR",
];

describe("deleting a record", () => {
  it("removes a person who is a spouse and a child, with both pointers", () => {
    const { result, after } = remove(family, "@I1@");

    expect(after()).toBe(
      [
        ...G7,
        "0 @I2@ INDI",
        "1 FAMS @F1@",
        "0 @I3@ INDI",
        "1 FAMC @F1@",
        "0 @F1@ FAM",
        "1 WIFE @I2@",
        "1 CHIL @I3@",
        "0 @F2@ FAM",
        "0 TRLR",
      ].join("\n"),
    );
    expect(
      accepted(result).removed.map(({ record, tag }) => [record, tag]),
    ).toEqual([
      ["@F1@", "HUSB"],
      ["@F2@", "CHIL"],
    ]);
  });

  it("removes a family and the three lines that point at it", () => {
    const { result, after } = remove(family, "@F1@");

    expect(after()).toBe(
      [
        ...G7,
        "0 @I1@ INDI",
        "1 FAMC @F2@",
        "0 @I2@ INDI",
        "0 @I3@ INDI",
        "0 @F2@ FAM",
        "1 CHIL @I1@",
        "0 TRLR",
      ].join("\n"),
    );
    expect(accepted(result).removed.map(({ record }) => record)).toEqual([
      "@I1@",
      "@I2@",
      "@I3@",
    ]);
  });

  it("removes a citation with its details and lists its range", () => {
    const { result, after } = remove(
      [
        ...G7,
        "0 @I1@ INDI",
        "1 BIRT",
        "2 SOUR @S1@",
        "3 PAGE 12",
        "2 DATE 1900",
        "0 @S1@ SOUR",
        "0 TRLR",
      ],
      "@S1@",
    );

    expect(after()).toBe(
      [...G7, "0 @I1@ INDI", "1 BIRT", "2 DATE 1900", "0 TRLR"].join("\n"),
    );
    expect(accepted(result).removed).toEqual([
      {
        record: "@I1@",
        tag: "SOUR",
        range: {
          start: { line: 5, character: 0 },
          end: { line: 6, character: 9 },
        },
      },
    ]);
  });

  it("lists a pointer inside a removed line once, under the outer line", () => {
    const { result } = remove(
      [
        ...G7,
        "0 @I1@ INDI",
        "1 _REL @I2@",
        "2 _SAME @I2@",
        "0 @I2@ INDI",
        "0 TRLR",
      ],
      "@I2@",
    );

    expect(accepted(result).removed.map(({ tag }) => tag)).toEqual(["_REL"]);
  });

  it("removes an extension record and the lines that point at it", () => {
    const { after } = remove(
      [...G7, "0 @I1@ INDI", "1 _OWNS @X1@", "0 @X1@ _CUSTOM", "0 TRLR"],
      "@X1@",
    );

    expect(after()).toBe([...G7, "0 @I1@ INDI", "0 TRLR"].join("\n"));
  });

  it("removes a pointer at a tag the dialect does not define", () => {
    const { after } = remove(
      [...G7, "0 @I1@ INDI", "1 FOO @I2@", "0 @I2@ INDI", "0 TRLR"],
      "@I2@",
    );

    expect(after()).toBe([...G7, "0 @I1@ INDI", "0 TRLR"].join("\n"));
  });

  it("leaves a pointer in a record's opening line", () => {
    const { after } = remove(
      [...G7, "0 @X1@ _FOO @I2@", "0 @I2@ INDI", "0 TRLR"],
      "@I2@",
    );

    expect(after()).toBe([...G7, "0 @X1@ _FOO @I2@", "0 TRLR"].join("\n"));
  });

  it("leaves text that only looks like a pointer", () => {
    const { after } = remove(
      [...G7, "0 @I1@ INDI", "1 NOTE see @I2@ too", "0 @I2@ INDI", "0 TRLR"],
      "@I2@",
    );

    expect(after()).toBe(
      [...G7, "0 @I1@ INDI", "1 NOTE see @I2@ too", "0 TRLR"].join("\n"),
    );
  });

  it("removes the last record of a text with no trailer", () => {
    const { after } = remove(
      [...G7, "0 @I1@ INDI", "1 FAMS @F1@", "0 @F1@ FAM", "1 HUSB @I1@"],
      "@F1@",
    );

    expect(after()).toBe([...G7, "0 @I1@ INDI"].join("\n"));
  });
});

describe("a deletion that is refused", () => {
  const unchanged = (lines: string[], xref: string) => {
    const { result } = remove(lines, xref);
    expect(result).not.toHaveProperty("edit");
    return refused(result);
  };

  it("names no record that is declared nowhere", () => {
    expect(unchanged(family, "@I9@").code).toBe("unresolved-declaration");
  });

  it("names no record that is declared twice", () => {
    expect(
      unchanged([...G7, "0 @I1@ INDI", "0 @I1@ INDI", "0 TRLR"], "@I1@").code,
    ).toBe("duplicate-declaration");
  });

  it("leaves the child family of a sealing in place in 7.0", () => {
    const refusal = unchanged(
      [
        ...G7,
        "0 @I1@ INDI",
        "1 FAMC @F1@",
        "1 SLGC",
        "2 FAMC @F1@",
        "0 @F1@ FAM",
        "1 CHIL @I1@",
        "0 TRLR",
      ],
      "@F1@",
    );

    expect(refusal.code).toBe("required-field-missing");
    expect(refusal.message).toContain("SLGC");
  });

  it("leaves the submitter of a 5.5.1 header in place", () => {
    const refusal = unchanged(
      [...G551, "1 SUBM @U1@", "0 @U1@ SUBM", "1 NAME Anna", "0 TRLR"],
      "@U1@",
    );

    expect(refusal.code).toBe("required-field-missing");
    expect(refusal.message).toContain("SUBM");
  });

  it("does not let an error removed with the record hide the one it adds", () => {
    expect(
      unchanged([...G551, "1 SUBM @U1@", "0 @U1@ SUBM", "0 TRLR"], "@U1@").code,
    ).toBe("required-field-missing");
  });

  it("refuses a stale version", () => {
    const service = new GedcomLanguageService(family.join("\n"), 2);

    expect(refused(service.deleteRecord("@I1@", 1)).code).toBe(
      "stale-document",
    );
  });

  it("refuses a document checked against no dialect", () => {
    const service = new GedcomLanguageService("0 @I1@ INDI\n", 1);

    expect(refused(service.deleteRecord("@I1@", 1)).code).toBe("no-dialect");
  });
});

it("deletes a child and leaves no dangling pointer and no new problem", () => {
  const text = family.join("\n");
  const service = new GedcomLanguageService(text, 1);
  const before = service.getDiagnostics();
  const { edit } = accepted(service.deleteRecord("@I3@", 1));

  service.update(applyEdits(text, edit.edits), 2);

  expect(service.getDiagnostics()).toEqual(before);
  expect(service.getReferenceIndex().get("@I3@")).toBeUndefined();
});
