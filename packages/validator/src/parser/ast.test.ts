import { describe, expect, it } from "vitest";

import { buildAst, resolveValue } from "./ast";

describe("buildAst", () => {
  it("groups a line's tokens into one node", () => {
    const { nodes } = buildAst("0 @I1@ INDI\n1 NAME Ada /Lovelace/\n");

    expect(nodes).toHaveLength(1);
    expect(nodes[0].tokens.LEVEL?.value).toBe("0");
    expect(nodes[0].tokens.POINTER?.value).toBe("@I1@");
    expect(nodes[0].tokens.TAG?.value).toBe("INDI");
    expect(nodes[0].children[0].tokens.TAG?.value).toBe("NAME");
    expect(nodes[0].children[0].tokens.VALUE?.value).toBe("Ada /Lovelace/");
  });

  // The CST parser stopped at the first line it could not begin, reported
  // "Redundant input, expecting EOF" and dropped the rest of the file — so
  // one bad line in a genealogy export lost everything after it, and the
  // missing records were then reported as missing.
  it("reports a line with no level and keeps reading the rest", () => {
    const { nodes, malformed } = buildAst(
      ["0 HEAD", "INDI stray", "0 @I1@ INDI", "0 TRLR"].join("\n"),
    );

    expect(malformed).toHaveLength(1);
    expect(malformed[0].range.start.line).toBe(1);
    expect(
      nodes.map((node) => node.tokens.TAG?.value ?? node.tokens.LEVEL?.value),
    ).toEqual(["HEAD", "INDI", "INDI", "TRLR"]);
  });

  it("indexes pointers and xrefs", () => {
    const { pointers, xrefs } = buildAst(
      ["0 @I1@ INDI", "0 @F1@ FAM", "1 HUSB @I1@"].join("\n"),
    );

    expect([...pointers.keys()]).toEqual(["@I1@", "@F1@"]);
    expect(xrefs.get("@I1@")).toHaveLength(1);
  });

  // Continuation lines are ordinary lines, so grouping by line leaves them
  // alone — but a value that itself looks like the start of a line is the
  // case that would break a builder keyed on finding a level instead.
  it("keeps a continuation whose value looks like a GEDCOM line", () => {
    const { nodes } = buildAst(
      ["0 @I1@ INDI", "1 NOTE first", "2 CONT 0 HEAD", "2 CONC  and more"].join(
        "\n",
      ),
    );
    const note = nodes[0].children[0];

    expect(nodes).toHaveLength(1);
    expect(note.children.map((child) => child.tokens.TAG?.value)).toEqual([
      "CONT",
      "CONC",
    ]);
    expect(note.children[0].tokens.VALUE?.value).toBe("0 HEAD");
    expect(resolveValue(note)).toBe("first\n0 HEAD and more");
  });

  it("keeps a continuation that carries no value", () => {
    const { nodes } = buildAst(
      ["0 @I1@ INDI", "1 NOTE first", "2 CONT", "2 CONT last"].join("\n"),
    );

    expect(resolveValue(nodes[0].children[0])).toBe("first\n\nlast");
  });

  it("keeps the indentation of a continued note", () => {
    const { nodes } = buildAst(
      [
        "0 @I1@ INDI",
        "1 NOTE Recipe:",
        "2 CONT     take two eggs",
        "2 CONT     and stir",
      ].join("\n"),
    );

    expect(resolveValue(nodes[0].children[0])).toBe(
      "Recipe:\n    take two eggs\n    and stir",
    );
  });

  it("widens a record to cover its whole subtree", () => {
    const text = ["0 @I1@ INDI", "1 BIRT", "2 DATE 1 JAN 1900", "0 TRLR"].join(
      "\n",
    );
    const { nodes } = buildAst(text);

    expect(nodes[0].startOffset).toBe(0);
    expect(nodes[0].endOffset).toBe(text.indexOf("\n0 TRLR"));
  });
});

