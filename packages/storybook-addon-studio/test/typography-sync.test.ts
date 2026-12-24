import { describe, expect, it } from "vitest";
import { createStoreSwitchTracker, previewTypographyFromArgs, typographyArgsFrom, typographyArgsPatch, typographyGlobalsFor, typographyPatchOnVisit } from "../src/typography-sync.js";
import { TYPOGRAPHY_CONTROL_GLOBALS, TYPOGRAPHY_DEFAULTS } from "../src/settings.js";
import { typographyStylePresets, TYPOGRAPHY_STYLE_PRESETS, TYPOGRAPHY_WEIGHT_GLOBALS } from "../src/constants.js";
import { strongTypographyWeight, typographyPresetValues } from "../src/typography-controls.js";
import { compileTheme, createDefaultStudioContext } from "@uxms/configuration-compiler";
import { readStudioGlobals } from "../src/globals.js";

const typographyDefaults = () => Object.fromEntries(Object.entries(TYPOGRAPHY_CONTROL_GLOBALS).map(([key, global]) => [key, TYPOGRAPHY_DEFAULTS[global]]));

it("resolves semibold to an available font weight", () => {
  const ctx = createDefaultStudioContext();
  expect(strongTypographyWeight(readStudioGlobals({}), ctx)).toBe(600);
  expect(strongTypographyWeight(readStudioGlobals({ uxmsFontInformative: "System Arabic Sans" }), ctx)).toBe(700);
});

it("uses the Eden heading font for heading presets and preserves expressive overrides", () => {
  const ctx = createDefaultStudioContext();
  const globals = readStudioGlobals({ uxmsTheme: "eden-mountain" });
  const result = compileTheme({ themeId: globals.theme, mode: "light", density: "comfortable" }, undefined, ctx);
  const heading = TYPOGRAPHY_STYLE_PRESETS.find(style => style.variant === "h1")!;
  const body = TYPOGRAPHY_STYLE_PRESETS.find(style => style.variant === "body")!;
  expect(typographyPresetValues(heading, globals, result, ctx).family).toContain("Raleway");
  expect(typographyPresetValues(body, globals, result, ctx).family).toContain("TT Hoves Pro Trial");
  expect(typographyPresetValues(heading, { ...globals, fontExpressive: "Inter" }, result, ctx).family).toContain("Inter");
});

it("round-trips strong weights without overriding the regular style or retaining a reset", () => {
  const defaults = typographyDefaults();
  const edited = { ...defaults, weightBodyStrong: 700, weightSmallStrong: 600, weightTinyStrong: 800 };
  const preview = previewTypographyFromArgs(edited, defaults)!;
  expect(preview.weights).toEqual({ "body-strong": 700, "small-strong": 600, "tiny-strong": 800 });
  expect(typographyArgsFrom(preview, defaults)).toEqual(edited);
  expect(typographyGlobalsFor(preview)[TYPOGRAPHY_WEIGHT_GLOBALS["body-strong"]]).toBe(700);
  expect(typographyGlobalsFor(preview)[TYPOGRAPHY_WEIGHT_GLOBALS.body]).toBe("auto");
  expect(previewTypographyFromArgs(defaults, defaults)).toBeUndefined();
});

it("preserves weights on Save and resets them only when their font changes", () => {
  const current = { ...typographyDefaults(), weightBodyStrong: 700, weightH1: 800 };
  expect(typographyArgsPatch(current, current)).toEqual(current);
  expect(typographyArgsPatch({ fontInformative: "auto" }, current)).toEqual({ fontInformative: "auto" });
  const changed = typographyArgsPatch({ fontInformative: "Inter" }, current);
  expect(changed.weightBodyStrong).toBe("auto");
  expect(changed.weightSmallStrong).toBe("auto");
  expect(changed.weightTinyStrong).toBe("auto");
  expect(changed.weightH1).toBe("auto");
  expect(changed).not.toHaveProperty("weightDisplayXl");
});

