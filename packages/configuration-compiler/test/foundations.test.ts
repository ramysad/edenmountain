import { describe, expect, it } from "vitest";
import {
  ConfigurationStore,
  DEFAULT_STORAGE_KEY,
  MemoryStorage,
  applyTypographyOverrides,
  compileTheme,
  compileScopedCss,
  configurationHash,
  createDefaultStudioContext,
  createStudioContext,
  DEFAULT_DESIGN_SYSTEM_PROFILE,
  exportConfigurationJson,
  exportCss,
  extendStudioContext,
  foundationContrastIssues,
  foundationDesignValues,
  guardTokenSet,
  importConfigurationJson,
  migrateConfiguration,
  overrideTokenSet,
  releaseImpact,
  storageKeyForProfile,
  tokenStack,
  validateDesignSystemProfile,
  type CompileTarget,
  type StudioContext,
  type TokenConfiguration,
} from "@uxms/configuration-compiler";
import {
  CONTRAST_SETS,
  DENSITIES,
  FOUNDATION_FIELDS,
  GLOBAL_TOKEN_SLOTS,
  PADDING_AXES,
  PADDING_PATTERNS,
  SPACE_MULTIPLIERS,
  flattenTokens,
  foundationTargetPaths,
  foundationValueAt,
  oklchScaleStep,
  relativeLuminance as relLum,
  wcagContrast as wcagRatio,
  themeTokenStack,
  themePaletteSet,
  validateTokenDocument,
  type FoundationFamily,
  type TokenSet,
} from "@uxms/token-registry";
import { resolveTokenSets, type ResolveResult } from "@uxms/token-resolver";
import { typographyTokenSet } from "@uxms/typography-engine";
import { CONFIGURATION_SCHEMA_VERSION, STUDIO_COLOR_STORY_ID, createEmptyConfiguration, type StudioConfiguration } from "@uxms/validation-engine";

const ctx = createDefaultStudioContext();
const target: CompileTarget = { themeId: "corporate", mode: "light", density: "comfortable" };
const value = (result: ResolveResult, path: string) => result.tokens.get(path)?.value;
const SLOTS = { "accent-palette": "palette.violet", "neutral-palette": "neutral.stone", "control-shape": "shape.pill", "surface-shape": "shape.cut-corner", "surface-elevation": "elevation.high", "brand-gradient": "gradient.mist", "overlay-opacity": 70 };
const withFoundations = (foundations: StudioConfiguration["foundations"], tokens: StudioConfiguration["tokens"] = {}): StudioConfiguration => ({ ...createEmptyConfiguration("demo", "Demo"), tokens, ...(foundations ? { foundations } : {}) });

it("derives chamfer steps independently using the radius multipliers and preserves them through export", () => {
  const config = withFoundations({ grid: { "chamfer-base": 6, "radius-base": 3 } });
  const result = compileTheme(target, config, ctx);
  expect(result.issues.filter(issue => issue.severity === "error")).toEqual([]);
  for (const [step, size] of [["xs", 3], ["sm", 6], ["md", 12], ["lg", 18], ["xl", 24], ["2xl", 36]] as const) {
    expect(value(result, `chamfer.${step}`)).toEqual({ value: size, unit: "px" });
  }
  expect(value(result, "chamfer.none")).toEqual({ value: 0, unit: "px" });
  expect(value(result, "radius.xl")).toEqual({ value: 12, unit: "px" });
  expect(JSON.parse(exportConfigurationJson(config)).foundations.grid["chamfer-base"]).toBe(6);
});

it("compiles and round-trips container-sized radius and chamfer bases", () => {
  const config = withFoundations({ grid: { "radius-base": 16, "chamfer-base": 16 } });
  const result = compileTheme(target, config, ctx);
  expect(result.issues.filter(issue => issue.severity === "error")).toEqual([]);
  for (const prefix of ["radius", "chamfer"]) {
    expect(value(result, `${prefix}.xs`)).toEqual({ value: 8, unit: "px" });
    expect(value(result, `${prefix}.2xl`)).toEqual({ value: 96, unit: "px" });
    expect(value(result, `${prefix}.none`)).toEqual({ value: 0, unit: "px" });
  }
  expect(importConfigurationJson(exportConfigurationJson(config)).foundations).toEqual(config.foundations);
});

it("derives height-relative slant percentages using the radius multipliers", () => {
  const config = withFoundations({ grid: { "slant-base": 5 } });
  const result = compileTheme(target, config, ctx);
  expect(result.issues.filter(issue => issue.severity === "error")).toEqual([]);
  for (const [step, size] of [["xs", 2.5], ["sm", 5], ["md", 10], ["lg", 15], ["xl", 20], ["2xl", 30]] as const) {
    expect(value(result, `slant.${step}`)).toEqual({ value: size, unit: "%" });
  }
  expect(value(result, "slant.none")).toEqual({ value: 0, unit: "%" });
  expect(JSON.parse(exportConfigurationJson(config)).foundations.grid["slant-base"]).toBe(5);
});

