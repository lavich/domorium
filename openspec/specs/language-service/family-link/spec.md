# language-service/family-link Specification

## Purpose

States how the service writes and removes both halves of the link between a person and a
family, so that an editor never leaves a child in a family that does not name them or a
spouse in a family the person does not list.

## Requirements

### Requirement: A person and a family are linked on both sides

The service SHALL link a person to a family in one edit, as a child (`CHIL` in the family
and `FAMC` in the person), as a husband (`HUSB` and `FAMS`) or as a wife (`WIFE` and
`FAMS`). The caller SHALL name the role; the service SHALL NOT read it from `SEX` or any
other value. Each line SHALL be placed among its siblings as the structure operations
place a line, and the edit SHALL touch no other line. The edit is returned at the
document's current version, with the problems it leaves, or the service refuses with a
code.

#### Scenario: A child

- **WHEN** `@I3@` is linked to `@F1@` as a child
- **THEN** the edit adds `1 CHIL @I3@` to `@F1@` and `1 FAMC @F1@` to `@I3@`, and no other line

#### Scenario: A husband

- **WHEN** `@I1@` is linked to `@F1@` as a husband
- **THEN** the edit adds `1 HUSB @I1@` to `@F1@` and `1 FAMS @F1@` to `@I1@`

#### Scenario: A second child among others

- **WHEN** `@I4@` is linked as a child to a family that already has two `CHIL`
- **THEN** the new `CHIL` is placed after the existing ones and their subtrees

### Requirement: A half already written is not written twice

Where one half of the pair is already in the document, linking SHALL write the missing half
only. Where both are, the service SHALL answer an edit that changes nothing.

#### Scenario: A one-sided link is completed

- **WHEN** a family holds `1 CHIL @I3@` and `@I3@` holds no `FAMC`, and the pair is linked
- **THEN** the edit adds the `FAMC` to `@I3@` alone

#### Scenario: Both halves are there

- **WHEN** the pair is already linked on both sides
- **THEN** the answer is an empty edit

### Requirement: A link that cannot be written is refused

The service SHALL refuse, and change nothing, where either identifier is declared nowhere
(`unresolved-declaration`) or by two records (`duplicate-declaration`); where the first is
not a person or the second is not a family (`wrong-record-type`); where the role is not
`CHIL`, `HUSB` or `WIFE` (`unknown-field`); where the family already names another person
in a role that takes one (`cardinality-exceeded`); and for a stale version or a document
checked against no dialect. The result SHALL validate, as for the structure operations.

#### Scenario: A family with a husband already

- **WHEN** another person is linked as a husband to a family that has a `HUSB`
- **THEN** the service refuses with `cardinality-exceeded`

#### Scenario: A family given where a person belongs

- **WHEN** the first identifier names a `FAM`
- **THEN** the service refuses with `wrong-record-type`

#### Scenario: An identifier that is declared nowhere

- **WHEN** the family's identifier is declared by no record
- **THEN** the service refuses with `unresolved-declaration`

### Requirement: A person and a family are unlinked on both sides

The service SHALL remove both halves of the pair in one edit, each with the lines beneath
it, such as a `PEDI` beneath a `FAMC`. Unlinking a child SHALL also remove the `FAMC` of
any of the person's events that names the family, because that pointer is paired with the
same `CHIL`. Where the person holds the same family in another role, the person's `FAMS`
SHALL stay. Where neither half is in the document, the answer SHALL be an edit that
changes nothing.

#### Scenario: A child with a pedigree

- **WHEN** a child whose `FAMC` has a `PEDI` beneath it is unlinked
- **THEN** the `CHIL` line, the `FAMC` line and the `PEDI` line are removed

#### Scenario: A one-sided link is removed

- **WHEN** a family holds `1 WIFE @I2@` and `@I2@` holds no `FAMS`, and the pair is unlinked
- **THEN** the `WIFE` line is removed

#### Scenario: A person in two roles

- **WHEN** a person is both the `HUSB` and the `WIFE` of a family and is unlinked as the husband
- **THEN** the `HUSB` line is removed and the person's `FAMS` stays

#### Scenario: A child whose birth names the family

- **WHEN** a child whose `BIRT` holds `2 FAMC @F1@` is unlinked from `@F1@`
- **THEN** the `CHIL` line, the person's `FAMC` and the `FAMC` of the `BIRT` are removed

#### Scenario: Nothing to unlink

- **WHEN** neither half exists
- **THEN** the answer is an empty edit

### Requirement: Linking does not write the pointer of an event

The `FAMC` of an event, such as a `BIRT`, SHALL NOT be written, read or rewritten by
linking, and the structure operations SHALL keep refusing it as a pointer with a reciprocal.

#### Scenario: A birth that names a family

- **WHEN** a person whose `BIRT` holds a `FAMC` to a family is linked to it as a child
- **THEN** the `BIRT` is unchanged
