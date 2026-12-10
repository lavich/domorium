# language-service/record-edit Specification

## Purpose

States how the service creates a whole record with a free identifier and deletes one with
the lines that point at it, so that an editor can add and remove a person, a family or a
source without choosing an identifier, finding the place, or leaving a pointer to nothing.

## Requirements

### Requirement: A record is created before the trailer with a free identifier

The service SHALL create a record of a tag the dialect defines at the top level, with the
payload and substructures the caller gives, and SHALL answer the edit and the identifier it
chose. It SHALL take the version the caller read and return either an edit at the
document's current version, with the problems the edit leaves, or a refusal with a code.

The record SHALL be written on the line before the trailer, or after the last line where
the document has no trailer, in the document's own line terminator. The edit SHALL touch
no other line. `HEAD` and `TRLR` SHALL NOT be created.

#### Scenario: A person in a document with a trailer

- **WHEN** an `INDI` with a `NAME` of `Anna /Lee/` is created in a 7.0 document that holds one `INDI`
- **THEN** the edit inserts `0 @I2@ INDI` and its `NAME` line on the line before `0 TRLR`
- **AND** the answer names `@I2@`
- **AND** applying the edit leaves a document with no new error

#### Scenario: A document with no trailer

- **WHEN** a `SOUR` is created in a document that has no `TRLR`
- **THEN** the record is written after the last line of the document

#### Scenario: A record with no substructure

- **WHEN** an `INDI` is created with no input
- **THEN** the edit is the record's opening line alone

#### Scenario: HEAD is not created

- **WHEN** a `HEAD` or a `TRLR` is created
- **THEN** the service refuses with `unknown-field` and changes nothing

#### Scenario: A tag the dialect does not define

- **WHEN** a record of a tag the dialect defines nowhere at the top level, and that is not an extension tag, is created
- **THEN** the service refuses with `unknown-field`

### Requirement: The identifier is a prefix by tag and the next number

The identifier SHALL be `@` and a prefix and a number and `@`. The prefix SHALL be `I` for
`INDI`, `F` for `FAM`, `S` for `SOUR`, `R` for `REPO`, `O` for `OBJE`, `N` for `NOTE` and
`SNOTE`, `U` for `SUBM`, and `X` for any other tag. The number SHALL be one more than the
highest number among the identifiers of that prefix that any record of the document
declares or any line points at, whatever the tag of the record or of the line, and `1`
where there is none; a number of any length SHALL be compared as a number. An identifier
SHALL NOT be reused because a number is free below the highest, and SHALL NOT be one a
pointer in the document already names.

#### Scenario: The next number

- **WHEN** a `FAM` is created in a document that declares `@F1@` and `@F7@`
- **THEN** the identifier is `@F8@`

#### Scenario: The first of its kind

- **WHEN** a `SOUR` is created in a document that declares no `SOUR`
- **THEN** the identifier is `@S1@`

#### Scenario: A gap is not filled

- **WHEN** a person is created in a document that declares `@I1@` and `@I3@`
- **THEN** the identifier is `@I4@`

#### Scenario: A dangling pointer holds a number

- **WHEN** a person is created in a document that declares `@I1@` and holds `1 HUSB @I5@` with no such record
- **THEN** the identifier is `@I6@`

#### Scenario: An extension record holds a number

- **WHEN** a record of an extension tag is created in a document that declares `0 @X1@ _CUSTOM`
- **THEN** the identifier is `@X2@`

#### Scenario: A dangling pointer under an extension tag holds a number

- **WHEN** a person is created in a document with `2 _OWNER @I5@` beneath an extension tag and no such record
- **THEN** the identifier is `@I6@`

#### Scenario: Another prefix is not counted

- **WHEN** a `FAM` is created in a document that declares `@I9@` and no `@F...@`
- **THEN** the identifier is `@F1@`

### Requirement: A created record must validate

A record that the dialect would not accept SHALL be refused with the code of the rule it
breaks, as the structure operations refuse, and the document SHALL be unchanged. A
substructure the caller gives that the standard pairs with a pointer on another record
SHALL be refused with `reciprocal-pointer-unsupported`; the pair is written by linking.

