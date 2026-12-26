## Context

The site is React pages prerendered at build time (`apps/web-editor/scripts/prerender-site.mjs`), one `index.html` per path under `apps/web-editor/dist`, deployed to GitHub Pages (`.github/workflows/ci.yml:177`). Every path is a key of `PATHS` (`apps/web-editor/src/site/paths.ts`), ends with a slash, and is a page of `pages` (`routes.tsx`); `routes.test.tsx` checks that every page has a unique title of at most 60 characters, a description of 150–160, structured data, an `<h1>`, and that every internal link leads to a published path — and that the landing page links to every path. The footer (`PageShell.tsx`) links Home, the navigation and GitHub.

The record's form is decided in the plugin's change `graph-manual-arrangement` (`openspec/changes/graph-manual-arrangement/specs/genealogy-graph-arrangement/spec.md` in lavich/domorium-obsidian); this page restates it for other programs and must not differ from it.

## Goals / Non-Goals

**Goals:** a page another developer can implement the record from; the address the file declares reaching it.

**Non-Goals:** a general section of GEDCOM documentation; interactive content.

## Decisions

### The page is plain prose, tables and code, prerendered

`LayoutRecordPage.tsx` renders with `PageShell` like every page: a heading, a short lede, the example record in a `<pre>`, a table of the structures, and sections for the places, reading, growing and removing. No script, no images: everything is in the HTML.

### The address

`PATHS.layout = "/gedcom/layout/v1/"`. GitHub Pages answers `/gedcom/layout/v1` with a redirect to `/gedcom/layout/v1/`, so the URI in the file, without the slash, reaches the page. The URI is an identifier and does not change with the site's convention.

### One definition for the page and the YAML

`layoutRecord.ts` defines the five structures — tag, URI, label, payload, specification, substructures and superstructures with cardinalities — and renders each to the FamilySearch GEDCOM YAML format with a small writer of its own (the site has no YAML dependency, and the format here is a fixed shape of strings and maps). The page draws its table and a section per structure from it; `prerender-site.mjs` writes the YAML files beside the page. Only `_DMR_LAYOUT` is declared in a file, at `https://domorium.com/gedcom/layout/v1`; the structures inside it have `…/layout#<tag>`, which reaches the page's section for that tag. Declaring every tag in `HEAD.SCHMA`, as GEDCOM 7 recommends, would add a line per tag to every file and give the short tags a meaning across the whole file (ADR 0020).

### The overview and the version pages

`PATHS.layout` is the overview, `/gedcom/layout/`, and `PATHS.layoutV1` the page of version 1. The rest of the site links the overview, so a new version changes no link outside it. The landing page reaches the version pages through the footer and the overview; the test that every path is linked from the landing page becomes the spec's own (the editor and every integration) plus a crawl from the landing page that must reach every published page.

### Links

The footer gains a second line of links, "GEDCOM extensions", with the layout record; the landing page reaches it through the footer, which satisfies the test that it links to every path. `Integration` gains an optional `formats` list rendered on its page under the features; Obsidian's names the layout record.

### Structured data

A `TechArticle` with the page's name, description, URL and publisher, and a breadcrumb.

### The architecture decision

The address rule and the compatibility rule are a file-format decision for every Domorium product, so they are ADR 0020; the record's own form is a behaviour of the plugin and stays in its spec (ADR-0018).

## Risks / Trade-offs

- [The page and the plugin's spec drift apart] → any change to the form changes both in one go, with `_VERS` raised where the meaning changes; the page's reading rules were checked line by line against the plugin's spec in review.
- [The page and `/obsidian/` describe a feature the released plugin does not have yet, and the site deploys on every merge to `main`] → the user's decision, 2026-12-10: this PR is merged right before the plugin release that writes the record, with the text as it is.
- [Keeping the URI for a form that only adds tags departs from the GEDCOM registries' versioning rule] → the user's decisions, 2026-12-10: a breaking form takes `/v2`, an added tag keeps `/v1`, said so in ADR 0020 and on the page; the YAML is `prerelease: true` until the plugin release.
