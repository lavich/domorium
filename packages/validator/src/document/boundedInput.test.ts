import { describe, expect, it } from "vitest";

import { GedcomDocument } from "./gedcomDocument";

const read = (lines: string[], version = "7.0") =>
  new GedcomDocument().createDocument(
    ["0 HEAD", "1 GEDC", `2 VERS ${version}`, ...lines, "0 TRLR", ""].join(
      "\n",
    ),
  );

const chain = (count: number) =>
  Array.from({ length: count }, (_, level) => `${level} _T x`);

const codes = (document: GedcomDocument) =>
  document.getErrors().map((error) => error.code);

const count = (document: GedcomDocument, code: string) =>
  codes(document).filter((found) => found === code).length;

describe("nesting limit", () => {
  it("reads a file far deeper than the stack", () => {
    const document = read(chain(30_000));

    expect(count(document, "VAL022")).toBe(30_000 - 100);
    expect(count(document, "invalid-level")).toBe(0);
  });

  it("accepts level 99", () => {
    expect(count(read(chain(100)), "VAL022")).toBe(0);
  });

  it("keeps invalid-level and its fix for a stray huge level", () => {
    const document = read(["0 @I1@ INDI", "999999999999999999999 NAME x"]);

    expect(document.getErrors()).toContainEqual(
      expect.objectContaining({
        code: "invalid-level",
        data: { expectedLevel: 1 },
      }),
    );
    expect(count(document, "VAL022")).toBe(0);
  });

  it("returns to the record after the deep part", () => {
    const document = read([...chain(150), "1 _AFTER x"]);
    const record = document
      .getNodes()
      .find((node) => node.tokens.TAG?.value === "_T");

    expect(record?.children.map((child) => child.tokens.TAG?.value)).toContain(
      "_AFTER",
    );
  });
});

describe("a date word that is not a calendar", () => {
  it("reads __proto__ as the extension calendar it is spelled as", () => {
    expect(() =>
      read(["0 @I1@ INDI", "1 BIRT", "2 DATE __proto__ 2000"]),
    ).not.toThrow();
  });

  it.each(["constructor", "toString"])("reads %s", (word) => {
    const document = read(["0 @I1@ INDI", "1 BIRT", `2 DATE ${word} 2000`]);

    expect(codes(document)).toContain("VAL004");
  });

  it("completes after it", () => {
    const document = read([
      "0 @I1@ INDI",
      "1 BIRT",
      "2 DATE constructor 2000 ",
    ]);

    expect(() =>
      document.getCompletions(
        { line: 5, character: 24 },
        "2 DATE constructor 2000 ",
      ),
    ).not.toThrow();
  });
});

describe("one value with very many problems", () => {
  it("reads a long multiple choice", () => {
    const values = Array.from({ length: 300_000 }, (_, at) => `_A${at}`);

    expect(() =>
      read(["0 @I1@ INDI", `1 RESN ${values.join(", ")}`]),
    ).not.toThrow();
  });

  it.each([
    ["LANG", `en${"-abcde".repeat(1_000_000)}`],
    ["FORM", `image/x${";a=b".repeat(3_000_000)}`],
  ])("reads a %s of megabytes", (tag, value) => {
    const lines =
      tag === "LANG"
        ? ["0 @U1@ SUBM", "1 NAME a", `1 LANG ${value}`]
        : ["0 @O1@ OBJE", "1 FILE a.jpg", `2 FORM ${value}`];

    expect(codes(read(lines))).toContain("VAL004");
  });

  it("reads a long run of impossible days", () => {
    const dates = "32 JAN ".repeat(300_000);

    expect(() =>
      read(
        ["0 @I1@ INDI", "1 BIRT", `2 DATE @#DFOO@ @#DGREGORIAN@ ${dates}2000`],
        "5.5.1",
      ),
    ).not.toThrow();
  });
});
