import { describe, expect, it } from "vitest";
import { createDefaultStudioContext } from "@uxms/configuration-compiler";
import { hasIconAlias } from "@uxms/icon-engine";
import { FOUNDATION_FIELDS, foundationFieldsFor, oklchScaleStep, type FoundationOverrides } from "@uxms/token-registry";
import {
  STUDIO_COLOR_STORY_ID,
  STUDIO_PALETTE_SEEDS,
  checkFoundationValue,
  createEmptyConfiguration,
  isStudioPaletteDesignValue,
  migrateGovernedFoundations,
  migrateStoryPalette,
  migrateStudioGradientShades,
  validateGradientArguments,
  studioPaletteSeedKey,
  validateConfiguration,
  validateFoundations,
} from "@uxms/validation-engine";

const ctx = createDefaultStudioContext({ has: hasIconAlias });
const field = (path: string) => FOUNDATION_FIELDS.get(path)!;
const check = (foundations: unknown, tokens: Record<string, string | number> = {}) => validateFoundations({ foundations, tokens });
const codes = (foundations: unknown, tokens?: Record<string, string | number>) => check(foundations, tokens).map((i) => `${i.code}@${i.path}`);

describe("foundation value legality", () => {
  it("accepts Studio spring overshoot, preserves it in migration and rejects unsafe physics or duration order", () => {
    const motion = { motion: { studio: {
      duration: { short1: 60 },
      spring: { expressive: { fast: { spatial: { damping: 0.7, stiffness: 900, easing: [0.42, 1.67, 0.21, 0.9] } } } },
    } } };
    expect(check(motion)).toEqual([]);
    expect(migrateGovernedFoundations({ foundations: motion }).foundations).toEqual(motion);
    expect(checkFoundationValue(field("motion.studio.spring.expressive.fast.spatial.damping"), 0)).toMatch(/outside/);
    expect(checkFoundationValue(field("motion.studio.spring.standard.fast.effects.damping"), 0.9)).toMatch(/outside/);
    expect(checkFoundationValue(field("motion.studio.spring.standard.fast.effects.stiffness"), Infinity)).toBeDefined();
    expect(checkFoundationValue(field("motion.studio.easing.standard"), [-0.1, 0, 0, 1])).toBeDefined();
    expect(codes({ motion: { studio: { duration: { short1: 100 } } } }))
      .toEqual(["foundation-order@foundations.motion.studio.duration.short1"]);
  });
  it("moves earlier motion edits and preview selections without overwriting new edits; migration is idempotent", () => {
    const previous = {
      foundations: { motion: { material: { duration: { short1: 60, short2: 110 } }, studio: { duration: { short1: 70 } } } },
      stories: { "studio-1-foundations--motion": { durationPreview: "motion.material.duration.short1", springPreview: "motion.material.spring.expressive.fast.spatial" } },
    };
    const next = migrateGovernedFoundations(previous);
    expect(next.foundations).toEqual({ motion: { studio: { duration: { short1: 70, short2: 110 } } } });
    expect(next.stories["studio-1-foundations--motion"]).toEqual({ durationPreview: "motion.studio.duration.short1", springPreview: "motion.studio.spring.expressive.fast.spatial" });
    expect(check(next.foundations)).toEqual([]);
    expect(migrateGovernedFoundations(next)).toBe(next);
  });
  it("validates whole, unique spacing multipliers and bounded added step ids", () => {
    const config = createEmptyConfiguration();
    expect(validateConfiguration({ ...config, spacing: { "4": 7, "32": 32 } }, ctx)).toEqual([]);
    for (const spacing of [{ "4": 2 }, { "4": 1.5 }, { "4": 0 }, { "4": NaN }, { "257": 32 }]) {
      expect(validateConfiguration({ ...config, spacing }, ctx)).toContainEqual(expect.objectContaining({ code: "invalid-spacing-scale", path: "spacing" }));
    }
  });
  it("rejects imported icon pixel overrides that conflict with a semantic spacing choice", () => {
    expect(check({ size: { icon: { md: 20 } } }, { "icon-size-md": "spacing-scale.sm" })).toContainEqual(
      expect.objectContaining({ severity: "error", code: "foundation-icon-size-conflict", path: "foundations.size.icon.md" }));
  });
  const level = (y: number, alpha = "1a") => [{ x: 0, y, blur: y * 2, spread: 0, color: `#121212${alpha}` }];

  it("accepts absent, empty and valid values of every editable type", () => {
    expect(check(undefined)).toEqual([]);
    expect(check({})).toEqual([]);
    expect(check({
      grid: { "space-unit": 8, "radius-base": 6, "slant-base": 5 },
      size: { control: { "56": 60 }, icon: { md: 20 } },
      shadow: { "level-3": level(8, "26") },
      brand: { accent: { "500": "#1d4ed8" } },
      color: { green: { "500": "#2a9d5c" } },
      semantic: { motion: { distance: 1 }, focus: { width: 3, offset: 3, inset: -3 }, color: { focus: { ring: "{brand.accent.700}" } } },
    })).toEqual([]);
  });

  it("checkFoundationValue reports options, bounds, grid, policy and locked fields", () => {
    expect(checkFoundationValue(field("grid.chamfer-base"), 6)).toBeUndefined();
    expect(checkFoundationValue(field("grid.chamfer-base"), 0)).toMatch(/outside/);
    expect(checkFoundationValue(field("grid.chamfer-base"), 2.5)).toMatch(/step grid/);
    expect(checkFoundationValue(field("grid.slant-base"), 5)).toBeUndefined();
    expect(checkFoundationValue(field("grid.slant-base"), 9)).toMatch(/outside 2–8%/);
    expect(checkFoundationValue(field("slant.md"), 10)).toMatch(/read-only/);
    expect(checkFoundationValue(field("chamfer.md"), 10)).toMatch(/read-only/);
    expect(checkFoundationValue(field("grid.space-unit"), 8)).toBeUndefined();
    expect(checkFoundationValue(field("grid.space-unit"), 6)).toMatch(/choose 4px or 8px/);
    expect(checkFoundationValue(field("grid.radius-base"), "4px")).toMatch(/expected a number/);
    for (const path of ["grid.radius-base", "grid.chamfer-base"]) {
      expect(checkFoundationValue(field(path), 12)).toBeUndefined();
      expect(checkFoundationValue(field(path), 16)).toBeUndefined();
      expect(checkFoundationValue(field(path), 17)).toMatch(/outside 2–16px/);
    }
    expect(checkFoundationValue(field("size.control.40"), 42)).toMatch(/step grid/);
    expect(checkFoundationValue(field("shadow.level-1"), [])).toMatch(/1–1 shadow layers/);
    expect(checkFoundationValue(field("shadow.level-1"), level(2, "80"))).toBeDefined();
    expect(checkFoundationValue(field("brand.accent.500"), "#12345")).toMatch(/six-digit hex/);
    for (const path of ["space.4", "radius.md", "border.width.thin", "opacity.40", "duration.fast", "easing.out", "z-index.modal", "breakpoint.md"]) {
      expect(checkFoundationValue(field(path), 1), path).toMatch(/read-only/);
    }
  });

  it("reports unknown-foundation for paths outside the allow-list or the profile", () => {
    expect(codes({ space: { "7": 28 } })).toEqual(["unknown-foundation@foundations.space.7"]);
    expect(codes({ radius: { pill: 999 } })).toEqual(["unknown-foundation@foundations.radius.pill"]);
    expect(codes({ easing: { standard: [0.2, 0, 0, 1] } })).toEqual(["unknown-foundation@foundations.easing.standard"]);
    expect(codes({ shadow: { low: level(1) } })).toEqual(["unknown-foundation@foundations.shadow.low"]);
    expect(codes({ grid: 4 })).toEqual(["unknown-foundation@foundations.grid"]);
    expect(codes(JSON.parse('{"__proto__":{"grid":{"space-unit":8}}}'))).toEqual(["unknown-foundation@foundations.__proto__"]);
    const profileRestricted = validateFoundations({ foundations: { grid: { "space-unit": 8 }, semantic: { motion: { distance: 1 } } } }, { foundations: foundationFieldsFor(["motion", "elevation", "layer", "focus"]) });
    expect(profileRestricted.map((i) => `${i.code}@${i.path}`)).toEqual(["unknown-foundation@foundations.grid.space-unit"]);
    expect(profileRestricted[0]!.message).toMatch(/not a foundation this design system exposes/);
  });

  it("reports invalid-foundation-value with the field label and never clamps", () => {
    expect(codes({ grid: { "space-unit": 12 } })).toEqual(["invalid-foundation-value@foundations.grid.space-unit"]);
    expect(codes({ space: { "4": 18 } })).toEqual(["invalid-foundation-value@foundations.space.4"]); // locked: derived from the unit
    expect(codes({ shadow: { "level-1": [{ x: 0, y: 1, blur: 2, spread: 0, color: "black" }] } })).toEqual(["invalid-foundation-value@foundations.shadow.level-1"]);
    expect(codes({ semantic: { color: { focus: { ring: "#ff000080" } } } })).toEqual(["invalid-foundation-value@foundations.semantic.color.focus.ring"]);
    expect(codes({ brand: { accent: { "500": "#000000" } } })).toEqual(["invalid-foundation-value@foundations.brand.accent.500"]);
    expect(codes([1, 2])).toEqual(["invalid-foundation-value@foundations"]);
    expect(codes("space.4=18")).toEqual(["invalid-foundation-value@foundations"]);
    expect(check({ grid: { "radius-base": 17 } })[0]!.message).toBe("Base radius: 17px is outside 2–16px");
  });
});

