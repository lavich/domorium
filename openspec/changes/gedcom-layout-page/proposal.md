## Why

The Domorium plugin for Obsidian is about to keep a graph the reader arranges by hand in the GEDCOM file itself, as an extension record `_DMR_LAYOUT` ([lavich/domorium-obsidian, change `graph-manual-arrangement`](https://github.com/lavich/domorium-obsidian/tree/lavich/graph-manual-arrangement/openspec/changes/graph-manual-arrangement)). In a GEDCOM 7 file the record's tag is declared in `HEAD.SCHMA` as `2 TAG _DMR_LAYOUT https://domorium.com/gedcom/layout/v1`, and that address is where another program looks for what the record means. Nothing answers there today. The page has to be published before the plugin release that first writes the record.

## What Changes

The user's decisions, in their words and by date:

- 2026-12-10: «давай domorium.com/gedcom/layout делать».
- 2026-12-10, on the address: «/gedcom/layout/ + редирект» — the page at `/gedcom/layout/v1/`, as every page of the site, and the URI in the file stays `https://domorium.com/gedcom/layout/v1`, which GitHub Pages redirects.
- 2026-12-10, on where it is linked: «Со страницы /obsidian/, В sitemap, В подвале сайта».
- 2026-12-10, on an ADR: «Да, короткий ADR» — Domorium's GEDCOM extensions are published at `domorium.com/gedcom/<name>/`.
- 2026-12-10, on describing each tag: «да, делай 2 и 3 в этом PR» — a section per tag at its own anchor, and a YAML file per structure in the GEDCOM registries' format.
- 2026-12-10, after review: «Своё правило + prerelease» — one URI and `_VERS` for every form, the departure from the registries' rule stated, the YAML marked `prerelease: true` until the plugin release; «По URI, иначе по тегу» — the record is found by the URI its tag is mapped to, else by `_DMR_LAYOUT`; «Мержить сайт перед релизом» — this PR is merged right before the plugin release that writes the record.
- 2026-12-10: «да, добавляй /v1» — the URI is `https://domorium.com/gedcom/layout/v1`; a form that changes what an existing line means takes `/v2` and `_VERS 2`, a form that only adds tags keeps both; «стоит ли сразу расширить набор тэгов?» — answered no: tags are added with the feature that writes them; «да, сделай общую страницу со ссылкой на v1» — an overview at `/gedcom/layout/` listing the versions, which the footer and `/obsidian/` link to.

The proposed scope:

- A page at `/gedcom/layout/v1/` describing the layout record, version 1, for a program that reads or writes it: the declaration, the record and its structures, the places and how to draw them at another card size, how to read a record and what to do with what it does not know, how the form grows, and how to remove the record.
- The page is linked from the footer of every page, from `/obsidian/`, and listed in `sitemap.xml` as every page is.
- ADR 0020: Domorium documents each GEDCOM extension it writes at `https://domorium.com/gedcom/<name>`, served at `/gedcom/<name>/`, and grows an extension without breaking its readers.

**Layers and hosts.** Only `apps/web-editor`, and only its site: no package changes, the dependency direction is untouched. No editor host changes; the Obsidian plugin, in its own repository, writes the record this page describes.

## Capabilities

### New Capabilities

- `web-editor/gedcom-extension-pages`: a page for each GEDCOM extension Domorium writes — where it is published, what it must say, and how the site leads to it — with the layout record as the first.

### Modified Capabilities

None. The open change `2026-09-10-site-pages-around-the-editor` already lists every published page in the sitemap and checks every internal link; the new page falls under those requirements without a change to them.

## Non-goals

- Changing the record's form. It is decided in the plugin's change; this page states it.
- Validating the record in `@domorium/validator` beyond what ADR 0008 already does with an extension subtree.
- A page for any other extension: none is written yet.

## Impact

- `apps/web-editor/src/site/paths.ts`, `routes.tsx`: the path and the page's head.
- `apps/web-editor/src/site/LayoutRecordPage.tsx` (new): the page.
- `apps/web-editor/src/site/layoutRecord.ts` (new, with its test): the five structures, once, and their YAML.
- `apps/web-editor/scripts/prerender-site.mjs`, `src/site/entry-server.tsx`: writing the YAML files.
- `apps/web-editor/src/site/schema.ts`: the `TechArticle` structured data.
- `apps/web-editor/src/site/PageShell.tsx`: the footer link.
- `apps/web-editor/src/site/integrations.ts`, `IntegrationPage.tsx`: the link from `/obsidian/`.
- `apps/web-editor/src/site/routes.test.tsx`: the page's tests.
- `docs/adr/0020-publish-gedcom-extensions-on-the-site.md` and its row in `docs/adr/README.md`.
