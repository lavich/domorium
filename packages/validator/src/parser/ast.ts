import { createLineIndex, offsetToPosition, type LineIndex } from "./lineIndex";

export enum TokenNames {
  LEVEL = "LEVEL",
  POINTER = "POINTER",
  TAG = "TAG",
  XREF = "XREF",
  VALUE = "VALUE",
  /** What follows a line's xref, which nothing may. */
  UNREADABLE = "UNREADABLE",
}

interface Position {
  line: number;
  character: number;
}

export interface Range {
  start: Position;
  end: Position;
}

export interface ASTToken {
  name: TokenNames;
  /** Character offset of the first character. */
  startOffset: number;
  /** Character offset just past the last character. */
  endOffset: number;
  /** Derived from the offsets; see the note on ASTNode. */
  readonly range: Range;
  value: string;
}

export interface ASTNode {
  startOffset: number;
  endOffset: number;
  /**
   * Line and character are computed on access rather than stored. A large
   * document has millions of tokens, and a stored range costs three objects
   * apiece — that alone was most of the syntax tree's memory. Reading `range`
   * in a tight loop allocates; prefer the offsets there.
   */
  readonly range: Range;
  tokens: Partial<Record<TokenNames, ASTToken>>;
  parent?: ASTNode;
  children: ASTNode[];
  level: number;
}

class Token implements ASTToken {
  constructor(
    readonly name: TokenNames,
    readonly value: string,
    readonly startOffset: number,
    readonly endOffset: number,
    private readonly lines: LineIndex,
  ) {}

  get range(): Range {
    return {
      start: offsetToPosition(this.lines, this.startOffset),
      end: offsetToPosition(this.lines, this.endOffset),
    };
  }
}

class Node implements ASTNode {
  parent?: ASTNode;
  readonly children: ASTNode[] = [];

  constructor(
    readonly level: number,
    public startOffset: number,
    public endOffset: number,
    readonly tokens: Partial<Record<TokenNames, ASTToken>>,
    private readonly lines: LineIndex,
  ) {}

  get range(): Range {
    return {
      start: offsetToPosition(this.lines, this.startOffset),
      end: offsetToPosition(this.lines, this.endOffset),
    };
  }
}

/** Where a line stops being readable: at its xref, at its tag, or after its xref. */
export type StumbleReason = "pointer" | "tag" | "after-xref";

/** The rest of a line from where it stops being readable. */
export interface Unreadable {
  reason: StumbleReason;
  text: string;
  range: Range;
}

export interface AstResult {
  nodes: ASTNode[];
  pointers: Map<string, ASTNode[]>;
  xrefs: Map<string, ASTToken[]>;
  /** Lines that carry no level, which GEDCOM requires on every line. */
  malformed: ASTNode[];
  /**
   * Lines read only as far as something no part of a line can be. Before the
   * tag that leaves the line unknown, and it makes no node; after an xref the
   * line is kept.
   */
  unreadable: Unreadable[];
}

/**
 * Resolves a node's logical value by following CONT (new line) and CONC
 * (concatenation) continuation children in document order, per the GEDCOM
 * line-continuation rules.
 */
export function resolveValue(node: ASTNode): string {
  let value = node.tokens.VALUE?.value ?? "";
  for (const child of node.children) {
    const tag = child.tokens.TAG?.value;
    if (tag === "CONT") {
      value += "\n" + (child.tokens.VALUE?.value ?? "");
    } else if (tag === "CONC") {
      value += child.tokens.VALUE?.value ?? "";
    }
  }
  return value;
}

const TAB = 0x09;
const LF = 0x0a;
const CR = 0x0d;
const SPACE = 0x20;
const AT = 0x40;
const BYTE_ORDER_MARK = 0xfeff;

const isBlank = (code: number) => code === SPACE || code === TAB;
const isDigit = (code: number) => code >= 0x30 && code <= 0x39;
const isWord = (code: number) =>
  isDigit(code) ||
  (code >= 0x41 && code <= 0x5a) ||
  (code >= 0x61 && code <= 0x7a) ||
  code === 0x5f;

type LineTokens = Partial<Record<TokenNames, ASTToken>>;

interface ScannedLine {
  tokens: LineTokens;
  stumble?: { at: number; reason: StumbleReason };
}

class LineScanner {
  constructor(
    private readonly text: string,
    private readonly lines: LineIndex,
  ) {}

