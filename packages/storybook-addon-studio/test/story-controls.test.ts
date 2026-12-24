import { describe, expect, it } from "vitest";
import { editableStoryArgs, exampleControlKeys, StoryControlsSync } from "../src/story-controls.js";
import { isStoryArgs } from "@uxms/validation-engine";

const types = { title: { control: "text" }, count: { control: "number" }, content: { control: "object" }, internal: { control: false }, hidden: { control: "text", table: { disable: true } } };
const initial = { title: "Default", count: 1 };

describe("saved story controls", () => {
  it("captures, restores and resets natural primitive state selections without copying preset props", () => {
    const stateTypes = { studioState: { control: "select" }, disabled: { control: "boolean" } };
    const stateInitial = { studioState: "none", disabled: false };
    const sync = new StoryControlsSync();
    sync.sync(stateInitial, stateInitial, stateTypes, undefined);
    const selected = { ...stateInitial, studioState: "disabled" };
    expect(sync.sync(selected, stateInitial, stateTypes, undefined)).toEqual({ capture: selected });
    const saved = JSON.parse(JSON.stringify(selected));
    const restored = new StoryControlsSync();
    expect(restored.sync(stateInitial, stateInitial, stateTypes, saved)).toEqual({ restore: { studioState: "disabled" } });
    expect(resetStoryArgs(saved, ["studioState"], stateInitial, stateTypes)).toEqual(stateInitial);
    expect(editableStoryArgs({ studioState: "none", disabled: true }, stateTypes)).toEqual({ studioState: "none", disabled: true });
  });

  it("only captures editable, serializable content", () => {
    expect(editableStoryArgs({ ...initial, content: ["Text", { enabled: true }], internal: "secret", hidden: "hidden", onClick: () => {} }, types))
      .toEqual({ ...initial, content: ["Text", { enabled: true }] });
    expect(editableStoryArgs({ content: { element: Symbol() } }, types)).toEqual({});
    expect(isStoryArgs({ value: Infinity })).toBe(false);
    expect(isStoryArgs(JSON.parse('{"__proto__":{}}'))).toBe(false);
    const circular: Record<string, unknown> = {};
    circular.self = circular;
    expect(isStoryArgs(circular)).toBe(false);
    expect(isStoryArgs({ date: new Date() })).toBe(false);
  });

  it("keeps URL args on first visit, captures edits, and does not echo the draft broadcast", () => {
    const sync = new StoryControlsSync();
    expect(sync.sync({ ...initial, title: "URL" }, initial, types, undefined)).toBeUndefined();
    const edited = { title: "Edited text", count: 4 };
    expect(sync.sync(edited, initial, types, undefined)).toEqual({ capture: edited });
    expect(sync.sync(edited, initial, types, edited)).toBeUndefined();
  });

  it("restores a saved revision without capturing stale args while Storybook applies the patch", () => {
    const sync = new StoryControlsSync();
    const saved = { title: "Saved text", count: 9 };
    expect(sync.sync(initial, initial, types, saved)).toEqual({ restore: saved });
    expect(sync.sync(initial, initial, types, saved)).toBeUndefined();
    expect(sync.sync(saved, initial, types, saved)).toBeUndefined();
    expect(sync.sync({ ...saved, count: 10 }, initial, types, saved)).toEqual({ capture: { ...saved, count: 10 } });
  });

  it("applies discard, revision restore and reset without marking the restored content dirty", () => {
    const sync = new StoryControlsSync();
    sync.sync(initial, initial, types, undefined);
    const edited = { ...initial, title: "Edited" };
    sync.sync(edited, initial, types, undefined);
    expect(sync.sync(edited, initial, types, edited)).toBeUndefined();
    expect(sync.sync(edited, initial, types, undefined)).toEqual({ restore: { title: "Default" } });
    expect(sync.sync(initial, initial, types, undefined)).toBeUndefined();
    expect(sync.sync(initial, initial, types, { title: "Earlier revision" })).toEqual({ restore: { title: "Earlier revision" } });
  });

  it("does not restore disabled controls or reset non-control args", () => {
    const sync = new StoryControlsSync();
    expect(sync.sync({ ...initial, internal: "runtime" }, initial, types, { title: "Saved", hidden: "Old hidden value" }))
      .toEqual({ restore: { title: "Saved" } });
  });

  it("does not capture or restore Storybook-normalized disabled variant controls", () => {
    const normalized = { variant: { control: { type: "inline-radio", disable: true } }, intent: { control: "inline-radio" } };
    expect(editableStoryArgs({ variant: "tertiary", intent: "destructive" }, normalized)).toEqual({ intent: "destructive" });
    const sync = new StoryControlsSync();
    expect(sync.sync({ variant: "primary", intent: "default" }, { variant: "primary", intent: "default" }, normalized,
      { variant: "tertiary", intent: "destructive" })).toEqual({ restore: { intent: "destructive" } });
  });

  it("treats a new story as an independent scope", () => {
    const first = new StoryControlsSync();
    first.sync(initial, initial, types, { title: "Other story" });
    const next = new StoryControlsSync();
    expect(next.sync(initial, initial, types, undefined)).toBeUndefined();
  });

  it("ignores object key order when a revision is canonicalized on save", () => {
    const sync = new StoryControlsSync();
    sync.sync(initial, initial, types, undefined);
    const edited = { title: "Updated", count: 4 };
    sync.sync(edited, initial, types, undefined);
    expect(sync.sync(edited, initial, types, { count: 4, title: "Updated" })).toBeUndefined();
    expect(sync.sync({ count: 4, title: "Updated" }, initial, types, { count: 4, title: "Updated" })).toBeUndefined();
  });
});