it("resets Eden heading weights with the expressive font, not the body font", () => {
  const current = { ...typographyDefaults(), weightH1: 800, weightBodyStrong: 700 };
  expect(typographyArgsPatch({ fontExpressive: "Inter" }, current, "eden-mountain").weightH1).toBe("auto");
  expect(typographyArgsPatch({ fontInformative: "Inter" }, current, "eden-mountain")).not.toHaveProperty("weightH1");
});
it("hides duplicate display sizes dynamically without dropping other text roles", () => {
  const display = (base: number, ratio: number) => typographyStylePresets(base, ratio)
    .filter(style => style.fontKind === "expressive").map(style => style.variant);
  expect(display(16, 1.25)).toEqual(["display-xl", "display-lg", "display-md", "display-sm"]);
  expect(display(16, 1.2)).toEqual(["display-2xl", "display-xl", "display-lg", "display-md", "display-sm"]);
  expect(display(16, 1.5)).toEqual(["display-sm"]);
  const styles = typographyStylePresets(16, 1.5).map(style => style.variant);
  expect(styles).toContain("body");
  expect(styles).toContain("p");
  expect(styles).toContain("label");
  expect(styles).toContain("code");
});

const saved = { fontExpressive: "Playfair Display", fontInformative: "Inter", typeScale: 1.5, baselineFont: 20, weights: { h1: 800 } };

describe("typography per design system", () => {
  it("maps saved preview typography to globals and everything else to the defaults", () => {
    const globals = typographyGlobalsFor(saved);
    expect(globals[TYPOGRAPHY_CONTROL_GLOBALS.fontExpressive]).toBe("Playfair Display");
    expect(globals[TYPOGRAPHY_CONTROL_GLOBALS.typeScale]).toBe(1.5);
    expect(Object.keys(typographyGlobalsFor(undefined))).toEqual(Object.keys(typographyGlobalsFor(saved)));
    for (const [key, global] of Object.entries(TYPOGRAPHY_CONTROL_GLOBALS)) if (key !== "fontExpressive" && key !== "fontInformative" && key !== "typeScale" && key !== "baselineFont" && !key.toLowerCase().includes("h1")) expect(typographyGlobalsFor(saved)[global]).toBe(TYPOGRAPHY_DEFAULTS[global]);
    expect(typographyGlobalsFor(saved, new Set([TYPOGRAPHY_CONTROL_GLOBALS.typeScale]))).not.toHaveProperty(TYPOGRAPHY_CONTROL_GLOBALS.typeScale);
  });

  it("does not carry one system's typography into another that has none", () => {
    const visits = createStoreSwitchTracker<object>();
    const studio = {};
    const solid = {};
    const explicit = new Set<string>();
    // page load on Studio with saved typography: applied
    expect(typographyPatchOnVisit(visits.visit(studio), saved, explicit)).toEqual(typographyGlobalsFor(saved));
    // another story of the same system, nothing new: left alone
    expect(typographyPatchOnVisit(visits.visit(studio), saved, explicit)).toEqual(typographyGlobalsFor(saved));
    // switching to a system with no saved typography resets every typography global to the defaults
    const reset = typographyPatchOnVisit(visits.visit(solid), undefined, explicit);
    expect(reset).toEqual(Object.fromEntries(Object.values(TYPOGRAPHY_CONTROL_GLOBALS).map(global => [global, TYPOGRAPHY_DEFAULTS[global]])));
    // staying on it keeps whatever the user chose; going back restores the first system's own typography
    expect(typographyPatchOnVisit(visits.visit(solid), undefined, explicit)).toBeUndefined();
    expect(typographyPatchOnVisit(visits.visit(studio), saved, explicit)).toEqual(typographyGlobalsFor(saved));
  });

  it("keeps URL globals only on the page's first store", () => {
    const visits = createStoreSwitchTracker<object>();
    const explicit = new Set([TYPOGRAPHY_CONTROL_GLOBALS.typeScale]);
    const first = typographyPatchOnVisit(visits.visit({}), saved, explicit)!;
    expect(first).not.toHaveProperty(TYPOGRAPHY_CONTROL_GLOBALS.typeScale);
    const other = typographyPatchOnVisit(visits.visit({}), undefined, explicit)!;
    expect(other[TYPOGRAPHY_CONTROL_GLOBALS.typeScale]).toBe(TYPOGRAPHY_DEFAULTS[TYPOGRAPHY_CONTROL_GLOBALS.typeScale]);
    // the first store with nothing saved leaves globals (URL or default) alone
    expect(typographyPatchOnVisit(createStoreSwitchTracker<object>().visit({}), undefined, explicit)).toBeUndefined();
  });
});

