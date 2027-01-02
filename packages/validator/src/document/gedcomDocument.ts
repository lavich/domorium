import { GedcomError, GedcomErrorCode } from "../types/errors";
import { ASTNode } from "../parser";
import { buildAst, type Unreadable, MAX_LEVEL } from "../parser/ast";
import { GedcomValidator } from "../validator";
import { GedcomScheme, GedcomTag, GedcomType } from "../schemes/schema-types";
import { RuleNode } from "../validator/rule-node";
import { getGedcomVersion } from "../validator/getGedcomVersion";
import {
  resolveGedcomVersion,
  schemaForDialect,
  type GedcomDialect,
  type VersionResolution,
} from "../validator/versionRegistry";
import {
  collectExtensions,
  emptyExtensions,
  ExtensionContext,
  isExtensionTag,
} from "../validator/extensions";
import {
  getGedcomCompletions,
  type GedcomCompletion,
} from "../completion/completion";
import type { Position } from "../types/position";
import type { GedcomDateValue } from "../types/date";
import { readDateValueV7 } from "../validator/date-v7";
import { readDateValue551 } from "../validator/date-551";
import { impossibleDays, impossibleYears } from "../validator/calendarDays";
import { structureShape, typeAtPath } from "../validator/structureShape";
import { checkPayload } from "../validator/checkPayload";
import type { PayloadProblem, StructureShape } from "../types/structure";

export interface CreateDocumentOptions {
  /** Text that is part of a document rather than one of its own. */
  fragment?: boolean;
  /** A fragment carries no header, so the rules are named rather than read. */
  dialect?: GedcomDialect;
}

const INVISIBLE = /[\p{Cc}\p{Cf}\p{Z}]/gu;
const QUOTED_LENGTH = 40;

