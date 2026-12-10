## Context

`addStructure`, `setValue`, `removeStructure` and `moveStructure` live in `packages/language-service/src/libs/structure/`; each gates on the version and the dialect (`gate`), builds lines (`linesOf`), and revalidates through `verify`, which counts diagnostics by code before and after inside the scope structure and refuses a new error. Pointers the standard pairs are refused up front by `hasReciprocal` (`reciprocal.ts`). `removeStructure` refuses a record (`edit.ts`, `record-edit-unsupported`). The quick fix that creates a record writes one line before the trailer (`codeActions.ts`, `unresolvedXrefActions`). See proposal.md for why.

The AST gives each line, its payload tokens (`POINTER` for a declaration, `XREF` for a pointer) and its subtree. The reference index is not enough here: it lists only standard record declarations (`isRecordDeclaration`, `gedcomDocument.ts:349`), so an extension record such as `0 @X1@ _CUSTOM` and a pointer at an undefined tag are not in it.

Behaviour decisions are in the specs; none is an architecture decision, so there is no ADR (ADR-0018). No package boundary or dependency direction moves.

## Goals / Non-Goals

**Goals:**

- Four operations on `GedcomLanguageService` that return a `WorkspaceEdit` or an `EditRefusal` like the existing ones, so a caller can apply them in a transaction at a version.
- Every paired pointer written or removed on both sides in one edit.
- The quick fix and the operations agree on what "both halves" means, from one table.

**Non-Goals:**