/** The compile stack exactly as it was before foundations (high contrast inside the foundation layer). */
function legacyStack(t: CompileTarget, config: TokenConfiguration | undefined, baseCtx: StudioContext): TokenSet[] {
  const context = config ? extendStudioContext(baseCtx, config.registry) : baseCtx;
  const theme = context.themes.find((candidate) => candidate.id === t.themeId)!;
  const stack = themeTokenStack(theme, t.mode, t.density, t.contrast);
  const [primitives, ...foundation] = stack.foundation;
  const registered = context.registryExtensions?.tokens;
  // Theme palettes only add their own color.* families above the primitives.
  const palettes = themePaletteSet(context.themes);
  return [
    primitives!,
    ...(palettes ? [palettes] : []),
    ...(registered ? [registered] : []),
    ...foundation,
    typographyTokenSet(theme.id, applyTypographyOverrides(theme.typography, config?.typography, context.fonts), context.fonts),
    ...stack.density,
    ...stack.component,
    ...(config ? [overrideTokenSet(config, context)] : []),
  ];
}
/** The legacy stack plus the compiler guards, inserted exactly where compileTheme inserts them (below high contrast). */
function legacyCompile(t: CompileTarget, config: TokenConfiguration | undefined, baseCtx: StudioContext): ResolveResult {
  const stack = legacyStack(t, config, baseCtx);
  const contrast = stack.findIndex((set) => set.id.startsWith("contrast."));
  const first = resolveTokenSets(stack);
  const guard = guardTokenSet(first, t.mode, baseCtx.profile.id === "studio", t.density === "compact" ? -1 : t.density === "spacious" ? 1 : 0);
  if (!guard) return first;
  // Guards sit above every other set but below high contrast, wherever the legacy stack placed it.
  return resolveTokenSets(contrast >= 0 ? [...stack.filter((_, i) => i !== contrast), guard, stack[contrast]!] : [...stack, guard]);
}
const snapshot = (result: ResolveResult) => new Map([...result.tokens.values()].map((t) => [t.path, JSON.stringify([t.value, t.raw, t.setId, t.type, t.extensions ?? null])]));

