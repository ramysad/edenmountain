// @vitest-environment jsdom
import React, { useState } from "react";
import { afterEach, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { themes } from "storybook/theming";
import { ThemeProvider, convert } from "storybook/theming/emotion";
import { AccessibilityIcon, CategoryIcon, ContrastIcon, EyeIcon, LightningIcon, OutlineIcon, RulerIcon, StackedIcon } from "@storybook/icons";
import { MemoryStorage, compileTheme, createDefaultStudioContext, foundationDesignValues } from "@uxms/configuration-compiler";
import { StudioStateStore } from "@uxms/storybook-addon-studio";
import { hasIconAlias } from "@uxms/icon-engine";
import { withFoundationValue, type FoundationOverrides, type FoundationValue } from "@uxms/token-registry";
import { DesignerControls } from "../src/designer-controls.js";
import { ShadowEditor } from "../src/foundation-editors.js";
import { boundFoundationArgs, boundFoundationPaths, checkFoundationEdit, foundationArgTypes, slotArgTypes, slotChoicePresentation, slotDesign } from "../src/foundation-controls.js";
import { sameFoundationValue, shadowCss, shadowSummary, splitColorAlpha, withAlpha } from "../src/foundation-values.js";

afterEach(cleanup);
const ctx = createDefaultStudioContext({ has: hasIconAlias });
const target = { themeId: ctx.themes[0]!.id, mode: "light" as const, density: "comfortable" as const };
const design = foundationDesignValues(target, undefined, ctx);
const theme = convert(themes.light);
const check = (path: string, value: unknown, foundations?: FoundationOverrides) => checkFoundationEdit(path, value, { fields: ctx.foundations, foundations, design });
const layer = { x: 0, y: 4, blur: 12, spread: 0, color: "#1212121f" };

it("builds governed elevation and locked motion argTypes; color fields stay out", () => {
  const types = foundationArgTypes(["shadow.level-3", "easing.out", "duration.base", "semantic.motion.distance"], ctx, { category: "Shadow steps" });
  expect(types.fnd_shadow_level_3).toMatchObject({ studioEditor: "shadow", studioToken: "shadow.level-3", control: { type: "object" }, studioMaxLayers: 1, studioShadowPolicy: { color: "#121212", alpha: { min: 5, max: 15 } } });
  expect(types.fnd_shadow_level_3!.studioReadOnly).toBeUndefined();
  expect(Array.isArray(types.fnd_shadow_level_3!.studioDefaultValue)).toBe(true);
  expect(types.fnd_easing_out).toMatchObject({ studioEditor: "bezier", studioReadOnly: true, studioBezierBounds: { x: { min: 0, max: 1 }, y: { min: 0, max: 1 } } });
  expect(types.fnd_duration_base).toMatchObject({ studioUnit: "ms", studioReadOnly: true });
  expect(types.fnd_semantic_motion_distance).toMatchObject({ studioUnit: "rem" });
  expect(foundationArgTypes(["color.seed.accent"], ctx)).toEqual({});
});

it("checks elevation edits against the shadow policy: one near-black layer, 5–15%, no x offset, never inset", () => {
  expect(check("shadow.level-3", [layer])).toBeUndefined();
  expect(check("shadow.level-3", [layer, layer])).toMatch(/1–1 shadow layers/);
  expect(check("shadow.level-3", [])).toMatch(/1–1 shadow layers/);
  expect(check("shadow.level-3", [{ ...layer, blur: 500 }])).toMatch(/blur.*outside 0–96px/);
  expect(check("shadow.level-3", [{ ...layer, y: 0.5 }])).toMatch(/step grid/);
  expect(check("shadow.level-3", [{ ...layer, color: "red" }])).toMatch(/color must be/);
  expect(check("shadow.level-3", [{ ...layer, x: 2 }])).toMatch(/horizontal offset is fixed/);
  expect(check("shadow.level-3", [{ ...layer, color: "#17233b1f" }])).toMatch(/near-black anchor #121212/);
  expect(check("shadow.level-3", [{ ...layer, color: "#12121280" }])).toMatch(/opacity 50% is outside 5–15%/);
  expect(check("shadow.level-3", [{ ...layer, inset: true }])).toMatch(/cannot be inset/);
  expect(check("shadow.level-3", 4)).toMatch(/expected 1–1 shadow layers/);
});

it("keeps easing and durations fixed and still validates editable numbers", () => {
  expect(check("easing.out", [0.2, 0, 0, 1])).toMatch(/read-only/);
  expect(check("duration.base", 250)).toMatch(/read-only/);
  expect(check("semantic.motion.distance", [1])).toMatch(/enter a number/);
});

it("compares and formats shadow values", () => {
  const ink = { ...layer, color: "#17233b1f" };
  expect(sameFoundationValue([ink], [{ ...ink }])).toBe(true);
  expect(sameFoundationValue([ink], [{ ...ink, y: 5 }])).toBe(false);
  expect(shadowCss([ink, { ...ink, inset: true }])).toBe("0px 4px 12px 0px #17233b1f, inset 0px 4px 12px 0px #17233b1f");
  expect(shadowSummary([ink])).toBe("0 4 12 · 12%");
  expect(shadowSummary([ink, ink])).toBe("0 4 12 · 12% +1");
  expect(splitColorAlpha("#17233b")).toEqual({ hex: "#17233b", alpha: 100 });
  expect(withAlpha("#17233b", 100)).toBe("#17233b");
  expect(withAlpha("#17233b", 50)).toBe("#17233b80");
});

function Harness({ paths, fixed }: { paths: string[]; fixed?: FoundationOverrides }) {
  const types = foundationArgTypes(paths, ctx, { category: "Editors" });
  const bound = boundFoundationPaths(types);
  const [overrides, setOverrides] = useState<FoundationOverrides | undefined>(fixed);
  const { args, initialArgs } = boundFoundationArgs(bound, overrides, design);
  return <ThemeProvider theme={theme}><DesignerControls args={args} initialArgs={initialArgs} argTypes={types} hideResetAction
    validateField={(key, value) => checkFoundationEdit(bound[key]!, value, { fields: ctx.foundations, foundations: overrides, design })}
    onChange={patch => { for (const [key, value] of Object.entries(patch)) setOverrides(current => withFoundationValue(current, bound[key]!, value as FoundationValue)); }}
    onReset={keys => { for (const key of keys ?? []) setOverrides(current => withFoundationValue(current, bound[key]!, undefined)); }} /></ThemeProvider>;
}

const value = (name: string) => (screen.getByRole("spinbutton", { name }) as HTMLInputElement).value;

it("edits an elevation level inside the policy: Y, blur, spread and opacity only, then resets to the design value", () => {
  render(<Harness paths={["shadow.level-3"]} />);
  const summary = screen.getByRole("button", { name: /^shadow level-3$/i });
  const before = summary.textContent;
  expect(summary.getAttribute("aria-expanded")).toBe("false");
  expect(screen.queryByRole("button", { name: /Reset shadow level-3/i })).toBeNull();
  fireEvent.click(summary);
  expect(summary.getAttribute("aria-expanded")).toBe("true");
  // One layer, near-black colour: no X offset, colour picker, inset switch, add or remove.
  expect(screen.queryByRole("spinbutton", { name: /X$/ })).toBeNull();
  expect(screen.queryByRole("switch", { name: /inset/i })).toBeNull();
  expect(screen.queryByRole("button", { name: /^Add layer/ })).toBeNull();
  expect(screen.queryByRole("button", { name: /^Remove / })).toBeNull();
  expect(screen.getByText(/Near-black #121212/)).toBeTruthy();
  const y = screen.getByRole("spinbutton", { name: /Y offset$/ });
  fireEvent.change(y, { target: { value: "9" } });
  fireEvent.keyDown(y, { key: "Enter" });
  expect(value(y.getAttribute("aria-label")!)).toBe("9");
  expect(screen.getByRole("button", { name: /^shadow level-3$/i }).textContent).not.toBe(before);
  fireEvent.click(screen.getByRole("button", { name: /Reset shadow level-3/i }));
  expect(screen.getByRole("button", { name: /^shadow level-3$/i }).textContent).toBe(before);
  expect(screen.queryByRole("button", { name: /Reset shadow level-3/i })).toBeNull();
});

it("edits elevation opacity within 5–15% and rejects an out-of-policy opacity beside the field", () => {
  render(<Harness paths={["shadow.level-3"]} />);
  fireEvent.click(screen.getByRole("button", { name: /^shadow level-3$/i }));
  const opacity = screen.getByRole("spinbutton", { name: /opacity$/ }) as HTMLInputElement;
  fireEvent.change(opacity, { target: { value: "14" } });
  fireEvent.keyDown(opacity, { key: "Enter" });
  expect(screen.getByRole("button", { name: /^shadow level-3$/i }).textContent).toMatch(/· 14%/);
  const next = screen.getByRole("spinbutton", { name: /opacity$/ }) as HTMLInputElement;
  fireEvent.change(next, { target: { value: "50" } });
  fireEvent.keyDown(next, { key: "Enter" });
  expect(screen.getByRole("alert").textContent).toMatch(/whole percentage from 5 to 15/);
  expect(next.getAttribute("aria-invalid")).toBe("true");
  expect(next.value).toBe("50");
});

function ShadowHarness() {
  const [layers, setLayers] = useState<Array<typeof layer>>([layer]);
  return <ThemeProvider theme={theme}><ShadowEditor id="glow" label="Glow" value={layers} onChange={setLayers} /></ThemeProvider>;
}

it("keeps the unconstrained shadow editor for multi-layer effects: add and remove within 1-3 layers", () => {
  render(<ShadowHarness />);
  fireEvent.click(screen.getByRole("button", { name: /^Add layer/ }));
  fireEvent.click(screen.getByRole("button", { name: /^Add layer/ }));
  expect(screen.getAllByRole("group", { name: /layer \d/i })).toHaveLength(3);
  expect((screen.getByRole("button", { name: /^Add layer/ }) as HTMLButtonElement).disabled).toBe(true);
  expect(screen.getByText(/at most 3 layers/)).toBeTruthy();
  const removes = screen.getAllByRole("button", { name: /^Remove .* layer \d$/ }) as HTMLButtonElement[];
  expect(removes).toHaveLength(3);
  fireEvent.click(removes[2]!);
  fireEvent.click(screen.getAllByRole("button", { name: /^Remove .* layer \d$/ })[1]!);
  const last = screen.getAllByRole("button", { name: /^Remove .* layer \d$/ }) as HTMLButtonElement[];
  expect(last).toHaveLength(1);
  expect(last[0]!.disabled).toBe(true);
});

it("shows a fixed easing as its curve, read-only", () => {
  render(<Harness paths={["easing.out"]} />);
  const output = screen.getByLabelText(/^easing out$/i);
  expect(output.tagName).toBe("OUTPUT");
  expect(output.textContent).toMatch(/cubic-bezier\(0, 0, 0\.2, 1\)/);
  expect(screen.queryByRole("button", { name: /^easing out$/i })).toBeNull();
});

it("closes the editor with Escape and returns focus to the row", () => {
  render(<Harness paths={["shadow.level-1"]} />);
  const summary = screen.getByRole("button", { name: /^shadow level-1$/i });
  summary.focus();
  fireEvent.click(summary);
  const y = screen.getByRole("spinbutton", { name: /Y offset$/ });
  y.focus();
  fireEvent.keyDown(y, { key: "Escape" });
  expect(summary.getAttribute("aria-expanded")).toBe("false");
  expect(document.activeElement).toBe(summary);
  expect(within(document.body).queryByRole("group", { name: /editor/ })).toBeNull();
});

it("matches the real elevation design choice and previews each choice with its shadow", () => {
  const slot = ctx.slots.find(candidate => candidate.id === "surface-elevation")!;
  const choices = ctx.choices.list("elevation");
  const resolved = compileTheme(target, undefined, ctx);
  expect(slotDesign(slot, resolved, choices)).toEqual({ key: "elevation.low" });
  const store = new StudioStateStore(ctx, new MemoryStorage());
  // elevation.low aliases shadow.low, which aliases elevation level 1.
  store.setFoundation("shadow.level-1", [{ ...layer, y: 7 }]);
  const custom = compileTheme(target, store.state.draft, ctx);
  // The choice follows the edited level it points at, so the design value stays the same choice with the new shadow.
  expect(slotDesign(slot, custom, choices).key).toBe("elevation.low");
  expect(slotChoicePresentation(choices, custom).studioOptionShadows?.["elevation.low"]).toMatch(/7px/);
  const presentation = slotChoicePresentation(choices, resolved);
  expect(Object.keys(presentation.studioOptionShadows ?? {}).sort()).toEqual(choices.map(choice => choice.id).sort());
  const types = slotArgTypes(["surface-elevation"], ctx, { category: "Surface elevation" });
  expect(types.slot_surface_elevation).toMatchObject({ studioTokenSlot: "surface-elevation", studioFloatingDropdown: true });
});

it.each([
  ["Spacing scale", RulerIcon], ["Control sizes", RulerIcon], ["Icon sizes", RulerIcon], ["Breakpoints", RulerIcon],
  ["Shape roles", OutlineIcon], ["Radius scale", OutlineIcon], ["Border widths", OutlineIcon],
  ["Opacity roles", ContrastIcon], ["Opacity scale", ContrastIcon],
  ["Focus ring", AccessibilityIcon],
  ["Layer order", StackedIcon], ["Elevation", StackedIcon], ["Shadow steps", StackedIcon], ["Surface elevation", StackedIcon],
  ["Motion", LightningIcon], ["Durations", LightningIcon], ["Easing", LightningIcon],
  ["Preview", EyeIcon], ["Something else", CategoryIcon],
] as const)("uses a relevant icon for the %s category", (category, Icon) => {
  render(<ThemeProvider theme={theme}>
    <DesignerControls args={{}} initialArgs={{}} argTypes={{ value: { control: "text", table: { category } } }} onChange={() => {}} onReset={() => {}} />
    <Icon data-testid="expected" />
  </ThemeProvider>);
  expect(screen.getByRole("heading", { name: category }).querySelector("svg")?.innerHTML).toBe(screen.getByTestId("expected").innerHTML);
});
