# validator/date-words Specification

## Purpose

Keeps a word in a date payload from being mistaken for part of the schema.

## Requirements

### Requirement: A word that is not a calendar

A date word SHALL be read as a calendar only when the schema declares it or it is
an extension tag.

#### Scenario: A property name of the host language

- **WHEN** a 7.0 document holds `2 DATE constructor 2000`, and likewise
  `toString`
- **THEN** reading succeeds and the value is reported as `VAL004`

#### Scenario: A property name spelled as an extension tag

- **WHEN** a 7.0 document holds `2 DATE __proto__ 2000`
- **THEN** reading succeeds

#### Scenario: Completing after such a word

- **WHEN** completion is asked after `2 DATE constructor 2000 `
- **THEN** it is answered
