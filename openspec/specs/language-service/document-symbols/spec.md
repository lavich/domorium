# language-service/document-symbols Specification

## Purpose

Names the symbols of a document so that every editor host can accept them.

## Requirements

### Requirement: A line without a tag

A document symbol SHALL have a non-empty name. A line without a tag SHALL be
named `?`.

#### Scenario: A bare level

- **WHEN** symbols are asked of `0 HEAD`, `0`, `0 TRLR`
- **THEN** the second symbol is named `?`