  /** A GEDCOM line is `level [@pointer@] TAG [value]`. */
  scan(start: number, end: number): ScannedLine {
    const tokens: LineTokens = {};
    const take = (name: TokenNames, from: number, to: number): number => {
      tokens[name] = new Token(
        name,
        this.text.slice(from, to),
        from,
        to,
        this.lines,
      );
      return to;
    };

    let at = this.skip(start, end, isBlank);
    const levelEnd = this.skip(at, end, isDigit);
    if (levelEnd > at) {
      at = this.skip(take(TokenNames.LEVEL, at, levelEnd), end, isBlank);
    }

    if (at < end && this.text.charCodeAt(at) === AT) {
      const pointerEnd = this.pointerEnd(at, end);
      if (pointerEnd < 0) {
        return { tokens: {}, stumble: { at, reason: "pointer" } };
      }
      at = this.skip(take(TokenNames.POINTER, at, pointerEnd), end, isBlank);
    }

    const tagEnd = this.skip(at, end, isWord);
    if (tagEnd === at) {
      return at === end
        ? { tokens }
        : { tokens: {}, stumble: { at, reason: "tag" } };
    }
    // No tag is all digits, so this is a second number where the tag belongs.
    if (this.skip(at, tagEnd, isDigit) === tagEnd) {
      return { tokens: {}, stumble: { at, reason: "tag" } };
    }
    at = take(TokenNames.TAG, at, tagEnd);

    // Exactly one blank delimits a tag from its value; the rest belong to the
    // value.
    if (at < end && isBlank(this.text.charCodeAt(at))) {
      at += 1;
    }
    if (at === end) {
      return { tokens };
    }

    // A text payload cannot begin with a lone `@`, so a payload that begins
    // with an xref is one, whatever follows it.
    const xrefEnd = this.pointerEnd(at, end);
    if (xrefEnd < 0) {
      take(TokenNames.VALUE, at, end);
      return { tokens };
    }
    const rest = this.skip(take(TokenNames.XREF, at, xrefEnd), end, isBlank);
    if (rest === end) {
      return { tokens };
    }
    take(TokenNames.UNREADABLE, rest, end);
    return { tokens, stumble: { at: rest, reason: "after-xref" } };
  }

  private skip(from: number, end: number, accepts: (code: number) => boolean) {
    let at = from;
    while (at < end && accepts(this.text.charCodeAt(at))) {
      at += 1;
    }
    return at;
  }

  private pointerEnd(from: number, end: number): number {
    if (this.text.charCodeAt(from) !== AT) {
      return -1;
    }
    const nameEnd = this.skip(from + 1, end, isWord);
    return nameEnd > from + 1 &&
      nameEnd < end &&
      this.text.charCodeAt(nameEnd) === AT
      ? nameEnd + 1
      : -1;
  }
}

/** The deepest level GEDCOM 5.5.1 can write; every tree walk recurses this far. */
export const MAX_LEVEL = 99;

/**
 * Builds the syntax tree a line at a time. Lines come from the line index, so
 * a line that has no level still becomes a node and is reported, instead of
 * ending the parse and taking the rest of the document with it.
 */
export function buildAst(text: string): AstResult {
  const lines = createLineIndex(text);
  const scanner = new LineScanner(text, lines);
  const nodes: ASTNode[] = [];
  const malformed: ASTNode[] = [];
  const unreadable: Unreadable[] = [];

  for (let line = 0; line < lines.length; line += 1) {
    // Skipped rather than stripped from the text, so that every offset after
    // it stays truthful. Elsewhere U+FEFF is an ordinary character.
    const start =
      line === 0 && text.charCodeAt(0) === BYTE_ORDER_MARK ? 1 : lines[line];
    let end = line + 1 < lines.length ? lines[line + 1] : text.length;
    while (end > start && isLineBreak(text.charCodeAt(end - 1))) {
      end -= 1;
    }

    const { tokens, stumble } = scanner.scan(start, end);
    if (stumble !== undefined) {
      unreadable.push({
        reason: stumble.reason,
        text: text.slice(stumble.at, end),
        range: {
          start: offsetToPosition(lines, stumble.at),
          end: offsetToPosition(lines, end),
        },
      });
    }

    const found = Object.values(tokens);
    if (found.length === 0) {
      continue;
    }
    const level = tokens.LEVEL?.value;
    const node = new Node(
      level !== undefined ? parseInt(level, 10) : 0,
      found[0].startOffset,
      found[found.length - 1].endOffset,
      tokens,
      lines,
    );
    nodes.push(node);
    if (level === undefined) {
      malformed.push(node);
    }
  }

  return { ...buildHierarchy(nodes), malformed, unreadable };
}

const isLineBreak = (code: number) => code === LF || code === CR;

function buildHierarchy(
  nodes: ASTNode[],
): Pick<AstResult, "nodes" | "pointers" | "xrefs"> {
  const stack: ASTNode[] = [];
  const result: ASTNode[] = [];
  const pointers = new Map<string, ASTNode[]>();
  const xrefs = new Map<string, ASTToken[]>();

  for (const node of nodes) {
    const pointer = node.tokens.POINTER?.value;
    if (pointer) {
      const existing = pointers.get(pointer);
      if (existing) {
        existing.push(node);
      } else {
        pointers.set(pointer, [node]);
      }
    }
    const xref = node.tokens.XREF;
    if (xref?.value) {
      const existing = xrefs.get(xref.value);
      if (existing) {
        existing.push(xref);
      } else {
        xrefs.set(xref.value, [xref]);
      }
    }

    while (stack.length > 0 && stack[stack.length - 1].level >= node.level) {
      stack.pop();
    }
    while (stack.length > MAX_LEVEL) {
      stack.pop();
    }

    if (stack.length === 0) {
      result.push(node);
    } else {
      const parent = stack[stack.length - 1];
      parent.children.push(node);
      node.parent = parent;

      let current: ASTNode | undefined = parent;
      while (current && node.endOffset > current.endOffset) {
        current.endOffset = node.endOffset;
        current = current.parent;
      }
    }

    stack.push(node);
  }

  return { nodes: result, pointers, xrefs };
}