/* Palette path races: the store draft is the source of truth and Storybook's args arrive late. ------------------ */

import { applyArgsPatch, latestStoryArgs, resetStoryArgs } from "../src/story-controls.js";
import type { StoryArgs } from "@uxms/validation-engine";

const paletteTypes = Object.fromEntries(["color_brand_primary_brand", "color_brand_primary_brand_label", "color_brand_collection", "color_opacity_scale", "color_gradients"].map(key => [key, { control: "text" }]));
const paletteInitial = { color_opacity_scale: "[100,50]" };
const canon = (value: unknown) => JSON.stringify(value, Object.keys(value as object).sort());

/**
 * A manager and a preview that disagree about timing: ops write the store synchronously (like the router), Storybook
 * applies `updateArgs` patches in order but reports each state back only when `deliver` is called, and `render` is
 * the StoryControlsSync effect that runs after a commit.
 */
function world(initial: Record<string, unknown> = paletteInitial) {
  const sync = new StoryControlsSync();
  const state: { stored: StoryArgs | undefined; managerArgs: Record<string, unknown>; preview: Record<string, unknown>; reports: Record<string, unknown>[] } = { stored: undefined, managerArgs: { ...initial }, preview: { ...initial }, reports: [] };
  const push = (patch: Record<string, unknown>) => {
    for (const [key, value] of Object.entries(patch)) { if (value === undefined) delete state.preview[key]; else state.preview[key] = value; }
    state.reports.push({ ...state.preview });
  };
  const w = {
    state,
    edit(patch: Record<string, unknown>) { state.stored = applyArgsPatch(latestStoryArgs(state.stored, state.managerArgs, paletteTypes), patch, paletteTypes); },
    reset(keys?: string[]) { state.stored = resetStoryArgs(latestStoryArgs(state.stored, state.managerArgs, paletteTypes), keys, initial, paletteTypes); },
    render() {
      const result = sync.sync(state.managerArgs, initial, paletteTypes, state.stored);
      if (result && "restore" in result) push(result.restore);
      if (result && "capture" in result) state.stored = result.capture;
    },
    deliver(count = state.reports.length) { for (const report of state.reports.splice(0, count)) state.managerArgs = report; },
    settle() { for (let i = 0; i < 20; i++) { w.render(); if (!state.reports.length) { w.render(); if (!state.reports.length) return; } w.deliver(); } throw new Error("did not settle"); },
  };
  w.render();
  return w;
}
const expectConverged = (w: ReturnType<typeof world>, expected: StoryArgs | undefined, initial: Record<string, unknown> = paletteInitial) => {
  w.settle();
  expect(w.state.stored === undefined ? {} : canon(w.state.stored)).toEqual(expected === undefined ? {} : canon(expected));
  expect(canon(editableStoryArgs(w.state.preview, paletteTypes))).toBe(canon({ ...initial, ...(expected ?? {}) }));
  expect(canon(editableStoryArgs(w.state.managerArgs, paletteTypes))).toBe(canon(editableStoryArgs(w.state.preview, paletteTypes)));
};

describe("palette args reducers", () => {
  it("removes keys with undefined and keeps only editable, serializable args", () => {
    expect(applyArgsPatch({ color_brand_primary_brand_label: "A", color_opacity_scale: "[1]" }, { color_brand_primary_brand_label: undefined, onClick: () => {}, color_gradients: "[]" }, paletteTypes))
      .toEqual({ color_opacity_scale: "[1]", color_gradients: "[]" });
  });
  it("starts from the store, never from Storybook args that lag behind it", () => {
    expect(latestStoryArgs({ color_opacity_scale: "[1]" }, { color_brand_primary_brand_label: "stale" }, paletteTypes)).toEqual({ color_opacity_scale: "[1]" });
    expect(latestStoryArgs(undefined, { color_brand_primary_brand_label: "url" }, paletteTypes)).toEqual({ color_brand_primary_brand_label: "url" });
  });
  it("resets keys to their initial args and drops those without one", () => {
    const base = { color_brand_primary_brand_label: "Ocean", color_opacity_scale: "[1]" };
    expect(resetStoryArgs(base, ["color_brand_primary_brand_label"], paletteInitial, paletteTypes)).toEqual({ color_opacity_scale: "[1]" });
    expect(resetStoryArgs(base, ["color_opacity_scale"], paletteInitial, paletteTypes)).toEqual({ color_brand_primary_brand_label: "Ocean", color_opacity_scale: "[100,50]" });
    expect(resetStoryArgs(base, undefined, paletteInitial, paletteTypes)).toEqual({ color_opacity_scale: "[100,50]" });
  });
});

