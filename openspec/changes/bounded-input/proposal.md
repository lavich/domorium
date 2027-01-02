## Why

Issues #632–#639 report eight ways a hostile or damaged `.ged` file makes a
request, or the whole parse, throw. All reproduce on `main` (2affb35).

## Requirement

The user, 2027-01-02: «исправь все восемь проблем из issues по нашему флоу».

Decisions of the same day:

- Nesting (#633, #636, #638): «Предел 99 + диагностика».
- A line without a tag (#634): «Запасное имя «?»».

## What Changes

- The syntax tree is at most 99 levels deep; a line with a level above 99 is
  reported with a new diagnostic, `VAL022` (#633, #636, #638, and the same
  overflow in document symbols).
- Level indent hints never exceed 99 levels (#632, #635).
- A document symbol for a line without a tag is named `?` (#634).
- A GEDCOM 7 date beginning with a name such as `constructor` is reported as an
  incorrect value instead of throwing (#639).
- A value, or a file rename, that yields very many problems or edits no longer
  overflows the stack (found in plan review, same defect as #637).
- A record preview with very many backtick runs is fenced without overflowing
  the stack (#637).

## Capabilities

### New Capabilities

- `validator/nesting-limit`: how deep a document is read.
- `validator/date-words`: date words that are not calendars.
- `validator/many-problems`: one value with very many problems.
- `language-service/deep-document-edits`: no structure edits past the limit.
- `language-service/document-symbols`: naming a line without a tag.
- `language-service/level-indent`: bound on the indent hint.
- `language-server/record-hover`: fencing a record preview.

### Modified Capabilities

None.

## Impact

Layers: `validator`, `language-service`, `language-server`; dependencies still
point down. `GedcomErrorCode` gains one member. Hosts: VS Code and JetBrains get
every fix through the language server; CodeMirror hosts (web editor, Obsidian)
get all but the hover fence.
