# web-editor/gedcom-extension-pages Specification

## Purpose

A page on the site for each GEDCOM extension Domorium writes, so that a program meeting the extension's tag in a file can learn what it means at the address the file declares for it.

## Requirements

### Requirement: Each extension Domorium writes has a page at its URI

Each GEDCOM extension a Domorium product writes into a file SHALL be described by a page of the site. The URI the product declares for the extension's tag in `HEAD.SCHMA` SHALL be `https://domorium.com/gedcom/<name>/v<N>`, `N` counting the forms of the extension that change what an existing line means, and the page SHALL be published at `/gedcom/<name>/v<N>/`, so that the declared URI reaches it through the host's redirect. The page SHALL be published before the first release of a product that writes the extension.

#### Scenario: The layout record's URI

- **WHEN** a program follows `https://domorium.com/gedcom/layout/v1`, the URI a GEDCOM 7 file declares for `_DMR_LAYOUT`
- **THEN** it reaches the page at `/gedcom/layout/v1/` describing the layout record

#### Scenario: Prerendered

- **WHEN** `/gedcom/layout/v1/` is fetched and no JavaScript executes
- **THEN** the whole description is in the HTML

### Requirement: An extension has an overview of its versions

Each extension SHALL also have a page at `/gedcom/<name>/` that says what the extension is and lists every version of its form, each with its URI, whether it is current, and a link to its page. Each version's page SHALL link back to it. The links into an extension from the rest of the site SHALL lead to this page, which does not move when a version is added.

#### Scenario: The layout record's overview

- **WHEN** `/gedcom/layout/` is rendered
- **THEN** it lists version 1 with `https://domorium.com/gedcom/layout/v1` and links to `/gedcom/layout/v1/`, which links back

### Requirement: Each structure is described on its own, for a person and for a program

An extension's page SHALL describe each of its structures in a section of its own, at an anchor named by the structure's tag, giving its URI, its payload, the structures it stands under and those it holds with their cardinalities. The site SHALL publish beside the page one file per structure, `/gedcom/<name>/<tag>.yaml`, in the FamilySearch GEDCOM YAML format the GEDCOM registries use, and the page SHALL link each section to its file. The page and the files SHALL be generated from one definition. The URI of the extension's top structure SHALL be the URI a file declares; the URI of a structure inside it SHALL be that URI followed by `#` and the structure's tag, and SHALL NOT be written into a GEDCOM file, which declares only the top tag. Until the first release of the product that writes an extension, its YAML files SHALL be marked `prerelease: true`.

#### Scenario: A section and a file per structure

- **WHEN** the layout record's page is built
- **THEN** it has sections `#_DMR_LAYOUT`, `#_VERS`, `#_CARD`, `#_FAM` and `#_POS`, and the site holds `/gedcom/layout/v1/_POS.yaml` and its four siblings

#### Scenario: The files check against the registries' schema

- **WHEN** the five files are run through the schema checker of FamilySearch's GEDCOM registries
- **THEN** all five pass

#### Scenario: Both ends agree

- **WHEN** `_CARD` holds `_POS` exactly once
- **THEN** `_POS` names `_CARD` as a superstructure exactly once

### Requirement: The layout record's page describes the record completely

The page at `/gedcom/layout/v1/` SHALL describe version 1 of the layout record so that a program can read and write it without Domorium. It SHALL state:

- that the record keeps the arrangement of a family graph made by hand, written by the Domorium plugin for Obsidian, and that nothing else in the file depends on it;
- an example record;
- the declaration: in a GEDCOM 7 file `2 TAG _DMR_LAYOUT https://domorium.com/gedcom/layout/v1` under the file's `HEAD.SCHMA`, or a new one at the end of `HEAD`, a declaration already there left as it is, with no declaration needed for the record's substructures; none in a GEDCOM 5.5.1 file or a file that states no version;
- finding the record: the first top-level record with an identifier whose tag the file's `SCHMA` maps to the URI, or, where no tag maps to it, whose tag is `_DMR_LAYOUT`; and the identifier Domorium writes, `@DMR_LAYOUT@` or the first free `@DMR_LAYOUT<n>@`;
- the structures: the record `_DMR_LAYOUT` with an identifier; `_VERS`, `1`; `_CARD`, a pointer to an individual, any number, each with one `_POS` giving the centre of that person's card; `_FAM`, a pointer to a family, any number, each with one `_POS` giving the centre of the family's node, written only for a node placed by hand;
- the places: `_POS` as two numbers `x y`, written with at most one digit after the point, no exponent and no `-0`, and read as an optional minus, digits and an optional fraction; `x` along a generation's row toward its end and `y` across the generations toward the younger, with no generation written and `y` no generation number; one abstract unit on both axes, which Domorium takes as a card's width and the gap to its neighbour in a graph drawn from top to bottom; one origin `0 0` for all places, of which only differences carry meaning; no direction written, the program turning the places as it draws;
- how to draw them at another size: multiply both numbers by one coefficient taken from the program's own card size, with a worked example;
- reading: a person with no `_CARD` placed as the program sees fit; a `_CARD` or `_FAM` naming no record of the file, a second one for the same record, and a `_POS` that is missing or not two numbers read as absent; a family with no `_FAM` has its node where the program puts it, Domorium between the spouses; a record whose `_VERS` the program does not know, or with none, left as it is; of several layout records the first used and the others left as they are;
- growing: a tag the program does not know skipped when reading and kept where it stands when writing — a line of the record, with its substructures, after the known lines, a line under a `_CARD` or `_FAM` under it after its `_POS`, removed with it; a later form that only adds tags keeps `_VERS 1` and the URI, one that changes what an existing line means takes `…/layout/v2` and `_VERS 2`, and the page says that keeping the URI for added tags departs from the GEDCOM registries' rule;
- writing: a record rewritten in place, a new one before `0 TRLR` or at the end of a file with no trailer, in the file's line ending;
- removing: deleting the record, its declaration where no other record needs it, and a `SCHMA` left empty, returns a graph to its automatic layout.

#### Scenario: Drawing at another card size

- **WHEN** a reader of the page follows its worked example with a coefficient of 240 and `_POS 3.3 -1.5`
- **THEN** the page gives 792 along the row and 360 toward the older generations

#### Scenario: Every structure named

- **WHEN** the page is rendered
- **THEN** it names `_DMR_LAYOUT`, `_VERS`, `_CARD`, `_FAM` and `_POS`, and the URI `https://domorium.com/gedcom/layout/v1`

### Requirement: The site leads to the extension pages

The footer of every page SHALL link to each extension page. The page of the integration whose product writes an extension SHALL link to its page. The extension pages SHALL be listed in `sitemap.xml` as every page is, and each SHALL carry a title, a description and structured data of its own, as every page does.

#### Scenario: From the footer

- **WHEN** any page of the site is rendered
- **THEN** its footer links to `/gedcom/layout/`

#### Scenario: From the Obsidian page

- **WHEN** `/obsidian/` is rendered
- **THEN** it links to `/gedcom/layout/`, naming the layout record

#### Scenario: Every page reachable

- **WHEN** the internal links are followed from the landing page
- **THEN** every published page is reached, the version pages through their overview
