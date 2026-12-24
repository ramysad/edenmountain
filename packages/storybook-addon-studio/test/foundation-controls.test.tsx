// @vitest-environment jsdom
import React, { useState } from "react";
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { themes } from "storybook/theming";
import { ThemeProvider, convert } from "storybook/theming/emotion";
import { compileTheme, createDefaultStudioContext, foundationDesignValues } from "@uxms/configuration-compiler";
import { hasIconAlias } from "@uxms/icon-engine";
import { FOUNDATION_FIELDS, foundationFieldsFor } from "@uxms/token-registry";
import { DesignerControls } from "../src/designer-controls.js";
import { controlSizeRoleArgTypes, resolveTokenRoles, boundFoundationArgs, boundFoundationPaths, checkFoundationEdit, foundationArgKey, foundationArgTypes, foundationFieldErrors, storyArgTypes } from "../src/foundation-controls.js";
import { editableStoryArgs } from "../src/story-controls.js";

afterEach(cleanup);
const ctx = createDefaultStudioContext({ has: hasIconAlias });
const design = foundationDesignValues({ themeId: ctx.themes[0]!.id, mode: "light", density: "comfortable" }, undefined, ctx);
const theme = convert(themes.light);

it("binds Studio spring physics and timed curves to the shared validated/resettable editors", () => {
  const prefix = "motion.studio.spring.expressive.default.spatial";
  const types = foundationArgTypes([`${prefix}.damping`, `${prefix}.easing`], ctx);
  const key = foundationArgKey(`${prefix}.damping`);
  expect(types[key]).toMatchObject({ studioDefaultValue: 0.8, control: { type: "number", min: 0.1, max: 2, step: 0.01 } });
  expect(types[foundationArgKey(`${prefix}.easing`)]).toMatchObject({ studioEditor: "bezier" });
  const bound = boundFoundationPaths(types);
  expect(boundFoundationArgs(bound, undefined, design).args[key]).toBe(0.8);
  const edited = boundFoundationArgs(bound, { motion: { studio: { spring: { expressive: { default: { spatial: { damping: 0.6 } } } } } } }, design);
  expect(edited.args[key]).toBe(0.6);
  expect(edited.initialArgs[key]).toBeUndefined();
  expect(checkFoundationEdit(`${prefix}.easing`, [0.42, 1.67, 0.21, 0.9], { fields: ctx.foundations, design })).toBeUndefined();
});

it("maps allow-listed fields to numeric argTypes with unit, bounds and category", () => {
  const types = foundationArgTypes(["size.icon.md", "size.control.40", "breakpoint.md", "space.0", "color.seed.accent"], ctx, { labels: { "size.control.40": "Medium height" } });
  expect(Object.keys(types)).toEqual([foundationArgKey("size.icon.md"), foundationArgKey("size.control.40"), foundationArgKey("breakpoint.md")]);
  expect(types.fnd_size_icon_md).toMatchObject({ name: "Icon size md", studioToken: "size.icon.md", studioUnit: "px", studioDefaultValue: 20, control: { type: "number", min: 8, max: 128, step: 4 }, table: { category: "Control sizes" } });
  expect(types.fnd_size_control_40).toMatchObject({ name: "Medium height", table: { category: "Control sizes" } });
  // Read-only breakpoints say why instead of offering an input.
  expect(types.fnd_breakpoint_md).toMatchObject({ studioReadOnly: true });
  expect(types.fnd_breakpoint_md!.description).toMatch(/read-only/i);
  // Spacing: the 4 | 8 unit is a segment and every step is a read-only value derived from it.
  const spacing = foundationArgTypes("spacing", ctx);
  expect(spacing.fnd_grid_space_unit).toMatchObject({ name: "Base unit", options: [4, 8], control: { type: "inline-radio", labels: { "4": "4px", "8": "8px" } }, studioDefaultValue: 4 });
  expect(spacing.fnd_space_16).toMatchObject({ studioReadOnly: true, studioDefaultValue: 64 });
  // Global UI Density is a segmented index offset, Default (0) until edited.
  expect(spacing.fnd_grid_density_shift).toMatchObject({ name: "Global UI Density", studioToken: "grid.density-shift", options: [-1, 0, 1], control: { type: "inline-radio", labels: { "-1": "Compact", "0": "Default", "1": "Relaxed" } }, studioSegments: true, studioFullRow: true, studioDefaultValue: 0 });
  expect(spacing.fnd_grid_space_unit).not.toHaveProperty("studioFullRow");
  expect(spacing.fnd_space_16!.description).toMatch(/Derived from the base unit/);
});

it("skips fields a design system profile does not expose", () => {
  expect(foundationArgTypes(["size.icon.md"], { foundations: foundationFieldsFor(["radius"]) })).toEqual({});
  expect(FOUNDATION_FIELDS.has("size.icon.md")).toBe(true);
});

