import { describe, expect, it } from "vitest";

import { GedcomLanguageService } from "./languageService";

const document = (lines: string[]) =>
  ["0 HEAD", "1 GEDC", "2 VERS 7.0", ...lines, "0 TRLR", ""].join("\n");

const deep = document(
  Array.from({ length: 30_000 }, (_, level) => `${level} _T x`),
);

describe("hostile input", () => {
  it("names a line without a tag", () => {
    const service = new GedcomLanguageService("0 HEAD\n0\n0 TRLR\n");

    expect(service.getDocumentSymbols().map((symbol) => symbol.name)).toEqual([
      "HEAD",
      "?",
      "TRLR",
    ]);
  });

  it("bounds the indent of a huge level", () => {
    const hints = new GedcomLanguageService(
      "999999999 NOTE x\n",
    ).getInlayHints();

    expect(hints.map((hint) => hint.label)).toEqual(["  ".repeat(99)]);
  });

  it("answers every read over a file nested far past the limit", () => {
    const service = new GedcomLanguageService(deep);
    const position = { line: 20_000, character: 8 };

    expect(() => {
      service.getInlayHints();
      service.getDocumentSymbols();
      service.getFoldingRanges();
      service.getSemanticTokens();
      service.getDocumentLinks();
      service.getHover(position);
      service.getCompletionItems(position);
      service.describeStructure(position);
      service.getMediaAt(position);
      service.getReferences(position, { includeDeclaration: true });
    }).not.toThrow();
  });

  it("offers actions for each diagnostic of a deep file in turn", () => {
    const service = new GedcomLanguageService(deep);

    for (const diagnostic of service.getDiagnostics()) {
      service.getCodeActions(diagnostic.range, [diagnostic], 0);
    }

    expect(service.getFixAll(0)).toEqual([]);
  });

  it("refuses structure edits past the limit", () => {
    const service = new GedcomLanguageService(deep, 1);

    for (const result of [
      service.removeStructure({ line: 102, character: 0 }, 1),
      service.setValue({ line: 102, character: 0 }, "y", 1),
      service.createRecord("INDI", undefined, 1),
      service.describeMove({ line: 102, character: 0 }),
    ]) {
      expect(result).toMatchObject({
        ok: false,
        code: "rule-violation",
        diagnosticCode: "VAL022",
      });
    }
  });
});
