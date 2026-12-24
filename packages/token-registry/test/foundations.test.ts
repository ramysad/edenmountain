import { describe, expect, it } from "vitest";
import {
  CONTRAST_SETS,
  FOUNDATION_FAMILIES,
  FOUNDATION_FIELDS,
  GLOBAL_TOKEN_SLOTS,
  MODE_SETS,
  NEAR_BLACK,
  OFF_WHITE,
  PRIMITIVE_RAMP_SEEDS,
  PRIMITIVE_SET,
  RAMP_STEPS,
  RETIRED_TOKEN_SLOTS,
  SEMANTIC_BASE_SET,
  THEMES,
  anchoredShade,
  flattenFoundations,
  flattenTokens,
  foundationDefaultValue,
  foundationFieldsFor,
  foundationTargetPaths,
  foundationTokens,
  foundationValueAt,
  foundationValueFromToken,
  foundationValueProblem,
  densityShiftedSteps,
  densityAutoHeight,
  densityHeightValues,
  densityHeightOverridePath,
  DENSITY_HEIGHT_SIZES,
  DENSITY_SHIFT_PATH,
  PADDING_PATTERNS,
  oklchScaleStep,
  pruneFoundations,
  systemSchemeFromBrand,
  validateTokenDocument,
  wcagContrast,
  withFoundationValue,
  type FoundationField,
  type FoundationValue,
  type TokenGroup,
  type TokenSet,
} from "@uxms/token-registry";
import { resolveTokenSets } from "@uxms/token-resolver";
// The Color UI formula the compiler must reproduce exactly (plain JS module, imported for parity).
import { colorScale, SHADE_STEPS } from "../../../src/showcase/color-scale.js";

const types = (set: TokenSet) => new Map(flattenTokens(set).map((t) => [t.path, t.type]));
const PRIMITIVE_TYPES = types(PRIMITIVE_SET);
const SEMANTIC_TYPES = new Map([...types(SEMANTIC_BASE_SET), ...types(MODE_SETS.light), ...types(MODE_SETS.dark)]);
const THEME_SETS = THEMES.flatMap((t) => [t.base, ...Object.values(t.modes).filter((s): s is TokenSet => Boolean(s))]);
const SLOT_TARGETS = new Map(GLOBAL_TOKEN_SLOTS.flatMap((slot) => (slot.kind === "choice" ? Object.values(slot.targets) : [slot.target]).map((target) => [target, slot.id] as const)));
const fields = [...FOUNDATION_FIELDS.values()];

function sample(field: FoundationField): FoundationValue {
  switch (field.type) {
    case "dimension":
      if (field.options) return field.options[field.options.length - 1]!;
      return field.min + field.step * Math.round((field.max - field.min) / field.step / 3);
    case "duration":
    case "number":
      return field.min + field.step * Math.round((field.max - field.min) / field.step / 3);
    case "cubicBezier":
      return [0.3, 0.2, 0.7, 0.9];
    case "shadow":
      return [{ x: 0, y: 4, blur: 12, spread: -2, color: "#1212121a" }];
    case "color":
      return field.ramp ? "#1d4ed8" : "{brand.accent.700}";
  }
}

const EDITABLE = /^(?:brand\.|color\.|grid\.|size\.|shadow\.level-|semantic\.|motion\.studio\.)/;

