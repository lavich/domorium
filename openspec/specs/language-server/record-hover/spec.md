# language-server/record-hover Specification

## Purpose

Shows a record inside a Markdown fence that its own text cannot close.

## Requirements

### Requirement: Fence of a record with many backticks

Hovering a pointer SHALL answer however many backtick runs its record holds, with
a fence longer than the longest run.

#### Scenario: Two hundred thousand runs

- **WHEN** the target record holds 200000 separate backtick runs
- **THEN** the hover is answered
