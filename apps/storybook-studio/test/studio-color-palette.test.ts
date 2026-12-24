import { expect, it } from "vitest";
import { compileTheme, createStudioContext } from "@uxms/configuration-compiler";
import { FOUNDATION_FIELDS, NEAR_BLACK, OFF_WHITE, oklchScaleStep, wcagContrast } from "@uxms/token-registry";
import { resolvedCssValue } from "@uxms/token-resolver";
import { boundFoundationArgs, boundFoundationPaths, storyArgTypes, editableStoryArgs } from "@uxms/storybook-addon-studio";
import { foundationDesignValues } from "@uxms/configuration-compiler";
import { STUDIO_SHADE_STEPS, studioColorArgTypes, studioPalette, withStudioShades } from "../stories/studio-color-palette.js";
import { colorScale, nearestShade } from "../../../src/showcase/color-scale.js";
import { applyPaletteControls, paletteGradientSources } from "../../../src/showcase/palette-controls.js";
import { withSemanticRoles } from "../stories/studio-semantic-colors.js";

it("keeps gradient source identities through renames and links unedited sources to their theme tokens", () => {
  const context = createStudioContext();
  const seeds = studioPalette(compileTheme({ themeId: "corporate", mode: "light", density: "comfortable" }, undefined, context));
  const original = paletteGradientSources(applyPaletteControls(seeds, {}), seeds, {});
  const renamed = paletteGradientSources(applyPaletteControls(seeds, { color_brand_primary_brand_label: "Renamed" }), seeds, { color_brand_primary_brand_label: "Renamed" });
  expect(renamed.map(source => source.id)).toEqual(original.map(source => source.id));
  expect(renamed[0]?.token).toBe("brand.accent.500");
  const edited = paletteGradientSources(applyPaletteControls(seeds, { color_brand_primary_brand: "#123456" }), seeds, { color_brand_primary_brand: "#123456" });
  expect(edited[0]?.token).toBeUndefined();
  expect(edited[0]?.seed).toBe("#123456");
  // The darkest calculated shade is the seed's hue near black, never pure black.
  const darkest = edited.find(source => source.id.endsWith("shade-1000"))?.value;
  expect(darkest).toBe(colorScale("#123456", 500, [1000])[0]!.value);
  expect(darkest).not.toBe("#000000");
});

it("uses Studio theme seeds with consistent brand, system and basic categories", () => {
  const context = createStudioContext();
  for (const [themeId, accent, neutral] of [
    ["corporate", "#3986eb", "#7b879c"],
    ["luxury", "#ae7e1c", "#8f8579"],
    ["playful", "#a06ee1", "#7b879c"],
  ] as const) {
    const palette = studioPalette(compileTheme({ themeId, mode: "light", density: "comfortable" }, undefined, context));
    // Theme ramps are OKLCH scales of their seed: the 500 step keeps the seed's hue at the fixed 500 contrast.
    expect(palette.filter(color => color.category === "Brand colors").map(color => color.value)).toEqual([oklchScaleStep(accent, 500)]);
    expect(palette.filter(color => color.category === "System colors").map(color => color.name)).toEqual(["Slate", "Neutral", "Success", "Warning", "Danger", "Focus"]);
    expect(palette.find(color => color.name === "Neutral")?.value).toBe(oklchScaleStep(neutral, 500));
    expect(palette.filter(color => color.category === "Basic colors").map(color => color.value)).toEqual([NEAR_BLACK, OFF_WHITE]);
  }
  expect(Object.keys(studioColorArgTypes)).toHaveLength(17);
  expect(studioColorArgTypes.color_gradients.studioGradients).toBe(true);
  expect(studioColorArgTypes.color_brand_primary_brand?.studioDefaultToken).toBe("brand.accent.500");
});

const target = { themeId: "corporate", mode: "light", density: "comfortable" } as const;

it("binds the seed colours to foundations and keeps labels, collection, opacity and gradients as story args", () => {
  const bound = boundFoundationPaths(studioColorArgTypes);
  expect(Object.values(bound).sort()).toEqual(["brand.accent.500", "brand.neutral.500", "color.amber.500", "color.green.500", "color.red.500", "color.slate.500", "semantic.color.focus.ring"]);
  for (const path of Object.values(bound)) expect(FOUNDATION_FIELDS.get(path)?.type).toBe("color");
  const story = storyArgTypes(studioColorArgTypes);
  expect(Object.keys(story)).toHaveLength(10);
  expect(Object.keys(story).filter(key => bound[key])).toEqual([]);
  expect(Object.keys(story)).toEqual(expect.arrayContaining(["color_brand_collection", "color_opacity_scale", "color_gradients", "color_brand_primary_brand_label"]));
  // a seed in the panel args never reaches the story args that config.stories stores
  expect(editableStoryArgs({ color_brand_primary_brand: "#123456", color_brand_primary_brand_label: "Ocean" }, story)).toEqual({ color_brand_primary_brand_label: "Ocean" });
});