it("shows design values until overridden and exposes reset only for an override", () => {
  const bound = boundFoundationPaths(foundationArgTypes(["size.icon.md"], ctx));
  expect(bound).toEqual({ fnd_size_icon_md: "size.icon.md" });
  const unedited = boundFoundationArgs(bound, undefined, design);
  expect(unedited.args.fnd_size_icon_md).toBe(20);
  expect(unedited.initialArgs.fnd_size_icon_md).toBe(20);
  const edited = boundFoundationArgs(bound, { size: { icon: { md: 12 } } } as never, design);
  expect(edited.args.fnd_size_icon_md).toBe(12);
  expect(edited.initialArgs.fnd_size_icon_md).toBeUndefined();
});

it("keeps bound keys out of story args", () => {
  const types = { ...foundationArgTypes(["size.icon.md"], ctx), label: { name: "Label", control: "text" as const } };
  expect(Object.keys(storyArgTypes(types))).toEqual(["label"]);
  expect(editableStoryArgs({ fnd_size_icon_md: 12, label: "Hi" }, storyArgTypes(types))).toEqual({ label: "Hi" });
});

it("updates read-only derived steps from the edited base without authoring step overrides", () => {
  const bound = { fnd_space_4: "space.4", fnd_radius_md: "radius.md" };
  const values = boundFoundationArgs(bound, { grid: { "space-unit": 8, "radius-base": 6 } }, design);
  expect(values.args).toEqual({ fnd_space_4: 32, fnd_radius_md: 12 });
  expect(values.initialArgs).toEqual(values.args);
  const nativeDesign = new Map(design).set("grid.radius-base", 8).set("radius.md", 16);
  expect(boundFoundationArgs(bound, { grid: { "radius-base": 6 } }, nativeDesign).args.fnd_radius_md).toBe(12);
});

it("rejects edits that break the ascending order, naming the neighbour; locked steps are read-only", () => {
  const context = { fields: ctx.foundations, foundations: undefined, design };
  expect(checkFoundationEdit("size.icon.md", 20, context)).toBeUndefined();
  expect(checkFoundationEdit("size.icon.md", 24, context)).toMatch(/size\.icon\.lg \(24px\) must be larger than size\.icon\.md \(24px\)/);
  expect(checkFoundationEdit("size.icon.md", 132, context)).toMatch(/outside 8–128px/);
  expect(checkFoundationEdit("size.icon.md", 18, context)).toMatch(/step grid/);
  expect(checkFoundationEdit("size.icon.md", Number.NaN, context)).toMatch(/enter a number/);
  expect(checkFoundationEdit("space.4", 18, context)).toMatch(/read-only/);
  expect(checkFoundationEdit("grid.space-unit", 6, context)).toMatch(/choose 4px or 8px/);
  expect(checkFoundationEdit("grid.space-unit", 8, context)).toBeUndefined();
  // Fixing an already-invalid draft is allowed; staying invalid is not; problems on other fields never block.
  const broken = { ...context, foundations: { size: { icon: { md: 28 } } } as never };
  expect(checkFoundationEdit("size.icon.md", 20, broken)).toBeUndefined();
  expect(checkFoundationEdit("size.icon.md", 24, broken)).toMatch(/must be larger/);
  expect(checkFoundationEdit("size.control.56", 60, broken)).toBeUndefined();
});

it("maps stored validation errors to the right field", () => {
  const errors = foundationFieldErrors({ fnd_space_5: "space.5" }, [{ severity: "error", path: "foundations.space.5", message: "Spacing 5 must be larger than spacing 4" }, { severity: "warning", path: "foundations.space.6", message: "x" }]);
  expect(errors).toEqual({ fnd_space_5: "Spacing 5 must be larger than spacing 4" });
});

// Icon size xl (32px) sits between lg 24px and 2xl 40px on a 4px grid, so 28 and 36 are valid edits.
function Harness({ initialOverride, onApply }: { initialOverride?: number; onApply?: (path: string, value: unknown) => void }) {
  const types = foundationArgTypes(["size.icon.xl", "breakpoint.md"], ctx);
  const bound = boundFoundationPaths(types);
  const [overrides, setOverrides] = useState<Record<string, unknown> | undefined>(initialOverride === undefined ? undefined : { size: { icon: { xl: initialOverride } } });
  const { args, initialArgs } = boundFoundationArgs(bound, overrides as never, design);
  const apply = vi.fn();
  return <ThemeProvider theme={theme}><DesignerControls args={args} initialArgs={initialArgs} argTypes={types} tokenHints={{ fnd_size_icon_xl: "size.icon.xl · 32px · used by 4 roles" }}
    validateField={(key, value) => checkFoundationEdit(bound[key]!, value, { fields: ctx.foundations, foundations: overrides as never, design })}
    onChange={patch => { apply(patch); onApply?.("size.icon.xl", patch.fnd_size_icon_xl); setOverrides({ size: { icon: { xl: patch.fnd_size_icon_xl } } }); }}
    onReset={() => setOverrides(undefined)} /></ThemeProvider>;
}

