## MODIFIED Requirements

### Requirement: A pointer with a reciprocal is not written one-sided

A pointer that the standard pairs with a pointer on the record it names, such as `FAMC` and
`FAMS` of a person, the `FAMC` of every event that has one (`BIRT`, `CHR`, `ADOP`, `SLGC` and the others the scheme lists), and `CHIL`, `HUSB` and `WIFE` of a
family, SHALL be described as having
a reciprocal. Adding, setting or removing it, or removing a structure that holds one
beneath it, SHALL be refused with `reciprocal-pointer-unsupported` and change nothing,
because these operations write one structure. The refusal's message SHALL name linking and
unlinking a person and a family as what writes both sides of the pair; for the `FAMC` of an
event, which no operation writes, it SHALL say so.

#### Scenario: A child family added to a person

- **WHEN** a `FAMC` is added to an `INDI`
- **THEN** the service refuses with `reciprocal-pointer-unsupported`
- **AND** the message names linking

#### Scenario: A child family added to a birth

- **WHEN** a `FAMC` is added to a `BIRT`
- **THEN** the service refuses with `reciprocal-pointer-unsupported`

#### Scenario: A structure that holds a paired pointer is removed

- **WHEN** a `BIRT` is removed that holds a `FAMC` beneath it
- **THEN** the service refuses with `reciprocal-pointer-unsupported`

#### Scenario: A pointer with no reciprocal

- **WHEN** a `SOUR` pointer to a record the document holds is added to a `NAME` of a 5.5.1 document
- **THEN** the edit is returned