describe("cross-token foundation rules", () => {
  it("foundation-order: editable scales ascend and the issue lands on the step the designer changed", () => {
    expect(codes({ size: { icon: { lg: 16 } } })).toEqual(["foundation-order@foundations.size.icon.lg"]);
    expect(codes({ size: { control: { "36": 28 } } })).toEqual(["foundation-order@foundations.size.control.36"]);
    expect(codes({ size: { control: { "36": 44, "40": 40 } } })).toEqual(["foundation-order@foundations.size.control.40"]);
    expect(check({ size: { control: { "36": 28 } } })[0]!.message).toBe("Control sizes must ascend: size.control.36 (28px) must be larger than size.control.32 (32px).");
    expect(codes({ shadow: { "level-2": [{ x: 0, y: 0, blur: 2, spread: 0, color: "#1212121a" }] } })).toEqual(["foundation-order@foundations.shadow.level-2"]);
    expect(codes({ shadow: { "level-2": [{ x: 0, y: 1, blur: 2, spread: 0, color: "#1212121a" }] } })).toEqual([]); // levels may share an offset
  });

  it("density height overrides stay on the size ladder, on the correct side of Default, and ordered", () => {
    expect(codes({ grid: { "density-height": { compact: { sm: 32 } } } }))
      .toEqual(["foundation-density-height@foundations.grid.density-height.compact.sm"]);
    expect(check({ grid: { "density-height": { compact: { sm: 32 } } } })[0]!.message)
      .toMatch(/smaller than its Default value/);
    expect(codes({ grid: { "density-height": { compact: { sm: 28, md: 28 } } } }))
      .toEqual(["foundation-density-height@foundations.grid.density-height.compact.md"]);
    expect(codes({ grid: { "density-height": { relaxed: { md: 44 } } } })).toEqual([]);
    expect(codes({ grid: { "density-height": { relaxed: { md: 40 } } } }))
      .toEqual(["foundation-density-height@foundations.grid.density-height.relaxed.md"]);
  });

  it("density padding and Default overrides follow the same side and order rules", () => {
    expect(codes({ grid: { "density-padding": { default: { md: 5 }, relaxed: { md: 6 } } } })).toEqual([]);
    expect(codes({ grid: { "density-padding": { default: { md: 5 }, relaxed: { md: 5 } } } }))
      .toEqual(["foundation-density-padding@foundations.grid.density-padding.relaxed.md"]);
    expect(codes({ grid: { "density-padding": { compact: { md: 4 } } } }))
      .toEqual(["foundation-density-padding@foundations.grid.density-padding.compact.md"]);
    expect(codes({ grid: { "density-padding": { default: { sm: 4 } } } }))
      .toEqual(["foundation-density-padding@foundations.grid.density-padding.default.sm"]);
    expect(codes({ grid: { "density-height": { default: { md: 44 } } } })).toEqual([]);
  });

  it("locked scales are ordered by construction: a grid base never breaks the order", () => {
    expect(codes({ grid: { "space-unit": 8, "radius-base": 8 } })).toEqual([]);
    expect(codes({ grid: { "radius-base": 2 } })).toEqual([]);
  });

  it("foundation-breakpoint: ascending and at least 64px apart (breakpoints are also read-only)", () => {
    expect(codes({ breakpoint: { md: 680 } })).toEqual(["invalid-foundation-value@foundations.breakpoint.md", "foundation-breakpoint@foundations.breakpoint.md"]);
    expect(codes({ breakpoint: { lg: 700 } })).toEqual(["invalid-foundation-value@foundations.breakpoint.lg", "foundation-breakpoint@foundations.breakpoint.lg"]);
    expect(codes({ breakpoint: { md: 900 } })).toEqual(["invalid-foundation-value@foundations.breakpoint.md"]);
  });

  it("foundation-focus: error below 1px, warning below 2px, through literals and primitives, in standard and high contrast", () => {
    const issues = (foundations: unknown) => check(foundations).filter((i) => i.code === "foundation-focus").map((i) => `${i.severity}@${i.path}`);
    expect(issues({ semantic: { focus: { width: 0.5 } } })).toEqual(["error@foundations.semantic.focus.width"]);
    expect(issues({ semantic: { focus: { width: 1.5 } } })).toEqual(["warning@foundations.semantic.focus.width"]);
    expect(issues({ semantic: { focus: { width: 2 } } })).toEqual([]);
    // semantic.focus.width aliases border.width.medium; high contrast re-aliases it to border.width.thick.
    expect(issues({ border: { width: { thin: 1, medium: 1 } } })).toEqual(["warning@foundations.border.width.medium"]);
    expect(issues({ border: { width: { thin: 1, medium: 1, thick: 1.5 } } })).toEqual(["warning@foundations.border.width.medium", "warning@foundations.border.width.thick"]);
    expect(check({ border: { width: { thin: 1, medium: 1, thick: 1.5 } } }).find((i) => i.path.endsWith("thick") && i.code === "foundation-focus")!.message).toMatch(/^High-contrast focus ring \(border\.width\.thick\) is 1\.5px/);
    // A literal focus width does not weaken high contrast, which keeps its own ring.
    expect(issues({ semantic: { focus: { width: 1 } }, border: { width: { thick: 6 } } })).toEqual(["warning@foundations.semantic.focus.width"]);
  });

  it("foundation-palette-conflict: a palette slot and its seed both set", () => {
    expect(check({ brand: { accent: { "500": "#1d4ed8" } } }, { "accent-palette": "palette.violet" })).toEqual([
      expect.objectContaining({ severity: "warning", code: "foundation-palette-conflict", path: "foundations.brand.accent.500" }),
    ]);
    expect(codes({ brand: { neutral: { "500": "#777777" } } }, { "neutral-palette": "neutral.stone" })).toEqual(["foundation-palette-conflict@foundations.brand.neutral.500"]);
    expect(codes({ brand: { accent: { "500": "#1d4ed8" } } }, { "neutral-palette": "neutral.stone" })).toEqual([]);
  });

  it("runs inside validateConfiguration without changing legacy results", () => {
    expect(validateConfiguration(createEmptyConfiguration(), ctx)).toEqual([]);
    const issues = validateConfiguration({ ...createEmptyConfiguration(), foundations: { size: { icon: { lg: 16 } }, nope: 1 } }, ctx);
    expect(issues.map((i) => `${i.code}@${i.path}`)).toEqual(["unknown-foundation@foundations.nope", "foundation-order@foundations.size.icon.lg"]);
    // The disabled-opacity slot is retired: disabled states use solid Neutral colours.
    expect(validateConfiguration({ ...createEmptyConfiguration(), tokens: { "disabled-opacity": 40 } }, ctx).map((i) => i.code)).toEqual(["unknown-slot"]);
  });
});

