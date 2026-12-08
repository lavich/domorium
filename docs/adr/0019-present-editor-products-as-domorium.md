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

- The marketplace name is **Domorium** on VS Code, JetBrains and Obsidian.
  GEDCOM stays in each listing's description, and in the VS Code keywords.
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

A search for "gedcom" no longer matches any listing by its name, only by its
description and keywords, which marketplaces rank lower. A reader sees the
format only once they read past the name.

## Alternatives considered

**Keep GEDCOM as the display name (ADR 0007).** Rejected: the format's name
says what the product supports, not whose it is, and the publisher line alone
does not carry the brand.

**Domorium GEDCOM on VS Code and JetBrains.** Rejected: one name across every
marketplace matters more than the weight a name carries in search, and the
format is named one line below it.
