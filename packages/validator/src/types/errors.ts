import type { FilePathProblem } from "../payload/filePath";
import { Range } from "./position";

/**
 * Every code this package emits. A consumer filters, suppresses or offers a
 * fix by code, so each kind of problem needs one of its own.
 */
export enum GedcomErrorCode {
  /** A tag the schema does not define in this position. */
  UnknownTag = "VAL001",
  /** A structure the schema requires is absent. */
  MissingTag = "VAL002",
  /** The payload is absent where one is required. */
  MissingValue = "VAL003",
  /** The payload is present and does not match its data type. */
  IncorrectValue = "VAL004",
  /** The payload is not one of the values the schema permits here. */
  ShouldBeSetValue = "VAL005",
  /** A pointer payload that is not written as a pointer. */
  MissingRef = "VAL006",
  /** More occurrences than the cardinality allows. */
  ManyOccurrences = "VAL007",
  /** A GEDCOM 7 extension tag used without a HEAD.SCHMA declaration. */
  UndocumentedTag = "VAL008",
  /** A tag declared more than once in HEAD.SCHMA. */
  DuplicateDeclaration = "VAL009",
  /** An event with neither a payload nor substructures asserts nothing. */
  EmptyEvent = "VAL010",
  /** The version is one no schema in this package describes. */
  UnsupportedVersion = "VAL011",
  /** No version could be read from HEAD.GEDC.VERS. */
  UndeterminedVersion = "VAL012",
  /** A version checked against a different version's schema. */
  SubstitutedVersion = "VAL013",
  /** A date naming a day its calendar does not have, such as 31 FEB. */
  ImpossibleDay = "VAL014",
  /** A header naming HEAD.SYST before HEAD.GEDC: the file is PAF. */
  PersonalAncestralFile = "VAL015",
  /**
   * A Gregorian or Julian date naming year 0. The rule is GEDCOM 7's; 5.5.1 is
   * silent and held to it, as its calendars are the same ones.
   */
  ImpossibleYear = "VAL016",
  /**
   * A line break in a value whose datatype keeps to one line. Answered for a
   * value about to be written; a file that already has one is not reported.
   */
  SpansLines = "VAL017",
  /**
   * A value for a structure the standard gives no payload descriptor. Answered
   * for a value about to be written; a file that already has one is not reported.
   */
  ValueNotAllowed = "VAL018",
  /**
   * A GEDCOM 7 record an empty value would leave with neither a payload nor a
   * substructure, which 7.0 forbids of every structure. Answered for a value
   * about to be written only.
   */
  EmptyStructure = "VAL019",
  /**
   * A GEDCOM 7 local file path that names no file beside the document. Answered
   * for a value about to be written; a file that already has one is not reported.
   */
  FileTargetUnsupported = "VAL020",
  /** A 5.5.1 multimedia format outside the standard's list that is a known file extension. */
  ToleratedForm = "VAL021",
  /** A line nested deeper than a document is read. */
  LevelTooDeep = "VAL022",
  /** A pointer whose xref names no record of the required type. */
  UnresolvedXref = "unresolved-xref",
  /** A line whose level cannot follow the line above it. */
  InvalidLevel = "invalid-level",
  /** Part of a line, before its tag or after its xref, that cannot be read. */
  Lexer = "LEXER",
  /** A line that carries no level. */
  Parser = "PARSER",
}

export interface GedcomError {
  code: string;
  message: string;
  hint?: string;
  data?: {
    xref?: string;
    requiredRecordTag?: string;
    expectedLevel?: number;
    missingTag?: string;
    /** Absent where the missing structure belongs at the root. */
    parentTag?: string;
    /** The document has no `HEAD` record at all, as against one without a version. */
    missingHeader?: boolean;
    day?: number;
    month?: string;
    monthLength?: number;
    year?: number;
    calendar?: string;
    /** Set only where the tag is a standard one written in the wrong case. */
    meantTag?: string;
    tag?: string;
    pathProblem?: FilePathProblem;
  };
  range: Range;
  level: "error" | "warning" | "info";
}