it("shows the design value of an unedited seed and the override once edited; reset removes the override", () => {
  const context = createStudioContext();
  const design = foundationDesignValues(target, undefined, context);
  const bound = boundFoundationPaths(studioColorArgTypes);
  const unedited = boundFoundationArgs(bound, undefined, design);
  expect(unedited.args.color_brand_primary_brand).toBe(oklchScaleStep("#3986eb", 500));
  expect(unedited.initialArgs.color_brand_primary_brand).toBe(oklchScaleStep("#3986eb", 500)); // equal to the arg: no reset icon
  const edited = boundFoundationArgs(bound, { brand: { accent: { "500": "#123456" } } }, design);
  expect(edited.args.color_brand_primary_brand).toBe("#123456");
  expect(edited.initialArgs.color_brand_primary_brand).toBeUndefined(); // differs: reset icon shows
  // the reset (store.setFoundation(path, undefined)) is the unedited state again
  expect(boundFoundationArgs(bound, undefined, design).args.color_brand_primary_brand).toBe(oklchScaleStep("#3986eb", 500));
});

it("the Color page shows exactly the shades the compiler gives components, for every seed and step", () => {
  const context = createStudioContext();
  const overrides: Array<Record<string, unknown> | undefined> = [undefined, { brand: { accent: { "500": "#123456" }, neutral: { "500": "#808040" } }, color: { red: { "500": "#aa2222" }, slate: { "500": "#445566" } }, semantic: { color: { focus: { ring: "#ff00aa" } } } }];
  for (const foundations of overrides) for (const [themeId, mode] of [["corporate", "light"], ["luxury", "dark"], ["playful", "light"]] as const) {
    const result = compileTheme({ themeId, mode, density: "comfortable" }, foundations ? { tokens: {}, foundations } as never : undefined, context);
    const colors = withStudioShades(studioPalette(result), result);
    for (const color of colors.filter(candidate => candidate.category !== "Basic colors")) {
      expect(color.shadeSteps).toEqual(STUDIO_SHADE_STEPS);
      const shown = colorScale(color.value, 500, color.shadeSteps).map(shade => [shade.step, color.shades?.[shade.step] ?? shade.value] as const);
      if (!color.token?.endsWith(".500")) continue; // Focus is a role literal: calculated preview, no ramp tokens
      const prefix = color.token.replace(/\.500$/, "");
      for (const [step, value] of shown) expect(value, `${themeId} ${mode} ${prefix}.${step}`).toBe(resolvedCssValue(result, `${prefix}.${step}`));
    }
  }
  expect(STUDIO_SHADE_STEPS).not.toContain(1000); // 1000 only existed in the UI
});

it("an edited seed compiles to the same steps the page calculates, with 950 at the fixed near-black contrast", () => {
  const context = createStudioContext();
  const result = compileTheme(target, { tokens: {}, foundations: { brand: { accent: { "500": "#123456" } } } } as never, context);
  for (const shade of colorScale("#123456", 500, STUDIO_SHADE_STEPS)) expect(resolvedCssValue(result, `brand.accent.${shade.step}`)).toBe(shade.value);
  const darkest = resolvedCssValue(result, "brand.accent.950")!;
  expect(darkest).not.toBe("#000000");
  // Step contrast is defined against white (the reference of the WCAG step table).
  expect(Math.abs(wcagContrast(darkest, "#ffffff") - 16)).toBeLessThan(0.5);
});

it("an edited seed is shown as the picked colour and the dot marks its nearest compiled shade", () => {
  const context = createStudioContext();
  const foundations = { brand: { accent: { "500": "#123456" } } };
  const result = compileTheme(target, { tokens: {}, foundations } as never, context);
  const accent = withStudioShades(studioPalette(result, foundations), result).find(color => color.token === "brand.accent.500")!;
  expect(accent.value).toBe("#123456");
  const shades = STUDIO_SHADE_STEPS.map(step => ({ step, value: accent.shades![step]! }));
  expect(nearestShade(accent.value, shades)).toBe(900);
  // unedited: the theme's own 500 is the main colour
  const plain = compileTheme(target, undefined, context);
  expect(studioPalette(plain, undefined).find(color => color.token === "brand.accent.500")?.value).toBe(resolvedCssValue(plain, "brand.accent.500"));
});

