## Context

Tree walks in the validator and the language service recurse once per level, and
the tree is as deep as the file says. GEDCOM 5.5.1 allows levels 0–99; 7.0 sets
no maximum, and no structure of either standard goes past single digits.

## Goals / Non-Goals

**Goals:** no request throws for the inputs of #632–#639.

**Non-Goals:** bounding time or memory on huge files; preserving the exact
hierarchy below level 99.

## Decisions

- **Bound the tree where it is built, not each walk.** One limit covers every
  present and future walk, and the nested `DocumentSymbol` sent over LSP, which
  is serialised recursively. Rewriting walks with explicit stacks was rejected
  for both reasons.
- **A line that would sit deeper becomes a sibling at the deepest level.** No
  line leaves the document. A node's depth never exceeds its level, so only
  lines with a level above 99 can be moved.
- **`VAL022` only where `invalid-level` cannot say it.** A line with a level
  above 99 whose place in the tree is less than 99 deep is an ordinary jump, and
  keeps `invalid-level` and its quick fix. Only at the deepest level, where the
  expected level computed from the flattened tree would be wrong, is `VAL022`
  reported instead.
- **Structure edits are refused while the document holds `VAL022`.** A moved
  `CONT` or `CONC` belongs to the wrong parent, and removing or setting a line
  would leave or delete its descendants. Refusing the whole document is one
  check; refusing per record was rejected as not worth it for a broken file.
- **Lists the size of the file are appended in a loop**, never spread into
  arguments.
- **Calendar names are looked up as own properties** at every lookup of
  `scheme.calendar`.
- These are behaviour decisions, held by the specs; no ADR (ADR-0018).

## Risks / Trade-offs

- [A 7.0 extension nesting past level 99 would be flagged] → no known file does;
  the conformance corpus must be unchanged.
- [Text quick fixes stay offered on such a document] → they edit single lines
  and the header or trailer, not a subtree.

## Implementation

- The refusal sits in the gate every edit already passes.
- No JetBrains change note: its notes are per released version and none is cut here.
- From code review: diagnostics and their keys are cached until the next update,
  since a host that asks for actions per diagnostic rebuilt them each time.