it("renders the design value, applies on Enter, and resets only when overridden", () => {
  const applied: unknown[] = [];
  render(<Harness onApply={(_, value) => applied.push(value)} />);
  const input = screen.getByRole("spinbutton", { name: "Icon size xl" }) as HTMLInputElement;
  expect(input.value).toBe("32");
  expect(screen.queryByRole("button", { name: "Reset icon size xl" })).toBeNull();
  fireEvent.change(input, { target: { value: "1" } });
  expect(applied).toEqual([]); // typing alone never reaches the live preview
  fireEvent.change(input, { target: { value: "28" } });
  fireEvent.keyDown(input, { key: "Enter" });
  expect(applied).toEqual([28]);
  expect((screen.getByRole("spinbutton", { name: "Icon size xl" }) as HTMLInputElement).value).toBe("28");
  fireEvent.click(screen.getByRole("button", { name: "Reset icon size xl" }));
  expect((screen.getByRole("spinbutton", { name: "Icon size xl" }) as HTMLInputElement).value).toBe("32");
  expect(screen.queryByRole("button", { name: "Reset icon size xl" })).toBeNull();
});

it("shows an associated inline error and keeps the typed draft when an edit breaks the order", () => {
  const applied: unknown[] = [];
  render(<Harness onApply={(_, value) => applied.push(value)} />);
  const input = screen.getByRole("spinbutton", { name: "Icon size xl" }) as HTMLInputElement;
  fireEvent.change(input, { target: { value: "40" } });
  fireEvent.blur(input);
  expect(applied).toEqual([]);
  const alert = screen.getByRole("alert");
  expect(alert.textContent).toMatch(/must be larger than size\.icon\.xl/);
  expect(input.getAttribute("aria-invalid")).toBe("true");
  expect(input.getAttribute("aria-describedby")).toContain(alert.id);
  expect(input.value).toBe("40");
  fireEvent.change(input, { target: { value: "36" } });
  fireEvent.keyDown(input, { key: "Enter" });
  expect(applied).toEqual([36]);
  expect(screen.queryByRole("alert")).toBeNull();
});

it("steps with the field's own step and renders read-only fields as values", () => {
  const applied: unknown[] = [];
  render(<Harness onApply={(_, value) => applied.push(value)} />);
  fireEvent.click(screen.getByRole("button", { name: "Decrease icon size xl" }));
  expect(applied).toEqual([28]);
  const readOnly = screen.getByLabelText("Breakpoint md");
  expect(readOnly.tagName).toBe("OUTPUT");
  expect(readOnly.textContent).toBe("768px");
  expect(screen.queryByRole("spinbutton", { name: "Breakpoint md" })).toBeNull();
});

it("validates colour seeds as six-digit hex strings and treats case-only differences as the design value", () => {
  const context = { foundations: undefined, design };
  expect(checkFoundationEdit("brand.accent.500", "#1d4ed8", context)).toBeUndefined();
  expect(checkFoundationEdit("brand.accent.500", "#1D4ED8", context)).toBeUndefined();
  expect(checkFoundationEdit("brand.accent.500", "blue", context)).toMatch(/hex/);
  expect(checkFoundationEdit("brand.accent.500", 12, context)).toMatch(/hex/);
  expect(checkFoundationEdit("semantic.color.focus.ring", "#ff00aa", context)).toBeUndefined();
});

const defaultDensity = compileTheme({ themeId: ctx.themes[0]!.id, mode: "light", density: "comfortable" }, undefined, ctx);

it("binds each control-height role to the primitive its semantic token uses in the current density", () => {
  const roles = controlSizeRoleArgTypes(ctx, { category: "Control sizes" });
  expect(Object.values(roles).map((type) => [type.name, type.studioTokenRole, type.studioToken])).toEqual([
    ["Small height", "semantic.size.control.sm", undefined],
    ["Medium height", "semantic.size.control.md", undefined],
    ["Large height", "semantic.size.control.lg", undefined],
  ]);
  // The unresolved role is never a story arg, so it cannot leak into config.stories.
  expect(storyArgTypes(roles)).toEqual({});
  const bound = Object.values(resolveTokenRoles(roles, { default: defaultDensity }, "default", ctx.foundations)).map((type) => type.studioToken);
  expect(bound).toEqual(["size.control.32", "size.control.40", "size.control.48"]);
});

it("describes the Default height role and its bound primitive", () => {
  const roles = controlSizeRoleArgTypes(ctx);
  const defaults = resolveTokenRoles(roles, { default: defaultDensity }, "default", ctx.foundations);
  const medium = defaults[foundationArgKey("semantic.size.control.md")]!;
  expect(medium.description).toContain("Medium height at Default density uses the 40px step (size.control.40");
  expect(medium.description).toContain("Editing it changes size.control.40.");
  expect(medium.description).not.toContain("also used by");
  // Bound types read and write the primitive through the existing foundation contract.
  expect(boundFoundationPaths(defaults)).toEqual({
    fnd_semantic_size_control_sm: "size.control.32", fnd_semantic_size_control_md: "size.control.40", fnd_semantic_size_control_lg: "size.control.48",
  });
});

it("drops a role whose token does not alias an exposed foundation", () => {
  const roles = controlSizeRoleArgTypes(ctx);
  expect(resolveTokenRoles(roles, {}, "comfortable", ctx.foundations)).toEqual({});
});