const roleGroups = (resolve: (path: string) => string | undefined, colors: { name?: string; token?: string }[]) =>
  Object.fromEntries(withSemanticRoles(colors, resolve).map(color => [color.name ?? color.token, color.semantics]));

it("pairs semantic roles with their real foregrounds and resolves them for each mode", () => {
  const context = createStudioContext();
  const pageValues: string[] = [];
  for (const mode of ["light", "dark"] as const) {
    const result = compileTheme({ ...target, mode }, undefined, context);
    const resolve = (path: string) => resolvedCssValue(result, path);
    const specimens = withSemanticRoles(studioPalette(result), resolve).flatMap(color => color.semantics ?? []).flatMap(group => group.specimens);
    const byPath = new Map(specimens.map(specimen => [specimen.path.replace("semantic.color.", ""), specimen]));
    pageValues.push(byPath.get("surface.page")!.value);

    expect(byPath.size).toBe(63);
    expect(byPath.get("surface.inverse")).toMatchObject({ value: resolve("semantic.color.surface.inverse"), foreground: resolve("semantic.color.text.inverse") });
    expect(byPath.get("danger.bg")).toMatchObject({ value: resolve("semantic.color.danger.bg"), foreground: resolve("semantic.color.danger.fg") });
    expect(byPath.get("warning.subtle")).toMatchObject({ value: resolve("semantic.color.warning.subtle"), foreground: resolve("semantic.color.warning.text") });
    expect(byPath.get("border.default")).toMatchObject({ value: resolve("semantic.color.border.default"), surface: resolve("semantic.color.surface.raised") });
    expect(byPath.get("text.inverse")).toMatchObject({ value: resolve("semantic.color.text.inverse"), surface: resolve("semantic.color.surface.inverse") });
  }
  expect(pageValues[0]).not.toBe(pageValues[1]);
});

it("places each semantic role under the palette seed it is built from", () => {
  const groups = roleGroups(path => path, [
    { name: "Primary brand", token: "brand.accent.500" },
    { name: "Neutral", token: "brand.neutral.500" },
    { name: "Slate", token: "color.slate.500" },
    { name: "Danger", token: "color.red.500" },
    { name: "Focus", token: "semantic.color.focus.ring" },
    { name: "Added" },
  ]);
  const paths = (name: string) => Object.fromEntries(groups[name]!.map(group => [group.label, group.specimens.map(specimen => specimen.path.replace("semantic.color.", ""))]));
  expect(paths("Primary brand")).toEqual({
    Intent: ["bg", "bg-hover", "bg-active", "subtle", "subtle-hover", "border-subtle", "border"].map(role => `accent.${role}`),
    Surfaces: ["surface.accent-subtle"], "Text & icons": ["text.accent"], Overlay: ["overlay.tint"],
  });
  expect(Object.keys(paths("Neutral"))).toEqual(["Intent", "Surfaces", "Text & icons", "Borders", "Disabled"]);
  expect(paths("Neutral").Surfaces).toContain("surface.page");
  expect(paths("Slate")).toEqual({ Overlay: ["overlay.scrim"] });
  expect(paths("Focus")).toEqual({ Focus: ["focus.ring"] });
  expect(groups.Danger!.map(group => group.label)).toEqual(["Intent"]);
  expect(groups.Danger![0]!.specimens.map(specimen => specimen.label)).toEqual(["bg", "bg-hover", "bg-active", "subtle", "subtle-hover", "border-subtle", "border"]);
  expect(groups.Added).toBeUndefined();
});

it("omits a semantic role when its token or paired token is unavailable", () => {
  const neutral = roleGroups(path => path === "semantic.color.surface.inverse" ? undefined : path, [{ name: "Neutral", token: "brand.neutral.500" }]).Neutral!;
  const labels = neutral.flatMap(group => group.specimens.map(specimen => specimen.path));
  const danger = roleGroups(path => path === "semantic.color.danger.fg" ? undefined : path, [{ name: "Danger", token: "color.red.500" }]).Danger!;

  expect(labels).not.toContain("semantic.color.surface.inverse");
  expect(labels).not.toContain("semantic.color.text.inverse");
  expect(labels).toContain("semantic.color.surface.page");
  expect(danger[0]!.specimens.map(specimen => specimen.label)).toEqual(["subtle", "subtle-hover", "border-subtle", "border"]);
});

