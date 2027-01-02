# Changelog

All notable changes to the GEDCOM extension by Domorium are documented here.

## Unreleased

- **A damaged or hostile file no longer crashes a request.** Very deep nesting,
  huge level numbers, a line without a tag, odd words in a date and very many runs of
  backticks each used to fail the request or leave the file without diagnostics.
  Levels past 99 are now reported.

## 1.10.0

- **The extension is named Domorium** in the Marketplace and the Extensions
  view. Its ID, `domorium.gedcom`, is unchanged, so it updates in place.
- **A malformed line reads as what it says.** Text after an xref is one
  problem that covers that text, where it used to be taken for a second tag;
  `1 2 NAME` is reported as a line that cannot be read rather than as level 2.
  The problem quotes the word it stops at.
- **A line that cannot be read is reported on its own line** in a file ended
  with LF-CR, where each LF-CR used to count as two.

## 1.9.0

- **A missing trailer or header can be added from the light bulb.** _Add
  trailer_ writes `0 TRLR` at the end of the file; _Add a GEDCOM 7.0 header_
  writes `0 HEAD`, `1 GEDC`, `2 VERS 7.0` before the first record. The missing
  trailer is now marked on the last line rather than the first (#502).
- **_Fix all safe problems_.** One action applies every fix that needs no
  choice — the missing header, the missing trailer, a wrong level. It answers
  _Fix All_ and `"editor.codeActionsOnSave": { "source.fixAll": "explicit" }`
  (#505).
- **The light bulb answers quickly in a file with thousands of problems.** It
  read the whole file once per problem (#504).
- **A 5.5.1 `FORM` such as `png` or `pdf` is a warning, not an error.** The
  standard lists only `bmp gif jpg ole pcx tif wav`, but a known file extension
  is read as what it says; a misspelling is still an error (#531).
- **Hover labels follow the GEDCOM 7 specification**: `ADR1`–`ADR3` and the
  header's source `DATA` read `(deprecated) …`, and the Latter-day Saint
  ordinances are spelled as the specification spells them (#533).

## 1.8.1

- **Colour and indentation hints are built for what is on screen.** The
  language server built both for the whole file on every request — on a 25 MB
  file, 4.9 million tokens and 1.3 million hints, nearly a second for the tokens
  alone. It now builds them for the records in view and a screen either side,
  and again as you scroll. Above 20 MB, where VS Code does not run the grammar,
  lines scrolled into view are coloured a moment after they appear (#150).
- **A month or a calendar written as a `SCHMA` alias is read as the one it
  stands for when a day is judged.** With `_APRX` declared as `month-APR`,
  `31 _APRX 2000` passed; with `_JUL` declared as `cal-JULIAN`,
  `_JUL 29 FEB 1900` was marked although 1900 is a Julian leap year. The first
  is now marked, naming `31 APR`, and the second is not (#448).

## 1.8.0

- **A photograph renamed or moved in the Explorer is followed by the trees that
  name it.** Every open GEDCOM document that names the file by a relative path
  is rewritten as part of the rename, and undo in the Explorer reverts both. A
  GEDCOM 7 document cannot name a file above its own folder, so a move there
  leaves it unchanged and a warning names it. A GEDCOM file that is not open is
  not rewritten; a warning names it if a line ends in the file's name. Folder
  renames, renames outside the editor and absolute paths are not followed
  (#260).
- **Completing a pointer writes one xref.** Accepting `@I1@` after typing
  `1 HUSB @I` wrote `1 HUSB @@I1@`, and a 5.5.1 calendar such as `@#DJULIAN@`
  doubled its `@#` the same way. The server now says which text each suggestion
  replaces; in replace mode (Shift+Enter, or `editor.suggest.insertMode`) a
  suggestion accepted inside `@I1@` replaces all of it (#468).
- **An xref is one word.** VS Code split words at `@`, so double-clicking
  `@I1@` selected `I1` and word movement stopped at each at-sign. The extension
  now ships a language configuration whose word pattern takes `@I1@` whole, and
  defaults `editor.wordSeparators` for GEDCOM to VS Code's set without `@`. An
  at-sign therefore no longer ends a word anywhere: double-clicking
  `john@example.com` in a payload selects `john@example`, and `DJULIAN` in
  `@#DJULIAN@` selects with its closing `@`. A `[gedcom]` setting of your own
  restores the separator (#159).
- **Year 0 in the Gregorian or Julian calendar is reported**, in both GEDCOM 7
  and 5.5.1, under the new code `VAL016`. Neither calendar has one, and
  `1 JAN 0` and `0BC` passed without a word (#453).
- **A large file is read with less memory.** Each line left a frame on the
  lexer's stack until the whole file was read; it now holds at most two (#80).

## 1.7.2

- **The language client is version 11.** It fixes failures when the GEDCOM
  server starts or stops, races when its connection closes, and the cleanup
  when the server process exits before it connects. No protocol message
  changed.

## 1.7.1

- **A 5.5.1 date names its calendar where the specification puts it.** The escape
  sits inside `<DATE>`, which comes after the modifier, so `ABT @#DHEBREW@ TSH 5760`
  and a Julian `FROM`/`TO` range were reported as invalid dates, while
  `@#DJULIAN@ FROM 1 JAN 1700 TO 1 JAN 1710`, which the grammar does not admit,
  passed. Each date now carries its own calendar and is read in that calendar's
  months, so a range may cross calendars and neither half is read in the other's
  vocabulary.
- **An exact date is Gregorian, and says so.** `1 CHAN` / `2 DATE @#DHEBREW@ 1 TSH 5760`
  validated clean in a 5.5.1 file where the GEDCOM 7 rule for the same payload
  rejects it: `DATE_EXACT` has no slot for a calendar.
- **A day is measured against the calendar its own date names.**
  `FROM JULIAN 1 JAN 1700 TO 29 FEB 1900` reported nothing — the second date is
  Gregorian, 1900 is not a Gregorian leap year, and it was measured by the Julian
  rule, which has no exception for a century. A date now names its own calendar or
  is read as Gregorian.

## 1.7.0

- **A GEDCOM file is coloured the moment it opens.** Until now every colour came
  from the language server, so a file was grey until it connected. A syntax
  grammar now paints the level, the tag, the XREF and the value from the text
  alone, and the language server refines the same colours over the top. The two
  agree on what they paint, so nothing changes appearance when it connects, and
  nothing goes grey if it never does.
- **A `gedcom` code block in a Markdown file is coloured.** A language server
  cannot reach one: inside a `.md` file the document is Markdown, and VS Code
  routes no fenced block to another language's server. The grammar is injected
  into Markdown, so a GEDCOM sample in a README or a note is coloured as it would
  be in a `.ged` file. Tilde fences and fences indented under a list item too.
- **The grammar says nothing about whether GEDCOM is valid.** `1 SEX Male` is
  coloured as an ordinary value rather than marked as an error, and a line the
  grammar cannot read is left plain. What is valid is answered by the validator,
  against the version of the specification the file declares, and a second answer
  guessed from the text would contradict it a keystroke later.
- Colours will not match the ones github.com shows for the same file. GitHub
  renders GEDCOM through a different grammar, which colours tags by category and
  picks out dates and surnames — distinctions the language server cannot make, so
  reproducing them would mean a file that visibly recoloured as soon as it
  connected.

## 1.6.2

- **A GEDCOM file in a folder you have not trusted is read at last.** The manifest
  declared no workspace-trust support, so VS Code disabled the extension in
  Restricted Mode: no validation, no completion, no colour, and the reason visible
  only in the Extensions view. Nothing here runs anything from a workspace — the
  server is a web worker over the text of the file — so trust is now declared.
- **A GEDCOM file opened over github.dev or vscode.dev is read as far as it can be.**
  Virtual-workspace support is declared as limited, and the client attaches to the
  language rather than to the `file` scheme, so everything but a link to a file
  beside the GEDCOM works there. Such a link is withheld rather than broken.
- **The extension wakes for a folder that holds GEDCOM**, not only once a `.ged`
  file is open.
- **Semantic highlighting is on for GEDCOM whatever the theme asks**, which is the
  whole of the highlighting the extension ships.

## 1.6.1

- **A note written as text in a GEDCOM 5.5.1 file is no longer reported.**
  `1 NOTE plain text` was told to be a pointer to a `NOTE` record, and a source
  citation carrying its description — `1 SOUR Parish register` — was told the same,
  with `TEXT` beneath it called an unknown tag. Both are forms the specification
  provides, and files exported by MyHeritage, Ancestry and Gramps are full of them.

## 1.6.0

- **A file is coloured by what each part of a line is.** A tag is a keyword
  rather than a string, an XREF is an identifier rather than a keyword, and the
  value of a line — which carried no colour at all — is a string. Every theme
  colours these four on its own, so a `.ged` file will look different after the
  update.
- **An XREF is coloured where it used to be plain.** A theme with no rule of its
  own for an identifier falls back to a TextMate scope, and the one VS Code
  reaches for by default is the colour of ordinary text. The extension now names
  the scopes to fall back to instead, and the record an XREF declares is set
  apart from a reference to it.

## 1.5.0

- **A file whose version cannot be checked no longer looks clean.** `2 VERS 4.0`,
  a misspelled version and a file with no version line were all checked against
  GEDCOM 7 and reported nothing, because none of those rules applied to them.
  They now carry one error saying so, and the rest of the checking goes quiet
  rather than judging the file by the wrong specification. Levels, syntax and
  highlighting still work, and so do folding and navigation.
- **`2 VERS 5.5`, `5.5.5` and `5.5EL` are checked against the 5.5.1 rules with a
  warning** that says the two differ, so some marks may not apply and others may
  be missing. Those files previously collected the 5.5.1 marks with no
  explanation of where they came from.
- Completions and file links go quiet for a version with no rules, and a
  4.0 file is no longer offered GEDCOM 7 record creation.
- **Anything written under a structure that cannot hold it is now marked.** A
  line beneath `1 TITL`, or beneath the trailer in a 5.5.1 file, was accepted
  without comment.
- `2 VERS  5.5.1` written with two spaces was read as GEDCOM 7, so a 5.5.1 file
  was checked against the wrong rules and an absolute media path stopped being a
  clickable link. Both are fixed.
- `1 OBJE` with `FILE` and `TITL` written beneath it, the inline form of a 5.5.1
  media link, no longer reports `Unknown tag FILE`.

## 1.4.0

- An extension tag used as an enumeration value is no longer marked as an error.
  `2 PEDI _ENUMVAL` and `2 ROLE _CHILD` were underlined; the specification
  permits extending an enumeration this way. One that is never declared in
  `HEAD.SCHMA` is now a warning instead.
- A `HEAD.SCHMA` tag declared as an abbreviation for a standard URI is read as
  the structure it names. A record written under such an alias now satisfies a
  pointer to the standard tag, and a date in an aliased calendar is accepted.
- `1 EVEN` with a `TYPE` beneath it is no longer reported as missing a value in a
  GEDCOM 5.5.1 file.
- **A count that is not a number is now marked.** `1 NCHI abc` was accepted, and
  so were `3.7`, `12abc` and `Infinity`.
- An event with neither a value nor anything beneath it is a warning rather than
  an error, and says what is actually wrong: the line asserts nothing and other
  software may drop it.
- A source citation pointing at a record type the file does not contain no longer
  offers an empty list of candidates.
- Problems now carry a distinct code for each kind, so they can be filtered and
  suppressed separately in the Problems panel.

## 1.3.0

- Dates that name their calendar are no longer marked as errors. `JULIAN 1401`,
  `HEBREW 1 TSH 5761` and even `GREGORIAN 1 JAN 2000` were all underlined in a
  GEDCOM 7 file. Each calendar's own months and epochs now apply, so a Hebrew
  date with a Gregorian month is still caught.
- **Three older date forms are now marked in a 7.0 file**, so a file that was
  clean may not be: the `@#DGREGORIAN@` calendar escape, a slashed year such as
  `1 JAN 1857/58`, and phrases like `INT 1950 (around 1950)` or `(unknown)`.
  Version 7.0 removed all three — a date phrase belongs in a `PHRASE` line
  beneath the date. GEDCOM 5.5.1 files are unaffected.
- A structure whose payload the specification allows to be left out is no longer
  reported as missing a value. `1 EVEN` with only a `TYPE` beneath it was
  flagged, along with 60 other kinds of line, and so were `AGE` and `DATE` left
  empty with a `PHRASE` instead.
- A file that begins with a byte order mark no longer opens with a warning on
  its first line.
- The message for a source citation that carries text instead of a pointer now
  says what belongs there rather than naming the rule.

## 1.2.0

- Keep the spaces that belong to a value. A `NOTE` beginning with spaces kept
  losing them, and `CONC` continuations silently changed the text they rejoined.
- Stop the hint for a broken pointer from covering the editor. It listed every
  matching record in the file and offered a quick fix for each; it now names ten
  and says how many more there are, and completion still offers all of them.
- Colour and validate large files without the editor stalling. Highlighting is
  built for the visible lines rather than the whole document, the problems panel
  refreshes once typing pauses, and validation cost no longer grows with the
  number of records times the number of lines.
- Hover no longer shows stray asterisks around the tag description.

## 1.1.0

- Accept application-defined extension tags (`_XXXX`) instead of reporting every
  one of them as an unknown tag. Files exported by other genealogy applications
  no longer fill the Problems panel with false warnings.
- Read extension tag declarations from `HEAD.SCHMA` in GEDCOM 7 documents: hover
  shows the URI a tag is bound to, and autocomplete offers the declared tags.
- Warn when a GEDCOM 7 document uses an extension tag it never declares in
  `HEAD.SCHMA`. GEDCOM 5.5.1 files, which have no such structure, are unaffected.
- Stop offering top-level record tags as completions inside a structure whose
  type cannot be resolved.

## 1.0.0

- First stable release: context-aware autocomplete, real-time validation against
  the GEDCOM 5.5.1 and 7.0 specifications, semantic highlighting, hover, go to
  definition, find all references, safe XREF rename, quick fixes, and folding.
- No functional change from 0.1.1.

## 0.1.1

- Present the extension as GEDCOM while retaining Domorium as the publisher and
  ecosystem identity.

## 0.1.0

- Rebrand the extension as Domorium — GEDCOM Tools.
- Move the Marketplace identity to `domorium.gedcom`.
- Move shared dependencies to the `@domorium` npm scope.

## 0.0.13

- Rename the extension from Domorium to GEDCOM
- Point repository and image links at the renamed repository

## 0.0.12

- Add Find All References and read/write XREF highlights
- Add safe, atomic XREF rename with stale-edit protection
- Add clickable web and local-file links
- Add quick fixes for broken references and invalid GEDCOM levels

## 0.0.11

- Add context-aware autocomplete for GEDCOM tags, structures, and values
- Add document symbols for navigating records in the Outline view
- Improve semantic highlighting accuracy

## 0.0.10

- Validate DATE, DATE_PERIOD and DATE_EXACT values
- Fix parser stalling on files with a GEDCOM 7 SNOTE record
- Accept @VOID@ as a valid pointer value
- Fix TIME validation (single-digit hours, fractional seconds, v7-only UTC suffix)

## 0.0.9

- Improved validator

## 0.0.8

- Make monorepo

## 0.0.3

- Basic validation
- Folder by level

## 0.0.1

- Initial release
- Syntax highlighting
- Basic validation
