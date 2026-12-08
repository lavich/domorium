# 0019. Present editor products as Domorium

- **Status:** Accepted
- **Date:** 2026-12-08
- **Supersedes:** [0007](0007-present-editor-products-as-gedcom.md)

## Context

ADR 0007 named the VS Code, JetBrains and Obsidian products **GEDCOM**, and the
platform pages and READMEs "GEDCOM for Visual Studio Code", "GEDCOM for
Obsidian" and "GEDCOM for JetBrains IDEs". In a marketplace that reads as a
generic format plugin with no name of its own: the Domorium brand appears only
as the publisher, and the product is hard to tell from the format, which is
what ADR 0006 set out to avoid.

GEDCOM remains what people search for, so it still has to appear wherever a
listing or a page is matched against a query.

## Decision

Name the products after Domorium and keep GEDCOM beside it.

- Marketplace names: **Domorium GEDCOM** for VS Code and JetBrains, and
  **Domorium** for Obsidian, whose directory asks that a plugin's name not
  repeat the word Obsidian and lists the plugin under GEDCOM through its
  description.
- Platform pages and READMEs lead with "Domorium for Visual Studio Code",
  "Domorium for Obsidian" and "Domorium for JetBrains IDEs"; their titles and
  descriptions name GEDCOM.
- The permanent IDs stay: `domorium.gedcom` for VS Code and JetBrains,
  `domorium` for Obsidian.

## Consequences

The name in each marketplace changes with the next release; installs and IDs
are unaffected. The Obsidian community list keeps its own copy of the name in
`community-plugins.json` in `obsidianmd/obsidian-releases`, which changes only
through a pull request there.

A search for "gedcom" now matches the VS Code and JetBrains listings through
their names and the Obsidian listing through its description alone.

## Alternatives considered

**Keep GEDCOM as the display name (ADR 0007).** Rejected: the format's name
says what the product supports, not whose it is, and the publisher line alone
does not carry the brand.

**Domorium alone everywhere.** Rejected for VS Code and JetBrains, where the
name weighs most in search and a reader should see the format before opening
the listing.