describe("foundation allow-list", () => {
  it("governs every family: only bases, sizes, elevation levels, colour seeds, focus and motion distance are editable", () => {
    expect(new Set(fields.map((f) => f.family))).toEqual(new Set(FOUNDATION_FAMILIES));
    const editable = fields.filter((f) => f.editable !== false).map((f) => f.path);
    expect(editable.every((path) => EDITABLE.test(path)), editable.join(", ")).toBe(true);
    expect(editable).toEqual(expect.arrayContaining(["grid.space-unit", "grid.radius-base", "grid.slant-base", "shadow.level-1", "shadow.level-5", "semantic.motion.distance", "semantic.focus.offset"]));
    for (const prefix of ["space.", "radius.", "chamfer.", "slant.", "border.width.", "opacity.", "duration.", "easing.", "z-index.", "breakpoint."]) {
      const steps = fields.filter((f) => f.path.startsWith(prefix));
      expect(steps.length, prefix).toBeGreaterThan(0);
      expect(steps.every((f) => f.editable === false), prefix).toBe(true);
    }
    for (const endpoint of ["radius.pill", "radius.none", "chamfer.none", "slant.none", "space.0", "border.width.none", "opacity.0", "opacity.100", "duration.instant", "shadow.none", "shadow.low", "shadow.medium", "shadow.high", "border.style.solid", "blur.surface", "easing.standard", "easing.springy"]) {
      expect(FOUNDATION_FIELDS.has(endpoint), endpoint).toBe(false);
    }
    expect(FOUNDATION_FIELDS.get("grid.space-unit")).toMatchObject({ options: [4, 8] });
    expect([...FOUNDATION_FIELDS.keys()].filter((p) => p.startsWith("semantic."))).toEqual([
      "semantic.motion.distance", "semantic.focus.width", "semantic.focus.offset", "semantic.focus.inset", "semantic.color.focus.ring",
    ]);
  });

  it("every allow-listed path exists in the primitive or semantic sets with a matching $type", () => {
    for (const field of fields) {
      if (field.level === "scale" && field.path.startsWith("brand.")) {
        // Brand ramps are aliased per theme; the seed and every shade it writes exist in every theme.
        for (const theme of THEMES) for (const path of foundationTargetPaths(field)) expect(types(theme.base).get(path), `${theme.id} ${path}`).toBe("color");
        continue;
      }
      if (/^grid\.density-(?:height|padding)\./.test(field.path)) {
        expect(foundationTargetPaths(field)).toEqual([field.path]);
        expect(foundationTokens(field, field.min).map(([path]) => path)).toEqual([field.path]);
        continue;
      }
      const declared = field.level === "scale" ? PRIMITIVE_TYPES.get(field.path) : SEMANTIC_TYPES.get(field.path);
      expect(declared, field.path).toBe(field.type);
      for (const path of foundationTargetPaths(field)) expect(field.level === "scale" ? PRIMITIVE_TYPES.get(path) ?? types(THEMES[0]!.base).get(path) : SEMANTIC_TYPES.get(path), path).toBe(field.type);
    }
  });

  it("no allow-listed path is a prefix of another, so nested overrides are unambiguous", () => {
    const paths = [...FOUNDATION_FIELDS.keys()];
    for (const a of paths) for (const b of paths) if (a !== b) expect(b.startsWith(`${a}.`), `${a} / ${b}`).toBe(false);
  });

  it("overlaps slot targets only for mutually exclusive palette seeds and legacy icon pixels", () => {
    const overlap = new Map<string, string>();
    for (const field of fields) for (const path of foundationTargetPaths(field)) if (SLOT_TARGETS.has(path)) overlap.set(path, SLOT_TARGETS.get(path)!);
    const seeds = fields.filter((f) => f.type === "color" && f.ramp?.prefix.startsWith("brand."));
    expect(seeds.map((f) => f.path)).toEqual(["brand.accent.500", "brand.neutral.500"]);
    const icons = fields.filter(f => f.path.startsWith("size.icon."));
    expect([...overlap.keys()].sort()).toEqual([...seeds.flatMap((f) => foundationTargetPaths(f)), ...icons.map(f => f.path)].sort());
    expect(new Set(overlap.values())).toEqual(new Set(["accent-palette", "neutral-palette", ...icons.map(f => `icon-size-${f.path.slice("size.icon.".length)}`)]));
  });

  it("role literals are not slot targets", () => {
    for (const field of fields.filter((f) => f.level === "role")) {
      expect(SLOT_TARGETS.has(field.path), field.path).toBe(false);
    }
  });

  it("design defaults are inside the bounds and on the step grid", () => {
    for (const field of fields) {
      const value = foundationDefaultValue(field);
      if (field.path.startsWith("brand.") || field.path === "semantic.color.focus.ring") {
        expect(value, `${field.path} is decided per theme`).toBeUndefined();
        continue;
      }
      if (/^grid\.density-(?:height|padding)\./.test(field.path)) {
        expect(value, `${field.path} is Auto until explicitly overridden`).toBeUndefined();
        continue;
      }
      expect(value, field.path).toBeDefined();
      expect(foundationValueProblem(field, value), field.path).toBeUndefined();
    }
  });

  it("primitive scales are declared in ascending order (the order the validation engine enforces)", () => {
    const numeric = (path: string) => {
      const value = flattenTokens(PRIMITIVE_SET).find((t) => t.path === path)!.value;
      return typeof value === "number" ? value : (value as { value: number }).value;
    };
    for (const prefix of ["space", "size.control", "size.icon", "border.width", "duration", "opacity", "z-index", "breakpoint", "radius", "slant"]) {
      const depth = prefix.split(".").length + 1;
      const values = flattenTokens(PRIMITIVE_SET).filter((t) => t.path.startsWith(`${prefix}.`) && t.path.split(".").length === depth && t.path !== "radius.pill").map((t) => numeric(t.path));
      expect(values, prefix).toEqual([...values].sort((a, b) => a - b));
      // Layers are named tiers: several roles share a tier.
      if (prefix === "z-index") expect(new Set(values)).toEqual(new Set([0, 100, 200, 300, 400]));
      else expect(new Set(values).size, prefix).toBe(values.length);
    }
  });

  it("filters by profile family and caches the result", () => {
    expect(foundationFieldsFor()).toBe(FOUNDATION_FIELDS);
    const supported = foundationFieldsFor(["motion", "elevation", "layer", "focus"]);
    expect(new Set([...supported.values()].map((f) => f.family))).toEqual(new Set(["motion", "elevation", "layer", "focus"]));
    expect(supported.has("space.4")).toBe(false);
    expect(foundationFieldsFor(["focus", "layer", "elevation", "motion"])).toBe(supported);
  });
});