describe("foundation compilation", () => {
  it("round-trips Studio motion overrides without changing any existing product token", () => {
    const config = withFoundations({ motion: { studio: {
      duration: { short1: 60 },
      spring: { expressive: { default: { spatial: { damping: 0.6, stiffness: 500, duration: 600, easing: [0.42, 1.67, 0.21, 0.9] } } } },
    } } });
    const baseline = compileTheme(target, undefined, ctx);
    const result = compileTheme(target, config, ctx);
    expect(result.issues.filter(issue => issue.severity === "error")).toEqual([]);
    expect(value(result, "motion.studio.duration.short1")).toEqual({ value: 60, unit: "ms" });
    expect(value(result, "motion.studio.spring.expressive.default.spatial.damping")).toBe(0.6);
    expect(value(result, "motion.studio.spring.expressive.default.spatial.easing")).toEqual([0.42, 1.67, 0.21, 0.9]);
    for (const [path, token] of baseline.tokens) {
      if (!path.startsWith("motion.studio.")) expect(value(result, path), path).toEqual(token.value);
    }
    const store = new ConfigurationStore(new MemoryStorage());
    store.save(config);
    expect(store.load("demo")?.foundations).toEqual(config.foundations);
    expect(importConfigurationJson(exportConfigurationJson(config)).foundations).toEqual(config.foundations);
    expect(configurationHash(config)).not.toBe(configurationHash(withFoundations(undefined)));
    const reduced = compileScopedCss(target, config, ctx, ".demo", "reduce");
    expect(reduced).toContain("--uxms-motion-studio-duration-short1: 0ms");
    expect(reduced).toContain("--uxms-motion-studio-spring-expressive-default-spatial-duration: 0ms");
  });
  it("keeps an extreme spacing edit while snapping padding to the closest valid Squish pair", () => {
    const result = compileTheme(target, { ...withFoundations(undefined), spacing: { "4": 17 } }, ctx);
    expect(value(result, "space.4")).toEqual({ value: 68, unit: "px" });
    expect(value(result, "semantic.padding.squish-md.block")).toEqual({ value: 32, unit: "px" });
    expect(value(result, "semantic.padding.squish-md.inline-start")).toEqual({ value: 64, unit: "px" });
    expect(value(result, "semantic.padding.squish-icon-leading.inline-start")).toEqual({ value: 48, unit: "px" });
    expect(value(result, "semantic.padding.squish-icon-leading.inline-end")).toEqual({ value: 64, unit: "px" });
  });
  it.each([
    [-1, [4, 12], { value: 48, unit: "px" }],
    [0, [8, 16], { value: 0, unit: "px" }],
    [1, [12, 20], { value: 0, unit: "px" }],
  ] as const)("Global UI Density %i shifts every padding token one Space index and sets the mobile touch target", (shift, [block, inline], touch) => {
    const result = compileTheme(target, withFoundations(shift ? { grid: { "density-shift": shift } } : undefined), ctx);
    expect(result.issues.filter(issue => issue.severity === "error")).toEqual([]);
    expect(value(result, "semantic.padding.squish-md.block")).toEqual({ value: block, unit: "px" });
    expect(value(result, "semantic.padding.squish-md.inline-start")).toEqual({ value: inline, unit: "px" });
    expect(value(result, "semantic.padding.inset-none.block")).toEqual({ value: 0, unit: "px" });
    expect(["sm", "md", "lg"].map(size => value(result, `semantic.size.control.${size}`))).toEqual(
      (shift === -1 ? [28, 36, 44] : shift === 1 ? [36, 44, 56] : [32, 40, 48]).map(value => ({ value, unit: "px" })),
    );
    for (const component of ["button", "input"]) {
      expect(["sm", "md", "lg"].map(size => value(result, `component.${component}.height.${size}`))).toEqual(
        (shift === -1 ? [28, 36, 44] : shift === 1 ? [36, 44, 56] : [32, 40, 48]).map(value => ({ value, unit: "px" })),
      );
    }
    // Indicator heights below the control ladder move one 4px step too (Badge 20/24/28px).
    expect(["sm", "md", "lg"].map(size => value(result, `component.badge.height.${size}`))).toEqual(
      (shift === -1 ? [16, 20, 24] : shift === 1 ? [24, 28, 32] : [20, 24, 28]).map(value => ({ value, unit: "px" })),
    );
    expect(["sm", "md", "lg"].map(size => value(result, `semantic.space.inset.${size}`))).toEqual(
      (shift === -1 ? [8, 16, 28] : shift === 1 ? [16, 24, 36] : [12, 20, 32]).map(value => ({ value, unit: "px" })),
    );
    expect(value(result, "semantic.size.touch-target-min")).toEqual(touch);
    const unitPx = (value(result, "grid.space-unit") as { value: number }).value;
    for (const name of Object.keys(PADDING_PATTERNS)) for (const axis of PADDING_AXES) {
      const token = result.tokens.get(`semantic.padding.${name}.${axis}`)!;
      // Every padding is a whole Space index: a primitive alias, or the exact grid multiple when the scale has no such step.
      if (typeof token.raw !== "string") expect((token.value as { value: number }).value % unitPx).toBe(0);
      else expect(token.raw).toMatch(/^\{space\.\d+\}$/);
    }
    // Squish L inline sits on Space 6; Relaxed moves it one index to Space 7 (28px), not to the next listed primitive.
    expect(value(result, "semantic.padding.squish-lg.inline-start")).toEqual({ value: 24 + shift * 4, unit: "px" });
    // The shift follows the 8px grid too: 8 × Space 3 / Space 5.
    if (shift === 1) expect(value(compileTheme(target, withFoundations({ grid: { "density-shift": 1, "space-unit": 8 } }), ctx), "semantic.padding.squish-md.block")).toEqual({ value: 24, unit: "px" });
  });
  it("uses Auto for density height overrides that cross Default or break Small/Medium/Large order", () => {
    const compact = compileTheme(target, withFoundations({ grid: { "density-shift": -1, "density-height": { compact: { md: 32 } } } }), ctx);
    expect(value(compact, "semantic.size.control.md")).toEqual({ value: 32, unit: "px" });
    expect(value(compact, "component.button.height.md")).toEqual({ value: 32, unit: "px" });
    const relaxed = compileTheme(target, withFoundations({ grid: { "density-shift": 1, "density-height": { relaxed: { md: 48 } } } }), ctx);
    expect(value(relaxed, "semantic.size.control.md")).toEqual({ value: 48, unit: "px" });
    expect(value(relaxed, "component.button.height.md")).toEqual({ value: 48, unit: "px" });
    const invalidSide = compileTheme(target, withFoundations({ grid: { "density-shift": -1, "density-height": { compact: { md: 40 } } } }), ctx);
    expect(value(invalidSide, "semantic.size.control.md")).toEqual({ value: 36, unit: "px" });
    const invalidOrder = compileTheme(target, withFoundations({ grid: { "density-shift": -1, "density-height": { compact: { sm: 28, md: 28 } } } }), ctx);
    expect(value(invalidOrder, "semantic.size.control.md")).toEqual({ value: 36, unit: "px" });
  });
  it("density padding and Default overrides control horizontal padding and heights for every state", () => {
    // Default: Medium height 44px and padding Space 5; the icon side keeps its one-step optical offset.
    const defaults = compileTheme(target, withFoundations({ grid: { "density-height": { default: { md: 44 } }, "density-padding": { default: { md: 5 } } } }), ctx);
    expect(defaults.issues.filter(issue => issue.severity === "error")).toEqual([]);
    expect(value(defaults, "component.button.height.md")).toEqual({ value: 44, unit: "px" });
    expect(value(defaults, "component.button.padding-x.md")).toEqual({ value: 20, unit: "px" });
    expect(value(defaults, "semantic.padding.squish-icon-leading.inline-start")).toEqual({ value: 16, unit: "px" });
    expect(value(defaults, "semantic.padding.squish-md.block")).toEqual({ value: 8, unit: "px" });
    // Relaxed Auto moves from the overridden Default: 44 → 48px, Space 5 → Space 6.
    const relaxed = compileTheme(target, withFoundations({ grid: { "density-shift": 1, "density-height": { default: { md: 44 } }, "density-padding": { default: { md: 5 } } } }), ctx);
    expect(value(relaxed, "semantic.size.control.md")).toEqual({ value: 48, unit: "px" });
    expect(value(relaxed, "semantic.padding.squish-md.inline-start")).toEqual({ value: 24, unit: "px" });
    // A Compact padding override applies to text and icon sides; one that is not below Default falls back to Auto.
    const compact = compileTheme(target, withFoundations({ grid: { "density-shift": -1, "density-padding": { compact: { sm: 1 } } } }), ctx);
    expect(value(compact, "component.button.padding-x.sm")).toEqual({ value: 4, unit: "px" });
    expect(value(compact, "semantic.padding.squish-icon-leading-sm.inline-start")).toEqual({ value: 4, unit: "px" });
    const invalid = compileTheme(target, withFoundations({ grid: { "density-shift": -1, "density-padding": { compact: { md: 4 } } } }), ctx);
    expect(value(invalid, "semantic.padding.squish-md.inline-start")).toEqual({ value: 12, unit: "px" });
  });
  it("uses the legacy target density only when the foundation density is unset", () => {
    expect(value(compileTheme({ ...target, density: "compact" }, undefined, ctx), "semantic.size.control.md")).toEqual({ value: 36, unit: "px" });
    expect(value(compileTheme({ ...target, density: "spacious" }, withFoundations({ grid: { "density-shift": 0 } }), ctx), "semantic.size.control.md")).toEqual({ value: 40, unit: "px" });
  });
  it.each([4, 8])("keeps padding structural after multiplier edits at the %ipx base", base => {
    const config: StudioConfiguration = { ...withFoundations({ grid: { "space-unit": base } }), spacing: { "4": 7 } };
    const result = compileTheme(target, config, ctx);
    expect(result.issues).toEqual([]);
    const pixels = (path: string) => (value(result, path) as { value: number }).value;
    const grid = SPACE_MULTIPLIERS.map(step => pixels(`space.${step}`)).sort((a, b) => a - b);
    for (const name of Object.keys(PADDING_PATTERNS)) {
      const [block, start, end] = PADDING_AXES.map(axis => pixels(`semantic.padding.${name}.${axis}`)) as [number, number, number];
      if (name.startsWith("inset-")) expect([start, end]).toEqual([block, block]);
      else if (name.startsWith("stretch-")) expect(block).toBeGreaterThan(start);
      else if (!name.includes("-icon-")) {
        expect(start / block).toBeGreaterThanOrEqual(1.5);
        expect(start / block).toBeLessThanOrEqual(2);
      } else if (!name.includes("both")) {
        const text = Math.max(start, end);
        expect(Math.min(start, end)).toBe(grid[grid.indexOf(text) - 1]);
        expect(text / block).toBeGreaterThanOrEqual(1.5);
        expect(text / block).toBeLessThanOrEqual(2);
      }
      for (const axis of PADDING_AXES) expect(result.tokens.get(`semantic.padding.${name}.${axis}`)?.raw).toMatch(/^\{space\.\d+\}$/);
    }
    expect(value(result, "semantic.padding.squish-md.inline-start")).not.toEqual(value(result, "space.4"));
  });
  it("derives edited and added spaces from multipliers, preserving semantic and icon aliases", () => {
    const config: StudioConfiguration = { ...withFoundations({ grid: { "space-unit": 8 } }), spacing: { "4": 7, "32": 32 }, tokens: { "icon-size-md": "spacing-scale.sm" } };
    const result = compileTheme(target, config, ctx);
    expect(result.issues).toEqual([]);
    expect(value(result, "space.4")).toEqual({ value: 56, unit: "px" });
    expect(value(result, "space.32")).toEqual({ value: 256, unit: "px" });
    expect(value(result, "semantic.spacing.sm")).toEqual({ value: 56, unit: "px" });
    expect(value(result, "size.icon.md")).toEqual({ value: 56, unit: "px" });
    expect(result.tokens.get("size.icon.md")?.aliasChain).toEqual(["size.icon.md", "semantic.spacing.sm", "space.4"]);
    for (const [name, pixels] of [["3xs", 4], ["2xs", 8], ["xs", 12], ["sm", 16], ["md", 24], ["lg", 32], ["xl", 40], ["2xl", 48], ["3xl", 64], ["4xl", 96]] as const) {
      expect(value(compileTheme(target, undefined, ctx), `semantic.spacing.${name}`)).toEqual({ value: pixels, unit: "px" });
    }
    expect(configurationHash({ ...config, spacing: {} })).toBe(configurationHash({ ...config, spacing: undefined }));
    expect(configurationHash(config)).not.toBe(configurationHash({ ...config, spacing: undefined }));
  });
  it("emits typed literals per field type that pass DTCG validation; locked scales are never written", () => {
    const level = [{ x: 0, y: 8, blur: 20, spread: -4, color: "#12121226" }];
    const config = withFoundations({
      grid: { "space-unit": 8, "radius-base": 6 },
      size: { icon: { md: 24 } },
      shadow: { "level-3": level },
      opacity: { "40": 45 },
      duration: { fast: 100 },
      "z-index": { modal: 1250 },
      brand: { accent: { "500": "#1d4ed8" } },
      semantic: { motion: { distance: 1 }, focus: { width: 3 }, color: { focus: { ring: "#c2185b" } } },
    }, { "overlay-opacity": 60 });
    const set = overrideTokenSet(config, ctx);
    expect(validateTokenDocument(set.tokens)).toEqual([]);
    const leaves = flattenTokens(set);
    expect(leaves.find((t) => t.path === "semantic.opacity.overlay")).toMatchObject({ value: "{opacity.60}", type: undefined }); // slot alias first, unchanged
    for (const leaf of leaves.filter((t) => t.path !== "semantic.opacity.overlay")) expect(leaf.type, leaf.path).toBeDefined();
    const grid = ["grid.space-unit", "grid.radius-base"].reduce((n, path) => n + foundationTargetPaths(FOUNDATION_FIELDS.get(path)!).length, 0);
    // slot alias, both grids, icon + level-3, 11 accent shades, 5 derived system families (danger, warning, success, slate, neutral), 3 role literals
    expect(leaves).toHaveLength(1 + grid + 2 + 11 + 5 * 11 + 3);
    expect(leaves.some((t) => t.path === "color.red.500")).toBe(true);
    const result = compileTheme(target, config, ctx);
    expect(result.issues).toEqual([]);
    expect(value(result, "space.4")).toEqual({ value: 32, unit: "px" });
    expect(value(result, "radius.md")).toEqual({ value: 12, unit: "px" });
    expect(value(result, "opacity.40")).toBe(0.4); // locked
    expect(value(result, "semantic.layer.modal")).toBe(300); // named tier
    expect(value(result, "semantic.motion.duration.fast")).toEqual({ value: 150, unit: "ms" });
    expect(value(result, "semantic.motion.easing")).toEqual([0, 0, 0.2, 1]);
    expect(value(result, "semantic.color.accent.bg")).toBe(value(result, "brand.accent.600"));
    expect(value(result, "brand.accent.500")).toBe(oklchScaleStep("#1d4ed8", 500));
  });

  it("the spacing unit reaches every density through the derived steps", () => {
    const config = withFoundations({ grid: { "space-unit": 8 } });
    const comfortable = compileTheme(target, config, ctx);
    const compact = compileTheme({ ...target, density: "compact" }, config, ctx);
    const spacious = compileTheme({ ...target, density: "spacious" }, config, ctx);
    expect(comfortable.tokens.get("semantic.space.gap.md")?.aliasChain).toEqual(["semantic.space.gap.md", "semantic.gap.inline.md", "space.4"]);
    expect(value(comfortable, "semantic.space.gap.md")).toEqual({ value: 32, unit: "px" });
    expect(compact.tokens.get("semantic.space.inset.md")?.aliasChain).toEqual(["semantic.space.inset.md", "space.4"]);
    expect(value(compact, "semantic.space.inset.md")).toEqual({ value: 32, unit: "px" });
    expect(value(spacious, "semantic.space.inset.sm")).toEqual({ value: 32, unit: "px" });
    expect(value(comfortable, "semantic.space.inset.md")).toEqual({ value: 40, unit: "px" });
    expect(value(comfortable, "semantic.spacing.3xl")).toEqual({ value: 128, unit: "px" });
    expect(value(comfortable, "semantic.spacing.4xl")).toEqual({ value: 192, unit: "px" });
    for (const theme of ctx.themes) expect(value(compileTheme({ ...target, themeId: theme.id }, config, ctx), "semantic.space.gap.md")).toEqual({ value: 32, unit: "px" });
  });

  it("a focus literal wins in standard contrast while high contrast keeps its thick ring and ring colour", () => {
    const config = withFoundations({ semantic: { focus: { width: 3 }, color: { focus: { ring: "#c2185b" } } } });
    for (const mode of ["light", "dark"] as const) {
      const standard = compileTheme({ ...target, mode }, config, ctx);
      const more = compileTheme({ ...target, mode, contrast: "more" }, config, ctx);
      expect(value(standard, "semantic.focus.width")).toEqual({ value: 3, unit: "px" });
      expect(value(standard, "semantic.color.focus.ring")).toBe("#c2185b");
      expect(more.tokens.get("semantic.focus.width")?.aliasChain).toEqual(["semantic.focus.width", "border.width.thick"]);
      expect(value(more, "semantic.focus.width")).toEqual({ value: 4, unit: "px" });
      expect(more.tokens.get("semantic.color.focus.ring")?.raw).toBe(mode === "light" ? "{brand.accent.800}" : "{brand.accent.200}");
    }
  });

  it("re-asserts high contrast exactly once, after the override set", () => {
    for (const theme of ctx.themes) {
      const config = withFoundations({ semantic: { motion: { distance: 1 } } });
      const more = tokenStack({ themeId: theme.id, mode: "dark", density: "comfortable", contrast: "more" }, config, ctx).map((s) => s.id);
      expect(more.at(-1)).toBe("contrast.more.dark");
      expect(more.at(-2)).toBe("studio.global");
      expect(more.filter((id) => id.startsWith("contrast."))).toHaveLength(1);
      expect(tokenStack({ themeId: theme.id, mode: "dark", density: "comfortable" }, config, ctx).some((s) => s.id.startsWith("contrast."))).toBe(false);
    }
    const contrastPaths = new Set(Object.values(CONTRAST_SETS).flatMap((set) => flattenTokens(set).map((t) => t.path)));
    for (const slot of GLOBAL_TOKEN_SLOTS) for (const path of slot.kind === "choice" ? Object.values(slot.targets) : [slot.target]) expect(contrastPaths.has(path), `${slot.id} → ${path}`).toBe(false);
  });

  it("existing configurations compile exactly as with the previous stack order plus the compiler guards", () => {
    const configs = [undefined, createEmptyConfiguration(), withFoundations(undefined, SLOTS)];
    for (const theme of ctx.themes) for (const mode of ["light", "dark"] as const) for (const density of DENSITIES) for (const contrast of ["standard", "more"] as const) {
      for (const config of configs) {
        const now = compileTheme({ themeId: theme.id, mode, density, contrast }, config, ctx);
        const before = legacyCompile({ themeId: theme.id, mode, density, contrast }, config, ctx);
        expect(now.issues).toEqual(before.issues);
        expect(snapshot(now)).toEqual(snapshot(before));
      }
    }
  }, 30_000); // every theme × mode × density × contrast, resolved twice (guards)

  it("absent, empty and emptied foundations compile and hash identically", () => {
    const base = withFoundations(undefined, SLOTS);
    const reference = snapshot(compileTheme({ ...target, contrast: "more" }, base, ctx));
    for (const foundations of [{}, { grid: {} }, { brand: { accent: {} } }]) {
      const config = { ...base, foundations };
      expect(snapshot(compileTheme({ ...target, contrast: "more" }, config, ctx))).toEqual(reference);
      expect(configurationHash(config)).toBe(configurationHash(base));
    }
    // Hash of an empty configuration recorded before foundations existed.
    expect(configurationHash(createEmptyConfiguration())).toBe("b6a77a42");
    expect(configurationHash(withFoundations({ grid: { "space-unit": 8 } }))).not.toBe(configurationHash(withFoundations(undefined)));
  });

  it("skips invalid, locked, read-only and profile-hidden values (validation reports them)", () => {
    const reference = snapshot(compileTheme(target, withFoundations(undefined), ctx));
    for (const foundations of [{ space: { "4": 18 } }, { grid: { "space-unit": 6 } }, { easing: { out: [0.3, 0, 0.1, 1] } }, { breakpoint: { md: 800 } }, { space: { "7": 28 } }, { brand: { accent: { "500": "blue" } } }, { brand: { accent: { "500": "#000000" } } }]) {
      expect(snapshot(compileTheme(target, withFoundations(foundations), ctx))).toEqual(reference);
    }
  });

  it("guards on-colours, text and dark elevation at compile time", () => {
    // A light accent seed (gold) gets a near-black on-colour instead of failing white text.
    const light = compileTheme(target, withFoundations({ brand: { accent: { "500": "#f5c518" } } }), ctx);
    const fg = String(value(light, "semantic.color.accent.fg"));
    for (const state of ["bg", "bg-hover", "bg-active"]) expect(wcagRatio(fg, String(value(light, `semantic.color.accent.${state}`))), state).toBeGreaterThanOrEqual(4.5);
    for (const theme of ctx.themes) {
      const dark = compileTheme({ ...target, themeId: theme.id, mode: "dark" }, undefined, ctx);
      const lum = (path: string) => relLum(String(value(dark, path)));
      const levels = [1, 2, 3, 4, 5].map((n) => lum(`semantic.color.surface.level-${n}`));
      expect(levels[0]!, theme.id).toBeGreaterThan(lum("semantic.color.surface.page"));
      for (let n = 1; n < 5; n++) expect(levels[n]!, `${theme.id} level-${n + 1}`).toBeGreaterThan(levels[n - 1]!);
      expect(lum("semantic.color.surface.raised"), theme.id).toBeGreaterThan(lum("semantic.color.surface.page"));
      expect(value(dark, "semantic.shadow.raised"), theme.id).toEqual(value(dark, "shadow.none"));
    }
  });
});

