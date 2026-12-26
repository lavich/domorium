import { describe, expect, it } from "vitest";
import { createLineIndex, offsetToPosition } from "./lineIndex";

describe("offsetToPosition", () => {
  it("maps offsets on the first line", () => {
    const index = createLineIndex("0 HEAD\n1 GEDC\n");

    expect(offsetToPosition(index, 0)).toEqual({ line: 0, character: 0 });
    expect(offsetToPosition(index, 2)).toEqual({ line: 0, character: 2 });
  });

  it("maps offsets on later lines", () => {
    const index = createLineIndex("0 HEAD\n1 GEDC\n2 VERS 7.0\n");

    expect(offsetToPosition(index, 7)).toEqual({ line: 1, character: 0 });
    expect(offsetToPosition(index, 9)).toEqual({ line: 1, character: 2 });
    expect(offsetToPosition(index, 14)).toEqual({ line: 2, character: 0 });
  });

  it("counts the carriage return of a CRLF ending as part of its line", () => {
    const index = createLineIndex("0 HEAD\r\n1 GEDC\r\n");

    expect(offsetToPosition(index, 6)).toEqual({ line: 0, character: 6 });
    expect(offsetToPosition(index, 8)).toEqual({ line: 1, character: 0 });
  });

  it("maps an offset past the last line start", () => {
    const index = createLineIndex("0 HEAD\n0 TRLR");

    expect(offsetToPosition(index, 12)).toEqual({ line: 1, character: 5 });
  });

  it("handles an empty document", () => {
    const index = createLineIndex("");

    expect(offsetToPosition(index, 0)).toEqual({ line: 0, character: 0 });
  });
});

// #251: only two of the four terminators were counted.
describe("line terminators", () => {
  const positionOf = (eol: string) => {
    const text = ["0 HEAD", "1 GEDC", "2 VERS 5.5.1"].join(eol);
    const index = createLineIndex(text);
    return offsetToPosition(index, text.indexOf("2 VERS"));
  };

  it.each([
    ["LF", "\n"],
    ["CR-LF", "\r\n"],
    ["CR", "\r"],
    ["LF-CR", "\n\r"],
  ])("puts the third line on line 2 with %s", (_name, eol) => {
    expect(positionOf(eol)).toEqual({ line: 2, character: 0 });
  });

  it("reads CR-LF as one terminator, not as an empty line between", () => {
    const index = createLineIndex("0 HEAD\r\n1 GEDC\r\n");
    expect(index.length).toBe(3);
  });
});
