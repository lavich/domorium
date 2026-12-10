## 1. Shared groundwork

- [x] 1.1 Add the table of pairs to `libs/structure/reciprocal.ts` and derive `hasReciprocal` from it; `reciprocal.test.ts` still passes and gains a case per pair
- [x] 1.2 Export `linesOf`, `inputRefusal`, `reciprocalIn`, `verify` and `insertAfter` from `edit.ts`; let `verify` take `undefined` for the whole document and the key it counts diagnostics by, code and message for a deletion (design.md, Implementation); `edit.test.ts` and `editRules.test.ts` pass unchanged and a test in `deleteRecord.test.ts` shows a deletion that swaps one error for another of its code refused
- [x] 1.3 Add `libs/structure/xrefs.ts`: one scan of the AST that lists every top-level declaration and every `XREF` token with its line, and a helper that merges touching line runs for `removeLines`; verify with tests over an extension record, a pointer at an undefined tag, and a removal at the last line of a text with no trailer
- [x] 1.4 Add `wrong-record-type` to `EditRefusalCode` in `types.ts`, and the result types `RecordCreateResult`, `RecordDeleteResult`, `RemovedPointer` and `FamilyLink`; `tsc --noEmit` passes

## 2. createRecord

- [x] 2.1 Implement identifier allocation over the scan, the numbers compared as `BigInt`; verify the scenarios of "The identifier is a prefix by tag and the next number" in `createRecord.test.ts`, the extension-record and dangling-extension-pointer cases and a number of twenty digits among them
- [x] 2.2 Implement `createRecord`: the head written with the identifier, each direct child through `policyFor(...).onAdd`, placement before the first `TRLR` or at the end, the document's line terminator, the `HEAD`/`TRLR`/unknown-tag refusals, `verify` over the document; verify the scenarios of "A record is created before the trailer with a free identifier" in 7.0 and 5.5.1 and those of "A created record must validate" in the dialect that has the rule, with a test that a `NAME` given as `GIVN` and `SURN` is composed
- [x] 2.3 Expose `createRecord` on `GedcomLanguageService`; a test through the service applies the edit and reads the record back

## 3. deleteRecord

- [x] 3.1 Implement `deleteRecord`: the record's subtree plus the subtree of each pointer line from the scan, nested lines dropped, runs merged, `removed` listed with the range of each line and its lines beneath it; verify the scenarios of "A record is deleted with the lines that point at it" in `deleteRecord.test.ts`, the last-record-at-end-of-text case, an extension record, a pointer at an undefined tag and a pointer in a record's opening line among them
- [x] 3.2 Refusals: `unresolved-declaration`, `duplicate-declaration`, a removal that adds an error (the `SLGC` in 7.0 and the header `SUBM` in 5.5.1, the message naming the structure, and the error-swap case of 1.2), stale and no-dialect; verify each with a test that also asserts the refusal carries no edit
- [x] 3.3 Expose `deleteRecord` on the service; verify with a round trip over a document with a family, two spouses and a child that ends with no dangling pointer and no new diagnostic

## 4. linkFamily and unlinkFamily

- [x] 4.1 Implement `linkFamily` writing the missing halves, each placed as `addStructure` places a line (after the last line of the tag with its subtree, else after the parent's whole subtree); verify the scenarios of "A person and a family are linked on both sides" and "A half already written is not written twice" in `link.test.ts`
- [x] 4.2 Refusals of "A link that cannot be written": unresolved, duplicate, wrong record type, unknown role, `cardinality-exceeded` for a second husband or wife, stale, no-dialect; verify each with a test that asserts the refusal carries no edit
- [x] 4.3 Implement `unlinkFamily` with the merged runs, the event `FAMC` removal for a child and the keep-`FAMS` rule; verify the scenarios of "A person and a family are unlinked on both sides", the last-line case among them
- [x] 4.4 Verify "Linking does not write the pointer of an event": a `BIRT` with a `FAMC` is unchanged by linking, and the structure operations still refuse it
- [x] 4.5 Expose both on the service; a test links and unlinks and ends at the first state, and the `BIRT` that names the family is left by linking and removed by unlinking (4.4, 4.3)

## 5. The refusals name the operation

- [x] 5.1 Make the `reciprocal-pointer-unsupported` message name linking and unlinking, with a separate message for the `FAMC` of an event, and let `record-edit-unsupported` point at `deleteRecord`; verify with the "A child family added to a person", "A child family added to a birth" and "A structure that holds a paired pointer is removed" scenarios, the messages asserted in `reciprocal.test.ts`

## 6. The quick fix

- [x] 6.1 Write the other half of every usage of the missing identifier in the creation action of `unresolvedXrefActions` from the pair table, with the titles of design.md, the two `FAMS` actions for one `FAMS` usage and none for two; verify every scenario added to `xref-quick-fix`, the birth `FAMC` and the two children among them, in `codeActions.test.ts`, whose `1 WIFE @I9@` cases and expected `0 @I9@ INDI` text change
- [x] 6.2 Update the tests that name the old titles in `packages/language-server/src/stdio.test.ts` and `packages/codemirror/src/extensions.test.ts`; verify both pass after `npm run build:libs`
- [x] 6.3 Find the site photographs that show the creation title (`apps/web-editor/src/site/shots.ts`, `apps/web-editor/scripts/shots/editor-poster.mjs`) and retake the ones that do with the runbook, or confirm in the PR that none shows it; check `openspec/changes/2026-09-10-site-pages-around-the-editor` for a frame it ticks

## 7. Guards and documentation

- [x] 7.1 Add a timing case for each new operation to `libs/structure/timing.test.ts` over a large document, and one for deleting a source cited 20,000 times, within the 5000 ms the neighbouring `addStructure` case allows
- [x] 7.2 Update `packages/language-service/README.md`: the four operations with a usage example whose names exist, the reciprocal paragraph, the refusal codes, and the quick-fix example at lines 56-63 whose title changes; confirm every name against `src/index.ts`
- [x] 7.3 Tick the `docs/roadmap.md` or `TODO.md` items this completes, if any, and run the pass in `docs/prompts/docs-sync.md`

## 8. Gate

- [x] 8.1 Run `npm run check` and record whether `check:jetbrains` ran or was skipped for lack of a JDK — passed; `check:jetbrains` ran
