import { expect, it } from "vitest";
import { createDefaultStudioContext } from "@uxms/configuration-compiler";
import { hasIconAlias } from "@uxms/icon-engine";
import { elementProperties, nestedElementControlArgTypes, patchElementScene, readElementScenes, type NestedElement } from "../src/nested-elements.js";

const first: NestedElement = { id: "group:0/button:0", component: "button", parent: "group:0", label: "First", values: {}, editable: true };
const second: NestedElement = { ...first, id: "group:0/button:1", label: "Second" };
const unrelated: NestedElement = { ...first, id: "group:1/button:0", parent: "group:1" };
const elements = [first, second, unrelated];
const context = createDefaultStudioContext({ has: hasIconAlias });

it("uses curated controls for nested primitives and real component properties for Buttons", () => {
  const button = nestedElementControlArgTypes("button", context);
  expect(Object.keys(button)).toEqual(expect.arrayContaining([
    "intent", "variant", "size", "fullWidth", "label", "iconStart", "iconEnd", "iconOnly", "shape", "disabled", "loading",
  ]));
  expect(button.iconStart?.options).toContain("none");
  expect(button.iconStart?.options).toContain("nav.chevron-back");
  expect(button.iconStart?.if).toBeUndefined();
  expect(button).not.toHaveProperty("leadingIcon");
  expect(button).not.toHaveProperty("statePreview");
  expect(Object.keys(button).some(key => key.endsWith("Shade"))).toBe(false);

  const checkbox = nestedElementControlArgTypes("checkbox", context);
  expect(checkbox.selected?.name).toBe("Checked");
  expect(checkbox).not.toHaveProperty("studioState");
  expect(checkbox).not.toHaveProperty("toggle");

  expect(Object.keys(nestedElementControlArgTypes("button-group", context))).toEqual(["axis", "attached", "gap", "label"]);
});

it("keeps selected edits isolated and matching edits inside one composite", () => {
  const selected = patchElementScene({}, "playground", first, elements, "selected", { size: "sm" });
  expect(elementProperties(first, selected.playground)).toEqual({ size: "sm" });
  expect(elementProperties(second, selected.playground)).toEqual({});
  const matching = patchElementScene(selected, "playground", second, elements, "matching", { size: "lg" });
  expect(elementProperties(first, matching.playground)).toEqual({ size: "lg" });
  expect(elementProperties(second, matching.playground)).toEqual({ size: "lg" });
  expect(elementProperties(unrelated, matching.playground)).toEqual({});
  expect(selected.playground!.instances[first.id]).toEqual({ size: "sm" });
});

it("round-trips saved content, isolates examples and resets individual properties", () => {
  const scenes = patchElementScene({}, "playground", first, elements, "selected", { label: "Save", size: "sm" });
  const saved = readElementScenes(JSON.stringify(scenes));
  expect(elementProperties(first, saved.other)).toEqual({});
  const reset = patchElementScene(saved, "playground", first, elements, "selected", { size: undefined });
  expect(elementProperties(first, reset.playground)).toEqual({ label: "Save" });
  expect(elementProperties(first, scenes.playground)).toEqual({ label: "Save", size: "sm" });
});

it("rejects read-only elements, malformed data and unsafe properties", () => {
  expect(() => patchElementScene({}, "playground", { ...first, editable: false }, elements, "selected", { size: "sm" })).toThrow("read-only");
  expect(() => readElementScenes('{"__proto__":{}}')).toThrow();
  expect(() => readElementScenes('{"playground":{"instances":{"node":{"onClick":{}}},"matching":{}}}')).toThrow();
  expect(() => readElementScenes("[]")).toThrow();
});