it("re-resolves semantic roles when a foundation palette seed changes", () => {
  const context = createStudioContext();
  const base = compileTheme(target, undefined, context);
  const edited = compileTheme(target, { tokens: {}, foundations: { brand: { accent: { "500": "#123456" } } } } as never, context);
  const accentBg = (result: typeof base) => roleGroups(path => resolvedCssValue(result, path), [{ name: "Primary brand", token: "brand.accent.500" }])["Primary brand"]![0]!
    .specimens.find(specimen => specimen.label === "bg");

  expect(accentBg(edited)?.value).toBe(resolvedCssValue(edited, "semantic.color.accent.bg"));
  expect(accentBg(edited)?.value).not.toBe(accentBg(base)?.value);
});

it("rates each semantic tile's contrast for what it shows", () => {
  const colors: Record<string, string> = {
    "semantic.color.surface.page": "#ffffff",
    "semantic.color.surface.raised": "#ffffff",
    "semantic.color.text.primary": "#000000",
    "semantic.color.danger.bg": "#767676",
    "semantic.color.danger.fg": "#ffffff",
    "semantic.color.danger.subtle": "#ffffff",
    "semantic.color.danger.text": "#949494",
    "semantic.color.danger.border": "#d0d0d0",
    "semantic.color.surface.glass": "#00000000",
  };
  const resolve = (path: string) => colors[path];
  const danger = Object.fromEntries(roleGroups(resolve, [{ name: "Danger", token: "color.red.500" }]).Danger![0]!.specimens.map(s => [s.label, s.contrast]));
  expect(danger.bg).toMatchObject({ level: "AA", target: "text", label: "AA · 4.54:1" });
  expect(danger.subtle).toMatchObject({ level: "AA Large", target: "text" });
  expect(danger.border).toMatchObject({ level: "Fail", target: "non-text" });
  expect(danger.border?.label).toMatch(/^Fail non-text · 1\.\d\d:1$/);

  // A translucent surface is flattened onto the page before rating.
  const glass = roleGroups(resolve, [{ name: "Neutral", token: "brand.neutral.500" }]).Neutral!
    .flatMap(group => group.specimens).find(specimen => specimen.label === "glass");
  expect(glass?.contrast).toMatchObject({ ratio: 21, level: "AAA" });
});

it("names each semantic value's place on the palette scale, preferring the colour it is built from", () => {
  const colors = [
    { name: "Neutral", token: "brand.neutral.500", shades: { "100": "#EEEEEE", "900": "#222222" } },
    { name: "Slate", token: "color.slate.500", shades: { "100": "#eeeeee", "900": "#111111" } },
    { name: "White", value: "#ffffff" },
  ];
  const values: Record<string, string> = {
    "semantic.color.neutral.bg": "#222222", "semantic.color.neutral.fg": "#ffffff",
    "semantic.color.neutral.subtle": "#eeeeee", "semantic.color.neutral.text": "#123456",
    "semantic.color.overlay.scrim": "#111111cc", "semantic.color.surface.page": "#ffffff",
  };
  const groups = Object.fromEntries(withSemanticRoles(colors, path => values[path]).map(color => [color.name, color.semantics]));
  const neutral = Object.fromEntries(groups.Neutral![0]!.specimens.map(s => [s.label, s]));
  expect(neutral.bg).toMatchObject({ step: "Neutral 900", foregroundStep: "White" });
  // Slate 100 shares the HEX; the role's own family wins. Unmatched values carry no step.
  expect(neutral.subtle).toMatchObject({ step: "Neutral 100" });
  expect(neutral.subtle?.foregroundStep).toBeUndefined();
  expect(groups.Slate![0]!.specimens[0]).toMatchObject({ step: "Slate 900 · 80%" });
});

it("marks disabled tiles as exempt from contrast requirements", () => {
  const context = createStudioContext();
  const result = compileTheme(target, undefined, context);
  const disabled = roleGroups(path => resolvedCssValue(result, path), [{ name: "Neutral", token: "brand.neutral.500" }]).Neutral!
    .find(group => group.label === "Disabled")!.specimens;
  expect(disabled.every(specimen => specimen.contrast?.exempt && specimen.contrast.label.endsWith("exempt when disabled"))).toBe(true);
});
