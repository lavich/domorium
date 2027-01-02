# validator/nesting-limit Specification

## Purpose

Bounds how deep a document is read, so that no file can exhaust the stack.

## Requirements

### Requirement: Lines deeper than level 99

The syntax tree SHALL be at most 99 levels below a record, and every line SHALL
remain in the document. A line with a level above 99 that sits at the deepest
level SHALL be reported with the error `VAL022` instead of `invalid-level`. A
line that sits higher SHALL be reported as before.

#### Scenario: A deeply nested file

- **WHEN** a file of 30000 lines, each one level deeper than the last, is read
- **THEN** reading succeeds, every line is a node, and each line above level 99
  carries `VAL022`

#### Scenario: A stray huge level

- **WHEN** `999999999999999999999 NAME x` follows `0 @I1@ INDI`
- **THEN** it carries `invalid-level` expecting level 1, and no `VAL022`

#### Scenario: Level 99

- **WHEN** lines nest one by one up to level 99
- **THEN** no `VAL022` is reported

#### Scenario: Returning from the deep part

- **WHEN** a line of level 1 follows lines deeper than 99
- **THEN** it is a child of the record, as it would be without them
