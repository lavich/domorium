# validator/many-problems Specification

## Purpose

Keeps a single line with very many problems from failing the whole reading.

## Requirements

### Requirement: One value with very many problems

Reading SHALL succeed however many problems one value has.

#### Scenario: A long multiple choice

- **WHEN** a `RESN` value lists 300000 distinct extension values
- **THEN** reading succeeds

#### Scenario: A long run of impossible days

- **WHEN** a 5.5.1 date repeats an impossible day 300000 times after an unknown
  calendar escape
- **THEN** reading succeeds

### Requirement: One very long value

A language tag or media type longer than 1000 characters SHALL be reported as
`VAL004`.

#### Scenario: Megabytes of subtags

- **WHEN** a `LANG` value is several megabytes of subtags
- **THEN** reading succeeds and the value is reported
