# language-service/level-indent Specification

## Purpose

Bounds the indent drawn for a line, whatever level the file claims.

## Requirements

### Requirement: Indent of a high level

A level indent hint SHALL be no wider than the indent of level 99.

#### Scenario: A huge level

- **WHEN** hints are asked for `999999999 NOTE x`
- **THEN** one hint is returned, with the width of level 99
