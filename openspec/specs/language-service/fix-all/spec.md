# language-service/fix-all Specification

## Purpose

States how the service answers one action that applies every fix in a document that needs no choice — a missing header, a missing trailer, a wrong level — so that a file with hundreds of such problems is mended in one step and is checked as a whole before the action is offered.

## Requirements

### Requirement: One action applies every fix that needs no choice

The service SHALL offer one action of kind `source.fixAll`, titled **Fix all safe
problems**, whose edit applies together the **Add trailer** fix, the **Add a GEDCOM 7.0
header** fix and the **Change level to N** fix for every current diagnostic that has one.
It SHALL NOT include a fix that depends on a choice, such as replacing, creating or voiding
an unresolved pointer. The edit SHALL be at the document's current version.

#### Scenario: Several problems, one edit

- **WHEN** a document has no header, no trailer and two lines whose level is wrong
- **THEN** one action is offered
- **AND** applying its edit leaves a document with no diagnostics

#### Scenario: An empty document

- **WHEN** the document is empty
- **THEN** the action's edit inserts the header and then the trailer
- **AND** the document has no diagnostics once it is applied

#### Scenario: An unresolved pointer is left alone

- **WHEN** the only diagnostic is an unresolved pointer
- **THEN** no action is offered

#### Scenario: The document's own terminator

- **WHEN** the document uses `\r\n`
- **THEN** every terminator the action inserts is `\r\n`

### Requirement: The combined result is checked

The service SHALL revalidate the text the edit produces. When the level fixes uncover
another wrong level that has a fix, it SHALL add that fix and revalidate again, for at most
eight rounds. It SHALL keep the level fixes only once a revalidation leaves no wrong level
with a fix and no more wrong levels than the document had without one; otherwise it SHALL
offer the action without them. It SHALL add the trailer when the header it inserts makes
the missing trailer reportable, so that one action completes the file. If nothing remains
to fix, it SHALL offer none.

#### Scenario: A level fix that uncovers the next

- **WHEN** a line's level is wrong and fixing it makes the level of the next line wrong
- **THEN** the action fixes both lines
- **AND** applying its edit leaves no wrong level

#### Scenario: Level fixes that never settle

- **WHEN** eight rounds of level fixes still leave a wrong level with a fix
- **THEN** the action is offered without the level fixes, or not at all

#### Scenario: A header that reveals the trailer

- **WHEN** a document has no header and no trailer, and only the header is reported
- **THEN** the action also inserts the trailer

#### Scenario: Nothing to fix

- **WHEN** the document has no diagnostics with a safe fix
- **THEN** no action is offered

### Requirement: A stale request is refused

A request made for a version other than the document's SHALL be refused as stale, as for a
quick fix.

#### Scenario: The document moved on

- **WHEN** fix-all is requested for version 3 and the document is at version 4
- **THEN** the answer is a `stale-document` refusal and no edit
