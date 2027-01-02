# @domorium/validator

[![npm](https://img.shields.io/npm/v/@domorium/validator)](https://www.npmjs.com/package/@domorium/validator)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](https://github.com/lavich/domorium/blob/main/LICENSE)

GEDCOM 5.5.1 and 7.0 parser and validator. Parses `.ged` files into an AST and validates structure, cardinality, and payload types against the official GEDCOM specification schemas.

Part of [Domorium](https://github.com/lavich/domorium) — GEDCOM editor tooling for
the browser, Obsidian, VS Code, and JetBrains IDEs.

## Install

```bash
npm install @domorium/validator
```

## Usage

```typescript
import { GedcomDocument } from "@domorium/validator";

const gedcomString = "0 HEAD\n1 GEDC\n2 VERS 7.0\n0 TRLR\n";

const document = new GedcomDocument().createDocument(gedcomString);
const errors = document.getErrors();
```

## Fragments

A fenced block in a note, an example in documentation, a selection: text that is
part of a document rather than one of its own.

```typescript
const block = new GedcomDocument().createDocument(text, {
  fragment: true,
  dialect: "7.0",
});
```

What goes quiet is what the boundary caused — the header and trailer, a pointer
leaving the text, an extension tag with no `HEAD.SCHMA` to declare it in.
Everything else is still read. `dialect` is needed because a fragment carries no
`HEAD.GEDC.VERS`.

## Diagnostics

`getErrors()` returns `GedcomError[]`:

```typescript
import type { GedcomError, Position, Range } from "@domorium/validator";

interface GedcomError {
  code: string;
  message: string;
  hint?: string;
  data?: {
    xref?: string;
    requiredRecordTag?: string;
    expectedLevel?: number;
    missingTag?: string;
    parentTag?: string;
    missingHeader?: boolean;
    day?: number;
    month?: string;
    monthLength?: number;
    year?: number;
    calendar?: string;
    meantTag?: string;
    tag?: string;
  };
  range: Range;
  level: "error" | "warning" | "info";
}
```

| Field     | Type                             | What it holds                                                                                                     |
| --------- | -------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `code`    | `string`, a `GedcomErrorCode`    | What kind of problem this is. Match on this.                                                                      |
| `message` | `string`                         | Written for a person to read, and rewritten when a clearer wording is found. Do not match on it.                  |
| `hint`    | `string?`                        | Declared for advice alongside the message. Nothing in this package sets it yet, so treat it as absent.            |
| `data`    | object?                          | The structured facts a quick fix or a message of your own is built from, where the diagnostic has any.            |
| `range`   | `Range`                          | Zero-based line and character, `end` exclusive, over the smallest text that is wrong — the payload, not the line. |
| `level`   | `"error" \| "warning" \| "info"` | How much it matters.                                                                                              |

`data` is what makes a fix offerable rather than merely reportable: an
unresolved pointer reports the xref that failed and the record tag it needed, so
a host can offer to create that record. A missing `TRLR` names the tag, and a
document with no `HEAD` at all says so, which a header with no version does not.

It also holds the facts the message names, so a host can say them in its own
words and its reader's language without parsing the English:

| Code              | `data`                                                                                                         |
| ----------------- | -------------------------------------------------------------------------------------------------------------- |
| `VAL014`          | `day`, `month`, `monthLength`: `31`, `"FEB"`, `28`                                                             |
| `VAL016`          | `year`, `calendar`: `0`, `"GREGORIAN"`                                                                         |
| `VAL002`          | `missingTag`, and `parentTag` except at the root: `"LANG"`, `"TRAN"`                                           |
| `VAL001`          | `meantTag`, only for a standard tag in the wrong case: `"NICK"`                                                |
| `VAL008`          | `tag`, the undeclared extension tag: `"_X"`                                                                    |
| `VAL018`          | `tag`, the structure that takes no value: `"MAP"`                                                              |
| `VAL019`          | `tag`, the record a 7.0 empty value would leave with nothing: `"SNOTE"`                                        |
| `VAL020`          | `tag`, `pathProblem` — `"absolute"`, `"parent-folder"` or `"unescaped-character"`: `"FILE"`, `"parent-folder"` |
| `VAL021`          | `tag`, the structure holding the form: `"FORM"`                                                                |
| `unresolved-xref` | `xref`, `requiredRecordTag`: `"@S9@"`, `"SOUR"`                                                                |

`checkPayload` keeps the same `data` on the problems it answers.

For this file, where `SEX` carries a value its schema does not permit and `FAMC`
points at a record that is not there:

```gedcom
0 HEAD
1 GEDC
2 VERS 7.0
0 @I1@ INDI
1 NAME Lisa /Simpson/
1 SEX Q
1 FAMC @F9@
0 TRLR
```

`getErrors()` answers:

```json
[
  {
    "code": "VAL005",
    "message": "Value for SEX should be in set [F, M, U, X]",
    "range": {
      "start": { "line": 5, "character": 6 },
      "end": { "line": 5, "character": 7 }
    },
    "level": "error"
  },
  {
    "code": "unresolved-xref",
    "message": "No FAM record carries @F9@",
    "data": { "xref": "@F9@", "requiredRecordTag": "FAM" },
    "range": {
      "start": { "line": 6, "character": 7 },
      "end": { "line": 6, "character": 11 }
    },
    "level": "error"
  }
]
```

Match on `code` rather than on `message`; messages are written for people and
change. `GedcomErrorCode` is exported for this:

```typescript
import { GedcomErrorCode } from "@domorium/validator";

const unresolved = errors.filter(
  (error) => error.code === GedcomErrorCode.UnresolvedXref,
);
```

| Code              | Member                  | Reported when                                                                                                  |
| ----------------- | ----------------------- | -------------------------------------------------------------------------------------------------------------- |
| `VAL001`          | `UnknownTag`            | a tag the schema does not define in this position                                                              |
| `VAL002`          | `MissingTag`            | a structure the schema requires is absent                                                                      |
| `VAL003`          | `MissingValue`          | the payload is absent where one is required                                                                    |
| `VAL004`          | `IncorrectValue`        | the payload does not match its data type                                                                       |
| `VAL005`          | `ShouldBeSetValue`      | the payload is not one of the permitted values                                                                 |
| `VAL006`          | `MissingRef`            | a pointer payload that is not written as a pointer                                                             |
| `VAL007`          | `ManyOccurrences`       | more occurrences than the cardinality allows                                                                   |
| `VAL008`          | `UndocumentedTag`       | a GEDCOM 7 extension tag with no `HEAD`.`SCHMA` declaration                                                    |
| `VAL009`          | `DuplicateDeclaration`  | a tag declared more than once in `HEAD`.`SCHMA`                                                                |
| `VAL010`          | `EmptyEvent`            | an event with neither a payload nor substructures                                                              |
| `VAL011`          | `UnsupportedVersion`    | the version is one no schema in this package describes                                                         |
| `VAL012`          | `UndeterminedVersion`   | no version could be read from `HEAD`.`GEDC`.`VERS`                                                             |
| `VAL013`          | `SubstitutedVersion`    | a version checked against a different version's schema                                                         |
| `VAL014`          | `ImpossibleDay`         | a date naming a day its calendar does not have, such as `31 FEB`                                               |
| `VAL015`          | `PersonalAncestralFile` | a header naming `SYST` before `GEDC`, so the file is a Personal Ancestral File                                 |
| `VAL016`          | `ImpossibleYear`        | a Gregorian or Julian date naming year 0, which neither calendar numbers                                       |
| `VAL017`          | `SpansLines`            | a line break in a value about to be written whose datatype keeps to one line                                   |
| `VAL018`          | `ValueNotAllowed`       | a value about to be written for a structure the standard gives no value                                        |
| `VAL019`          | `EmptyStructure`        | an empty value about to be written that would leave a 7.0 record with nothing                                  |
| `VAL020`          | `FileTargetUnsupported` | a 7.0 local file path about to be written that names no file beside the document                               |
| `VAL021`          | `ToleratedForm`         | a warning: a 5.5.1 multimedia `FORM` outside the standard's list that is a known file extension, such as `png` |
| `VAL022`          | `LevelTooDeep`          | a level above `MAX_LEVEL` (99), the depth `getNodes()` is bounded to                                           |
| `unresolved-xref` | `UnresolvedXref`        | an xref naming no record of the required type                                                                  |
| `invalid-level`   | `InvalidLevel`          | a level that cannot follow the line above it                                                                   |
| `LEXER`           | `Lexer`                 | part of a line, before its tag or after its xref, that cannot be read                                          |
| `PARSER`          | `Parser`                | a line carries no level                                                                                        |

## Reading the tree

`getNodes()` returns the records — the level-0 nodes — each holding its
substructures in `children`. A node carries its line's tokens in a `tokens` map
keyed by `TokenNames`, and which key holds the text is the thing to get right:

| Token        | Written as         | Holds                                                         |
| ------------ | ------------------ | ------------------------------------------------------------- |
| `LEVEL`      | `1`                | The level, as it was written.                                 |
| `POINTER`    | `0 @I1@ INDI`      | The xref a record declares for itself.                        |
| `TAG`        | `1 NAME`           | The tag.                                                      |
| `XREF`       | `1 FAMC @F1@`      | An xref a line points at.                                     |
| `VALUE`      | `1 NAME Lisa`      | A payload that is not a pointer.                              |
| `UNREADABLE` | `1 HUSB @I1@ junk` | What follows an xref, which nothing may; reported as `LEXER`. |

`POINTER` and `XREF` are the pair worth reading twice: a record's own xref is
never in `XREF`, and a pointer payload is never in `VALUE`.

Pulling every person's name out of a file:

```typescript
import { GedcomDocument, TokenNames } from "@domorium/validator";
import type { ASTNode } from "@domorium/validator";

const document = new GedcomDocument().createDocument(gedcomString);

const payload = (node: ASTNode, tag: string): string | undefined =>
  node.children.find((child) => child.tokens[TokenNames.TAG]?.value === tag)
    ?.tokens[TokenNames.VALUE]?.value;

for (const record of document.getNodes()) {
  if (record.tokens[TokenNames.TAG]?.value !== "INDI") continue;
  console.log({
    xref: record.tokens[TokenNames.POINTER]?.value,
    name: payload(record, "NAME"),
    line: record.range.start.line,
  });
}
```

```text
{ xref: '@I1@', name: 'Lisa /Simpson/', line: 3 }
```

`range` on a node or a token is computed from the offsets on every access, not
stored: a large file has millions of tokens and a stored range costs three
objects apiece. Read it freely at the edges, and use `startOffset` and
`endOffset` inside a loop over the whole document.

## What a document answers

Every method reads the document last given to `createDocument`, which returns
the same instance so the two can be chained.

| Method                                         | Answers                                                                                                                                                                                                                                                                                                                                                                                                 |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `createDocument(text, options?)`               | Parses and validates, and returns the document itself.                                                                                                                                                                                                                                                                                                                                                  |
| `getErrors()`                                  | Every diagnostic, in the order found.                                                                                                                                                                                                                                                                                                                                                                   |
| `getNodes()`                                   | The records, each with its substructures.                                                                                                                                                                                                                                                                                                                                                               |
| `getVersion()`                                 | The version read from `HEAD`.`GEDC`.`VERS`, as written.                                                                                                                                                                                                                                                                                                                                                 |
| `getDialect()`                                 | Which rules were applied: `"5.5.1"` or `"7.0"`.                                                                                                                                                                                                                                                                                                                                                         |
| `getVersionResolution()`                       | How that was decided — `supported`, `substituted`, `unsupported`, `undetermined` (with `missingHeader` set when there is no `HEAD` at all), or `paf` for a file whose header names a writing program before its version.                                                                                                                                                                                |
| `getLabel(node)`                               | The specification's name for a structure, for a UI to show instead of the tag: `HEAD` answers `Header`.                                                                                                                                                                                                                                                                                                 |
| `getPointerTargetTag(node)`                    | The record tag a pointer line must name: `FAMC` answers `FAM`.                                                                                                                                                                                                                                                                                                                                          |
| `getValidatedDialect()`                        | The dialect the text was checked against, a fragment given one by its options included — `getDialect()` answers nothing for that fragment.                                                                                                                                                                                                                                                              |
| `getStructureShape(node, tag?)`                | What the dialect allows at a node, or beneath it under `tag` before it is in the text: its fields with their minimum, maximum, payload kind, whether a value may span lines and whether that is its ordinary case, and whether its own payload is required. An enumeration that takes a known file extension with a warning says `tolerates: "file-extension"`. Nothing for a document with no dialect. |
| `getStructureShapeAtPath(path)`                | The same by a path of tags from a record, `["INDI", "NAME", "TRAN"]`, with no node at all.                                                                                                                                                                                                                                                                                                              |
| `checkPayload(parent, tag, value, replacing?)` | The rules a single value breaks — an unknown tag, one more occurrence than allowed, a value outside an enumeration, a datatype failure, a 7.0 file path that names no file beside the document — answered without parsing anything.                                                                                                                                                                     |
| `isRecordDeclaration(node)`                    | Whether the node declares a record other lines can point at.                                                                                                                                                                                                                                                                                                                                            |
| `getCompletions(position, lineText)`           | What may be written at a position — `{ label, kind: "tag" \| "enum" \| "pointer", detail? }`.                                                                                                                                                                                                                                                                                                           |
| `readDate(payload)`                            | What a date payload says, read in the document's dialect — or `null` where the diagnostics would reject it as a date value. A document checked against no dialect reads by 5.5.1, then 7.0. See `GedcomDateValue`.                                                                                                                                                                                      |

`escapePayload(value, dialect, kind)` and `unescapePayload(...)` write and read the at sign of a text payload as
the dialect does — every one in 5.5.1, the first of each line in 7.0 — and leave a pointer, a date and the
other kinds as given.

`filePathProblem(path)` answers why a GEDCOM 7 local file reference — a value with no URI scheme; a caller sets URLs aside first — names no file beside the document —
`"absolute"`, `"parent-folder"` or `"unescaped-character"` — or nothing, and `KNOWN_FILE_EXTENSIONS` holds the
extensions a 5.5.1 `FORM` may name with a warning rather than an error.

## Scripts

| Command             | Description                                              |
| ------------------- | -------------------------------------------------------- |
| `npm run build`     | Build library (CJS + ESM + types)                        |
| `npm run watch`     | Build in watch mode                                      |
| `npm test`          | Run tests                                                |
| `npm run typecheck` | Type-check without emitting                              |
| `npm run generate`  | Regenerate `g7validation.json` from upstream GEDCOM spec |