#### Scenario: A required substructure is missing

- **WHEN** a record is created whose dialect requires a substructure the input lacks
- **THEN** the service refuses with `required-field-missing`

#### Scenario: A value that breaks its datatype

- **WHEN** a record is created with a substructure whose value fails its datatype
- **THEN** the service refuses with `payload-datatype`

#### Scenario: A paired pointer in the input

- **WHEN** a `FAM` is created with a `CHIL` pointer among its substructures
- **THEN** the service refuses with `reciprocal-pointer-unsupported`

#### Scenario: An operation refuses like the others

- **WHEN** a record is created for a version other than the document's, or in a document checked against no dialect
- **THEN** the service refuses with `stale-document` or `no-dialect`

### Requirement: A record is deleted with the lines that point at it

The service SHALL delete the record that an identifier declares, whatever its tag, with every line
beneath it, and every line elsewhere in the document whose payload is a pointer to it,
whatever the tag, an extension or undefined tag among them, each with the lines beneath it.
It SHALL answer the edit and the lines it removes from other records, in document order, each with the
identifier of the record that held it, its tag, and the range of the line and the lines
beneath it, so that a caller can say what went.

A pointer line inside another line that is removed SHALL be listed once, under the outer
line. The opening line of a record that holds a pointer in its payload SHALL be left as it
is. The result SHALL validate: where removing the lines would add an error that was not
there before, the service SHALL refuse with the code of that error, naming the structure
that would lack the pointer, and change nothing. An error the deleted lines carried
themselves SHALL NOT hide a new error of the same kind.

#### Scenario: A person who is a spouse and a child

- **WHEN** an `INDI` that is the `HUSB` of one family and the `CHIL` of another is deleted
- **THEN** the edit removes the `INDI` record and the `HUSB` line and the `CHIL` line
- **AND** the answer lists the two lines with their records

#### Scenario: A family

- **WHEN** a `FAM` that three people point at with `FAMC` or `FAMS` is deleted
- **THEN** the edit removes the `FAM` record and the three pointer lines, and no other line

#### Scenario: A citation with details

- **WHEN** a `SOUR` is deleted that a `BIRT` cites with `2 SOUR @S1@` and a `3 PAGE` beneath it
- **THEN** the citation line and its `PAGE` are removed

#### Scenario: A pointer inside a removed line

- **WHEN** a record points at the deleted one from a line beneath another pointer line to it
- **THEN** the answer lists the outer line only

#### Scenario: An identifier no record declares

- **WHEN** the identifier is declared nowhere
- **THEN** the service refuses with `unresolved-declaration`

#### Scenario: An identifier declared twice

- **WHEN** the identifier is declared by two records
- **THEN** the service refuses with `duplicate-declaration`, because which record is meant is in doubt

#### Scenario: Removal that leaves an error

- **WHEN** a line that must hold a pointer would be left without it, such as the `FAMC` beneath an `SLGC` in a 7.0 document, or the `SUBM` of a 5.5.1 header
- **THEN** the service refuses with `required-field-missing` and changes nothing

#### Scenario: An error that was already there

- **WHEN** a record that carries one error is deleted and the deletion removes a pointer a required structure needs
- **THEN** the service refuses, because the error removed with the record is not the error the deletion adds

#### Scenario: An extension record

- **WHEN** a record of an extension tag, `0 @X1@ _CUSTOM`, is deleted
- **THEN** the record and every line that points at it are removed

#### Scenario: A pointer at an undefined tag

- **WHEN** a line of a tag the dialect does not define points at the deleted record
- **THEN** that line is removed with the lines beneath it

#### Scenario: A pointer in a record's opening line

- **WHEN** the opening line of another record names the deleted record in its payload
- **THEN** that line is unchanged

#### Scenario: Text that only looks like a pointer

- **WHEN** a `NOTE` payload holds `@I1@` among other words and `@I1@` is deleted
- **THEN** that line is unchanged
