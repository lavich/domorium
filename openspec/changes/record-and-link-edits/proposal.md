## Why

A page that edits a person, a family or a source needs three things the library does not offer: create a record, delete one, and link two that exist. `addStructure`, `setValue`, `removeStructure` and `moveStructure` write one structure each, and they refuse every pointer the standard pairs with another (`FAMC`/`CHIL`, `FAMS`/`HUSB`/`WIFE`) with `reciprocal-pointer-unsupported`. Without those three a consumer must generate GEDCOM itself, which is the work this repository exists to own (#381). The same gap makes the quick fix "Create FAM record" write half a link (#268).

## User requirement

Decided with the user on 2026-12-10:

- **Scope**: records and links as a whole — create, delete, link and unlink — closing #381 and the core of #268.
- **Delete**: removing a record removes every line that points at it, and the answer lists what went.
- **Spouse role**: the caller names `HUSB` or `WIFE`; nothing is read from `SEX`.
- **Identifier**: a prefix by tag and the next number after the highest in the document.
- **Quick fix**: "Create record" writes both halves of every pair that points at the missing record; for a `FAMS` pointer it offers two actions, one per role, and none where two people name the family with `FAMS`.
- **A pointer a parent requires**: deleting a record that such a pointer names is refused with the structure named, not worked around (the `FAMC` of an `SLGC` in 7.0, the `SUBM` of a 5.5.1 header).

## What Changes

- `createRecord(tag, input, version)`: allocates a free identifier, writes the record before the trailer, answers the edit and the identifier.
- `deleteRecord(xref, version)`: removes the record and every line that points at it; the answer lists the removed pointer lines.
- `linkFamily` and `unlinkFamily` (`{ individual, family, role }`): write or remove both halves of a person–family pair in one edit; a half already written is not written twice; unlinking a child also removes the event `FAMC` that names the family.
- Refusals: one new code, `wrong-record-type`; the rest reuse existing codes.
- The quick fix that creates a record for an unresolved pointer also writes the other half of every pointer to it; `FAMS` gets a husband and a wife action.
- `addStructure`, `setValue` and `removeStructure` still refuse a paired pointer; the refusal now names the operation that writes both halves.

## Capabilities

### New Capabilities

- `language-service/record-edit`: create a record with a free identifier; delete a record with the lines that point at it.
- `language-service/family-link`: link and unlink a person and a family on both sides.

### Modified Capabilities

- `language-service/structure-edit`: "A pointer with a reciprocal is not written one-sided" — the refusal stays; the "until the service writes both sides" clause is met by `family-link`.
- `language-service/xref-quick-fix`: "Creating the record the author named comes first" — the created record carries the other half of the pointer.

## Impact

- **Layers**: `language-service` only. `validator` is read, not changed. Dependencies still point down; `language-server` and `codemirror` carry the changed quick-fix titles through unchanged code.
- **Hosts**: VS Code, JetBrains and the web editor show the changed quick-fix titles and the second `FAMS` action; none gains a command. The Obsidian plugin (lavich/domorium-obsidian) is the first caller of the new operations; nothing changes there in this change.
- **Public API**: `@domorium/language-service` gains four methods and one `EditRefusalCode` value; a minor release. Tests naming the old titles change in `language-service`, `language-server` and `codemirror`.
- **Docs**: the package README (operations, the reciprocal paragraph), `structure-edit` and `xref-quick-fix` specs, the changelog when the version is bumped.
- Closes #381 and #268. Not #379 (the read model), not a check for one-sided links already in a file. A 7.0 family cited by an `SLGC` stays undeletable by any operation until a later change decides what removing that sealing means.
