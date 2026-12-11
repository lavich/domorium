import { describe, expect, it } from "vitest";
import { GedcomLanguageService } from "../../languageService";
import type { CodeAction, Diagnostic, Position, TextEdit } from "../../types";
import { getFixAll } from "./fixAll";

function apply(text: string, edits: TextEdit[]): string {
  const starts = [0];
  for (const match of text.matchAll(/\r\n|\n\r|\r|\n/gu)) {
    starts.push(match.index + match[0].length);
  }
  const offset = ({ line, character }: Position) =>
    Math.min((starts[line] ?? text.length) + character, text.length);
  let result = "";
  let cursor = 0;
  for (const edit of [...edits].sort(
    (left, right) => offset(left.range.start) - offset(right.range.start),
  )) {
    result += text.slice(cursor, offset(edit.range.start)) + edit.newText;
    cursor = offset(edit.range.end);
  }
  return result + text.slice(cursor);
}

function fixAllOf(text: string): CodeAction[] {
  const result = new GedcomLanguageService(text, 1).getFixAll(1);
  if (!Array.isArray(result)) {
    throw new Error(result.code);
  }
  return result;
}

function fixed(text: string): string {
  const [action] = fixAllOf(text);
  return apply(text, action.edit!.edits);
}

function diagnosticCodes(text: string): string[] {
  return new GedcomLanguageService(text, 1).getDiagnostics().map((d) => d.code);
}

describe("fix all", () => {
  it("adds the header and the trailer to an empty document", () => {
    const [action] = fixAllOf("");
    expect(action.kind).toBe("source.fixAll");
    expect(action.edit!.edits.map((edit) => edit.newText)).toEqual([
      "0 HEAD\n1 GEDC\n2 VERS 7.0\n",
      "0 TRLR\n",
    ]);
    expect(diagnosticCodes(fixed(""))).toEqual([]);
  });

  it("repairs a missing header, a missing trailer and wrong levels together", () => {
    const text = "0 @I1@ INDI\n2 NAME A /B/\n1 SEX M\n";
    expect(diagnosticCodes(text).length).toBeGreaterThanOrEqual(2);
    expect(diagnosticCodes(fixed(text))).toEqual([]);
    expect(fixed(text)).toContain("1 NAME A /B/");
  });

  it("writes the document's own terminator and a bare level", () => {
    const [action] = fixAllOf("0 @I1@ INDI\r\n2 NAME A /B/\r\n");
    expect(action.edit!.edits.map((edit) => edit.newText)).toEqual([
      "0 HEAD\r\n1 GEDC\r\n2 VERS 7.0\r\n",
      "1",
      "0 TRLR\r\n",
    ]);
  });

  it("repairs a CRLF document completely", () => {
    const text = "0 @I1@ INDI\r\n2 NAME A /B/\r\n";
    expect(diagnosticCodes(fixed(text))).toEqual([]);
  });

  it("follows a level fix to the wrong level it uncovers", () => {
    const text =
      "0 HEAD\n1 GEDC\n2 VERS 7.0\n0 @I1@ INDI\n2 NAME A /B/\n3 GIVN B\n0 TRLR\n";
    expect(fixed(text)).toBe(
      "0 HEAD\n1 GEDC\n2 VERS 7.0\n0 @I1@ INDI\n1 NAME A /B/\n2 GIVN B\n0 TRLR\n",
    );
  });

  it("follows a chain of uncovered levels under an inserted header", () => {
    const text = "0 @I1@ INDI\n2 NAME A /B/\n4 GIVN B\n3 SURN C\n";
    expect(diagnosticCodes(fixed(text))).toEqual([]);
    expect(fixed(text)).toContain("1 NAME A /B/\n2 GIVN B\n2 SURN C\n");
  });

  it("drops the level fixes but keeps the trailer when they never settle", () => {
    const text = "0 HEAD\n1 GEDC\n2 VERS 7.0\n0 @I1@ INDI\n2 NAME A /B/\n";
    const level = {
      code: "invalid-level",
      data: { expectedLevel: 1 },
      range: {
        start: { line: 4, character: 0 },
        end: { line: 4, character: 1 },
      },
    };
    const result = getFixAll(
      {
        text,
        version: 1,
        diagnostics: [
          { ...level, message: "", severity: "error" },
          {
            code: "missing-required",
            message: "",
            severity: "error",
            data: { missingTag: "TRLR" },
            range: level.range,
          },
        ] as Diagnostic[],
        revalidate: () => [level],
      },
      1,
    ) as CodeAction[];
    expect(result[0].edit!.edits.map((edit) => edit.newText)).toEqual([
      "0 TRLR\n",
    ]);
  });

  it("offers nothing for a document with no safe fix", () => {
    const text =
      "0 HEAD\n1 GEDC\n2 VERS 7.0\n0 @F1@ FAM\n1 HUSB @I9@\n0 TRLR\n";
    expect(diagnosticCodes(text)).toContain("unresolved-xref");
    expect(fixAllOf(text)).toEqual([]);
  });

  it("offers nothing for a valid document", () => {
    expect(fixAllOf("0 HEAD\n1 GEDC\n2 VERS 7.0\n0 TRLR\n")).toEqual([]);
  });

  it("refuses a stale version", () => {
    const service = new GedcomLanguageService("", 4);
    expect(service.getFixAll(3)).toMatchObject({
      ok: false,
      code: "stale-document",
    });
  });

  it("is idempotent", () => {
    const text = "0 @I1@ INDI\n2 NAME A /B/\n";
    expect(fixAllOf(fixed(text))).toEqual([]);
  });

  it("says whether a fixable problem lies in a range", () => {
    const service = new GedcomLanguageService(
      "0 HEAD\n1 GEDC\n2 VERS 7.0\n0 @I1@ INDI\n1 NAME A /B/\n",
      1,
    );
    const on = (line: number) => ({
      start: { line, character: 0 },
      end: { line, character: 1 },
    });
    expect(service.fixAllableAt(on(4))).toBe(true);
    expect(service.fixAllableAt(on(1))).toBe(false);
  });

  it("finds a missing header from a request on its first line", () => {
    const service = new GedcomLanguageService("0 @I1@ INDI\n", 1);
    const first = {
      start: { line: 0, character: 3 },
      end: { line: 0, character: 3 },
    };
    expect(service.fixAllableAt(first)).toBe(true);
  });
});
