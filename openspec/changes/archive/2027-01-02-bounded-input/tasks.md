## 1. Validator

- [x] 1.1 Bound the tree depth in `parser/ast.ts`, add `VAL022` in `types/errors.ts` and `validateLevels`; tests for the `validator/nesting-limit` scenarios pass
- [x] 1.2 Look calendars up as own properties (`date-v7.ts`, `date-551.ts`, `calendars.ts`, `completion.ts`); tests for `validator/date-words` fail before and pass after
- [x] 1.3 Append the problem lists in `rule-node.ts` in a loop; tests for `validator/many-problems` fail before and pass after
- [x] 1.4 Add `VAL022` to the README tables and an Unreleased CHANGELOG entry; `npm run build -w packages/validator` succeeds

## 2. Language service

- [x] 2.1 Name a tagless symbol `?`; test for `language-service/document-symbols` passes
- [x] 2.2 Cap the indent hint at 99; test for `language-service/level-indent` passes
- [x] 2.3 A test reads the 30000-level file through the service and calls every read request without a throw, and that each structure edit is refused with `VAL022`
- [x] 2.4 Unreleased CHANGELOG entry; the package builds

## 3. Language server

- [x] 3.1 Compute the fence length without spreading; and append the file-rename edits in a loop; the `language-server/record-hover` test passes
- [x] 3.2 Add the user-visible fixes under Unreleased in the `apps/vscode` changelog; `npm run check:docs` passes

## 4. Gate

- [x] 4.1 `npm run check:conformance` shows no change in the recorded corpus
- [x] 4.2 `npm run check` passes; record whether `check:jetbrains` ran (it ran and passed)
