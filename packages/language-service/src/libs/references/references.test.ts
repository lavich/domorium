import { describe, expect, it } from "vitest";
import { GedcomLanguageService } from "../../languageService";

const service = new GedcomLanguageService(
  [
    "0 @I1@ INDI",
    "1 NAME Homer /Simpson/",
    "0 @F1@ FAM",
    "1 HUSB @I1@",
    "1 CHIL @I2@",
  ].join("\n"),
);

const declarationRange = {
  start: { line: 0, character: 2 },
  end: { line: 0, character: 6 },
};
const usageRange = {
  start: { line: 3, character: 7 },
  end: { line: 3, character: 11 },
};

describe("XREF navigation", () => {
  it("returns usages and optionally includes the declaration", () => {
    expect(
      service.getReferences(
        { line: 3, character: 9 },
        { includeDeclaration: false },
      ),
    ).toEqual([usageRange]);
    expect(
      service.getReferences(
        { line: 3, character: 9 },
        { includeDeclaration: true },
      ),
    ).toEqual([declarationRange, usageRange]);
  });

  it("highlights declarations as writes and usages as reads", () => {
    expect(service.getDocumentHighlights({ line: 0, character: 4 })).toEqual([
      { range: declarationRange, kind: "write" },
      { range: usageRange, kind: "read" },
    ]);
  });

  it("returns an unresolved usage without inventing a declaration", () => {
    expect(
      service.getReferences(
        { line: 4, character: 9 },
        { includeDeclaration: true },
      ),
    ).toEqual([
      {
        start: { line: 4, character: 7 },
        end: { line: 4, character: 11 },
      },
    ]);
  });

  it("returns no navigation results outside an XREF token", () => {
    expect(
      service.getReferences(
        { line: 1, character: 8 },
        { includeDeclaration: true },
      ),
    ).toEqual([]);
    expect(service.getDocumentHighlights({ line: 1, character: 8 })).toEqual(
      [],
    );
  });

  it("answers for a caret touching the end of a token, and not past it", () => {
    expect(
      service.getReferences(
        { line: 3, character: 11 },
        { includeDeclaration: true },
      ),
    ).not.toEqual([]);
    expect(
      service.getReferences(
        { line: 3, character: 12 },
        { includeDeclaration: true },
      ),
    ).toEqual([]);
  });
});

describe("pointers under an extension tag", () => {
  const extensionText = (payload: string) =>
    [
      "0 HEAD",
      "1 GEDC",
      "2 VERS 7.0",
      "1 SCHMA",
      "2 TAG _LINK https://example.com/link",
      "0 @I1@ INDI",
      "0 @I2@ INDI",
      "0 @X1@ _LINK",
      `1 _TO ${payload}`,
      "0 TRLR",
    ].join("\n");
  const toRange = {
    start: { line: 8, character: 6 },
    end: { line: 8, character: 10 },
  };

  it("finds a pointer to a declared record", () => {
    const service = new GedcomLanguageService(extensionText("@I2@"), 1);

    expect(
      service.getReferences(
        { line: 6, character: 3 },
        { includeDeclaration: false },
      ),
    ).toEqual([toRange]);
    expect(
      service.getReferences(
        { line: 8, character: 8 },
        { includeDeclaration: false },
      ),
    ).toEqual([toRange]);
  });

  it("finds the pointer when the record is declared after it", () => {
    const service = new GedcomLanguageService(
      [
        "0 HEAD",
        "1 GEDC",
        "2 VERS 7.0",
        "1 SCHMA",
        "2 TAG _LINK https://example.com/link",
        "0 @X1@ _LINK",
        "1 _TO @I2@",
        "0 @I2@ INDI",
        "0 TRLR",
      ].join("\n"),
      1,
    );

    expect(
      service.getReferences(
        { line: 7, character: 3 },
        { includeDeclaration: true },
      ),
    ).toEqual([
      {
        start: { line: 6, character: 6 },
        end: { line: 6, character: 10 },
      },
      {
        start: { line: 7, character: 2 },
        end: { line: 7, character: 6 },
      },
    ]);
  });

  it.each(["@VOID@", "@I9@", "@I2@ and more", "@@", "plain text"])(
    "does not count the payload %s",
    (payload) => {
      const service = new GedcomLanguageService(extensionText(payload), 1);

      expect(
        service.getReferences(
          { line: 6, character: 3 },
          { includeDeclaration: false },
        ),
      ).toEqual([]);
    },
  );
});
