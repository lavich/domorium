# @domorium/language-service

[![npm](https://img.shields.io/npm/v/@domorium/language-service)](https://www.npmjs.com/package/@domorium/language-service)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](https://github.com/lavich/domorium/blob/main/LICENSE)

Editor-independent GEDCOM language features built on `@domorium/validator`. It can power browser editors, IDE extensions, and note-taking plugins without depending on the Language Server Protocol runtime.

Part of [Domorium](https://github.com/lavich/domorium) — GEDCOM editor tooling for
the browser, Obsidian, VS Code, and JetBrains IDEs.

## Install

```bash
npm install @domorium/language-service
```

The package and `@domorium/validator` call no built-in past ES2023, so a host on Safari 16
or Chromium 110 and later needs no polyfill for them.

## Usage

```typescript
import { GedcomLanguageService } from "@domorium/language-service";

const gedcomText = "0 HEAD\n1 GEDC\n2 VERS 7.0\n0 TRLR\n";

const service = new GedcomLanguageService(gedcomText);
const diagnostics = service.getDiagnostics();
```

The service also provides completion, hover, definitions, folding ranges,
document symbols, semantic tokens, indentation hints, and the edits that follow
a file a document points at when it moves. `getDocument()` returns the parse behind all of it.

## The text a completion replaces

Every item from `getCompletionItems` carries a `textEdit` in the shape of LSP's
`InsertReplaceEdit`: `insert` runs from the start of the token under the cursor
to the cursor, `replace` to the token's end. A token is a 5.5.1 calendar escape,
whole, or otherwise a run of characters that are neither whitespace nor `,`. A
host that writes `newText` over one of them writes one xref, where splitting at
`@` would leave `@@I1@`.

```typescript
const service = new GedcomLanguageService(
  "0 HEAD\n1 GEDC\n2 VERS 7.0\n0 @I1@ INDI\n0 @F1@ FAM\n1 HUSB @I\n0 TRLR\n",
);
const [item] = service.getCompletionItems({ line: 5, character: 9 });
// item.textEdit.insert covers "@I"; writing "@I1@" there gives "1 HUSB @I1@".
```

## The quick fixes for a pointer that names nothing

`getCodeActions` answers what a reader can do about a diagnostic. For an XREF that
names no record, it offers in this order:

```typescript
const service = new GedcomLanguageService(
  "0 HEAD\n1 GEDC\n2 VERS 7.0\n0 @I1@ INDI\n1 NAME Ada\n0 @F1@ FAM\n1 WIFE @I9@\n0 TRLR\n",
);
const [unresolved] = service
  .getDiagnostics()
  .filter(({ code }) => code === "unresolved-xref");

service.getCodeActions(unresolved.range, [unresolved], 0);
// "Create INDI record @I9@ linked from @F1@"
//                                — the record the author named, with its FAMS @F1@, first
// "Replace with @I1@ — Ada"      — only where one candidate is plausibly meant
// "Point at nothing (@VOID@)"    — GEDCOM 7 only, last
```

A created record carries the other half of every pointer to it that the standard pairs: a
missing `FAM` gets a `CHIL` for each person whose `FAMC`, or whose event's `FAMC`, names it,
and a missing `INDI` gets a `FAMC` or a `FAMS` for each family that names it as a child or a
spouse. A `FAMS` does not say which spouse its person is, so one `FAMS` gives two creations,
`(husband)` then `(wife)`, and two give none.

A replacement appears only where one candidate is nearer to the XREF than every
other and within two edits of it. Where two are equally near, none is offered:
applying the wrong one attaches a record to an unrelated one and the document then
validates clean. Every record of the required type is reachable through completion
inside `@…@` instead, filtered as the reader types.

## The quick fixes for a missing header or trailer

A document with no `0 TRLR` is reported on its last GEDCOM line, and one with no `0 HEAD`
at all on its first. `getCodeActions` answers each with the text that is missing:

```typescript
const truncated = new GedcomLanguageService(
  "0 HEAD\n1 GEDC\n2 VERS 7.0\n0 @I1@ INDI\n",
);
const [lacksTrailer] = truncated
  .getDiagnostics()
  .filter(({ data }) => data?.missingTag === "TRLR");

truncated.getCodeActions(lacksTrailer.range, [lacksTrailer], 0);
// "Add trailer" — inserts `0 TRLR` at the end of the text
```

"Add a GEDCOM 7.0 header" is the only header offered: a 5.5.1 one needs a submitter
and a character set, which are the author's to choose. A header that exists but names
no version gets no action. On an empty document the header action is offered first
and the trailer action after it, which leaves a valid file.

## Fixing every safe problem at once

`getFixAll` answers with one `source.fixAll` action whose edit applies every fix that
needs no choice: the header, the trailer and a wrong level. It is computed for the whole
document and revalidated as a whole, so it costs about the same on four hundred problems as
on one.

```typescript
const rough = new GedcomLanguageService("0 @I1@ INDI\n2 NAME A /B/\n");

rough.getFixAll(0);
// "Fix all safe problems" — the header, `1` for the level, and the trailer in one edit
```

When a level fix makes the next line's level wrong, that line is fixed too and the result
revalidated, for up to eight rounds; level fixes that still do not settle are dropped as a set.
A pointer that names nothing is never part of it: replacing, creating or voiding it is a
choice. `fixAllableAt(range)` says whether the document has a problem the action would fix inside
that range, so a host can decide whether to offer it beside a quick fix.

## Describing and editing a structure

A form for the names of a person needs two things the standard and the dialect decide:
which fields a structure may hold, and where a line goes. `describeStructure` answers the
first for the line a position is on, and `addStructure`, `setValue` and `removeStructure`
write the second, each returning an edit or a refusal with a code.

```typescript
const service = new GedcomLanguageService(
  "0 HEAD\n1 GEDC\n2 VERS 7.0\n0 @I1@ INDI\n1 NAME Anna /Lee/\n2 GIVN Anna\n0 TRLR\n",
);

const name = service.describeStructure({ line: 4, character: 0 });
// name.fields: INDI.NAME.GIVN (held once), INDI.NAME.SURN (empty), INDI.NAME.TYPE (an enum) …

service.validateValue({ line: 4, character: 0 }, "TYPE", { value: "nonsense" });
// { ok: true, problems: [{ code: "value-not-in-enum", … }] } — no edit built, no parse

const result = service.addStructure(
  { line: 4, character: 0 },
  "SURN",
  { value: "Lee" },
  0,
);
// { ok: true, edit, warnings: [] } — a second GIVN of a 5.5.1 name would be
// { ok: false, code: "cardinality-exceeded", … }
```

While a line is nested too deep to be read (`VAL022`), every structure, record and
family edit is refused with `rule-violation`.

`validateValue` answers the same rules for one value without building the edit; pass
`{ replacing: true }` and the position of an occurrence to check the value a set would
write. A field also says whether its value may span lines (`lineBreaks`, by the standard)
and whether a line break is its ordinary case (`prose`: notes and shared notes, a citation's text, an address),
so a host knows where Enter starts a new line; a line break where `lineBreaks` is false is
refused with `value-spans-lines`. A custom line such as `1 _MILITARY Cavalry`, and any line
beneath it, is described with `extension: true` and no known fields. A field id is the path of its tags, `INDI.NAME.GIVN`, the same in 5.5.1 and 7.0, so a host
chooses its labels by id; the schema's own identifier comes beside it. `describeSchemaPath`
answers for a structure that is not in the text yet, such as `INDI.NAME.TRAN`. A pointer
field lists the records it may name, and says whether its pair on the other record exists:
`FAMC`, `FAMS`, `CHIL`, `HUSB` and `WIFE`, and the `FAMC` of an event, are written on one side
by no operation. Adding, setting or removing one, or removing a structure that holds one, is
refused with `reciprocal-pointer-unsupported`; `linkFamily` and `unlinkFamily`, below, write
and remove both sides.

An edit touches only the lines it writes. The service chooses the level, the place among
the siblings, the line terminator, `CONT` for a line break, `CONC` where 5.5.1 needs it, and
the escape of an at sign. An error the edit would add is a refusal, and so is a tag the
dialect does not define there, though the validator only warns; any other warning comes back in
`warnings`, and a host that wants it to block treats a non-empty list as one. A problem the
structure already had does not refuse an unrelated part.

`setValue` on a record's opening line writes the record's value where the standard gives it
one: a 7.0 shared note (`0 @N1@ SNOTE …`), a 5.5.1 note record, a record of the file's own
(`0 @P1@ _PLAN …`). The identifier and the tag stay, the old continuation lines are
replaced, and every other line beneath the record stays; `validateValue` with
`{ replacing: true }` checks that value too. A value for a structure the standard gives none,
a record such as `INDI` or `HEAD` or a substructure such as `MAP`, is refused with
`value-not-allowed`; emptying a 7.0 record that holds nothing else, or a 5.5.1 note, is
refused with `value-required`. A whole record is removed by `deleteRecord`, below, not by
`removeStructure`, and an extension tag that
`SCHMA` declares as a standard record is still treated as an extension.

A GEDCOM 7 `FILE`, and the `TRAN` beneath it, takes its value as GEDCOM spells it, a URI
reference: a local path that starts at `/`, `\` or a drive letter, climbs with `..`, or holds
an unescaped `\`, `?`, `#` or `:` names no file beside the document and is refused with
`file-target-unsupported`, with `{ tag, pathProblem }` in `data`. A host holding a plain path
relative to the document escapes it with `encodeFileTarget(path, dialect)` first — an absolute
one escaped would read as a name; a URL, and any 5.5.1 path, is written
as given. A 5.5.1 `FORM` outside the standard's list that is a known file extension, such as
`png` or `pdf`, is written with the warning `VAL021` beside it, and its description says
`tolerates: "file-extension"`; a misspelt one is refused with `value-not-in-enum`.

A refusal that comes from a diagnostic, and each problem `validateValue` answers, carries the
validator's code in `diagnosticCode` and the facts of the rule in `data`, so a host writes its
own message in its reader's language instead of showing the English `message`:

```typescript
service.setValue(dateLine, { value: "31 FEB 1900" }, version);
// { ok: false, code: "payload-datatype", diagnosticCode: "VAL014",
//   data: { day: 31, month: "FEB", monthLength: 28 }, message: "…" }
```

`data` is a `DiagnosticData`, the same type a `Diagnostic` carries: `{ year, calendar }` for an
impossible year, `{ missingTag, parentTag }` for a missing required field, `{ meantTag }` for a
tag written in the wrong case, `{ tag }` for an undeclared extension tag, a structure that takes
no value, an emptied record or a tolerated form, `{ tag, pathProblem }` for a file path the
dialect cannot carry, and `{ xref, requiredRecordTag }` for a pointer to nothing.

The order of lines carries meaning — the first `NAME` is the preferred one — so a form that
lets its reader drag a row asks `describeMove` where the row may land, and `moveStructure`
writes the drop. A structure moves among the siblings beneath the same parent, with every
line beneath it and its `CONT` / `CONC` lines, and no line is rewritten:

```typescript
const person = new GedcomLanguageService(
  "0 HEAD\n1 GEDC\n2 VERS 7.0\n0 @I1@ INDI\n1 NAME Anna /Lee/\n1 NAME Ann /Lee/\n0 TRLR\n",
);

person.describeMove({ line: 5, character: 0 });
// { ok: true, version: 0, range, subtreeRange, slots: [
//   { target: { before: { line: 4, character: 0 } }, changesOrder: true },
//   { target: { before: { line: 5, character: 0 } }, changesOrder: false },
//   { target: { end: true }, changesOrder: false } ] }

person.moveStructure(
  { line: 5, character: 0 },
  { before: { line: 4, character: 0 } },
  0,
);
// { ok: true, edit, warnings: [] } — the second name is now the first
```

A slot that keeps the order answers an empty edit. A target that is not a sibling is refused
with `not-a-sibling`; both calls refuse a line that holds no structure with `not-a-structure`,
a record with `record-edit-unsupported`, and a document checked against no dialect with
`no-dialect`. No order is refused for its own sake, but a move after which the document would
be read otherwise — another version, dialect or diagnostic, or an extension tag naming another
URI — is refused with `reading-changed`: inside `HEAD` the first `SYST`, `GEDC`, `VERS`, or
`TAG` declaring a tag in `SCHMA`, wins, and a line written at a wrong level changes parent when
its neighbours move. So a listed slot can still be refused that way.

Positions shift with every edit, so the order a caller keeps is: update the service with
the current text, describe, edit with the version the description gave, and describe
again. A live editor changes under an open form, so an edit made against text that has
moved is refused with `stale-document`; read the description again and retry.

## Creating, deleting and linking records

`createRecord` writes a record before the trailer and chooses its identifier: a prefix by tag
(`I`, `F`, `S`, `R`, `O`, `N` for `NOTE` and `SNOTE`, `U` for `SUBM`, `X` for any other) and
one more than the highest number of that prefix any record declares or any line points at.
`deleteRecord` removes a record and every line that points at it, and lists those lines in
document order in `removed`, each with the record that held it — its identifier, or its tag
where it has none, such as `HEAD`.
`linkFamily` and `unlinkFamily` write and remove both halves of a link between a person and a
family; the caller names the role, `CHIL`, `HUSB` or `WIFE`, and nothing is read from `SEX`.

```typescript
const tree = new GedcomLanguageService(
  "0 HEAD\n1 GEDC\n2 VERS 7.0\n0 @I1@ INDI\n0 @F1@ FAM\n0 TRLR\n",
);

tree.createRecord(
  "INDI",
  { children: [{ tag: "NAME", value: "Ada /Lee/" }] },
  0,
);
// { ok: true, xref: "@I2@", edit, warnings: [] } — "0 @I2@ INDI" and its NAME before "0 TRLR"

tree.linkFamily({ individual: "@I1@", family: "@F1@", role: "HUSB" }, 0);
// { ok: true, edit, warnings: [] } — "1 FAMS @F1@" in @I1@ and "1 HUSB @I1@" in @F1@

tree.deleteRecord("@F1@", 0);
// { ok: true, edit, warnings: [], removed: [] } — once linked, removed lists the FAMS of @I1@
```

Linking writes only the half that is missing, so it completes a one-sided link, and linking a
pair already linked answers an empty edit. Unlinking a child also removes the `FAMC` of the
person's events that names the family; unlinking one spouse role keeps the person's `FAMS`
while the family names them in the other. A created record's substructures may not hold a
paired pointer (`reciprocal-pointer-unsupported`): create, then link.

Each answers an edit or a refusal as the structure operations do, revalidates the result, and
refuses an error it would add: a `FAMC` an `SLGC` requires in 7.0, or the `SUBM` a 5.5.1
header requires, keeps the record it names. An identifier declared nowhere is refused with
`unresolved-declaration`, one declared twice with `duplicate-declaration`, a family given where
a person belongs or the reverse with `wrong-record-type`, a role that is not one with
`unknown-field`, and a second husband or wife with `cardinality-exceeded`. `createRecord`
refuses `HEAD`, `TRLR`, and a tag the dialect does not define at the top level and that is
not an extension tag, with `unknown-field`.

## The record a pointer names

`getRecordPreview` answers what an XREF points at, so a host can show it where
the reader points — a tooltip, a popover, an LSP hover.

```typescript
const family = new GedcomLanguageService(
  "0 HEAD\n1 GEDC\n2 VERS 7.0\n0 @I1@ INDI\n1 FAMS @F1@\n0 @F1@ FAM\n1 HUSB @I1@\n0 TRLR\n",
);

// Character 9 of line 4 is inside the `@F1@` of `1 FAMS @F1@`.
const preview = family.getRecordPreview(
  { line: 4, character: 9 },
  { maxLines: 24 },
);
// preview.range   — line 5 character 0 through line 6 character 11, the FAM record
// preview.pointer — line 4 characters 7 to 11, the pointer pointed at
// preview.truncated — false; the record fitted in the lines asked for
```

It answers `null` where the position is not on a pointer, where the pointer names
no record in this document, and where the record is declared on the line being
pointed at — there, showing it would tell the reader nothing.

Ranges rather than text: the caller already holds the document, and slicing it is
cheaper than a second copy of the same bytes. `maxLines` is what the host has room
for, and `truncated` says whether the record outran it.

## The date a payload names

`readDate` reads a date payload with the grammar the diagnostics apply, in the
document's own dialect, so a caller that wants a year need not parse the text
again.

```typescript
const service = new GedcomLanguageService("0 HEAD\n1 GEDC\n2 VERS 7.0\n0 TRLR");

const date = service.readDate("ABT HEBREW 5761");
// date?.modifier — "ABT"; also CAL, EST, BEF, AFT, BET, FROM, TO, and 5.5.1's INT
// date?.dates   — [{ calendar: "HEBREW", year: 5761 }]
// date?.text    — "ABT HEBREW 5761"

service.readDate("FROM JULIAN 1670 TO 1800")?.dates;
// [{ calendar: "JULIAN", year: 1670 }, { calendar: "GREGORIAN", year: 1800 }]

service.readDate("12 AUG 1401 BCE")?.dates;
// [{ calendar: "GREGORIAN", day: 12, month: "AUG", year: 1401, epoch: "BCE" }]
```

A year is counted in its own calendar and epoch, and is never converted. Each
end of a range or period names its own calendar, as both specifications bind a
calendar to the date after it. A 5.5.1 document answers with the GEDCOM 7
spelling of a calendar, `BCE` for every spelling of its epoch, the later year of
a dual year as `dualYear` — never before the common era, where the overlap a
dual year records does not fall — and the text of a phrase as `phrase`.

The payload is read as a date value, whichever field it came from. It answers
`null` wherever `getDiagnostics()` would reject it as one — `32 FEB 2020` and
year 0 in the Gregorian or Julian calendar among them — for an empty payload,
and for a 5.5.1 date in a calendar its schema gives no months. A field that
takes only an exact date or a period may still be rejected where `readDate`
reads its payload.

A document that is not checked against a specification — its header names no
version, an unsupported version, or a Personal Ancestral File — still has its
dates read. They are read by the GEDCOM 5.5.1 grammar and, where that reads
nothing, by the GEDCOM 7 one, and come back in the same shape whichever read
them. The GEDCOM 7 reading has no `SCHMA` to go by: it takes any extension tag
as a calendar, month or epoch, and resolves no alias. `null` there means neither
dialect reads a possible date; whether the document is checked is
`getVersionResolution()`'s to say.

```typescript
const untitled = new GedcomLanguageService("0 HEAD\n0 TRLR");

untitled.readDate("@#DJULIAN@ 12 FEB 1750/51")?.dates;
// [{ calendar: "JULIAN", day: 12, month: "FEB", year: 1750, dualYear: 1751 }]

untitled.readDate("FROM JULIAN 1670 TO 1800")?.dates;
// [{ calendar: "JULIAN", year: 1670 }, { calendar: "GREGORIAN", year: 1800 }]
```

## The media a line refers to

`getMediaAt` answers, for one position, the file that line refers to — the
payload as written, how to read it, what the format says the file is, the caption
the author gave it, and the rectangle a multimedia link asks for.

```typescript
const album = new GedcomLanguageService(
  [
    "0 HEAD",
    "1 GEDC",
    "2 VERS 7.0",
    "0 @I1@ INDI",
    "1 OBJE @O1@",
    "2 CROP",
    "3 TOP 10",
    "3 LEFT 20",
    "3 HEIGHT 100",
    "3 WIDTH 200",
    "0 @O1@ OBJE",
    "1 FILE media/family.jpg",
    "2 FORM image/jpeg",
    "2 TITL The Simpson family",
    "0 TRLR",
  ].join("\n"),
);

// Character 9 of line 4 is inside the `@O1@` of `1 OBJE @O1@`.
const media = album.getMediaAt({ line: 4, character: 9 });
// media.targetText — "media/family.jpg", as the document wrote it
// media.kind       — "file-relative"; also "http" and "file-absolute"
// media.mediaKind  — "image"; also "audio", "video", "document", "unknown"
// media.title      — "The Simpson family", the caption
// media.crop       — { top: 10, left: 20, height: 100, width: 200 }
// media.range      — line 11 characters 7 to 23, the file's own payload
```

GEDCOM 7 puts `CROP` on the multimedia _link_, so one group photograph
referenced by five people carries five different rectangles and each position
answers with its own. A rectangle is named only where it can be applied: one with
no extent, one written in GEDCOM 5.5.1 — whose specification describes none — and
one on a link to a record carrying several files all answer with the file and no
rectangle, so a host shows the whole image rather than nothing.

It answers `null` where the position names no media, where a pointer resolves to
no record or to a record that is not multimedia, and where a multimedia record
carries no file. `HEAD.FILE` names the transmission rather than media, so it
answers nothing there either.

The answer describes and does not fetch: reading the file, reaching the network,
and measuring the image stay with the caller. A rectangle is carried as written
even where it names an extent larger than its image, because the extent of an
image is not knowable from the document.

Three pure functions do the arithmetic every host would otherwise write again.
`resolveFileTarget` turns a relative payload into a path from the root the host
opened, by the dialect's rules: GEDCOM 7 percent-decodes and separates only at
`/`, 5.5.1 separates at `\` too. `relativeFilePath` spells a path back from the
document's folder, unescaped: the inverse in 5.5.1, and the form `moveFileLinks`
takes, which escapes it for GEDCOM 7. `drawnCrop` clamps a rectangle to the image once it is
loaded, or answers `null` for "draw the whole image".

```typescript
const dialect = album.getDocument().getDialect(); // "7.0"
if (media?.kind === "file-relative") {
  resolveFileTarget("family/tree.ged", media.targetText, dialect);
  // "family/media/family.jpg"; null for a payload that climbs above the root,
  // decodes to a separator, or names a folder
}
relativeFilePath("family/tree.ged", "shared/photo.jpg"); // "../shared/photo.jpg"
if (media?.crop) {
  drawnCrop(media.crop, 150, 400);
  // { top: 10, left: 20, height: 100, width: 130 }, clamped to the image's width
}
```

## Moving a file a document points at

`moveFileLinks(from, to)` answers, for a file that was moved or renamed, the edit
that points every `FILE` payload naming it at its new place — or a refusal where
the document's dialect cannot write that place. Both paths are plain, relative to
the document, and spelled the way a file system spells them.

```typescript
const tree = new GedcomLanguageService(
  "0 HEAD\n1 GEDC\n2 VERS 7.0\n0 @O1@ OBJE\n1 FILE media/marie.jpg\n0 TRLR",
);

tree.moveFileLinks("media/marie.jpg", "media/marie curie.jpg");
// { ok: true, edit: { version, edits: [{ range, newText: "media/marie%20curie.jpg" }] } }

tree.moveFileLinks("media/marie.jpg", "../photos/marie.jpg");
// { ok: false, code: "unwritable-file-target", message }

tree.moveFileLinks("media/marie.jpg", "media/marie.jpg");
// { ok: true, edit } — one edit per payload naming the file, each left as written
```

A move is written only where this package would read the result back as a link
to the new place. In GEDCOM 7 that refuses a path that leaves the document's
folder, one that starts at `/`, and an empty one. In 5.5.1 it refuses a path this
package reads as absolute or as an address — a drive, a leading `/`, anything
before a `:` — and one the line could not carry: a pointer such as `@x@`, a line
break or other control character, or spaces at either end, or a `\` in a name, which 5.5.1 reads as a separator. A
payload names the file when it reads as the same path, however it is spelled:
`photos//a.jpg`, `photos/./a.jpg` and, in 5.5.1, `x/../photos/a.jpg` all move with
`photos/a.jpg`. A document that does not name the file answers an empty edit, never a
refusal. A move to where the file already is changes nothing, which lets
a host count the payloads a refused move left behind.

A host that cannot open a document can still ask whether it may name a file:
`mentionsFile(text, path)` answers whether a line of the text ends in the file's
name, as written or percent-escaped. It is a search, not a parse, so it can count a
note that ends in the name, and it misses a path split across `CONC` lines.

`retargetFileLinks` is deprecated: it answers the same edit but writes a target
the dialect cannot carry instead of refusing it.