- The `FAMC` of an event: it pairs with a `CHIL`, but no operation here writes it.
- Finding a one-sided link already in a file, or a diagnostic for it.
- Creating a record with its pairs in one call: a caller creates, then links.
- The read model over document symbols (#379).
- A command or UI in any host.

## Decisions

### The operations live beside the structure operations

New files `libs/structure/createRecord.ts`, `deleteRecord.ts` and `link.ts` call helpers exported from `edit.ts` (`linesOf`, `inputRefusal`, `reciprocalIn`, `verify`, `insertAfter`) and from `locate.ts`; the class gets four thin methods. A shared `xrefs.ts` holds the one scan of the AST that allocation, deletion and unlinking use. Tests are `createRecord.test.ts`, `deleteRecord.test.ts` and `link.test.ts`; `records.test.ts` is taken by the record-opening-line value. Alternative: add to `edit.ts`, which is already 460 lines.

### `verify` can take the whole document as its scope, and count by message

`verify` accepts `ASTNode | undefined`; `undefined` compares the whole document, as a `HEAD` scope does today, and `first` and `oldLast` are no longer read from the scope node. A created record has no node, and delete and link touch two records. The cost is the parse `verify` already makes. Alternative: verify each touched record and merge: more code for no gain, since the text is reparsed whole either way.

Because `verify` counts diagnostics by code, a deletion that removes a record carrying one error and a pointer a required structure needs would trade one `VAL002` for another and pass. `verify` therefore takes the key it counts by; a deletion and an unlinking count by code and message (`byMessage`), so "missing NAME in SUBM" and "missing SUBM in HEAD" are two kinds. Validator messages carry no line numbers, so a line shift does not make a known problem look new. Alternative: drop the diagnostics on the removed lines before counting: the validator reports a missing `TRLR` on the last line, so deleting the last record was refused for it.

### The pairs are one table

`reciprocal.ts` holds the table the quick fix and the link operations both read: `FAMC` gives a `FAM` its `CHIL`, `FAMS` gives it `HUSB` or `WIFE`, and `CHIL`, `HUSB` and `WIFE` give an `INDI` its `FAMC` or `FAMS`. `hasReciprocal` is derived from it. Alternative: a second table in `codeActions.ts`; the two would disagree the first time a pair is added.

### Identifier allocation scans the AST

The number is one more than the highest of the prefix among every `POINTER` token of a top-level node and every `XREF` token anywhere, compared as `BigInt` so a number of any length does not lose digits. A dangling pointer holds its number, an extension record and a pointer at an undefined tag count, and a number is never reused for a record someone already names. Alternative: the reference index: it omits extension records and pointers at undefined tags, so `createRecord("_CUSTOM")` would return `@X1@` twice. Alternative: first free number: it fills gaps and so can reuse an identifier that an outside file still names. The prefix table (`I F S R O N U`, else `X`) is in the spec; `SNOTE` and `NOTE` share `N` because a document holds one or the other.

### A created record is written head first

`linesOf` writes `<level> <tag>` and cannot write `0 @I2@ INDI`; `createRecord` writes the head with the identifier as `setValue` does, and runs each direct child through `policyFor([tag, child.tag])?.onAdd`, so a `NAME` given as `GIVN` and `SURN` is composed as `addStructure` composes it.

### A record goes before the trailer

Where a top-level node is `TRLR`, the lines are inserted on the line before the first such node; otherwise after the last line, through `insertAfter`. The quick fix keeps its own insertion from `trailerLine` (the first `0 TRLR` line), since it works from the code-action context and not an edit context; both write the same place, and without a trailer the quick fix offers no creation as today.

### Deletion removes whole lines, merged into runs

The lines to remove are the record's subtree and, for each `XREF` token the scan finds with the record's identifier on a line that is not a record's opening line, the subtree of that line. They are sorted, the ones inside another dropped, and touching runs merged by a helper shared with `unlinkFamily` before `removeLines` runs, because `removeLines` at the end of the text consumes the preceding line break and two such edits would overlap. The answer's `removed` lists the pointer lines outside the record, each with its owner record, tag and the range of the line and its lines beneath it, so a citation's `PAGE` is not lost without a trace. A pointer a parent requires makes `verify` refuse with `required-field-missing`; the message names the structure. Alternative: refuse while any pointer exists (the conservative option offered to the user on 2026-12-10); it makes a person with a family cost six calls. Alternative: remove the holder when its required pointer goes: it loses an LDS ordinance silently, and the user chose the refusal.

### Linking writes the missing half only

The edit is built from what is in the document: for each half absent, an insertion placed by the same sibling rule as `addStructure` (after the last line of that tag with its subtree, else after the parent's whole subtree; so a new `FAMS` lands at the end of the person's record). Both halves present gives an empty edit, so linking is idempotent and repairs a one-sided link. Unlinking removes every matching pointer line with its subtree, the person's event `FAMC` that names the family when the role is child, and keeps the person's `FAMS` while the family still names them in the other spouse role. The role names the pointer pair; the service never reads `SEX`. The person's side of a child link is the level-1 `FAMC`; an event `FAMC` pairs with the same `CHIL` but is neither written nor counted as a half by linking.

### One new refusal code

`wrong-record-type`: the first identifier is not a person or the second is not a family. Everything else reuses a code the spec already names (`unresolved-declaration`, `duplicate-declaration`, `cardinality-exceeded`, `unknown-field`, `required-field-missing`, `reciprocal-pointer-unsupported`). The code table of `structure-edit` is not modified; the codes are listed in the new specs.

### The quick fix writes the other half in its one insertion

The creation action's text becomes the record line and one half line for every usage of the missing identifier, in one insertion. The usages come from the reference index (`index.get(xref).usages`, whose pointer tags the pair table covers), each with the owner read as the top-level ancestor of its line. `FAMC` usages give the new `FAM` a `CHIL` each; `CHIL` usages give the new `INDI` a `FAMC` each; `HUSB` and `WIFE` usages a `FAMS`. A single `FAMS` usage gives two actions, `HUSB` then `WIFE`, and two or more give none. Titles: `Create FAM record @F9@ linked from @I1@, @I2@` naming each owner once in document order; a `FAMS` owner comes first with ` (husband)` or ` (wife)`, and its `HUSB` or `WIFE` line before the `CHIL` lines; a pointer with no pair keeps `Create <TAG> record <xref>`. A usage whose pair the created record cannot hold (a `FAMC` and a `CHIL` naming one missing identifier) is left out, and a pointer held by a record with no identifier gives no creation, since its half cannot be written. An alternative, that creation call `createRecord` and `linkFamily`, needs an edit context the code-action context does not have.

## Risks / Trade-offs

- [`verify` over the whole document costs a reparse on a very large file] → the same reparse every existing operation makes; `timing.test.ts` gets a case for each new operation within the bound of its neighbours.
- [`deleteRecord` removes a line a required structure needed] → `verify` refuses on the new error and nothing is written; scenarios pin the `SLGC` and `SUBM` cases.
- [A 7.0 family cited by an `SLGC` cannot be deleted: `removeStructure` on the `SLGC` is refused as a pair holder] → by decision, until a later change says what removing a sealing means; the refusal names the structure.
- [Two people name a spouse family with `FAMS`, and the quick fix offers nothing] → silence, as for a replacement the tool cannot choose; completion and `linkFamily` after a bare `createRecord` remain.
- [A pointer in a record's opening line (`0 @X1@ _FOO @I1@`) is left after a delete] → an extension record is not validated, and removing the line would remove another record.
- [Titles of the creation action change, and tests in three packages name them] → `language-service`, `language-server` and `codemirror` tests, the README example and the site photographs that show the title are updated in the tasks that change the action.
- [A new `EditRefusalCode` value is a public type change] → additive; a minor release of `@domorium/language-service`.
- [No check for a person who is their own ancestor] → out of scope; `docs/roadmap.md` keeps that direction.

## Implementation

- `verify` counts by message for deletions instead of taking the removed lines, which task 1.2 first named; the Decisions section above records the reason. The error-swap test lives in `deleteRecord.test.ts` with the other refusals.
- `SEX` is an enumeration in 7.0 only, so the enumeration refusal of `createRecord` is tested in 7.0; the required-substructure refusal is tested in 5.5.1 (`REPO` needs a `NAME`) and the datatype refusal in 7.0.
- No site photograph shows the title of a creation action (`vscode-2` shows the hover with "Quick Fix…", the editor poster the underline and the problems panel), so none is retaken.
- `docs/roadmap.md` keeps `packages/mutations` as a direction and names the operations of `@domorium/language-service` as the first of them.
- After review: `removeRuns` splits the text once, since `deleteRecord` of a source cited 20,000 times took 33 s; `createRecord` refuses a string that is not a GEDCOM tag; the pair and prefix tables are read with `Object.hasOwn`; the event-`FAMC` refusal names `unlinkFamily`, which removes it.
- The title of a creation is not capped; a family named by many children gives a long title.