describe("foundation export and persistence", () => {
  it("exportCss is deterministic and contains the literal", () => {
    const config = withFoundations({ grid: { "space-unit": 8 }, brand: { accent: { "500": "#1d4ed8" } } }, SLOTS);
    const css = exportCss(config, ctx);
    expect(css).toBe(exportCss(config, ctx));
    expect(css).toContain("--uxms-space-4: 32px;");
    expect(css).toContain(`--uxms-brand-accent-500: ${oklchScaleStep("#1d4ed8", 500)};`);
    expect(css).toMatch(/--uxms-semantic-gap-inline-md: var\(--uxms-space-4\)/);
    expect(css).toMatch(/--uxms-semantic-space-gap-md: var\(--uxms-semantic-gap-inline-md\)/);
    expect(css).toContain(`hash: ${configurationHash(config)}`);
    expect(css).not.toMatch(/undefined|NaN/);
  });

  it("keeps the storage key and schema version", () => {
    expect(CONFIGURATION_SCHEMA_VERSION).toBe(1);
    expect(DEFAULT_STORAGE_KEY).toBe("uxms.studio.configurations.v1");
    expect(storageKeyForProfile("solid")).toBe("uxms.solid.configurations.v1");
  });

  it("the normaliser keeps foundation values, drops empty containers and leaves other story args alone", () => {
    const stories = { [STUDIO_COLOR_STORY_ID]: { color_brand_primary_brand_label: "Mine" } };
    const migrated = migrateConfiguration({ ...createEmptyConfiguration(), stories, foundations: { grid: { "space-unit": 8, "radius-base": undefined }, radius: {}, size: { icon: { md: 0.4 } } } as never });
    expect(migrated.foundations).toEqual({ grid: { "space-unit": 8 }, size: { icon: { md: 0.4 } } }); // invalid values stay for validation
    expect(migrated.stories).toEqual(stories);
    expect(migrateConfiguration({ ...createEmptyConfiguration(), foundations: { grid: {} } })).not.toHaveProperty("foundations");
    // Per-step edits of a now-derived scale become the base they imply; locked edits are dropped.
    expect(migrateConfiguration({ ...createEmptyConfiguration(), foundations: { space: { "1": 8, "4": 18 }, opacity: { "40": 45 } } as never }).foundations).toEqual({ grid: { "space-unit": 8 } });
    expect(migrateConfiguration(createEmptyConfiguration())).not.toHaveProperty("foundations");
  });

  it("palette seeds migrate on load, import and restore; design-value seeds are dropped; idempotent", () => {
    const stories = { [STUDIO_COLOR_STORY_ID]: { color_brand_primary_brand: "#123456", color_system_danger: "#FF0000", color_gradients: "x" } };
    const config = { ...createEmptyConfiguration("demo", "Demo"), stories };
    const check = (migrated: StudioConfiguration) => {
      expect(foundationValueAt(migrated.foundations, "brand.accent.500")).toBe("#123456");
      expect(foundationValueAt(migrated.foundations, "color.red.500")).toBe("#ff0000");
      expect(migrated.stories?.[STUDIO_COLOR_STORY_ID]).toEqual({ color_gradients: "x" });
      expect(migrateConfiguration(migrated)).toEqual(migrated);
    };
    check(migrateConfiguration(config));
    check(importConfigurationJson(JSON.stringify(config)));
    const storage = new MemoryStorage();
    const store = new ConfigurationStore(storage);
    storage.setItem(DEFAULT_STORAGE_KEY, JSON.stringify({ format: "uxms.configurations", formatVersion: 1, configurations: { demo: [{ revision: 1, savedAt: "x", hash: "old", configuration: config }, { revision: 2, savedAt: "x", hash: "old2", configuration: config }] }, activeId: "demo" }));
    check(store.loadActive()!);
    check(store.load("demo", 1)!);
    // a seed still equal to a Studio design value carries no edit and creates no foundation
    const unedited = migrateConfiguration({ ...createEmptyConfiguration("d", "D"), stories: { [STUDIO_COLOR_STORY_ID]: { color_brand_primary_brand: String(value(compileTheme(target, undefined, ctx), "brand.accent.500")) } } });
    expect(unedited).not.toHaveProperty("foundations");
    expect(unedited).not.toHaveProperty("stories");
  });

  it("keeps hashes comparable: unchanged without legacy seeds, re-based once for a migrated configuration", () => {
    const plain = withFoundations({ grid: { "space-unit": 8 } });
    const storage = new MemoryStorage();
    const store = new ConfigurationStore(storage);
    store.save(plain);
    expect(store.history("demo")[0]!.hash).toBe(configurationHash(store.load("demo")!));

    const legacy = { ...createEmptyConfiguration("old", "Old"), stories: { [STUDIO_COLOR_STORY_ID]: { color_brand_primary_brand: "#123456" } } };
    const legacyHash = configurationHash(legacy);
    const migrated = migrateConfiguration(legacy);
    // The move into foundations changes the hash of a configuration saved with an edited legacy seed ...
    expect(configurationHash(migrated)).not.toBe(legacyHash);
    // ... once: migrating again, importing its export or saving and loading it all keep the new hash.
    expect(configurationHash(migrateConfiguration(migrated))).toBe(configurationHash(migrated));
    expect(configurationHash(importConfigurationJson(exportConfigurationJson(migrated)))).toBe(configurationHash(migrated));
    const saved = store.save(migrated);
    expect(configurationHash(store.load("old")!)).toBe(configurationHash(saved));
    expect(store.history("old")[0]!.hash).toBe(configurationHash(saved));
  });

  it("round-trips through save/load and JSON export/import", () => {
    const store = new ConfigurationStore(new MemoryStorage());
    const config = withFoundations({ grid: { "radius-base": 6 }, shadow: { "level-2": [{ x: 0, y: 2, blur: 4, spread: 0, color: "#12121226" }] } });
    store.save(config);
    expect(store.load("demo")?.foundations).toEqual(config.foundations);
    expect(importConfigurationJson(exportConfigurationJson(config)).foundations).toEqual(config.foundations);
  });

  it("release impact lists changed foundation settings and the tokens they reach", () => {
    const impact = releaseImpact(withFoundations({ grid: { "space-unit": 8 } }), withFoundations(undefined), ctx);
    expect(impact.changedSettings).toEqual(["foundations.grid.space-unit"]);
    expect(impact.changedTokens).toBeGreaterThan(1);
  });
});