describe("rapid palette sequences with late args", () => {
  const label = "color_brand_primary_brand_label";
  const collection = "color_brand_collection";
  const added = JSON.stringify({ added: [{ id: "a", name: "Added", value: "#123456" }], removed: [] });
  const none = JSON.stringify({ added: [], removed: [] });

  it("edit, reset, reset-label back to back with every args update arriving last", () => {
    const w = world();
    w.edit({ color_opacity_scale: "[100,50,10]", [label]: "Ocean" });
    w.edit({ color_brand_primary_brand_label: "Ocean 2" });
    w.reset([label]);
    w.reset(["color_opacity_scale"]);
    w.reset([label]);
    expectConverged(w, paletteInitial);
  });

  it("add, delete, reset collection without resurrecting or losing the added color", () => {
    const w = world();
    w.edit({ [collection]: added });
    w.render();
    w.edit({ [collection]: none });
    w.render();
    w.reset([collection]);
    w.edit({ [collection]: added });
    w.edit({ [collection]: none });
    w.reset([collection]);
    expectConverged(w, paletteInitial);
  });

  it("an edit after a reset keeps the new value even when the reset echo arrives after it", () => {
    const w = world();
    w.edit({ [label]: "One" });
    w.render();
    w.reset([label]);
    w.render();
    w.edit({ [label]: "Two" });
    w.render();
    w.deliver(1); // echo of the first push only
    w.render();
    w.deliver(1); // echo of the reset
    w.render();
    expect(w.state.stored).toEqual({ ...paletteInitial, [label]: "Two" });
    expectConverged(w, { ...paletteInitial, [label]: "Two" });
  });

  it("a value restored to what Storybook reported earlier is still pushed (patch is relative to the last request)", () => {
    const w = world();
    w.edit({ [label]: "One" });
    w.render();
    w.edit({ [label]: undefined }); // store is back to the state Storybook still shows
    w.render();
    expectConverged(w, paletteInitial);
    expect(w.state.preview[label]).toBeUndefined();
  });

  it("keeps a genuine Storybook-side edit", () => {
    const w = world();
    w.edit({ [label]: "One" });
    w.settle();
    w.state.managerArgs = { ...w.state.managerArgs, color_opacity_scale: "[100]" }; // not a state we asked for
    w.state.preview = { ...w.state.managerArgs };
    w.render();
    expect(w.state.stored).toMatchObject({ [label]: "One", color_opacity_scale: "[100]" });
  });

  it("converges for random interleavings of edits, resets, renders and late deliveries", () => {
    const keys = [label, collection, "color_opacity_scale", "color_gradients"];
    const values = ["a", "b", "c"];
    for (let seed = 1; seed <= 300; seed++) {
      let random = seed;
      const next = (n: number) => { random = (random * 1664525 + 1013904223) % 4294967296; return random % n; };
      const w = world();
      let expected: StoryArgs = {};
      let touched = false;
      for (let step = 0; step < 14; step++) {
        const op = next(5);
        if (op === 0 || op === 1) {
          const key = keys[next(keys.length)]!;
          const value = next(4) === 0 ? undefined : `${key}:${values[next(values.length)]}`;
          w.edit({ [key]: value });
          expected = applyArgsPatch(touched ? expected : { ...paletteInitial }, { [key]: value }, paletteTypes);
          touched = true;
        } else if (op === 2) {
          const subset = next(3) === 0 ? undefined : [keys[next(keys.length)]!];
          w.reset(subset);
          expected = resetStoryArgs(touched ? expected : { ...paletteInitial }, subset, paletteInitial, paletteTypes);
          touched = true;
        } else if (op === 3) w.render();
        else w.deliver(next(3));
      }
      expect(() => w.settle(), `seed ${seed}`).not.toThrow();
      expect(canon(w.state.stored ?? {}), `seed ${seed} stored`).toBe(canon(touched ? expected : {}));
      expect(canon(editableStoryArgs(w.state.preview, paletteTypes)), `seed ${seed} preview`).toBe(canon({ ...paletteInitial, ...(touched ? expected : {}) }));
    }
  });
});

describe("per-example controls", () => {
  const parameters = { studioExamples: { playground: ["tone"], regions: ["navCollapsed", "sticky"], "compact-navigation-drawer": [] } };
  it("lists the selected example's controls and always keeps the example selector", () => {
    expect([...exampleControlKeys(parameters, { scenario: "regions" })!].sort()).toEqual(["navCollapsed", "scenario", "sticky"]);
    expect([...exampleControlKeys(parameters, { scenario: "compact-navigation-drawer" })!]).toEqual(["scenario"]);
  });
  it("shows every control when the example declares no list or the story has no examples", () => {
    expect(exampleControlKeys(parameters, { scenario: "example" })).toBeUndefined();
    expect(exampleControlKeys(parameters, {})).toBeUndefined();
    expect(exampleControlKeys(undefined, { scenario: "regions" })).toBeUndefined();
  });
});
