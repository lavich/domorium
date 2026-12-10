import { describe, expect, it } from "vitest";

import {
  LAYOUT_STRUCTURES,
  LAYOUT_URI,
  layoutFiles,
  yamlOf,
} from "./layoutRecord";

const byUri = new Map(
  LAYOUT_STRUCTURES.map((structure) => [structure.uri, structure]),
);

describe("the layout record's structures", () => {
  it("give the record the URI a GEDCOM 7 file declares, and every other a URI of its own", () => {
    expect(byUri.get(LAYOUT_URI)?.tag).toBe("_DMR_LAYOUT");
    expect(byUri.size).toBe(LAYOUT_STRUCTURES.length);
  });

  it("make only the record a record", () => {
    for (const structure of LAYOUT_STRUCTURES) {
      expect(
        Object.keys(structure.superstructures).length === 0,
        structure.tag,
      ).toBe(structure.tag === "_DMR_LAYOUT");
    }
  });

  it("name only structures they define, with the same cardinality from both ends", () => {
    for (const structure of LAYOUT_STRUCTURES) {
      for (const [uri, cardinality] of Object.entries(
        structure.substructures,
      )) {
        expect(
          byUri.get(uri)?.superstructures[structure.uri],
          `${structure.tag} → ${uri}`,
        ).toBe(cardinality);
      }
      for (const [uri, cardinality] of Object.entries(
        structure.superstructures,
      )) {
        expect(
          byUri.get(uri)?.substructures[structure.uri],
          `${uri} → ${structure.tag}`,
        ).toBe(cardinality);
      }
    }
  });

  it("point _CARD at an individual and _FAM at a family", () => {
    const payload = (tag: string) =>
      LAYOUT_STRUCTURES.find((structure) => structure.tag === tag)?.payload;
    expect(payload("_CARD")).toBe("@<https://gedcom.io/terms/v7/record-INDI>@");
    expect(payload("_FAM")).toBe("@<https://gedcom.io/terms/v7/record-FAM>@");
  });
});

describe("the layout record's YAML", () => {
  it("writes one file per structure beside the page", () => {
    expect(layoutFiles().map((file) => file.path)).toEqual([
      "/gedcom/layout/v1/_DMR_LAYOUT.yaml",
      "/gedcom/layout/v1/_VERS.yaml",
      "/gedcom/layout/v1/_CARD.yaml",
      "/gedcom/layout/v1/_FAM.yaml",
      "/gedcom/layout/v1/_POS.yaml",
    ]);
  });

  it("marks every structure as a prerelease until the form is released", () => {
    for (const file of layoutFiles()) {
      expect(file.contents, file.path).toContain("\nprerelease: true\n");
    }
  });

  it("writes a structure as the GEDCOM registries' format reads it", () => {
    const pos = LAYOUT_STRUCTURES.find((structure) => structure.tag === "_POS");
    expect(pos && yamlOf(pos)).toMatchInlineSnapshot(`
      "%YAML 1.2
      ---
      lang: en-US

      type: structure

      uri: https://domorium.com/gedcom/layout/v1#_POS

      extension tags:
        - _POS

      specification:
        - "Place"
        - "The place of the centre of a card or node: two numbers, x y, separated by one space, each with at most one digit after the point, with no exponent and never -0."
        - "x runs along a generation's row, toward its end; y runs across the generations, toward the younger, and is not a generation number: generations are not written. Both are in one abstract unit, the width of a card and the gap to its neighbour in a row in a graph drawn from top to bottom, and share one origin, 0 0; only differences between places carry meaning. The direction a graph is drawn in is not written. A program draws the places at its own size by multiplying both numbers by one coefficient."
        - "A number is an optional minus, digits, and optionally a point and more digits. A _POS that is missing or is not two such numbers is read as absent."

      label: "Place"

      payload: "http://www.w3.org/2001/XMLSchema#string"

      substructures: {}

      superstructures:
        "https://domorium.com/gedcom/layout/v1#_CARD": "{1:1}"
        "https://domorium.com/gedcom/layout/v1#_FAM": "{1:1}"

      prerelease: true
      ...
      "
    `);
  });

  it("writes a record with no payload and no superstructure", () => {
    const record = LAYOUT_STRUCTURES.find(
      (structure) => structure.tag === "_DMR_LAYOUT",
    );
    const yaml = record ? yamlOf(record) : "";
    expect(yaml).toContain("\npayload: null\n");
    expect(yaml).toContain("\nsuperstructures: {}\n");
  });
});
