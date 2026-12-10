import { LINKS } from "@/constants/links";

import { PATHS, type SitePath } from "./paths";
import type { Product } from "./versions";

export interface Integration {
  path: SitePath;
  product: Product;
  /** The nav's label, and the anchor text a sibling page uses. */
  name: string;
  /** Per ADR-0019 a platform page leads with Domorium and the platform. */
  heading: string;
  title: string;
  description: string;
  lede: string;
  /** One line for the landing page's card. */
  note: string;
  features: string[];
  /** The GEDCOM extensions this product writes, each a page of the site. */
  formats?: { href: SitePath; label: string }[];
  /** Where the plugin is developed; the Obsidian one has its own repository. */
  repository: string;
  /** What the platform itself asks of the reader, or nothing. */
  requirement: string | null;
  install: { lead: string; command?: string; steps?: string[] };
  marketplace: { href: string; label: string };
  /** For the structured data, in schema.org's vocabulary. */
  operatingSystem: string;
}

export const INTEGRATIONS: Integration[] = [
  {
    path: PATHS.vscode,
    product: "vscode",
    name: "VS Code",
    repository: LINKS.github,
    note: "A web extension as well, so it runs in vscode.dev with no local runtime.",
    heading: "Domorium for Visual Studio Code",
    title: "Domorium for Visual Studio Code — GEDCOM language support",
    description:
      "GEDCOM language support for Visual Studio Code by Domorium: autocomplete, validation as you type, hover, go to definition and safe cross-reference rename.",
    lede: "Read and edit .ged and .gedcom files with structure-aware suggestions and diagnostics as you type. The extension runs as a web extension, so it works in vscode.dev with no local runtime.",
    features: [
      "Context-aware autocomplete that knows which tags are legal at this level, in this structure",
      "Real-time structural validation against the GEDCOM 5.5.1 and 7.0 specifications",
      "Syntax highlighting from the moment a file opens, refined by the language server once it connects",
      "GEDCOM highlighted inside a gedcom code block in Markdown",
      "Hover information for GEDCOM tags, and the record a cross-reference names",
      "Go to definition, find all references with read/write highlights, and safe atomic rename",
      "Quick fixes for broken references, invalid levels and a missing header or trailer",
      "Code folding for records and nested structures",
    ],
    requirement: null,
    install: {
      lead: "Install it from the Marketplace, or from the command line:",
      command: "code --install-extension domorium.gedcom",
    },
    marketplace: {
      href: LINKS.vscode,
      label: "Get it on the Visual Studio Marketplace",
    },
    operatingSystem: "Windows, macOS, Linux, Web",
  },
  {
    path: PATHS.obsidian,
    product: "obsidian",
    name: "Obsidian",
    repository: "https://github.com/lavich/domorium-obsidian",
    note: "Desktop and mobile. A family graph, a timeline and record cards over vault files edited in place.",
    heading: "Domorium for Obsidian",
    title: "Domorium for Obsidian — GEDCOM genealogy files",
    description:
      "Domorium for Obsidian: a family graph, a timeline and record cards over the GEDCOM files in your vault, and a source editor that checks them as you type.",
    lede: "Read the GEDCOM files in your vault as a family graph, a timeline and a list, and edit a record in its card or in the source. Nothing is converted to Markdown, and the plugin works on desktop and on mobile.",
    features: [
      "A family graph of the whole file, and the branch of one person",
      "A timeline of lives drawn as bars, with a person's parents, spouses and children on a click",
      "A list of every kind of record, searched and sorted",
      "A record card that edits the record's own lines, one undo each",
      "Context-aware autocomplete and validation against GEDCOM 5.5.1 and 7.0 in the source",
      "Vault files are edited in place, never converted to another format",
    ],
    formats: [
      {
        href: PATHS.layout,
        label: "The graph layout record, which keeps a graph arranged by hand",
      },
    ],
    requirement: null,
    install: {
      lead: "Install it from Obsidian's own plugin browser:",
      steps: [
        "Settings → Community plugins → Browse",
        "Search for Domorium, then install and enable it",
      ],
    },
    marketplace: {
      href: LINKS.obsidian,
      label: "Get it from the Obsidian plugin directory",
    },
    operatingSystem: "Windows, macOS, Linux, Android, iOS",
  },
  {
    path: PATHS.jetbrains,
    product: "jetbrains",
    name: "JetBrains",
    repository: LINKS.github,
    note: "Any IntelliJ-platform IDE. Needs Node.js on PATH.",
    heading: "Domorium for JetBrains IDEs",
    title: "Domorium for JetBrains IDEs — GEDCOM language support",
    description:
      "GEDCOM language support for JetBrains IDEs by Domorium: autocomplete, validation as you type, hover, go to definition and folding in any IntelliJ-platform IDE.",
    lede: "Read and edit .ged and .gedcom files in IntelliJ IDEA, PyCharm, WebStorm or any other IntelliJ-platform IDE, with diagnostics as you type.",
    features: [
      "Context-aware autocomplete that knows which tags are legal at this level, in this structure",
      "Real-time structural validation against the GEDCOM 5.5.1 and 7.0 specifications",
      "Semantic syntax highlighting",
      "Hover information for GEDCOM tags, and the record a cross-reference names",
      "Go to definition for cross-references",
      "Code folding for records and nested structures",
    ],
    requirement:
      "Requires Node.js on PATH. The GEDCOM language server ships with the plugin and runs on your machine.",
    install: {
      lead: "Install it from the JetBrains Marketplace, or from the IDE:",
      steps: [
        "Settings → Plugins → Marketplace",
        "Search for GEDCOM, then install it and restart the IDE",
      ],
    },
    marketplace: {
      href: LINKS.jetbrains,
      label: "Get it on the JetBrains Marketplace",
    },
    operatingSystem: "Windows, macOS, Linux",
  },
];