describe("migrateGovernedFoundations", () => {
  it("turns per-step spacing and radius edits into the grid base they imply and drops locked edits", () => {
    const migrated = migrateGovernedFoundations({
      ...createEmptyConfiguration(),
      foundations: { space: { "1": 8, "4": 18 }, radius: { sm: 6, md: 10 }, opacity: { "40": 45 }, easing: { standard: [0.2, 0, 0, 1] }, "z-index": { modal: 1250 }, shadow: { low: [{ x: 0, y: 1, blur: 2, spread: 0, color: "#00000033" }] }, size: { icon: { md: 20 } } } as FoundationOverrides,
    });
    expect(migrated.foundations).toEqual({ grid: { "space-unit": 8, "radius-base": 6 }, size: { icon: { md: 20 } } });
    expect(validateFoundations(migrated)).toEqual([]);
  });

  it("moves pure black and white seeds to the anchors, removes disabled-opacity and ungoverned leading", () => {
    const migrated = migrateGovernedFoundations({
      ...createEmptyConfiguration(),
      tokens: { "disabled-opacity": 40, "accent-palette": "palette.violet" },
      foundations: { brand: { accent: { "500": "#000000" } }, semantic: { color: { focus: { ring: "#FFFFFF" } } } },
      typography: { roles: { heading: { lineHeight: "relaxed" }, body: { lineHeight: "normal" } } },
    } as never) as { tokens: Record<string, unknown>; foundations: FoundationOverrides; typography: { roles: Record<string, unknown> } };
    expect(migrated.foundations).toEqual({ brand: { accent: { "500": "#121212" } }, semantic: { color: { focus: { ring: "#fafafa" } } } });
    expect(migrated.tokens).toEqual({ "accent-palette": "palette.violet" });
    expect(migrated.typography.roles).toEqual({ heading: {}, body: { lineHeight: "normal" } });
  });

  it("is idempotent and returns the input when nothing changes", () => {
    const clean = { ...createEmptyConfiguration(), foundations: { grid: { "space-unit": 8 } } };
    expect(migrateGovernedFoundations(clean)).toBe(clean);
    const once = migrateGovernedFoundations({ ...createEmptyConfiguration(), foundations: { space: { "1": 8 } } as FoundationOverrides });
    expect(migrateGovernedFoundations(once)).toBe(once);
  });
});