describe("foundation token emission", () => {
  it.each(fields.map((f) => [f.path, f] as const))("%s emits typed DTCG tokens that pass schema validation", (_path, field) => {
    const value = sample(field);
    expect(foundationValueProblem(field, value)).toBeUndefined();
    const doc: TokenGroup = {};
    const emitted = foundationTokens(field, value);
    expect(emitted.map(([path]) => path)).toEqual(foundationTargetPaths(field));
    for (const [path, token] of emitted) {
      expect(token.$type).toBe(field.type);
      const parts = path.split(".");
      let node = doc as Record<string, unknown>;
      for (const part of parts.slice(0, -1)) node = (node[part] ??= {}) as Record<string, unknown>;
      node[parts.at(-1)!] = token;
    }
    expect(validateTokenDocument(doc)).toEqual([]);
  });

  it("converts field units (px, rem, ms, %, unitless) and shapes exactly", () => {
    const f = (path: string) => FOUNDATION_FIELDS.get(path)!;
    const unit = new Map(foundationTokens(f("grid.space-unit"), 8).map(([path, token]) => [path, token.$value]));
    expect(unit.get("grid.space-unit")).toEqual({ value: 8, unit: "px" });
    expect([unit.get("space.1"), unit.get("space.4"), unit.get("space.24")]).toEqual([{ value: 8, unit: "px" }, { value: 32, unit: "px" }, { value: 192, unit: "px" }]);
    const radiusBase = f("grid.radius-base");
    const chamferBase = f("grid.chamfer-base");
    expect(foundationDefaultValue(radiusBase)).toBe(8);
    expect(foundationDefaultValue(chamferBase)).toBe(8);
    for (const field of [radiusBase, chamferBase]) {
      const scale = new Map(foundationTokens(field, 8).map(([path, token]) => [path, token.$value]));
      const steps = ["xs", "sm", "md", "lg", "xl", "2xl"];
      expect(steps.map(step => scale.get(`${field.grid!.prefix}.${step}`)))
        .toEqual([4, 8, 16, 24, 32, 48].map(value => ({ value, unit: "px" })));
    }
    const radius = new Map(foundationTokens(f("grid.radius-base"), 6).map(([path, token]) => [path, token.$value]));
    expect([radius.get("radius.xs"), radius.get("radius.sm"), radius.get("radius.md"), radius.get("radius.xl"), radius.get("radius.2xl")]).toEqual([3, 6, 12, 24, 36].map((value) => ({ value, unit: "px" })));
    expect(radius.has("radius.pill")).toBe(false);
    expect(radius.has("radius.circle")).toBe(false);
    const slant = new Map(foundationTokens(f("grid.slant-base"), 5).map(([path, token]) => [path, token.$value]));
    expect([slant.get("slant.xs"), slant.get("slant.sm"), slant.get("slant.md"), slant.get("slant.lg"), slant.get("slant.xl"), slant.get("slant.2xl")])
      .toEqual([2.5, 5, 10, 15, 20, 30].map(value => ({ value, unit: "%" })));
    expect(foundationDefaultValue(f("grid.slant-base"))).toBe(5);
    expect(foundationTokens(f("semantic.motion.distance"), 1.25)[0]![1].$value).toEqual({ value: 1.25, unit: "rem" });
    expect(foundationTokens(f("duration.fast"), 90)[0]![1].$value).toEqual({ value: 90, unit: "ms" });
    expect(foundationTokens(f("opacity.40"), 45)[0]![1].$value).toBe(0.45);
    expect(foundationTokens(f("z-index.modal"), 300)[0]![1].$value).toBe(300);
    expect(foundationTokens(f("easing.out"), [0, 0, 0.2, 1])[0]![1].$value).toEqual([0, 0, 0.2, 1]);
    expect(foundationTokens(f("shadow.level-1"), [{ x: 0, y: 2, blur: 4, spread: 0, color: "#12121226" }])[0]![1].$value).toEqual([
      { color: "#12121226", offsetX: { value: 0, unit: "px" }, offsetY: { value: 2, unit: "px" }, blur: { value: 4, unit: "px" }, spread: { value: 0, unit: "px" } },
    ]);
    const ramp = foundationTokens(f("brand.accent.500"), "#1D4ED8");
    expect(ramp.map(([p]) => p)).toEqual(RAMP_STEPS.map((s) => `brand.accent.${s}`));
    expect(ramp[5]![1].$value).toBe(oklchScaleStep("#1d4ed8", 500));
    expect(foundationTokens(f("semantic.color.focus.ring"), "#FF00AA")[0]![1].$value).toBe("#ff00aa");
  });

  it("rejects invalid values instead of clamping them", () => {
    const f = (path: string) => FOUNDATION_FIELDS.get(path)!;
    const layer = { x: 0, y: 2, blur: 4, spread: 0, color: "#1212121a" };
    for (const [path, value] of [
      ["grid.space-unit", 6], ["grid.space-unit", 12], ["grid.space-unit", 4.5], ["grid.space-unit", "4px"], ["grid.space-unit", Number.NaN],
      ["grid.radius-base", 1], ["grid.radius-base", 17], ["grid.radius-base", 4.5],
      ["border.width.thin", 1.25], ["opacity.40", 101], ["duration.fast", 125], ["z-index.modal", 1.5],
      ["easing.out", [1.2, 0, 0, 1]], ["easing.out", [0, -1.5, 1, 1]], ["easing.out", [0, 0, 1]],
      ["shadow.level-1", []], ["shadow.level-1", [layer, layer]], ["shadow.level-1", [{ ...layer, color: "#000" }]],
      ["shadow.level-1", [{ ...layer, x: 2 }]], ["shadow.level-1", [{ ...layer, color: "#0000001a" }]], ["shadow.level-1", [{ ...layer, color: "#12121280" }]],
      ["shadow.level-1", [{ ...layer, color: "#12121203" }]], ["shadow.level-1", [{ ...layer, inset: true }]], ["shadow.level-1", [{ ...layer, blur: -1 }]],
      ["shadow.level-1", [{ ...layer, glow: 1 }]], ["shadow.level-1", [{ ...layer, color: "{semantic.color.focus.ring}" }]],
      ["brand.accent.500", "#1d4ed880"], ["brand.accent.500", "{color.blue.500}"], ["brand.accent.500", "#000000"], ["brand.accent.500", "#FFFFFF"],
      ["semantic.color.focus.ring", "red"], ["semantic.color.focus.ring", "#ffffff"], ["semantic.color.focus.ring", "{color.nope.500}"], ["semantic.motion.distance", 0.1],
    ] as const) {
      expect(foundationValueProblem(f(path), value), `${path} ${JSON.stringify(value)}`).toBeDefined();
      expect(() => foundationTokens(f(path), value as FoundationValue)).toThrow(RangeError);
    }
  });

  it("reads resolved token values back into field units", () => {
    for (const field of fields) {
      const value = sample(field);
      const token = foundationTokens(field, value)[0]![1];
      const back = foundationValueFromToken(field, token.$value);
      if (field.type === "color" && !field.ramp) expect(back).toBeUndefined(); // an alias needs resolving first
      else if (field.type === "color") expect(back).toBe(anchoredShade(value as string, 500, 50)); // the first shade written
      else expect(back, field.path).toEqual(value);
    }
    expect(foundationValueFromToken(FOUNDATION_FIELDS.get("space.4")!, { value: 1.5, unit: "rem" })).toBe(24);
    expect(foundationValueFromToken(FOUNDATION_FIELDS.get("duration.fast")!, { value: 0.2, unit: "s" })).toBe(200);
  });
});

