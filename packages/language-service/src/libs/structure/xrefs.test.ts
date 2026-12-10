import { describe, expect, it } from "vitest";

import { GedcomLanguageService } from "../../languageService";
import { applyEdits } from "../position/applyEdits";
import { mergeRuns, removeRuns, scanXrefs } from "./xrefs";

const scan = (lines: string[]) =>
  scanXrefs(
    new GedcomLanguageService(lines.join("\n")).getDocument().getNodes(),
  );

describe("the scan of identifiers", () => {
  const lines = [
    "0 HEAD",
    "1 GEDC",
    "2 VERS 7.0",
    "0 @X1@ _CUSTOM",
    "1 _OWNER @I5@",
    "0 @I1@ INDI",
    "1 FOO @I9@",
    "0 TRLR",
  ];

  it("declares an extension record", () => {
    expect([...scan(lines).declarations.keys()]).toEqual(["@X1@", "@I1@"]);
  });

  it("finds a dangling pointer under an extension tag and one at an undefined tag", () => {
    expect(scan(lines).pointers.map((node) => node.tokens.XREF?.value)).toEqual(
      ["@I5@", "@I9@"],
    );
  });
});

describe("removing runs of lines", () => {
  it("merges runs that touch or overlap", () => {
    expect(
      mergeRuns([
        [5, 6],
        [1, 2],
        [3, 3],
        [6, 8],
        [10, 10],
      ]),
    ).toEqual([
      [1, 3],
      [5, 8],
      [10, 10],
    ]);
  });

  it("removes the last lines of a text with no trailer", () => {
    const text = [
      "0 @I1@ INDI",
      "1 FAMS @F1@",
      "0 @F1@ FAM",
      "1 HUSB @I1@",
    ].join("\n");

    expect(
      applyEdits(
        text,
        removeRuns(text, [
          [1, 1],
          [3, 3],
          [2, 2],
        ]),
      ),
    ).toBe("0 @I1@ INDI");
  });

  it("removes runs apart from each other at the end of the text", () => {
    const text = ["a", "b", "c", "d", "e"].join("\n");

    expect(
      applyEdits(
        text,
        removeRuns(text, [
          [1, 1],
          [3, 4],
        ]),
      ),
    ).toBe("a\nc");
  });
});