describe("migrateStoryPalette", () => {
  const key = (token: string) => studioPaletteSeedKey(STUDIO_PALETTE_SEEDS.find((seed) => seed.token === token)!);
  const doc = (args: Record<string, string | number>, foundations?: FoundationOverrides) => ({
    ...createEmptyConfiguration(),
    stories: { [STUDIO_COLOR_STORY_ID]: args, "studio-2-primitives-button--playground": { label: "Keep" } },
    ...(foundations ? { foundations } : {}),
  });

  it("uses the Color story's seed keys", () => {
    expect(STUDIO_PALETTE_SEEDS.map(studioPaletteSeedKey)).toEqual(["color_brand_primary_brand", "color_system_slate", "color_system_neutral", "color_system_success", "color_system_warning", "color_system_danger", "color_system_focus"]);
    for (const seed of STUDIO_PALETTE_SEEDS) expect(FOUNDATION_FIELDS.get(seed.token)?.type, seed.token).toBe("color");
  });

  it("moves edited seeds into foundations and keeps labels and other story args", () => {
    const migrated = migrateStoryPalette(doc({ [key("brand.accent.500")]: "#1D4ED8", [`${key("brand.accent.500")}_label`]: "Ocean", [key("semantic.color.focus.ring")]: "#ff00aa", color_opacity_scale: "[100,50]" }));
    expect(migrated.foundations).toEqual({ brand: { accent: { "500": "#1d4ed8" } }, semantic: { color: { focus: { ring: "#ff00aa" } } } });
    expect(migrated.stories).toEqual({ [STUDIO_COLOR_STORY_ID]: { [`${key("brand.accent.500")}_label`]: "Ocean", color_opacity_scale: "[100,50]" }, "studio-2-primitives-button--playground": { label: "Keep" } });
    expect(validateFoundations(migrated)).toEqual([]);
  });

  it("drops unedited seeds (a Studio design value) without creating foundations", () => {
    expect(isStudioPaletteDesignValue("brand.accent.500", oklchScaleStep("#3986eb", 500).toUpperCase())).toBe(true); // corporate blue 500
    expect(isStudioPaletteDesignValue("brand.accent.500", oklchScaleStep("#ae7e1c", 500))).toBe(true); // luxury gold 500
    expect(isStudioPaletteDesignValue("semantic.color.focus.ring", "#6ea6f1")).toBe(false);
    const migrated = migrateStoryPalette(doc({ [key("brand.accent.500")]: oklchScaleStep("#3986eb", 500), [key("color.slate.500")]: oklchScaleStep("#7b879c", 500) }));
    expect(migrated.foundations).toBeUndefined();
    expect(migrated.stories).toEqual({ "studio-2-primitives-button--playground": { label: "Keep" } });
  });

  it("never overwrites a foundation, leaves invalid values for validation and is idempotent", () => {
    const input = doc({ [key("brand.accent.500")]: "#111111", [key("color.red.500")]: "red", [key("color.green.500")]: "#22aa55" }, { brand: { accent: { "500": "#222222" } } });
    const once = migrateStoryPalette(input);
    expect(once.foundations).toEqual({ brand: { accent: { "500": "#222222" } }, color: { green: { "500": "#22aa55" } } });
    expect(once.stories?.[STUDIO_COLOR_STORY_ID]).toEqual({ [key("color.red.500")]: "red" });
    const twice = migrateStoryPalette(once);
    expect(twice).toBe(once);
    expect(input.stories[STUDIO_COLOR_STORY_ID]![key("brand.accent.500")]).toBe("#111111"); // input not mutated
    const plain = createEmptyConfiguration();
    expect(migrateStoryPalette(plain)).toBe(plain);
  });
});