/** The first word of an unreadable span, with what cannot be seen spelled out. */
function quoted(span: string): string {
  const word = [.../^[^ \t]*/.exec(span)![0]];
  const shown =
    word.length > QUOTED_LENGTH
      ? `${word.slice(0, QUOTED_LENGTH).join("")}…`
      : word.join("");
  const visible = shown
    .replace(/["\\]/g, "\\$&")
    .replace(
      INVISIBLE,
      (character) =>
        `[U+${character.codePointAt(0)!.toString(16).toUpperCase().padStart(4, "0")}]`,
    );
  return `"${visible}"`;
}

function unreadableLine({ reason, text }: Unreadable): string {
  switch (reason) {
    case "pointer":
      return "An xref holds letters, digits and underscore between two @ marks, so this line cannot be read";
    case "tag":
      return `This line cannot be read from ${quoted(text)} onward`;
    case "after-xref":
      return `Nothing may follow an xref, so the line is not read from ${quoted(text)} onward`;
  }
}

/** Reported only because a fragment ends where it does. */
const BOUNDED_BY_FRAGMENT = new Set<string>([
  GedcomErrorCode.UnresolvedXref,
  GedcomErrorCode.UndocumentedTag,
]);

function possibleDate(
  scheme: GedcomScheme,
  text: string,
  read: GedcomDateValue | null,
  extensions: ExtensionContext = emptyExtensions(),
): GedcomDateValue | null {
  return read &&
    impossibleDays(scheme, text, extensions).length === 0 &&
    impossibleYears(read.dates).length === 0
    ? read
    : null;
}

export class GedcomDocument {
  private nodes: ASTNode[] = [];
  private pointers = new Map<string, ASTNode[]>();
  private errors: GedcomError[] = [];
  private scheme: GedcomScheme | undefined;
  private validatedAs: GedcomDialect | undefined;
  private resolution: VersionResolution | undefined;
  private requiresSchmaDeclaration = false;
  private extensions: ExtensionContext = emptyExtensions();

  private parseGedcom(input: string) {
    const result = buildAst(input);
    this.errors = [];
    result.unreadable.forEach((stumble) => {
      this.errors.push({
        code: GedcomErrorCode.Lexer,
        message: unreadableLine(stumble),
        range: stumble.range,
        level: "warning",
      });
    });
    result.malformed.forEach((node) => {
      this.errors.push({
        code: GedcomErrorCode.Parser,
        message: "Every GEDCOM line must begin with a level number",
        range: node.range,
        level: "warning",
      });
    });
    return result;
  }

  createDocument(
    text: string,
    options: CreateDocumentOptions = {},
  ): GedcomDocument {
    const { nodes, pointers } = this.parseGedcom(text);
    this.nodes = nodes;
    this.pointers = pointers;
    this.scheme = undefined;
    this.validatedAs = undefined;
    this.requiresSchmaDeclaration = false;
    this.extensions = emptyExtensions();
    this.validateLevels(this.errors, nodes);

    const resolution = resolveGedcomVersion(nodes);
    this.resolution = resolution;

    if (
      options.fragment &&
      options.dialect &&
      resolution.kind === "undetermined"
    ) {
      this.applyScheme(nodes, schemaForDialect(options.dialect), options);
      return this;
    }

    if (resolution.kind === "undetermined") {
      // The schema is kept so completions can help write the header that will
      // name the version; nothing is validated against it.
      this.scheme = resolution.scheme;
      this.requiresSchmaDeclaration = resolution.requiresSchmaDeclaration;
      this.errors.push({
        code: GedcomErrorCode.UndeterminedVersion,
        message:
          "No GEDCOM version in HEAD.GEDC.VERS, so the file cannot be checked against a specification",
        ...(resolution.missingHeader && !options.fragment
          ? { data: { missingHeader: true } }
          : {}),
        range: resolution.range,
        level: "error",
      });
      return this;
    }

    if (resolution.kind === "paf") {
      const named = resolution.system
        ? ` (\`1 SYST ${resolution.system}\`)`
        : "";
      this.errors.push({
        code: GedcomErrorCode.PersonalAncestralFile,
        message: `The header names a system before GEDC${named}, so this is a Personal Ancestral File and is not checked against a GEDCOM specification`,
        range: resolution.range,
        level: "warning",
      });
      return this;
    }

    if (resolution.kind === "unsupported") {
      this.errors.push({
        code: GedcomErrorCode.UnsupportedVersion,
        message: `GEDCOM ${resolution.version} is not supported, so the file cannot be checked against a specification`,
        range: resolution.range,
        level: "error",
      });
      return this;
    }

    if (resolution.kind === "substituted") {
      this.errors.push({
        code: GedcomErrorCode.SubstitutedVersion,
        message: `GEDCOM ${resolution.version} is checked against the ${resolution.dialect} schema; the two differ, so some diagnostics may not apply and others may be missing`,
        range: resolution.range,
        level: "warning",
      });
    }

    this.applyScheme(nodes, resolution, options);
    return this;
  }

  private applyScheme(
    nodes: ASTNode[],
    choice: {
      scheme: GedcomScheme;
      dialect: GedcomDialect;
      requiresSchmaDeclaration: boolean;
    },
    options: CreateDocumentOptions,
  ): void {
    this.scheme = choice.scheme;
    this.validatedAs = choice.dialect;
    this.requiresSchmaDeclaration = choice.requiresSchmaDeclaration;
    const { context, errors } = collectExtensions(
      nodes,
      this.requiresSchmaDeclaration,
      this.scheme,
    );
    this.extensions = context;
    for (const error of errors) {
      this.errors.push(error);
    }
    const validator = new GedcomValidator(
      this.pointers,
      context,
      options.fragment ?? false,
    );
    validator.collect(this.errors, this.nodes, GedcomType(""), this.scheme);
    if (options.fragment) {
      this.errors = this.errors.filter(
        (error) => !BOUNDED_BY_FRAGMENT.has(error.code),
      );
    }
  }

  private validateLevels(
    errors: GedcomError[],
    nodes: ASTNode[],
    expectedLevel = 0,
    depth = 0,
  ): void {
    for (const node of nodes) {
      const range = node.tokens.LEVEL?.range ?? {
        start: node.range.start,
        end: node.range.start,
      };
      if (node.level > MAX_LEVEL && depth === MAX_LEVEL) {
        errors.push({
          code: GedcomErrorCode.LevelTooDeep,
          message: `Level is above ${MAX_LEVEL}, the deepest this tooling reads`,
          range,
          level: "error",
        });
      } else if (node.level !== expectedLevel) {
        errors.push({
          code: GedcomErrorCode.InvalidLevel,
          message: `Level ${node.level} should be ${expectedLevel}`,
          data: { expectedLevel },
          range,
          level: "error",
        });
      }
      this.validateLevels(errors, node.children, node.level + 1, depth + 1);
    }
  }

  getLabel(node: ASTNode): string | undefined {
    const tag = node.tokens.TAG?.value;
    if (tag && isExtensionTag(tag)) {
      const uri = this.extensions.tags.get(GedcomTag(tag));
      return uri ? `Extension tag (${uri})` : "Extension tag";
    }
    if (!this.scheme) {
      return undefined;
    }
    const type = new RuleNode(this.scheme, this.pointers).getNodeType(node);
    return this.scheme.label[type]?.["en-US"];
  }

  getStructureShape(node: ASTNode, tag?: string): StructureShape | undefined {
    if (!this.scheme || !this.validatedAs) {
      return undefined;
    }
    const ruleNode = new RuleNode(this.scheme, this.pointers, this.extensions);
    let type: GedcomType | undefined = ruleNode.getNodeType(node);
    if (!type) {
      return undefined;
    }
    if (tag !== undefined) {
      type = this.scheme.substructure[type]?.[GedcomTag(tag)]?.type;
    }
    return type ? structureShape(this.scheme, ruleNode, type) : undefined;
  }

  getStructureShapeAtPath(path: readonly string[]): StructureShape | undefined {
    if (!this.scheme || !this.validatedAs) {
      return undefined;
    }
    const type = typeAtPath(this.scheme, path);
    return type
      ? structureShape(
          this.scheme,
          new RuleNode(this.scheme, this.pointers, this.extensions),
          type,
        )
      : undefined;
  }

  /** `replacing` is the occurrence a set overwrites; it does not count against the maximum. */
  checkPayload(
    parent: ASTNode | readonly string[],
    tag: string,
    value: string,
    replacing?: ASTNode,
  ): PayloadProblem[] | undefined {
    if (!this.scheme || !this.validatedAs) {
      return undefined;
    }
    const isNode = !Array.isArray(parent);
    const path = parent as readonly string[];
    const type = isNode
      ? new RuleNode(this.scheme, this.pointers, this.extensions).getNodeType(
          parent as ASTNode,
        ) || undefined
      : path.length === 0
        ? GedcomType("")
        : typeAtPath(this.scheme, path);
    if (type === undefined) {
      return undefined;
    }
    const occurrences = isNode
      ? (parent as ASTNode).children.filter(
          (child) => child.tokens.TAG?.value === tag && child !== replacing,
        ).length
      : 0;
    return checkPayload(
      this.scheme,
      this.pointers,
      this.extensions,
      type,
      tag,
      value,
      occurrences,
      replacing,
    );
  }

  getPointerTargetTag(node: ASTNode): string | undefined {
    if (!this.scheme) {
      return undefined;
    }
    const ruleNode = new RuleNode(this.scheme, this.pointers);
    const fieldType = ruleNode.getFieldType(ruleNode.getNodeType(node));
    return fieldType.type === "pointer" && fieldType.to
      ? this.scheme.tag[fieldType.to]
      : undefined;
  }

  isRecordDeclaration(node: ASTNode): boolean {
    if (
      !this.scheme ||
      node.level !== 0 ||
      node.parent ||
      !node.tokens.POINTER
    ) {
      return false;
    }
    const tag = node.tokens.TAG?.value;
    const type = tag
      ? this.scheme.substructure[GedcomType("")]?.[GedcomTag(tag)]?.type
      : undefined;
    return type?.includes("/record-") === true;
  }

  getVersion(): string | undefined {
    return getGedcomVersion(this.nodes);
  }

  getVersionResolution(): VersionResolution | undefined {
    return this.resolution;
  }

  /** The dialect the text was checked against, a fragment's own included. */
  getValidatedDialect(): GedcomDialect | undefined {
    return this.validatedAs;
  }

  getDialect(): GedcomDialect | undefined {
    return this.resolution && "dialect" in this.resolution
      ? this.resolution.dialect
      : undefined;
  }

  getCompletions(position: Position, lineText: string): GedcomCompletion[] {
    if (!this.scheme) {
      return [];
    }
    return getGedcomCompletions({
      nodes: this.nodes,
      pointers: this.pointers,
      scheme: this.scheme,
      extensions: this.extensions,
      isGedcom7: this.requiresSchmaDeclaration,
      position,
      lineText,
    });
  }

  /**
   * Null wherever the document's own diagnostics would not call the payload a
   * valid date value, and for one with nothing to read: an empty payload, or a
   * 5.5.1 date in a calendar the schema gives no months. A document checked
   * against no dialect reads by 5.5.1, then by 7.0 without its SCHMA, and is
   * null only where neither reads a possible date.
   */
  readDate(value: string): GedcomDateValue | null {
    const text = value.trim();
    if (this.scheme && this.validatedAs) {
      return possibleDate(
        this.scheme,
        text,
        this.validatedAs === "7.0"
          ? readDateValueV7(text, this.scheme, this.extensions)
          : readDateValue551(this.scheme, text),
        this.extensions.requireDeclaration
          ? this.extensions
          : emptyExtensions(),
      );
    }
    const g551 = schemaForDialect("5.5.1").scheme;
    const g7 = schemaForDialect("7.0").scheme;
    return (
      possibleDate(g551, text, readDateValue551(g551, text)) ??
      possibleDate(g7, text, readDateValueV7(text, g7))
    );
  }

  getErrors(): GedcomError[] {
    return this.errors;
  }

  getNodes(): ASTNode[] {
    return this.nodes;
  }
}
