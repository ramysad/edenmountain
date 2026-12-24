// @vitest-environment jsdom
import React, { useState } from "react";
import { afterEach, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { themes } from "storybook/theming";
import { ThemeProvider, convert } from "storybook/theming/emotion";
import { MemoryStorage, compileTheme, createDefaultStudioContext, foundationDesignValues } from "@uxms/configuration-compiler";
import { hasIconAlias } from "@uxms/icon-engine";
import { validateFoundations } from "@uxms/validation-engine";
import { StudioStateStore } from "@uxms/storybook-addon-studio";
import { DesignerControls } from "../src/designer-controls.js";
import { boundFoundationArgs, boundFoundationPaths, boundSlotArgs, boundSlotIds, checkFoundationEdit, checkSlotEdit, foundationArgTypes, foundationFieldWarnings, slotArgKey, slotArgTypes, slotChoicePresentation, slotDesign, storyArgTypes } from "../src/foundation-controls.js";

afterEach(cleanup);
const ctx = createDefaultStudioContext({ has: hasIconAlias });
const target = { themeId: ctx.themes[0]!.id, mode: "light" as const, density: "comfortable" as const };
const design = foundationDesignValues(target, undefined, ctx);
const theme = convert(themes.light);
const slot = (id: string) => ctx.slots.find((candidate) => candidate.id === id)!;

it("builds slot argTypes from the slot definitions and keeps them out of story args", () => {
  // disabled-opacity is retired: disabled states use solid Neutral colours, never opacity.
  const types = slotArgTypes(["control-shape", "overlay-opacity", "disabled-opacity", "missing"], ctx, { category: "Shape roles" });
  expect(Object.keys(types)).toEqual([slotArgKey("control-shape"), slotArgKey("overlay-opacity")]);
  expect(types.slot_control_shape).toMatchObject({ name: "Control shape", studioTokenSlot: "control-shape", studioFloatingDropdown: true, table: { category: "Shape roles" } });
  expect(types.slot_control_shape!.options).toContain("shape.xs");
  expect(types.slot_overlay_opacity).toMatchObject({ studioUnit: "%", studioTokenSlot: "overlay-opacity", control: { type: "number", min: 0, max: 100, step: 10 } });
  expect(boundSlotIds(types)).toEqual({ slot_control_shape: "control-shape", slot_overlay_opacity: "overlay-opacity" });
  expect(storyArgTypes({ ...types, label: { name: "Label", control: "text" as const } })).toEqual({ label: { name: "Label", control: "text" } });
  expect(slotArgTypes(["control-shape"], { slots: [], choices: ctx.choices }, { category: "x" })).toEqual({});
});

it("shows the stored slot value, else the design value, and offers reset only when stored", () => {
  const bound = { slot_overlay_opacity: "overlay-opacity" };
  const unedited = boundSlotArgs(bound, {}, new Map([["overlay-opacity", 40]]));
  expect(unedited).toEqual({ args: { slot_overlay_opacity: 40 }, initialArgs: { slot_overlay_opacity: 40 } });
  const edited = boundSlotArgs(bound, { "overlay-opacity": 30 }, new Map([["overlay-opacity", 40]]));
  expect(edited.args.slot_overlay_opacity).toBe(30);
  expect(edited.initialArgs.slot_overlay_opacity).toBeUndefined();
});

it("derives the real design choice and step for slots from a compile without the slot", () => {
  const resolved = compileTheme(target, undefined, ctx);
  expect(slotDesign(slot("overlay-opacity"), resolved, [])).toEqual({ key: 40 });
  const shapes = ctx.choices.list("shape");
  const control = slotDesign(slot("control-shape"), resolved, shapes);
  expect(control.key !== undefined || control.label).toBeTruthy();
  const presentation = slotChoicePresentation(shapes, resolved);
  expect(Object.keys(presentation.studioOptionShapes ?? {}).length).toBeGreaterThan(0);
});

it("validates slot edits against the approved choices and the step grid", () => {
  expect(checkSlotEdit(slot("control-shape"), "shape.xs", ctx.choices)).toBeUndefined();
  expect(checkSlotEdit(slot("control-shape"), "shape.nope", ctx.choices)).toMatch(/approved shape/);
  expect(checkSlotEdit(slot("overlay-opacity"), 30, ctx.choices)).toBeUndefined();
  expect(checkSlotEdit(slot("overlay-opacity"), 110, ctx.choices)).toMatch(/outside 0–100%/);
  expect(checkSlotEdit(slot("overlay-opacity"), 35, ctx.choices)).toMatch(/steps of 10%/);
  expect(checkSlotEdit(slot("overlay-opacity"), Number.NaN, ctx.choices)).toMatch(/enter a number/);
});

it("sets, resets and discards slot values through the store without touching story args", () => {
  const store = new StudioStateStore(ctx, new MemoryStorage());
  store.setToken("overlay-opacity", 30);
  expect(store.state.draft.tokens["overlay-opacity"]).toBe(30);
  expect(store.state.draft.stories).toBeUndefined();
  store.discardTokens(["overlay-opacity"]);
  expect(store.state.draft.tokens["overlay-opacity"]).toBeUndefined();
  store.setToken("overlay-opacity", 30);
  store.save();
  store.setToken("overlay-opacity", 70);
  store.discardTokens(["overlay-opacity", "control-shape"]);
  expect(store.state.draft.tokens["overlay-opacity"]).toBe(30);
  store.setToken("overlay-opacity", undefined);
  expect(store.state.draft.tokens["overlay-opacity"]).toBeUndefined();
});

it("reports a narrow focus ring as a warning that never blocks the edit", () => {
  const issues = validateFoundations({ foundations: { semantic: { focus: { width: 1 } } }, tokens: {} }, { foundations: ctx.foundations });
  expect(issues.filter((issue) => issue.severity === "error")).toEqual([]);
  const warnings = foundationFieldWarnings({ fnd_semantic_focus_width: "semantic.focus.width", fnd_semantic_focus_offset: "semantic.focus.offset" }, issues);
  expect(Object.keys(warnings)).toEqual(["fnd_semantic_focus_width"]);
  expect(warnings.fnd_semantic_focus_width).toMatch(/at least 2px/);
  expect(checkFoundationEdit("semantic.focus.width", 1, { fields: ctx.foundations, foundations: undefined, design })).toBeUndefined();
  expect(checkFoundationEdit("semantic.focus.width", 0.5, { fields: ctx.foundations, foundations: undefined, design })).toMatch(/\bfocus ring\b.*1px|invisible/i);
});

function FocusHarness({ warning }: { warning?: string }) {
  const types = foundationArgTypes(["semantic.focus.width"], ctx, { category: "Focus ring" });
  const bound = boundFoundationPaths(types);
  const [overrides, setOverrides] = useState<Record<string, unknown> | undefined>();
  const { args, initialArgs } = boundFoundationArgs(bound, overrides as never, design);
  return <ThemeProvider theme={theme}><DesignerControls args={args} initialArgs={initialArgs} argTypes={types} fieldWarnings={warning ? { fnd_semantic_focus_width: warning } : {}}
    onChange={(patch) => setOverrides({ semantic: { focus: { width: patch.fnd_semantic_focus_width } } })} onReset={() => setOverrides(undefined)} /></ThemeProvider>;
}

it("shows a warning under the field, associated with it, while the edit applies", () => {
  render(<FocusHarness warning="Focus ring width is 1px; WCAG 2.2 focus appearance asks for at least 2px." />);
  const input = screen.getByRole("spinbutton", { name: "Focus ring width" }) as HTMLInputElement;
  const warning = screen.getByRole("status");
  expect(warning.textContent).toMatch(/at least 2px/);
  expect(input.getAttribute("aria-describedby")).toContain(warning.id);
  expect(input.getAttribute("aria-invalid")).not.toBe("true");
  fireEvent.change(input, { target: { value: "1" } });
  fireEvent.keyDown(input, { key: "Enter" });
  expect((screen.getByRole("spinbutton", { name: "Focus ring width" }) as HTMLInputElement).value).toBe("1");
});

it("shows the fixed border widths (semantic Hairline 1px, Thin 2px, Thick 4px) as read-only values", () => {
  const types = foundationArgTypes(["border.width.thin", "border.width.medium", "border.width.thick"], ctx);
  expect(Object.keys(types)).toHaveLength(3);
  expect(Object.values(types).every((type) => type.studioReadOnly)).toBe(true);
  render(<ThemeProvider theme={theme}><DesignerControls args={{}} initialArgs={{}} argTypes={types} onChange={() => undefined} onReset={() => undefined} /></ThemeProvider>);
  expect(screen.queryByRole("button", { name: /^Increase border width/ })).toBeNull();
  expect(screen.getByLabelText("Border width thick").textContent).toBe("4px");
});

it("keeps layers on named tiers: every z-index is read-only", () => {
  const context = { fields: ctx.foundations, foundations: undefined, design };
  expect(checkFoundationEdit("z-index.dropdown", 1050, context)).toMatch(/read-only/);
  const types = foundationArgTypes("layer", ctx);
  expect(Object.values(types).every((type) => type.studioReadOnly)).toBe(true);
  expect(new Set(Object.values(types).map((type) => type.studioDefaultValue))).toEqual(new Set([0, 100, 200, 300, 400]));
});