describe("migrateStudioGradientShades", () => {
  const gradient = (start: string, end: string) => ({
    id: "dusk", name: "Dusk", kind: "linear", direction: "right",
    start: { source: start, opacity: 80, position: 10 }, end: { source: end, opacity: 40, position: 90 },
  });
  const doc = (definitions: unknown[], story = STUDIO_COLOR_STORY_ID) => ({
    ...createEmptyConfiguration(),
    stories: { [story]: { color_gradients: JSON.stringify(definitions), color_opacity_scale: "[100,80,60,40,20,10]" } },
  });
  const read = (migrated: ReturnType<typeof doc>, story = STUDIO_COLOR_STORY_ID) => JSON.parse(String(migrated.stories[story]!["color_gradients"]));

  it("moves shade-1000 endpoints to the Black basic color and keeps opacity, position and other endpoints", () => {
    const before = doc([gradient("color_brand_primary_brand.shade-1000", "color_system_slate.shade-500")]);
    const after = migrateStudioGradientShades(before);
    const [moved] = read(after);
    expect(moved.start).toEqual({ source: "basic-black", opacity: 80, position: 10 });
    expect(moved.end).toEqual({ source: "color_system_slate.shade-500", opacity: 40, position: 90 });
    expect(after.stories[STUDIO_COLOR_STORY_ID]!["color_opacity_scale"]).toBe("[100,80,60,40,20,10]");
    expect(JSON.parse(String(before.stories[STUDIO_COLOR_STORY_ID]!["color_gradients"]))[0].start.source).toContain("shade-1000");
  });

  it("is idempotent and returns the same object when nothing changes", () => {
    const once = migrateStudioGradientShades(doc([gradient("brand-x.shade-1000", "basic-white")]));
    expect(migrateStudioGradientShades(once)).toBe(once);
    const clean = doc([gradient("color_system_slate.shade-950", "basic-white")]);
    expect(migrateStudioGradientShades(clean)).toBe(clean);
    expect(migrateStudioGradientShades(createEmptyConfiguration())).toBeTruthy();
  });

  it("leaves non-Studio stories and malformed JSON alone", () => {
    const other = doc([gradient("color_brand_primary_brand.shade-1000", "basic-white")], "solid-foundations--color");
    expect(migrateStudioGradientShades(other)).toBe(other);
    const broken = { ...createEmptyConfiguration(), stories: { [STUDIO_COLOR_STORY_ID]: { color_gradients: "{nope" } } };
    expect(migrateStudioGradientShades(broken)).toBe(broken);
  });

  it("makes a gradient that used shade 1000 valid again against the Studio shade list", () => {
    const migrated = migrateStudioGradientShades(doc([gradient("color_brand_primary_brand.shade-1000", "basic-white")]));
    expect(() => validateGradientArguments(migrated.stories[STUDIO_COLOR_STORY_ID]!)).not.toThrow();
  });
});