describe("foundation profiles, design values and contrast", () => {
  it("contexts expose the profile's families; omitted means all", () => {
    expect(ctx.foundations?.size).toBeGreaterThan(60);
    const custom = createStudioContext({ profile: { ...DEFAULT_DESIGN_SYSTEM_PROFILE, id: "custom", supportedFoundations: ["radius"] } });
    expect([...custom.foundations!.keys()]).toEqual(["grid.radius-base", "radius.xs", "radius.sm", "radius.md", "radius.lg", "radius.xl", "radius.2xl"]);
    expect(() => validateDesignSystemProfile({ ...DEFAULT_DESIGN_SYSTEM_PROFILE, supportedFoundations: ["radius", "radius"] })).toThrow(/duplicate/);
    expect(() => validateDesignSystemProfile({ ...DEFAULT_DESIGN_SYSTEM_PROFILE, supportedFoundations: ["typography" as FoundationFamily] })).toThrow(/unknown family/);
  });

  it("design values ignore overrides and use field units", () => {
    const values = foundationDesignValues(target, withFoundations({ grid: { "space-unit": 8 } }), ctx);
    expect(values.get("grid.space-unit")).toBe(4);
    expect(values.get("space.4")).toBe(16);
    expect(values.get("opacity.40")).toBe(40);
    expect(values.get("brand.accent.500")).toBe(oklchScaleStep("#3986eb", 500));
    expect(values.get("semantic.color.focus.ring")).toBe(oklchScaleStep("#3986eb", 600));
    expect(values.get("semantic.motion.distance")).toBe(0.75);
    expect(foundationDesignValues({ ...target, themeId: "luxury" }, undefined, ctx).get("brand.accent.500")).toBe(oklchScaleStep("#ae7e1c", 500));
  });

  it("reports contrast regressions caused by colour foundations only", () => {
    expect(foundationContrastIssues(withFoundations({ grid: { "space-unit": 8 } }), ctx)).toEqual([]);
    expect(foundationContrastIssues(withFoundations({ color: { slate: { "500": "#6b7280" } } }), ctx)).toEqual([]);
    // Text and on-colours are guarded at compile time; the focus ring is not text, so a near-white ring still regresses.
    const issues = foundationContrastIssues(withFoundations({ semantic: { color: { focus: { ring: "#fafafa" } } } }), ctx);
    expect(issues.length).toBeGreaterThan(0);
    expect(new Set(issues.map((i) => `${i.code}@${i.path}`))).toEqual(new Set(["foundation-contrast@foundations.semantic.color.focus.ring"]));
    expect(issues.some((i) => i.message.includes("high contrast"))).toBe(false); // high contrast keeps its own ring
    expect(issues.some((i) => /^Corporate · light: Focus indicator is 1\.\d\d:1 \(needs 3:1\)\.$/.test(i.message))).toBe(true);
  });
});
