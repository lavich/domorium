# Changelog

All notable changes to `@domorium/language-service` are documented here.

## Unreleased

- **A level indent hint is no wider than level 99.** A huge level threw
  `Invalid string length`.
- **A line without a tag is a symbol named `?`.** An empty name made VS Code
  reject the whole symbol list.
- **A file nested past level 99 no longer overflows the stack**, and structure
  edits on it are refused with `VAL022`.
- **Quick fixes asked one diagnostic at a time no longer take quadratic time**,
  which froze a CodeMirror host on a file with thousands of problems.

## 2.4.1

- **Setting the value of a line whose xref is followed by text replaces the
  whole line**, that text included. It used to be refused, because the text
  was read as the line's tag.
- Asks for `@domorium/validator` ^2.4.0, which reads that text as such.

## 2.4.0

- **Quick fixes for a missing trailer and a missing header.** _Add trailer_
  writes `0 TRLR` at the end of the text in the document's own line terminator;
  _Add a GEDCOM 7.0 header_ writes `0 HEAD`, `1 GEDC`, `2 VERS 7.0` before the
  first record. No 5.5.1 header is offered: its submitter and character set are
  the author's to give (#502).
- **_Fix all safe problems_ (`source.fixAll`).** One edit applies every fix
  that needs no choice: the missing header, the missing trailer and a wrong
  level. It is revalidated once, and level fixes that would leave or add a wrong
  level are dropped. `getFixAll` returns it, and `fixAllableAt` says whether a
  range holds a problem it fixes (#505).
- **Code actions read the document once per request**, not once per
  diagnostic: 6,000 dangling pointers in a 60,000-line file took 21.6 s and take
  about 0.1 s (#504).
- **The structures of a record can be described and edited.**
  `describeStructure` and `describeSchemaPath` give the fields a structure may
  hold, with requiredness, cardinality, payload kind, pointer candidates and the
  occurrences held; `validateValue` checks a value without building an edit;
  `addStructure`, `setValue` and `removeStructure` return an edit or an
  `EditRefusal` whose code names the rule. Level, line terminator, `CONT`,
  `CONC` and `@@` are written by dialect, and a `NAME` payload is kept in step
  with its `GIVN` and `SURN`. No editor host in this repository calls them yet
  (#521, #524).
- **`setValue` writes the value of a record's opening line** where the standard
  gives the record one — a shared note, a 5.5.1 note record, an extension
  record — and refuses a value where it gives none (`value-not-allowed`) (#527).
- **A structure can be moved among its siblings.** `describeMove` lists the
  places it may go and `moveStructure` moves it with every line beneath it. A
  move after which the document would read differently — a `SYST` before
  `GEDC`, a second `VERS` first — is refused with `reading-changed` (#523).
- **A GEDCOM 7 `FILE` path the dialect cannot carry is refused on edit** with
  `file-target-unsupported` (#531).
- **A refusal and a diagnostic carry their facts in `data`**, declared as
  `DiagnosticData`, for a message in the reader's language (#525).
- Requires `@domorium/validator` 2.3.0 or newer.

## 2.3.1

- **`readDate` reads a month or a calendar written as a `SCHMA` alias as the
  one it stands for when it judges the day.** In a GEDCOM 7 document declaring
  `_APRX` as `month-APR` and `_JUL` as `cal-JULIAN`, `31 _APRX 2000` answers
  `null` rather than 31 April, and `_JUL 29 FEB 1900` answers a Julian date
  rather than `null`, as the diagnostics now say. Requires
  `@domorium/validator` 2.2.1 or newer (#448).

## 2.3.0

- **Every completion item says what text it replaces.** `CompletionItem` gains
  `textEdit` — `newText`, `insert` and `replace`, the shape of LSP's
  `InsertReplaceEdit` — so a host no longer guesses, and every guess split an
  xref at `@`: accepting `@I1@` after `1 HUSB @I` wrote `@@I1@` in VS Code. A
  5.5.1 calendar escape is one token, `@#DFRENCH R@` and its space included
  (#468). Code that builds `CompletionItem` values itself needs the field.
- **`resolveFileTarget`, `relativeFilePath` and `drawnCrop`** — the arithmetic
  every host wrote for itself, and two of them wrote against the format: a
  GEDCOM 7 `FILE photos/my%20photo.jpg` was looked for by that name, and a `\`
  split a GEDCOM 7 name the format says it is part of. `resolveFileTarget` reads
  a relative payload by the dialect's rules, `relativeFilePath` spells a path
  back from the document's folder, and `drawnCrop` clamps a `CROP` to the loaded
  image (#380). `GedcomDialect` is exported as a type, so a caller can name it.
- **`moveFileLinks(from, to)` refuses a move it cannot write.** Moving a
  photograph above the folder of a GEDCOM 7 document gave `retargetFileLinks`
  the target `../photos/marie.jpg`, which it wrote although this package does
  not read a payload with a `..` segment as a link. The new method answers
  `WorkspaceEditResult | EditRefusal`, as `rename()` does, and refuses with the
  new code `unwritable-file-target` wherever the payload it would write would
  not read back as a link to the new place (#188).
- **`mentionsFile(text, path)` says whether a GEDCOM text may name a file**,
  without parsing it: whether a line ends in the file's name, as written or
  percent-escaped. A host warns with it about documents it has not opened (#260).
- `retargetFileLinks` is deprecated in favor of `moveFileLinks`, and answers as
  before.
- `EditRefusalCode` gains `unwritable-file-target`. Code that switches over it
  exhaustively needs a case for it.
- **`readDate` reads a date in a document checked against no dialect** — no
  version in the header, a Personal Ancestral File, or an unsupported version —
  by GEDCOM 5.5.1 and then GEDCOM 7, where it answered `null` for every date. A
  year 0 in the Gregorian or Julian calendar now reads as `null`, and is
  reported as `VAL016` (#453).

## 2.2.0

- **`readDate(payload)` reads a date the way the diagnostics do.** The parse
  behind "Value for DATE should be a valid date value" reached no consumer, so
  each re-read the payload of a `DATE` symbol on its own and could place
  `1401 BCE` in AD 1401 or a Hebrew year in the Gregorian calendar. The service
  now answers with a `GedcomDateValue` — modifier, the date or two ends of a
  range, each with its calendar and epoch — or `null` where the date is not
  valid (#378).
- **A `FORM` of `constructor` no longer answers with something that is not a
  media kind.** The tables `getMediaAt` consults to decide whether a file is an
  `image`, `audio`, `video`, a `document` or `unknown` were indexed by text the
  document supplies, and reached `Object.prototype` on the way, so a 5.5.1 file
  declaring `2 FORM constructor` — or naming a file whose extension is
  `constructor` or `__proto__` — was answered with an inherited member instead
  of one of the five kinds `MediaKind` names. The declared format and the
  extension are now both read from a table with no prototype, so an unrecognised
  format falls through to the extension as it always should have, and an
  unrecognised extension is `unknown` (#330).

## 2.1.0

- **`getMediaAt(position)` answers what media a line refers to.** A host that
  wants to show a photograph on hover had only `DocumentLink`, which carries a
  target and says nothing about whether it names an image or which part of one a
  reference points at. The new query answers for one position with the file as
  the document wrote it, how that text is to be read, what the format says the
  file is — `image`, `audio`, `video`, `document` or `unknown` — the caption the
  author gave it, and the rectangle a multimedia link asks for. Both dialects
  answer: GEDCOM 7 reads `FORM` as a media type and `CROP` from the link, and
  5.5.1 reads `FORM` from the closed list its specification permits, including
  the inline form with `FILE` beneath `OBJE`.
- **A rectangle is named only where it can be applied.** GEDCOM 7 puts `CROP` on
  the multimedia _link_, so one group photograph referenced by five people
  carries five different rectangles, and each position answers with its own. A
  rectangle with no extent, one written in 5.5.1 — whose specification describes
  none — and one on a link to a record carrying several files all yield the file
  without a rectangle, so a host shows the whole image rather than nothing.
  Clamping a rectangle to its image stays with whoever holds the file: the extent
  of an image is not knowable from the document.
- `MediaReference`, `MediaCrop` and `MediaKind` are exported. Nothing existing
  changed shape, and `getDocumentLinks` is untouched.

## 2.0.0 - 2026-08-20

Carries `@domorium/validator` 2.0.0, whose `GedcomDocument` this package
re-exports, so the members that version removes are gone from here too.

- **An unresolved pointer offers one replacement, or none, and creation comes
  first.** The quick fixes for an unresolved XREF were the first ten records of the
  required type in index order, related to the failing pointer only by their tag. In
  genealogy that is worse than offering nothing: clicking one attaches a person to a
  family of strangers, the document then validates clean, and nothing points at the
  mistake again. A replacement is now offered only where one candidate is nearer to
  the XREF the author wrote than every other and within two edits of it — `@F145@`
  for `@F1450@` — and nothing is offered where two are equally near. Browsing the
  file's records stays with completion inside `@…@`, which filters as the reader
  types.
- **An offered record is named.** `Replace with @F285@ — Gascoigne / Wardle`. A
  family carries no name of its own, so it is named by its spouses; a record with
  nothing to name it by is offered by its XREF alone. The document outline is
  unchanged.
- **Creating the record the author named is offered first**, and in GEDCOM 7
  `@VOID@` — the pointer the specification provides for a target deliberately left
  out — is offered last. GEDCOM 5.5.1 has no such value and is offered no such
  action.

## 1.5.1 - 2026-08-18

- **A line is read by every terminator 5.5.1 allows.** Splitting on `\r?\n` read a
  document written with CR as one line, so the line under a diagnostic, the line
  being completed, and the line holding `TRLR` were all wrong there. A created
  record is also written with the terminator the file already uses, rather than
  with LF into a file that has none.

## 1.5.0 - 2026-08-15

- **A token is typed by what it is.** A tag is `keyword`, an identifier is
  `variable`, and a payload is `string` — where a tag used to be `string`, an
  identifier `keyword`, and a payload nothing at all, so the text after a tag
  carried no token and no host could colour it. The level stays `comment` for want
  of a truer name: it is the line's structure rather than its content.
  `POINTER` keeps the `declaration` modifier, which is what tells a record's own
  identifier from a reference to it.
- The legend is what an editor's theme is written against, so this changes what a
  file looks like in every host: a tag takes the colour a theme holds for a
  keyword, an identifier the one it holds for a variable, and a payload the one
  for a string.

## 1.4.0 - 2026-08-14

- **A shared note is a record with an identifier, and `detail` now says so.** The
  one declaration that carries a payload on its own line — `0 @N1@ SNOTE text`,
  and `NOTE` in 5.5.1 — read that text as the symbol's `detail`, where every
  other record reads its `@N1@`. Anything looking a record up by what `detail`
  says never found a shared note. The text moves to `label`, beside the name of a
  person and the title of a source.

## 1.3.0 - 2026-08-12

- **A caret touching the end of a token now resolves it.** Placed immediately
  after the closing `@` of a pointer — where it lands after typing one, or after
  `End` — go to definition, find references, rename, hover and completion all
  declined in silence. A position names the boundary between two characters, and
  both edges of a token are on it; GEDCOM puts a space between tokens, so no
  boundary belongs to two.
- **Document symbols carry a label**: the name of a person, the title of a
  source, where the format gives a record one. `name` is still the tag. A host
  building a list of records no longer has to read a `NAME` payload itself.
- **`retargetFileLinks` answers with the edits that point a document at a file
  that moved.** A GEDCOM 7 `FILE` payload is a URI reference and a 5.5.1 one is a
  path, so the same rename is spelled differently in each; `decodeFileTarget` and
  `encodeFileTarget` are that rule alone, for a host resolving a link rather than
  rewriting one — reading a payload raw sent it looking for a file with a percent
  sign in its name.
- `getDocument()` returns the parsed document behind every answer, for a question
  this package does not answer.
- Requires `@domorium/validator` 1.6.0 or newer: a fragment is parsed with the
  option that release adds, and an older one ignores it in silence.

## 1.2.0 - 2026-08-10

- **File links follow the resolved version instead of a version test of their
  own.** Two consequences. `2 VERS  5.5.1`, with a second space after the tag,
  read as GEDCOM 7, so an absolute path — legal in 5.5.1 — stopped being a link;
  it is one again. And a version no schema describes was given GEDCOM 7 path
  rules, so a 4.0 file was told its version cannot be checked against any
  specification and offered file links in the same breath; it now gets none,
  `WWW` included, since that `WWW` means a web address is itself something only
  a specification says.
- The record-creation quick fix reads the same resolution. Nothing reaches it for
  an unsupported version today, because no unresolved reference is reported for
  one, but the fall-through was to the GEDCOM 7 record set.
- New on `GedcomLanguageService`: `getVersionResolution()`, so a host can report
  which version was detected and what was done about it. `VersionResolution` is
  re-exported.
- Requires `@domorium/validator` 1.5.0 or later.

## 1.1.0 - 2026-08-07

- `Hover.contents.kind` is now `"plaintext"` where it was `"markdown"`. This
  narrows a published type, which ordinarily calls for a major version; it is a
  minor here because the old value was never true. Two of the four hosts render
  hover text by assigning it to `textContent`, so markup arrived as literal
  asterisks on screen. Code that compares the field against `"markdown"` will no
  longer type-check — the comparison was already describing something the
  package did not do. Widening it back means answering for those two hosts first.
- Offer at most ten replacements for an unresolved xref. Every host flattens the
  choices into one flat action menu, so a document-sized list of them was a wall
  of UI; completion still offers every xref, filtered as you type.
- Give semantic tokens character offsets and derive line and character only when
  asked, so a caller that works in offsets — every editor adapter does — never
  pays for the conversion.
- Find the occurrence under the cursor by binary search rather than by scanning,
  and read a token's range once when colouring it.
- Requires `@domorium/validator` 1.2.0 or newer: semantic tokens read the
  `startOffset` that release adds.

## 1.0.0 - 2026-08-05

- First stable release. `GedcomLanguageService` and the protocol-shaped types in
  `src/types.ts` are now the package's committed public API: a breaking change to
  them requires a major version.
- No behavioral change from 0.2.0.

## 0.2.0 - 2026-08-03

- Move the package from `@gedcom/language-service` to
  `@domorium/language-service` as part of the Domorium rebrand.
- Replace the validator dependency with `@domorium/validator`.

## 0.1.2 - 2026-07-24

- Move the public package to the `@gedcom/language-service` organization scope.
- Replace the validator dependency with `@gedcom/validator`.

## 0.1.1 - 2026-07-23

- Add schema-aware XREF references and read/write document highlights.
- Add safe, versioned XREF rename with collision, duplicate, and stale-document protection.
- Add HTTP and GEDCOM-version-aware local file links.
- Add narrowly scoped quick fixes for unresolved references and invalid levels.
- Preserve token ranges and unrelated source text in all generated edits.

## 0.1.0 - 2026-07-21

- Initial public release.
- Provide diagnostics, completion, hover, definitions, folding, document symbols, semantic tokens, and indentation for GEDCOM editors.
- Expose editor-independent types without an LSP runtime dependency.
