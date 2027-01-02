# language-service/deep-document-edits Specification

## Purpose

Keeps structure edits away from a document whose tree is not the one the file
describes.

## Requirements

### Requirement: Structure edits past the nesting limit

Every structure, record and family edit SHALL be refused with `rule-violation`
and diagnostic code `VAL022` while the document holds a line reported with it.

#### Scenario: Removing a line

- **WHEN** a structure is removed from a document holding `VAL022`
- **THEN** the edit is refused and no text changes
