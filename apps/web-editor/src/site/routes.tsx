import type { ReactElement } from "react";

import { INTEGRATIONS } from "./integrations";
import { IntegrationPage } from "./IntegrationPage";
import { LandingPage } from "./LandingPage";
import { LayoutOverviewPage } from "./LayoutOverviewPage";
import { LayoutRecordPage } from "./LayoutRecordPage";
import { NotFoundPage } from "./NotFoundPage";
import { absolute, PATHS, type SitePath } from "./paths";
import {
  breadcrumb,
  EDITOR_SOFTWARE,
  EDITOR_STRUCTURED_DATA,
  software,
  techArticle,
} from "./schema";
import { versionsScript } from "./versions";
import { widgetScript } from "./widget";

export { absolute, PATHS, SITE_ORIGIN, type SitePath } from "./paths";

export interface SitePage {
  path: SitePath;
  title: string;
  description: string;
  structuredData: object[];
  /** Null where the application shell answers the path: `editor/index.html`. */
  body: ReactElement | null;
  /** Inline scripts this page needs, beyond the theme every page carries. */
  scripts?: string[];
}

export const pages: SitePage[] = [
  {
    path: PATHS.home,
    title: "Domorium — GEDCOM editor and validator",
    description:
      "Open, validate and edit GEDCOM files in your browser — nothing is uploaded. Domorium brings the same GEDCOM support to VS Code, Obsidian and JetBrains IDEs.",
    structuredData: [
      {
        "@context": "https://schema.org",
        "@type": "WebSite",
        name: "Domorium",
        url: absolute(PATHS.home),
        description:
          "Editor tooling for GEDCOM: validation, autocomplete and navigation for .ged files.",
      },
      EDITOR_SOFTWARE,
    ],
    body: <LandingPage />,
    scripts: [widgetScript, versionsScript],
  },
  {
    path: PATHS.editor,
    title: "GEDCOM editor in the browser — Domorium",
    description:
      "Open a .ged file in your browser, read every structural problem on the line that caused it, and save it back. Nothing is uploaded and nothing is converted.",
    structuredData: EDITOR_STRUCTURED_DATA,
    body: null,
  },
  ...INTEGRATIONS.map((integration) => ({
    path: integration.path,
    title: integration.title,
    description: integration.description,
    structuredData: [
      software({
        name: integration.heading,
        description: integration.description,
        path: integration.path,
        operatingSystem: integration.operatingSystem,
        ...(integration.requirement ? { softwareRequirements: "Node.js" } : {}),
      }),
      breadcrumb(integration.heading, integration.path),
    ],
    body: <IntegrationPage integration={integration} />,
    scripts: [versionsScript],
  })),
  {
    path: PATHS.layout,
    title: "Graph layout record — GEDCOM extension versions",
    description:
      "The _DMR_LAYOUT record keeps a family graph arranged by hand in a GEDCOM file. Every version of its form, each with the URI a file declares and its own page.",
    structuredData: [
      techArticle({
        headline: "The graph layout record",
        description:
          "The versions of the _DMR_LAYOUT extension record, which keeps a family graph arranged by hand in a GEDCOM file.",
        path: PATHS.layout,
      }),
      breadcrumb("Graph layout record", PATHS.layout),
    ],
    body: <LayoutOverviewPage />,
  },
  {
    path: PATHS.layoutV1,
    title: "Graph layout record v1 — a GEDCOM extension by Domorium",
    description:
      "The _DMR_LAYOUT record keeps a family graph arranged by hand in the GEDCOM file itself: its tags, its places and how any program can draw them at its card size.",
    structuredData: [
      techArticle({
        headline: "The graph layout record",
        description:
          "How the _DMR_LAYOUT extension record keeps a family graph arranged by hand in a GEDCOM file, and how another program reads and writes it.",
        path: PATHS.layoutV1,
      }),
      breadcrumb("Graph layout record, version 1", PATHS.layoutV1),
    ],
    body: <LayoutRecordPage />,
  },
];

export const notFound = {
  title: "Page not found — Domorium",
  description:
    "There is no page at this address. The GEDCOM editor and the VS Code, Obsidian and JetBrains integrations are all one step away.",
  body: <NotFoundPage />,
};

export const pageAt = (path: string): SitePage | undefined =>
  pages.find((page) => page.path === path);
