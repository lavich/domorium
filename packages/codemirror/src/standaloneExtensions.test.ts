// @vitest-environment jsdom
import {
  search,
  SearchQuery,
  selectMatches,
  setSearchQuery,
} from "@codemirror/search";
import { EditorState } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { afterEach, describe, expect, it } from "vitest";

import { createStandaloneEditorExtensions } from "./extensions";

let view: EditorView | undefined;

afterEach(() => {
  view?.destroy();
  view = undefined;
});

function gutters(
  options?: Parameters<typeof createStandaloneEditorExtensions>[0],
) {
  view = new EditorView({
    parent: document.createElement("div"),
    state: EditorState.create({
      doc: "0 HEAD\n0 TRLR",
      extensions: createStandaloneEditorExtensions(options),
    }),
  });
  return [...view.dom.querySelectorAll(".cm-gutter")].map((el) => el.className);
}

describe("the standalone editor preset", () => {
  it("installs the lint gutter by default", () => {
    expect(gutters().some((name) => name.includes("cm-gutter-lint"))).toBe(
      true,
    );
  });

  it("leaves the lint gutter out for a host whose diagnostics are off", () => {
    expect(
      gutters({ diagnostics: false }).some((name) =>
        name.includes("cm-gutter-lint"),
      ),
    ).toBe(false);
  });

  it("keeps the rest of the preset when diagnostics are off", () => {
    expect(
      gutters({ diagnostics: false }).some((name) =>
        name.includes("cm-lineNumbers"),
      ),
    ).toBe(true);
  });

  it("keeps one range per match when every match is selected", () => {
    view = new EditorView({
      parent: document.createElement("div"),
      state: EditorState.create({
        doc: "0 @F1@ FAM\n1 HUSB @F1@",
        extensions: [search(), createStandaloneEditorExtensions()],
      }),
    });
    view.dispatch({
      effects: setSearchQuery.of(new SearchQuery({ search: "@F1@" })),
    });

    selectMatches(view);

    expect(view.state.selection.ranges).toHaveLength(2);
  });

  it("draws the selection itself, so a second range is visible", () => {
    gutters();

    expect(view!.dom.querySelector(".cm-selectionLayer")).not.toBeNull();
  });
});
