# 0020. Publish each GEDCOM extension Domorium writes on the site

- **Status:** Accepted
- **Date:** 2026-12-10

## Context

The Obsidian plugin is about to write the first extension record a Domorium
product puts into a user's file: `_DMR_LAYOUT`, the arrangement of a family
graph made by hand. A GEDCOM 7 file declares an extension tag in `HEAD.SCHMA`
with a URI, and FamilySearch GEDCOM 7.0 recommends that the URI be a URL that
leads to the extension's documentation, with a YAML file in the GEDCOM
registries' format describing it. A tag left undeclared is allowed: its meaning
is then given by its superstructure and its tag. GEDCOM 5.5.1 has no declaration
at all.

Whatever address goes into a file stays there: files are copied, archived and
read by other programs for years, and none of them will follow a moved URI. The
site is static pages on GitHub Pages, every path ending in a slash.

## Decision

Every GEDCOM extension a Domorium product writes is documented on the site
before the first release that writes it:

- its URI is `https://domorium.com/gedcom/<name>`, and its page is served at
  `/gedcom/<name>/`, reached through the host's redirect;
- the page describes every structure of the extension, each at an anchor of its
  own, and the site publishes beside it one YAML file per structure in the
  FamilySearch GEDCOM YAML format, generated from the same definition as the
  page;
- only the extension's top tag is declared in a file; the tags inside it stay
  undocumented, taking their meaning from it, and their URIs, `<URI>#<tag>`,
  appear only in the YAML;
- an extension carries a version of its form; a later form that only adds tags
  keeps it, a form that changes what an existing line means raises it, a reader
  leaves a version it does not know as it is, and a writer keeps a tag it does
  not know where it stands.

## Consequences

- Another program can implement an extension from its page, or from its YAML,
  without the product that writes it.
- A file carries one declaration per extension, not one per tag, and the short
  tags inside an extension never claim a meaning across the whole file.
- The page and the YAML cannot drift apart; the page and the product's own spec
  still can, and a change to an extension's form changes both in step.
- A published URI is never moved or reused. Removing a page would break every
  file that names it, so an abandoned extension keeps its page.

## Alternatives considered

- **Declaring every tag of an extension in `HEAD.SCHMA`.** Recommended by the
  specification, but it costs a line per tag in every file, and a short tag such
  as `_POS` would then carry this meaning everywhere in the file, colliding with
  another product's `_POS` wherever the two could stand together.
- **A URI on GitHub.** Free and immediate, but it ties every file to a
  repository's layout and to a host the project may leave.
- **Registering in FamilySearch's GEDCOM registries only.** Worth doing later
  for discovery, but the registry's URIs would then be the identity, decided by
  a review outside the project, and the plugin cannot wait for it.
