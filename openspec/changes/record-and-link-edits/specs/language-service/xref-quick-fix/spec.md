## MODIFIED Requirements

### Requirement: Creating the record the author named comes first

Where an xref resolves nowhere and a record of that type can be created, that action
SHALL be offered before any replacement, because the author wrote an identifier for a
record they mean to have.

The created record SHALL be kept only where the document still validates with it,
unchanged from before this capability existed.

Where the standard pairs the pointers to the missing record with pointers on the records
that hold them, the created record SHALL carry the other half of every one of them, so
that the document holds both sides of each link and not one: for each person whose `FAMC`,
or the `FAMC` of one of whose events, names the missing `FAM`, the `FAM` gets a `CHIL`
pointing at that person; for each family whose `CHIL` names the missing `INDI`, the `INDI`
gets a `FAMC` pointing at the family, and a `HUSB` or `WIFE` gives it a `FAMS`. The action
SHALL be one action, and its title SHALL name the records that point at the new one.

A `FAMS` does not say whether the person is the husband or the wife, and the service SHALL
NOT choose from `SEX` or a name. Where one person names the missing `FAM` with a `FAMS`, it
SHALL offer two creation actions, one giving that person the `HUSB` and one the `WIFE`, in
that order, both before any replacement. Where two or more `FAMS` name it, the service
SHALL offer no creation, because it cannot know both roles.

#### Scenario: An xref resolving nowhere, with a near candidate as well

- **WHEN** creation is possible and a plausible replacement was also found
- **THEN** creation is offered first and the replacement second

#### Scenario: A record type that cannot be created bare

- **WHEN** the required record type has a payload the service cannot supply
- **THEN** no creation is offered, and the actions are whatever else applies

#### Scenario: A pointer with no pair

- **WHEN** the unresolved pointer is a `SOUR` that the standard pairs with nothing
- **THEN** the created record is the opening line alone, as before

#### Scenario: A child family that does not exist

- **WHEN** a person holds `1 FAMC @F9@` and no `@F9@` is declared
- **THEN** the creation action writes `0 @F9@ FAM` with `1 CHIL` pointing at that person

#### Scenario: Two children name a family that does not exist

- **WHEN** two people hold `1 FAMC @F9@` and no `@F9@` is declared
- **THEN** the creation action writes `0 @F9@ FAM` with a `CHIL` for each of them

#### Scenario: A child family of a birth

- **WHEN** a `BIRT` holds `2 FAMC @F9@` and no `@F9@` is declared
- **THEN** the creation action writes `0 @F9@ FAM` with `1 CHIL` pointing at the person who holds the `BIRT`

#### Scenario: A child that does not exist

- **WHEN** a family holds `1 CHIL @I9@` and no `@I9@` is declared
- **THEN** the creation action writes `0 @I9@ INDI` with `1 FAMC` pointing at the family

#### Scenario: A spouse that does not exist

- **WHEN** a family holds `1 WIFE @I9@` and no `@I9@` is declared
- **THEN** the creation action writes `0 @I9@ INDI` with `1 FAMS` pointing at the family

#### Scenario: Two people name a spouse family

- **WHEN** a husband and a wife each hold `1 FAMS @F9@` and no `@F9@` is declared
- **THEN** no creation action is offered

#### Scenario: A spouse family whose role is unknown

- **WHEN** a person holds `1 FAMS @F9@` and no `@F9@` is declared
- **THEN** two creation actions are offered, one writing `1 HUSB` and one `1 WIFE` pointing at that person
- **AND** both come before any replacement
