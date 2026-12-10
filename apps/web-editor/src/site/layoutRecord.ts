import { PATHS } from "./paths";

export const LAYOUT_URI = "https://domorium.com/gedcom/layout/v1";

const CARDINALITY: Record<Cardinality, string> = {
  "{0:1}": "At most one",
  "{1:1}": "Exactly one",
  "{0:M}": "Any number",
  "{1:M}": "At least one",
};

export const countOf = (cardinality: Cardinality) => CARDINALITY[cardinality];

export type Cardinality = "{0:1}" | "{1:1}" | "{0:M}" | "{1:M}";

export interface LayoutStructure {
  tag: string;
  uri: string;
  label: string;
  /** A datatype URI, a pointer `@<URI>@`, or null for none. */
  payload: string | null;
  /** The payload in one sentence, for the page. */
  holds: string;
  specification: string[];
  substructures: Record<string, Cardinality>;
  /** Empty for a record. */
  superstructures: Record<string, Cardinality>;
}

const uriOf = (tag: string) =>
  tag === "_DMR_LAYOUT" ? LAYOUT_URI : `${LAYOUT_URI}#${tag}`;

export const LAYOUT_STRUCTURES: LayoutStructure[] = [
  {
    tag: "_DMR_LAYOUT",
    uri: uriOf("_DMR_LAYOUT"),
    label: "Graph layout",
    payload: null,
    holds: "Nothing; the record has an identifier of its own",
    specification: [
      "The arrangement of a family graph made by hand: the place of every card it shows, and of each family node placed by hand.",
      "The record is the first top-level record, with an identifier, whose tag the file's HEAD.SCHMA maps to this URI, or, where no tag maps to it, whose tag is _DMR_LAYOUT. The others are left as they are. Nothing else in the file depends on the record, and deleting it returns a graph to its automatic layout.",
    ],
    substructures: {
      [uriOf("_VERS")]: "{1:1}",
      [uriOf("_CARD")]: "{0:M}",
      [uriOf("_FAM")]: "{0:M}",
    },
    superstructures: {},
  },
  {
    tag: "_VERS",
    uri: uriOf("_VERS"),
    label: "Layout version",
    payload: "http://www.w3.org/2001/XMLSchema#nonNegativeInteger",
    holds: "The version of the record's form: 1",
    specification: [
      "The version of the form of the layout record: 1 for the form this page describes.",
      "A form that only adds tags keeps the version and the URI; a form that changes what an existing line means raises the version and takes the next URI, …/layout/v2. A record whose version a program does not know, or that has none, is left as it is.",
    ],
    substructures: {},
    superstructures: { [uriOf("_DMR_LAYOUT")]: "{1:1}" },
  },
  {
    tag: "_CARD",
    uri: uriOf("_CARD"),
    label: "Card",
    payload: "@<https://gedcom.io/terms/v7/record-INDI>@",
    holds: "A pointer to the individual whose card it places",
    specification: [
      "The card of one individual in the graph, placed by its _POS.",
      "One for each person the graph shows when the record is written, in the order the file declares them. A _CARD naming no individual of the file, and a second one for the same individual, are read as absent. A person with no _CARD is placed as the reading program sees fit.",
    ],
    substructures: { [uriOf("_POS")]: "{1:1}" },
    superstructures: { [uriOf("_DMR_LAYOUT")]: "{0:M}" },
  },
  {
    tag: "_FAM",
    uri: uriOf("_FAM"),
    label: "Family node",
    payload: "@<https://gedcom.io/terms/v7/record-FAM>@",
    holds: "A pointer to the family whose node was placed by hand",
    specification: [
      "The node of one family in the graph, placed by its _POS.",
      "Written only for a node placed by hand. A family with no _FAM has its node where the reading program puts it; Domorium puts it between the spouses. A _FAM naming no family of the file, and a second one for the same family, are read as absent.",
    ],
    substructures: { [uriOf("_POS")]: "{1:1}" },
    superstructures: { [uriOf("_DMR_LAYOUT")]: "{0:M}" },
  },
  {
    tag: "_POS",
    uri: uriOf("_POS"),
    label: "Place",
    payload: "http://www.w3.org/2001/XMLSchema#string",
    holds: "Two numbers, x y: the centre of the card or node",
    specification: [
      "The place of the centre of a card or node: two numbers, x y, separated by one space, each with at most one digit after the point, with no exponent and never -0.",
      "x runs along a generation's row, toward its end; y runs across the generations, toward the younger, and is not a generation number: generations are not written. Both are in one abstract unit, the width of a card and the gap to its neighbour in a row in a graph drawn from top to bottom, and share one origin, 0 0; only differences between places carry meaning. The direction a graph is drawn in is not written. A program draws the places at its own size by multiplying both numbers by one coefficient.",
      "A number is an optional minus, digits, and optionally a point and more digits. A _POS that is missing or is not two such numbers is read as absent.",
    ],
    substructures: {},
    superstructures: {
      [uriOf("_CARD")]: "{1:1}",
      [uriOf("_FAM")]: "{1:1}",
    },
  },
];

export const tagOf = (uri: string) =>
  LAYOUT_STRUCTURES.find((structure) => structure.uri === uri)?.tag ?? uri;

export const yamlPath = (structure: LayoutStructure) =>
  `${PATHS.layoutV1}${structure.tag}.yaml`;

const quoted = (text: string) => JSON.stringify(text);

const map = (entries: Record<string, Cardinality>) => {
  const lines = Object.entries(entries).map(
    ([uri, cardinality]) => `  ${quoted(uri)}: ${quoted(cardinality)}`,
  );
  return lines.length === 0 ? " {}" : `\n${lines.join("\n")}`;
};

/** The structure in the FamilySearch GEDCOM YAML format the GEDCOM registries use. */
export function yamlOf(structure: LayoutStructure): string {
  const entries = [
    "lang: en-US",
    "type: structure",
    `uri: ${structure.uri}`,
    `extension tags:\n  - ${structure.tag}`,
    [structure.label, ...structure.specification]
      .map((paragraph) => `  - ${quoted(paragraph)}`)
      .reduce((all, item) => `${all}\n${item}`, "specification:"),
    `label: ${quoted(structure.label)}`,
    `payload: ${structure.payload === null ? "null" : quoted(structure.payload)}`,
    `substructures:${map(structure.substructures)}`,
    `superstructures:${map(structure.superstructures)}`,
    "prerelease: true",
  ];
  return `%YAML 1.2\n---\n${entries.join("\n\n")}\n...\n`;
}

export const layoutFiles = () =>
  LAYOUT_STRUCTURES.map((structure) => ({
    path: yamlPath(structure),
    contents: yamlOf(structure),
  }));
