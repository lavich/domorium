import { describe, expect, it } from "vitest";

import { GedcomLanguageService } from "../../languageService";
import type {
  EditRefusal,
  RecordCreateResult,
  StructureInput,
} from "../../types";
import { applyEdits } from "../position/applyEdits";

const G7 = ["0 HEAD", "1 GEDC", "2 VERS 7.0"];
const G551 = [
  "0 HEAD",
  "1 GEDC",
  "2 VERS 5.5.1",
  "2 FORM LINEAGE-LINKED",
  "1 CHAR UTF-8",
];

type Result = RecordCreateResult | EditRefusal;

function accepted(result: Result): RecordCreateResult {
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

function create(lines: string[], tag: string, input?: StructureInput) {
  const text = lines.join("\n");
  const service = new GedcomLanguageService(text, 1);
  const result = service.createRecord(tag, input, 1);
  return { text, service, result };
}

const xrefOf = (lines: string[], tag: string) =>
  accepted(create(lines, tag).result).xref;

describe("the identifier of a created record", () => {
  it("takes the next number of its prefix", () => {
    expect(xrefOf([...G7, "0 @F1@ FAM", "0 @F7@ FAM", "0 TRLR"], "FAM")).toBe(
      "@F8@",
    );
  });

  it("starts at one for the first of its kind", () => {
    expect(xrefOf([...G7, "0 @I1@ INDI", "0 TRLR"], "SOUR")).toBe("@S1@");
  });

  it("does not fill a gap", () => {
    expect(
      xrefOf([...G7, "0 @I1@ INDI", "0 @I3@ INDI", "0 TRLR"], "INDI"),
    ).toBe("@I4@");
  });

  it("does not take the number of a dangling pointer", () => {
    expect(
      xrefOf(
        [...G7, "0 @I1@ INDI", "0 @F1@ FAM", "1 HUSB @I5@", "0 TRLR"],
        "INDI",
      ),
    ).toBe("@I6@");
  });

  it("gives a tag named like a property the extension prefix", () => {
    expect(xrefOf([...G7, "0 TRLR"], "__proto__")).toBe("@X1@");
  });

  it("counts an extension record", () => {
    expect(xrefOf([...G7, "0 @X1@ _CUSTOM", "0 TRLR"], "_OTHER")).toBe("@X2@");
  });

  it("counts a dangling pointer under an extension tag", () => {
    expect(
      xrefOf([...G7, "0 @X1@ _CUSTOM", "1 _OWNER @I5@", "0 TRLR"], "INDI"),
    ).toBe("@I6@");
  });

  it("does not count another prefix", () => {
    expect(xrefOf([...G7, "0 @I9@ INDI", "0 TRLR"], "FAM")).toBe("@F1@");
  });

  it("compares a long number without losing digits", () => {
    expect(
      xrefOf([...G7, "0 @I12345678901234567890@ INDI", "0 TRLR"], "INDI"),
    ).toBe("@I12345678901234567891@");
  });
});

describe.each([
  ["7.0", G7],
  ["5.5.1", G551],
] as const)("creating a record in %s", (_dialect, header) => {
  it("writes a person with a name before the trailer", () => {
    const { text, service, result } = create(
      [...header, "0 @I1@ INDI", "0 TRLR"],
      "INDI",
      {
        children: [
          {
            tag: "NAME",
            children: [
              { tag: "GIVN", value: "Anna" },
              { tag: "SURN", value: "Lee" },
            ],
          },
        ],
      },
    );
    const { xref, edit } = accepted(result);
    const after = applyEdits(text, edit.edits);

    expect(xref).toBe("@I2@");
    expect(after).toBe(
      [
        ...header,
        "0 @I1@ INDI",
        "0 @I2@ INDI",
        "1 NAME Anna /Lee/",
        "2 GIVN Anna",
        "2 SURN Lee",
        "0 TRLR",
      ].join("\n"),
    );
    expect(new GedcomLanguageService(after).getDiagnostics()).toEqual(
      service.getDiagnostics(),
    );
  });

  it("writes a record with no substructure as its opening line", () => {
    const { text, result } = create([...header, "0 TRLR"], "INDI");

    expect(applyEdits(text, accepted(result).edit.edits)).toBe(
      [...header, "0 @I1@ INDI", "0 TRLR"].join("\n"),
    );
  });

  it("writes after the last line of a document with no trailer", () => {
    const { text, result } = create([...header, "0 @I1@ INDI"], "SOUR");

    expect(applyEdits(text, accepted(result).edit.edits)).toBe(
      [...header, "0 @I1@ INDI", "0 @S1@ SOUR"].join("\n"),
    );
  });

  it("keeps the final line break of a document with no trailer", () => {
    const { text, result } = create([...header, "0 @I1@ INDI", ""], "SOUR");

    expect(applyEdits(text, accepted(result).edit.edits)).toBe(
      [...header, "0 @I1@ INDI", "0 @S1@ SOUR", ""].join("\n"),
    );
  });

  it("writes in the document's own line terminator", () => {
    const text = [...header, "0 TRLR", ""].join("\r\n");
    const service = new GedcomLanguageService(text, 1);
    const { edit } = accepted(
      service.createRecord(
        "INDI",
        { children: [{ tag: "SEX", value: "F" }] },
        1,
      ),
    );

    expect(applyEdits(text, edit.edits)).toBe(
      [...header, "0 @I1@ INDI", "1 SEX F", "0 TRLR", ""].join("\r\n"),
    );
  });

  it.each(["HEAD", "TRLR", "NAME", "FOO"])("refuses a %s record", (tag) => {
    expect(refused(create([...header, "0 TRLR"], tag).result).code).toBe(
      "unknown-field",
    );
  });

  it.each(["_A\n0 @I1@ INDI", "_A B", "", "indi"])(
    "refuses %j, which is not a tag",
    (tag) => {
      expect(refused(create([...header, "0 TRLR"], tag).result).code).toBe(
        "unknown-field",
      );
    },
  );

  it("refuses a paired pointer among the substructures", () => {
    expect(
      refused(
        create([...header, "0 @I1@ INDI", "0 TRLR"], "FAM", {
          children: [{ tag: "CHIL", pointer: "@I1@" }],
        }).result,
      ).code,
    ).toBe("reciprocal-pointer-unsupported");
  });

  it("refuses a stale version", () => {
    const service = new GedcomLanguageService(
      [...header, "0 TRLR"].join("\n"),
      2,
    );

    expect(refused(service.createRecord("INDI", undefined, 1)).code).toBe(
      "stale-document",
    );
  });
});

describe("a created record that does not validate", () => {
  it("is refused where the dialect requires a substructure", () => {
    expect(refused(create([...G551, "0 TRLR"], "REPO").result).code).toBe(
      "required-field-missing",
    );
  });

  it("is refused where a value is outside its enumeration", () => {
    expect(
      refused(
        create([...G7, "0 TRLR"], "INDI", {
          children: [{ tag: "SEX", value: "nonsense" }],
        }).result,
      ).code,
    ).toBe("value-not-in-enum");
  });

  it("is refused where a value fails its datatype", () => {
    expect(
      refused(
        create([...G7, "0 TRLR"], "INDI", {
          children: [
            { tag: "BIRT", children: [{ tag: "DATE", value: "not a date" }] },
          ],
        }).result,
      ).code,
    ).toBe("payload-datatype");
  });

  it("is refused in a document checked against no dialect", () => {
    const service = new GedcomLanguageService("0 @I1@ INDI\n", 1);

    expect(refused(service.createRecord("INDI", undefined, 1)).code).toBe(
      "no-dialect",
    );
  });
});

it("reads back a created record through the service", () => {
  const text = [...G7, "0 @I1@ INDI", "0 TRLR"].join("\n");
  const service = new GedcomLanguageService(text, 1);
  const { xref, edit } = accepted(
    service.createRecord(
      "INDI",
      { children: [{ tag: "NAME", value: "Anna /Lee/" }] },
      1,
    ),
  );

  service.update(applyEdits(text, edit.edits), 2);

  const record = service
    .getDocument()
    .getNodes()
    .find((node) => node.tokens.POINTER?.value === xref);
  expect(record?.children.map((child) => child.tokens.VALUE?.value)).toEqual([
    "Anna /Lee/",
  ]);
  expect(service.getDiagnostics()).toEqual([]);
});
