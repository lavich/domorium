This change adds a capability and modifies none; it does not depend on the open change `2026-09-10-site-pages-around-the-editor`, whose requirements already cover a new page.

## 1. The page

- [x] 1.1 Add `layout: "/gedcom/layout/v1/"` to `PATHS`, the page `LayoutRecordPage.tsx` with every section the spec names, and its entry in `pages` with a title, a description and a `TechArticle` and breadcrumb. In `routes.test.tsx`, expect the page to name `_DMR_LAYOUT`, `_VERS`, `_CARD`, `_FAM`, `_POS` and the URI, and the worked example 792 and 360. Verify with `npm run test:run -w apps/web-editor`
- [x] 1.2 Link the page from the footer of every page and from `/obsidian/` through an optional `formats` list on `Integration`. In `routes.test.tsx`, expect every page's footer to link to `/gedcom/layout/v1/` and `/obsidian/` to link to it. Verify with `npm run test:run -w apps/web-editor`
- [x] 1.3 Build the site and check `dist/gedcom/layout/v1/index.html` holds the whole page and `sitemap.xml` lists it; look at the page at desktop and phone width in both themes. Verify with `npm run build -w apps/web-editor`
- [x] 1.4 Define the five structures once in `layoutRecord.ts`, draw a section per structure at its tag's anchor with a link to its YAML file, and write the files from `prerender-site.mjs`. In `layoutRecord.test.ts`, expect each URI defined once, the record the only structure with no superstructure, both ends of every relation agreeing, `_CARD` and `_FAM` pointing at an individual and a family, and the YAML of `_POS` as a snapshot; run the five built files through the schema checker of FamilySearch's GEDCOM registries. Verify with `npm run test:run -w apps/web-editor`
- [x] 1.5 Add the overview at `/gedcom/layout/` listing the versions and linking each, the version page linking back, and the footer and `/obsidian/` linking the overview. In `routes.test.tsx`, expect the overview and the version page to link each other and every page to be reached from the landing page by its links. Verify with `npm run test:run -w apps/web-editor`

## 2. The decision

- [x] 2.1 Write `docs/adr/0020-publish-gedcom-extensions-on-the-site.md` from the template and add its row to `docs/adr/README.md`. Verify with `npm run check:docs`

## 3. Gate

- [x] 3.1 Run `openspec validate gedcom-layout-page --strict`, `npx prettier --check openspec/changes/gedcom-layout-page` and `npm run check`; record whether `check:jetbrains` ran or was skipped for lack of a JDK (ran, and passed)