describe("reading a line", () => {
  const BOM = "\uFEFF";
  const tokensOf = (line: string) =>
    Object.values(buildAst(line).nodes[0].tokens).map((token) => [
      token.name,
      token.value,
      token.startOffset,
      token.endOffset,
    ]);

  it("reads a level and a tag", () => {
    expect(tokensOf("1 BIRT")).toEqual([
      ["LEVEL", "1", 0, 1],
      ["TAG", "BIRT", 2, 6],
    ]);
  });

  it("reads a pointer, a tag and a value of several words", () => {
    expect(tokensOf("0 @N1@ SNOTE Shared note")).toEqual([
      ["LEVEL", "0", 0, 1],
      ["POINTER", "@N1@", 2, 6],
      ["TAG", "SNOTE", 7, 12],
      ["VALUE", "Shared note", 13, 24],
    ]);
  });

  it("keeps every space past the one that delimits the value", () => {
    expect(tokensOf("1 NOTE     indented")).toContainEqual([
      "VALUE",
      "    indented",
      7,
      19,
    ]);
  });

  it("reads a value that is only spaces", () => {
    expect(tokensOf("2 CONT  ")).toContainEqual(["VALUE", " ", 7, 8]);
  });

  it("gives a tag no value when only the delimiter follows", () => {
    expect(tokensOf("2 CONT ")).toHaveLength(2);
  });

  it.each(["1 HUSB @I1@", "1 HUSB @I1@  "])("reads an xref in %j", (line) => {
    expect(tokensOf(line)).toContainEqual(["XREF", "@I1@", 7, 11]);
  });

  it("reads an xref and keeps the text after it as unreadable", () => {
    const { nodes, unreadable } = buildAst("1 HUSB @I1@ trailing text");

    expect(Object.values(nodes[0].tokens).map((token) => token.name)).toEqual([
      "LEVEL",
      "TAG",
      "XREF",
      "UNREADABLE",
    ]);
    expect(nodes[0].tokens.XREF?.value).toBe("@I1@");
    expect(nodes[0].tokens.UNREADABLE?.value).toBe("trailing text");
    expect(nodes[0].endOffset).toBe(25);
    expect(unreadable).toEqual([
      {
        reason: "after-xref",
        text: "trailing text",
        range: {
          start: { line: 0, character: 12 },
          end: { line: 0, character: 25 },
        },
      },
    ]);
  });

  it("reads what follows a tag without a delimiter as its value", () => {
    expect(tokensOf("1 TAG-x")).toContainEqual(["VALUE", "-x", 5, 7]);
  });

  // #252: matched as far as `N`, and the rest became a value.
  it("reads a tag in mixed case as the file wrote it", () => {
    expect(tokensOf("1 NoTe hello")).toContainEqual(["TAG", "NoTe", 2, 6]);
  });

  it.each(["1 2 NAME A /B/", "1 2"])(
    "reports a second number where the tag of %j belongs",
    (line) => {
      const { nodes, unreadable } = buildAst(line);

      expect(nodes).toEqual([]);
      expect(unreadable.map(({ reason, text }) => [reason, text])).toEqual([
        ["tag", line.slice(2)],
      ]);
    },
  );

  it("keeps a line separator inside a value, where it is an ordinary character", () => {
    expect(tokensOf("1 NOTE a\u2028b")).toContainEqual([
      "VALUE",
      "a\u2028b",
      7,
      10,
    ]);
  });

  it("does not turn a line without a level into one", () => {
    expect(tokensOf("hello world")).toEqual([
      ["TAG", "hello", 0, 5],
      ["VALUE", "world", 6, 11],
    ]);
  });

  it("reports an xref it cannot read and makes no node of the line", () => {
    const { nodes, unreadable } = buildAst("0 HEAD\n1 @BAD\n0 TRLR");

    expect(nodes.map((node) => node.tokens.TAG?.value)).toEqual([
      "HEAD",
      "TRLR",
    ]);
    expect(unreadable).toEqual([
      {
        reason: "pointer",
        text: "@BAD",
        range: {
          start: { line: 1, character: 2 },
          end: { line: 1, character: 6 },
        },
      },
    ]);
  });

  it("reports an unreadable line on its own line after LF-CR terminators", () => {
    const { unreadable } = buildAst("0 HEAD\n\r1 -x\n\r0 TRLR");

    expect(unreadable.map((stumble) => stumble.range.start)).toEqual([
      { line: 1, character: 2 },
    ]);
  });

  it.each([
    ["LF", "\n"],
    ["CR-LF", "\r\n"],
    ["CR", "\r"],
    ["LF-CR", "\n\r"],
  ])("places the tokens of a line after %s", (_name, eol) => {
    const text = ["0 HEAD", "1 NOTE some text"].join(eol);
    const note = buildAst(text).nodes[0].children[0];

    expect(note.tokens.VALUE?.range).toEqual({
      start: { line: 1, character: 7 },
      end: { line: 1, character: 16 },
    });
    expect(note.startOffset).toBe(6 + eol.length);
  });

  it.each([
    [
      "0 @I1@",
      [
        ["LEVEL", "0", 0, 1],
        ["POINTER", "@I1@", 2, 6],
      ],
    ],
    ["9", [["LEVEL", "9", 0, 1]]],
    [
      "  1 BIRT",
      [
        ["LEVEL", "1", 2, 3],
        ["TAG", "BIRT", 4, 8],
      ],
    ],
    [
      "1\tBIRT\tx",
      [
        ["LEVEL", "1", 0, 1],
        ["TAG", "BIRT", 2, 6],
        ["VALUE", "x", 7, 8],
      ],
    ],
  ])("reads %j", (line, tokens) => {
    expect(tokensOf(line)).toEqual(tokens);
  });

  it("makes no node of a blank line or an empty document", () => {
    expect(buildAst("").nodes).toEqual([]);
    expect(buildAst("0 HEAD\n  \t\n\n0 TRLR").nodes).toHaveLength(2);
  });

  it("reports a tag it cannot read and makes no node of the line", () => {
    const { nodes, unreadable } = buildAst("1 \u00c9VEN x");

    expect(nodes).toEqual([]);
    expect(unreadable.map((stumble) => stumble.text)).toEqual(["\u00c9VEN x"]);
  });

  it("keeps a record whose xref is followed by another", () => {
    const { nodes, pointers, unreadable } = buildAst("0 @F1@ FAM @I1@ @I2@");

    expect(pointers.has("@F1@")).toBe(true);
    expect(nodes[0].tokens.XREF?.value).toBe("@I1@");
    expect(unreadable.map((stumble) => stumble.text)).toEqual(["@I2@"]);
  });

  // Issue #95: the specification permits a byte order mark, and 19 of the 22
  // official test files carry one. The character is invisible in a diff, so it
  // is written as an escape here on purpose.
  describe("byte order mark", () => {
    it("skips one at the start of the document", () => {
      expect(tokensOf(`${BOM}0 HEAD`)).toEqual([
        ["LEVEL", "0", 1, 2],
        ["TAG", "HEAD", 3, 7],
      ]);
    });

    it("leaves every offset where it was", () => {
      const source = "0 HEAD\n1 GEDC\n2 VERS 7.0";
      const offsets = (text: string) => {
        const { nodes } = buildAst(text);
        return [
          nodes[0],
          ...nodes[0].children,
          ...nodes[0].children[0].children,
        ].map((node) => node.startOffset);
      };

      expect(offsets(BOM + source)).toEqual(
        offsets(source).map((offset) => offset + 1),
      );
    });

    it("still reports one at the start of a later line", () => {
      const { unreadable } = buildAst(`0 HEAD\n${BOM}0 TRLR`);

      expect(unreadable.map((stumble) => stumble.range.start.line)).toEqual([
        1,
      ]);
    });

    it("keeps one inside a payload, where it is an ordinary character", () => {
      expect(tokensOf(`1 NAME A${BOM}B`)).toContainEqual([
        "VALUE",
        `A${BOM}B`,
        7,
        10,
      ]);
    });
  });
});