describe("OKLCH colour scales", () => {
  const families = Object.entries(PRIMITIVE_RAMP_SEEDS);

  it("gives every family the same WCAG contrast at the same step", () => {
    for (const step of RAMP_STEPS) {
      const ratios = families.map(([, seed]) => wcagContrast(oklchScaleStep(seed, Number(step)), OFF_WHITE));
      // Within 1% of each other: 8-bit hex rounding is the only spread.
      expect((Math.max(...ratios) - Math.min(...ratios)) / Math.min(...ratios), `step ${step}`).toBeLessThan(0.01);
    }
  });

  it("generates the primitive families from their seeds and never emits pure black or white", () => {
    const primitives = new Map(flattenTokens(PRIMITIVE_SET).map((t) => [t.path, t.value]));
    for (const [family, seed] of families) for (const step of RAMP_STEPS) expect(primitives.get(`color.${family}.${step}`), `${family}.${step}`).toBe(oklchScaleStep(seed, Number(step)));
    expect(primitives.get("color.white")).toBe(OFF_WHITE);
    expect(primitives.get("color.black")).toBe(NEAR_BLACK);
    expect([...primitives].filter(([, value]) => typeof value === "string" && /^#(?:000000|ffffff)(?:ff)?$/i.test(value))).toEqual([]);
  });

  it("keeps text-bearing steps at WCAG AA with the anchors", () => {
    for (const [, seed] of families) {
      expect(wcagContrast(OFF_WHITE, oklchScaleStep(seed, 600))).toBeGreaterThanOrEqual(4.5);
      expect(wcagContrast(NEAR_BLACK, oklchScaleStep(seed, 300))).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("maps a matching brand colour to its system intent and harmonises the rest", () => {
    const red = systemSchemeFromBrand(["#e4575c"]);
    expect(red.danger).toBe("#e4575c");
    expect(red.focus).toBe("#e4575c");
    const blue = systemSchemeFromBrand(["#3986eb"]);
    expect(blue.danger).not.toBe("#3986eb");
    expect(new Set([blue.danger, blue.warning, blue.success]).size).toBe(3);
    expect(() => systemSchemeFromBrand([])).toThrow(RangeError);
  });
});

describe("anchoredShade", () => {
  const seeds = ["#0a82dcff", "#1f405e", "#ffcc00", "#000000", "#ffffff", "#3986eb", "#7b879c", "#e4575c", "#123456"];

  it("equals colorScale from the Color UI for every seed, anchor and shade", () => {
    for (const seed of seeds) {
      for (const anchor of [50, 100, 500, 600, 900]) {
        for (const shade of colorScale(seed, anchor)) expect(anchoredShade(seed, anchor, shade.step), `${seed} @${anchor} → ${shade.step}`).toBe(shade.value);
      }
    }
    expect(SHADE_STEPS).toContain(1000);
    expect(anchoredShade("#3986eb", 500, 500)).toBe(oklchScaleStep("#3986eb", 500));
    expect(anchoredShade("#3986eb", 500, 1000)).not.toBe("#000000");
    expect(() => anchoredShade("#3986eb", 500, 0)).toThrow(RangeError);
  });

  it("equals the resolver's studio.gradientSource shades", () => {
    for (const seed of seeds.filter((s) => s.length === 7)) {
      const tokens: TokenGroup = { seed: { $type: "color", $value: seed } };
      for (const shade of [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 1000]) tokens[`s${shade}`] = { $type: "color", $value: "{seed}", $extensions: { "studio.gradientSource": { shade, anchor: 500 } } };
      const result = resolveTokenSets([{ id: "t", layer: "primitive", label: "t", tokens }]);
      for (const shade of [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 1000]) expect(result.tokens.get(`s${shade}`)?.value).toBe(anchoredShade(seed, 500, shade));
    }
  });

  it("surfaces invalid seeds and anchors", () => {
    for (const seed of ["red", "#xyzxyz", "#abc", "", "rgb(0 0 0)"]) expect(() => anchoredShade(seed, 500, 600)).toThrow(TypeError);
    for (const anchor of [0, 1000, Number.NaN]) expect(() => anchoredShade("#112233", anchor, 600)).toThrow(RangeError);
    for (const step of [-1, 1001]) expect(() => anchoredShade("#112233", 500, step)).toThrow(RangeError);
  });
});

describe("disabled states", () => {
  it("retire the disabled-opacity slot and remap colours to the Neutral scale in both modes", () => {
    expect(GLOBAL_TOKEN_SLOTS.some((s) => s.id === "disabled-opacity")).toBe(false);
    expect(RETIRED_TOKEN_SLOTS).toContain("disabled-opacity");
    expect(flattenTokens(SEMANTIC_BASE_SET).find((t) => t.path === "semantic.opacity.disabled")?.value).toBe("{opacity.100}");
    for (const mode of [MODE_SETS.light, MODE_SETS.dark]) {
      const paths = new Map(flattenTokens(mode).map((t) => [t.path, t.value]));
      for (const role of ["bg", "fg", "border"]) expect(String(paths.get(`semantic.color.disabled.${role}`)), `${mode.id} ${role}`).toMatch(/^\{brand\.neutral\.\d+\}$/);
    }
  });

  it("is not a contrast path", () => {
    const contrastPaths = new Set(Object.values(CONTRAST_SETS).flatMap((s) => flattenTokens(s).map((t) => t.path)));
    for (const target of SLOT_TARGETS.keys()) expect(contrastPaths.has(target), target).toBe(false);
  });
});

describe("nested override helpers", () => {
  it("flattens leaves, keeps unknown leaves for reporting and never walks unsafe keys", () => {
    const overrides = JSON.parse('{"space":{"4":18,"7":30},"shadow":{"low":[{"x":0,"y":1,"blur":2,"spread":0,"color":"#000000"}]},"brand":{"accent":{"500":"#123456"}},"radius":4,"__proto__":{"x":1},"empty":{}}');
    expect(flattenFoundations(overrides)).toEqual([
      ["space.4", 18], ["space.7", 30], ["shadow.low", [{ x: 0, y: 1, blur: 2, spread: 0, color: "#000000" }]], ["brand.accent.500", "#123456"], ["radius", 4], ["__proto__", { x: 1 }],
    ]);
    expect(flattenFoundations(undefined)).toEqual([]);
    expect(foundationValueAt(overrides, "space.4")).toBe(18);
    expect(foundationValueAt(overrides, "space.5")).toBeUndefined();
  });

  it("sets, clears and prunes without leaving empty containers", () => {
    let overrides = withFoundationValue(undefined, "space.4", 18);
    overrides = withFoundationValue(overrides, "easing.standard", [0.1, 0, 0.3, 1]);
    expect(overrides).toEqual({ space: { "4": 18 }, easing: { standard: [0.1, 0, 0.3, 1] } });
    overrides = withFoundationValue(overrides, "space.4", undefined);
    expect(overrides).toEqual({ easing: { standard: [0.1, 0, 0.3, 1] } });
    expect(withFoundationValue(overrides, "easing.standard", undefined)).toBeUndefined();
    expect(pruneFoundations({ space: {}, brand: { accent: {} } })).toBeUndefined();
    expect(pruneFoundations({ space: { "4": 18, "5": undefined } })).toEqual({ space: { "4": 18 } });
    expect(() => withFoundationValue(undefined, "__proto__.x", 1)).toThrow();
  });
});

describe("Global UI Density", () => {
  const field = FOUNDATION_FIELDS.get(DENSITY_SHIFT_PATH)!;
  it("accepts only the Compact, Default and Relaxed index offsets", () => {
    expect(field).toMatchObject({ family: "spacing", type: "number", options: [-1, 0, 1] });
    for (const value of [-1, 0, 1]) expect(foundationValueProblem(field, value)).toBeUndefined();
    for (const value of [2, -2, 0.5, "1"]) expect(foundationValueProblem(field, value)).toMatch(/choose Compact, Default, Relaxed/);
  });
  it("shifts padding exactly one consecutive Space index, clamped to Space 1–24 and never moving index 0", () => {
    expect(densityShiftedSteps(PADDING_PATTERNS["inset-xs"], -1)).toEqual([1, 1, 1]);
    expect(densityShiftedSteps(PADDING_PATTERNS["inset-xs"], 1)).toEqual([3, 3, 3]);
    expect(densityShiftedSteps(PADDING_PATTERNS["squish-sm"], -1)).toEqual([1, 2, 2]);
    expect(densityShiftedSteps(PADDING_PATTERNS["squish-sm"], 1)).toEqual([3, 4, 4]);
    expect(densityShiftedSteps(PADDING_PATTERNS["squish-lg"], 1)).toEqual([4, 7, 7]);
    expect(densityShiftedSteps([1, 24, 0], -1)).toEqual([1, 23, 0]);
    expect(densityShiftedSteps([1, 24, 0], 1)).toEqual([2, 24, 0]);
    expect(densityShiftedSteps([30, 30, 30], -1)).toEqual([29, 29, 29]);
    expect(densityShiftedSteps([30, 30, 30], 1)).toEqual([30, 30, 30]);
    expect(densityShiftedSteps(PADDING_PATTERNS["squish-md"], 0)).toBe(PADDING_PATTERNS["squish-md"]);
  });
  it("derives Auto heights from adjacent size.control values and clamps at the ladder edges", () => {
    const ladder = [28, 32, 36, 40, 44, 48, 56];
    expect([32, 40, 48].map(value => densityAutoHeight(value, -1, ladder))).toEqual([28, 36, 44]);
    expect([32, 40, 48].map(value => densityAutoHeight(value, 1, ladder))).toEqual([36, 44, 56]);
    expect(densityAutoHeight(28, -1, ladder)).toBe(28);
    expect(densityAutoHeight(56, 1, ladder)).toBe(56);
  });
  it("only accepts ladder overrides on the density side of Default and preserves size order", () => {
    const defaults = [32, 40, 48] as const;
    const ladder = [28, 32, 36, 40, 44, 48, 56];
    expect(densityHeightValues(-1, defaults, ladder, [28, 32, 40]).values).toEqual([28, 32, 40]);
    expect(densityHeightValues(-1, defaults, ladder, [28, 40, undefined])).toMatchObject({
      values: [28, 36, 44],
      issues: [{ size: "md", message: expect.stringMatching(/smaller than its Default/) }],
    });
    expect(densityHeightValues(-1, defaults, ladder, [28, 28, 40])).toMatchObject({
      values: [28, 36, 40],
      issues: [{ size: "md", message: expect.stringMatching(/Small < Medium < Large/) }],
    });
    expect(densityHeightValues(1, defaults, ladder, [undefined, 44, 56]).values).toEqual([36, 44, 56]);
    expect(densityHeightValues(1, defaults, ladder, [undefined, 40, undefined]).issues[0]?.message).toMatch(/larger than its Default/);
  });
  it("allow-lists six optional, unset density height overrides", () => {
    for (const density of ["compact", "relaxed"] as const) for (const size of DENSITY_HEIGHT_SIZES) {
      const path = densityHeightOverridePath(density, size);
      expect(FOUNDATION_FIELDS.get(path)).toMatchObject({ family: "size", level: "role", type: "dimension", unit: "px", min: 16, max: 128, step: 4 });
      expect(foundationDefaultValue(FOUNDATION_FIELDS.get(path)!)).toBeUndefined();
    }
  });
});
