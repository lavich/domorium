# 0020. Publish each GEDCOM extension Domorium writes on the site

- **Status:** Accepted
- **Date:** 2026-12-10

## Context

The Obsidian plugin is about to write the first extension record a Domorium
product puts into a user's file: `_DMR_LAYOUT`, the arrangement of a family
graph made by hand. A GEDCOM 7 file declares an extension tag in `HEAD.SCHMA`
with a URI. FamilySearch GEDCOM 7.0 recommends that the URI be a URL, and that
the URL serve a YAML file in the GEDCOM registries' format describing the
extension. It recommends against undocumented extension tags, but allows them:
the meaning of a tag left undeclared is given by its superstructure and its
tag. A documented tag may be renamed freely by changing the schema; its URI is
its identity. The registries' format gives a released URI fixed meaning: any
revision but a patch takes a new URI. GEDCOM 5.5.1 has no declaration
at all.

Whatever address goes into a file stays there: files are copied, archived and
read by other programs for years, and none of them will follow a moved URI. The
site is static pages on GitHub Pages, every path ending in a slash.

## Decision

Every GEDCOM extension a Domorium product writes is documented on the site
before the first release that writes it:

- its URI is `https://domorium.com/gedcom/<name>/v<N>`, `N` counting the forms
  of the extension that change what an existing line means, and its page is
  served at `/gedcom/<name>/v<N>/`, reached through the host's redirect;
- the page describes every structure of the extension, each at an anchor of its
  own, and the site publishes beside it one YAML file per structure in the
  FamilySearch GEDCOM YAML format, generated from the same definition as the
  page;
- only the extension's top tag is declared in a file; the tags inside it stay
  undocumented, taking their meaning from it. Their URIs, `<URI>#<tag>`, are
  never written into a file: they name the structures in the YAML and lead to
  each structure's section of the page;
- a product finds its extension in a GEDCOM 7 file by the URI, through whatever
  tag the file's `HEAD.SCHMA` maps to it, and by its own tag where nothing maps
  to it, but always writes its own tag;
- an extension also carries the version of its form in the record, since a
  GEDCOM 5.5.1 file declares no URI; a form that changes what an existing line
  means takes the next URI and the next version, a later form that only adds
  tags keeps both, a reader leaves a version it does not know as it is, and a
  writer keeps a tag it does not know where it stands. Until
  the first release of a product that writes the extension, its YAML is marked
  `prerelease: true`.

## Consequences

- Another program can implement an extension from its page, or from its YAML,
  without the product that writes it.
- A file carries one declaration per extension, not one per tag, and the short
  tags inside an extension never claim a meaning across the whole file.
- The page and the YAML cannot drift apart; the page and the product's own spec
  still can, and a change to an extension's form changes both in step.
- A published URI is never moved or reused. Removing a page would break every
  file that names it, so an abandoned extension keeps its page.
- A URI never changes its meaning: a breaking form is another URI, as the
  registries require. Keeping the URI for a form that only adds tags still
  departs from their rule that any revision but a patch takes a new URI; a
  program that follows it may take a YAML as complete and meet a tag it does not
  list, which it skips. An extension under this rule is submitted to the
  registries saying so.
- The version is stated twice in a GEDCOM 7 file, in the URI and in the record,
  and the two must agree.
- The tags inside an extension are undocumented, which GEDCOM 7 recommends
  against. A program that maps only documented tags cannot name them; it reads
  them through the extension's own definition or not at all.
- The URI serves the HTML page, not the YAML the specification recommends
  serving there: GitHub Pages cannot answer one address with either. The page
  links each structure's YAML.

## Alternatives considered

- **One URI for every form, the version only in the record.** Fewer addresses,
  but a URI would change its meaning with a breaking form, which the registries
  forbid and a program caching an extension's YAML cannot detect.
- **A new URI for every revision, adding tags included.** What the registries
  ask, but each small addition would leave every reader that knows only the
  older URI unable to read a record it could otherwise read in full.

- **Declaring every tag of an extension in `HEAD.SCHMA`.** Recommended by the
  specification, but it costs a line per tag in every file, and a short tag such
  as `_POS` would then carry this meaning everywhere in the file, colliding with
  another product's `_POS` wherever the two could stand together.
- **A URI on GitHub.** Free and immediate, but it ties every file to a
  repository's layout and to a host the project may leave.
- **Registering in FamilySearch's GEDCOM registries only.** Worth doing later
  for discovery, but the registry's URIs would then be the identity, decided by
  a review outside the project, and the plugin cannot wait for it.
