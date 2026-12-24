import { describe, expect, it } from "vitest";
import {
  ConfigurationStore,
  DEFAULT_STORAGE_KEY,
  MAX_HISTORY,
  MemoryStorage,
  compileInstanceStyle,
  compileTheme,
  configurationHash,
  createDefaultStudioContext,
  createStudioContext,
  DEFAULT_DESIGN_SYSTEM_PROFILE,
  effectiveProperties,
  exportConfigurationJson,
  extendStudioContext,
  exportCss,
  importConfigurationJson,
  migrateConfiguration,
} from "@uxms/configuration-compiler";
import { GRADIENT_INTENT_SEEDS, createEmptyConfiguration, gradientRegistration, gradientSnapshot, type GradientSource } from "@uxms/validation-engine";
import { resolvedCssValue, toCssDeclarations } from "@uxms/token-resolver";
import { wcagContrast } from "@uxms/token-registry";

const ctx = createDefaultStudioContext();
const target = { themeId: "corporate", mode: "light" as const, density: "comfortable" as const };

describe("theme compilation and propagation", () => {
  it("compiles Button hover +100 and pressed -100 per intent, with readable state foregrounds", () => {
    for (const mode of ["light", "dark"] as const) {
      const result = compileTheme({ ...target, mode }, undefined, ctx);
      for (const tone of ["accent", "neutral", "danger"]) {
        const scale = result.tokens.get(`semantic.color.${tone}.bg`)!.aliasChain.at(-1)!;
        const split = scale.lastIndexOf(".");
        const family = scale.slice(0, split);
        const step = Number(scale.slice(split + 1));
        expect(result.tokens.get(`component.button.intent.${tone}.bg-hover`)!.raw).toBe(`{${family}.${step + 100}}`);
        expect(result.tokens.get(`component.button.intent.${tone}.bg-active`)!.raw).toBe(`{${family}.${step - 100}}`);
        for (const state of ["hover", "active"]) {
          expect(wcagContrast(resolvedCssValue(result, `component.button.intent.${tone}.fg-${state}`)!, resolvedCssValue(result, `component.button.intent.${tone}.bg-${state}`)!)).toBeGreaterThanOrEqual(4.5);
        }
      }
    }
  });
  it("bounds Button states at palette endpoints and recompiles edited brand colors", () => {
    for (const [step, hover, pressed] of [[900, 950, 800], [100, 200, 50]]) {
      const theme = ctx.themes[0]!;
      const edgeContext = { ...ctx, themes: [{ ...theme, modes: { light: {
        id: "button-edge", layer: "theme" as const,
        tokens: { semantic: { color: { accent: { bg: { $type: "color" as const, $value: `{brand.accent.${step}}` } } } } },
      } } }] };
      const result = compileTheme(target, undefined, edgeContext);
      expect(result.tokens.get("component.button.intent.accent.bg-hover")!.raw).toBe(`{color.blue.${hover}}`);
      expect(result.tokens.get("component.button.intent.accent.bg-active")!.raw).toBe(`{color.blue.${pressed}}`);
    }
    const before = compileTheme(target, undefined, ctx);
    const edited = compileTheme(target, { tokens: {}, foundations: { brand: { accent: { "500": "#ffff00" } } } }, ctx);
    expect(edited.tokens.get("component.button.intent.accent.bg-active")!.value).not.toEqual(before.tokens.get("component.button.intent.accent.bg-active")!.value);
    for (const state of ["hover", "active"]) {
      expect(wcagContrast(resolvedCssValue(edited, `component.button.intent.accent.fg-${state}`)!, resolvedCssValue(edited, `component.button.intent.accent.bg-${state}`)!)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("keeps popups dark with AA white text at 90% over a white page in every theme and mode", () => {
    const overWhite = (hex: string) => `#${[1, 3, 5].map((at) => Math.round(Number.parseInt(hex.slice(at, at + 2), 16) * 0.9 + 255 * 0.1).toString(16).padStart(2, "0")).join("")}`;
    for (const theme of ctx.themes) {
      const fills = (["light", "dark"] as const).map((mode) => {
        const result = compileTheme({ ...target, themeId: theme.id, mode }, undefined, ctx);
        const text = resolvedCssValue(result, "semantic.color.popup.text")!;
        return ["surface", "danger", "success", "warning"].map((role) => {
          const fill = resolvedCssValue(result, `semantic.color.popup.${role}`)!;
          expect(wcagContrast(text, overWhite(fill)), `${theme.id} ${mode} ${role}`).toBeGreaterThanOrEqual(4.5);
          return fill;
        });
      });
      expect(fills[1]).toEqual(fills[0]);
    }
  });

  it("compiles every theme and mode without resolution issues", () => {
    for (const theme of ctx.themes) for (const mode of ["light", "dark"] as const) expect(compileTheme({ ...target, themeId: theme.id, mode }, undefined, ctx).issues).toEqual([]);
  });

  it("keeps the sampled Eden swatches as actual primitives and in ordered palette steps", () => {
    const result = compileTheme({ ...target, themeId: "eden-mountain" }, undefined, ctx);
    for (const [name, value] of Object.entries({ pine: "#003e39", sage: "#a1d2c5", charcoal: "#272d29", mist: "#e3e9e5" })) {
      expect(resolvedCssValue(result, `color.eden-brand.${name}`)?.toLowerCase()).toBe(value);
    }
    for (const [name, step] of [["pine", 800], ["sage", 300], ["charcoal", 900]] as const) {
      expect(resolvedCssValue(result, `color.eden-${name}.${step}`)?.toLowerCase()).toBe(resolvedCssValue(result, `color.eden-brand.${name}`)?.toLowerCase());
    }
    for (const name of ["pine", "sage", "charcoal"]) {
      const values = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950].map(step =>
        wcagContrast(resolvedCssValue(result, `color.eden-${name}.${step}`)!, "#ffffff"));
      expect(values).toEqual([...values].sort((a, b) => a - b));
    }
  });

  it("keeps buttons upright unless a theme sets a slant", () => {
    for (const theme of ctx.themes) {
      expect(compileTheme({ ...target, themeId: theme.id }, undefined, ctx).tokens.get("component.button.skew")?.value, theme.id).toBe(0);
    }
  });

  describe("token files (theme layer)", () => {
    const corporate = ctx.themes.find((theme) => theme.id === "corporate")!;
    const withTheme = (patch: { base?: Record<string, unknown>; dark?: Record<string, unknown> }) => {
      const theme = {
        ...corporate,
        id: "token-file",
        base: { ...corporate.base, id: "token-file.base", tokens: { ...structuredClone(corporate.base.tokens), ...patch.base } },
        modes: patch.dark ? { dark: { id: "token-file.dark", layer: "mode" as const, label: "Token file · dark", tokens: patch.dark } } : {},
      };
      const themed = createStudioContext({ profile: { ...DEFAULT_DESIGN_SYSTEM_PROFILE, id: "token-file", defaultTheme: theme.id, supportedThemes: [theme.id] }, themes: [...ctx.themes, theme] });
      return (mode: "light" | "dark" = "light", config?: Parameters<typeof compileTheme>[1]) => compileTheme({ ...target, themeId: theme.id, mode }, config, themed);
    };
    const px = (value: number) => ({ value, unit: "px" });

    it("applies a theme's component tokens above the shared component set, per colour mode", () => {
      const compile = withTheme({
        base: { component: { button: { radius: { $type: "dimension", $value: "{radius.pill}" } } } },
        dark: { component: { card: { bg: { $type: "color", $value: "{semantic.color.surface.sunken}" } } } },
      });
      const light = compile("light");
      expect(light.issues).toEqual([]);
      expect(light.tokens.get("component.button.radius")!.value).toEqual(px(9999));
      expect(light.tokens.get("component.card.bg")!.value).toEqual(light.tokens.get("semantic.color.surface.raised")!.value);
      const dark = compile("dark");
      expect(dark.tokens.get("component.button.radius")!.value).toEqual(px(9999));
      expect(dark.tokens.get("component.card.bg")!.value).toEqual(dark.tokens.get("semantic.color.surface.sunken")!.value);
    });

    it("re-derives every scale step from a base the theme sets", () => {
      const result = withTheme({ base: { grid: { "space-unit": { $type: "dimension", $value: px(8) }, "radius-base": { $type: "dimension", $value: px(6) } } } })();
      expect(result.issues).toEqual([]);
      expect(result.tokens.get("space.1")!.value).toEqual(px(8));
      expect(result.tokens.get("space.4")!.value).toEqual(px(32));
      expect(result.tokens.get("radius.md")!.value).toEqual(px(12));
      expect(result.tokens.get("radius.pill")!.value).toEqual(px(9999));
      expect(result.tokens.get("chamfer.md")!.value).toEqual(px(8));
      // Semantic roles follow the derived primitives.
      expect(result.tokens.get("semantic.spacing.sm")!.value).toEqual(px(32));
    });

    it("keeps literal steps when the theme leaves the base at its default", () => {
      const result = withTheme({ base: { grid: { "space-unit": { $type: "dimension", $value: px(4) } }, space: { "4": { $type: "dimension", $value: px(18) } } } })();
      expect(result.tokens.get("space.4")!.value).toEqual(px(18));
    });

    it("rejects a base outside its bounds or in the wrong unit", () => {
      expect(() => withTheme({ base: { grid: { "space-unit": { $type: "dimension", $value: px(6) } } } })()).toThrow(/Theme "token-file": Base unit: choose 4px or 8px/);
      expect(() => withTheme({ base: { grid: { "radius-base": { $type: "dimension", $value: { value: 0.5, unit: "rem" } } } } })()).toThrow(/grid\.radius-base must be a px dimension/);
    });

    it("lets a Studio foundation edit override the theme's base, and spacing multipliers use the theme's base", () => {
      const compile = withTheme({ base: { grid: { "space-unit": { $type: "dimension", $value: px(8) } } } });
      const edited = compile("light", { ...createEmptyConfiguration(), foundations: { grid: { "space-unit": 4 } } });
      expect(edited.tokens.get("space.4")!.value).toEqual(px(16));
      // An added step (multipliers must stay unique) is 7 × the theme's 8px base.
      const multiplied = compile("light", { ...createEmptyConfiguration(), spacing: { "7": 7 } });
      expect(multiplied.tokens.get("space.7")!.value).toEqual(px(56));
    });
  });

  it("a global slot change propagates to every component token that references it", () => {
    const before = compileTheme(target, undefined, ctx);
    const after = compileTheme(target, { tokens: { "accent-palette": "palette.violet" } }, ctx);
    for (const path of ["component.button.tone.bg", "semantic.color.accent.bg", "semantic.color.focus.ring"]) {
      expect(after.tokens.get(path)?.value, path).not.toEqual(before.tokens.get(path)?.value);
    }
    const shape = compileTheme(target, { tokens: { "control-shape": "shape.pill" } }, ctx);
    expect(shape.tokens.get("component.button.radius")?.value).toEqual(shape.tokens.get("semantic.radius.control")?.value);
    expect(shape.tokens.get("component.input.radius")?.value).toEqual(shape.tokens.get("semantic.radius.control")?.value);
  });

  it("maps overlay opacity steps onto the opacity scale", () => {
    const result = compileTheme(target, { tokens: { "overlay-opacity": 70 } }, ctx);
    expect(result.tokens.get("semantic.opacity.overlay")?.aliasChain).toContain("opacity.70");
  });
});

describe("CSS export", () => {
  const config = { ...createEmptyConfiguration("demo", "Demo"), tokens: { "accent-palette": "palette.violet", "overlay-opacity": 60 } };
  it("is deterministic and identifies the configuration", () => {
    const css = exportCss(config, ctx);
    expect(css).toBe(exportCss(config, ctx));
    expect(css).toContain(`hash: ${configurationHash(config)}`);
    expect(css).toContain(":root,\n[data-uxms-theme] {");
    expect(css).toContain('[data-uxms-theme="luxury"][data-uxms-mode="dark"]');
    expect(css).toContain('[data-uxms-density="compact"]');
    expect(css).toContain("prefers-reduced-motion");
    expect(css).toMatch(/--uxms-semantic-opacity-overlay: var\(--uxms-opacity-60\)/);
    expect(css).not.toMatch(/undefined|NaN/);
  });

  it("hash ignores metadata but tracks content", () => {
    expect(configurationHash({ ...config, revision: 9, updatedAt: "2030-01-01" })).toBe(configurationHash(config));
    expect(configurationHash({ ...config, tokens: {} })).not.toBe(configurationHash(config));
    expect(configurationHash({ ...config, name: "Renamed" })).not.toBe(configurationHash(config));
    expect(configurationHash({ ...config, composition: { kind: "text", text: "Saved layout" } })).not.toBe(configurationHash(config));
    expect(configurationHash({ ...config, authoredComponents: { card: { schemaVersion: 1, id: "card", name: "Profile card", description: "", root: { kind: "text", text: "Profile" }, properties: [], slots: [], runtimes: ["react"] } } })).not.toBe(configurationHash(config));
  });
});

describe("instance styles", () => {
  it("emits only non-default layers, as var() references to approved tokens", () => {
    const card = ctx.components.require("card");
    const config = createEmptyConfiguration();
    const plain = compileInstanceStyle(card, effectiveProperties(card, "corporate", config, {}, ctx), ctx);
    expect(plain).not.toHaveProperty("--uxms-component-card-overlay-opacity");
    const style = compileInstanceStyle(card, effectiveProperties(card, "corporate", config, { overlayOpacity: 30, shape: "shape.pill" }, ctx), ctx);
    expect(style["--uxms-component-card-overlay-opacity"]).toBe("var(--uxms-opacity-30)");
    expect(String(style["--uxms-component-card-radius"])).toMatch(/^var\(--uxms-/);
  });

  it("re-points Studio gradients at the variant for the component's gradient intent", () => {
    const sources: GradientSource[] = (["accent", "neutral", "success"] as const).flatMap(intent => [
      { id: GRADIENT_INTENT_SEEDS[intent], label: intent, group: "System colors", seed: "#336699", value: "#336699" },
      { id: `${GRADIENT_INTENT_SEEDS[intent]}.shade-900`, label: intent, group: "System colors", seed: "#336699", value: "#112233", shade: 900, anchor: 500 },
    ]);
    const definition = { id: "g-dusk", name: "Dusk", kind: "linear" as const, direction: "right" as const, intent: "accent" as const,
      start: { source: GRADIENT_INTENT_SEEDS.accent, opacity: 100, position: 0 }, end: { source: `${GRADIENT_INTENT_SEEDS.accent}.shade-900`, opacity: 100, position: 100 } };
    const extended = extendStudioContext(ctx, gradientRegistration(gradientSnapshot([definition], sources)));
    const card = extended.components.require("card");
    const config = createEmptyConfiguration();
    const overlay = (instance: Record<string, string>) =>
      compileInstanceStyle(card, effectiveProperties(card, "corporate", config, { gradientOverlay: "gradient.studio-g-dusk", ...instance }, extended), extended)["--uxms-component-card-overlay-gradient"];
    expect(overlay({})).toBe("var(--uxms-gradient-studio-g-dusk)");
    expect(overlay({ gradientIntent: "success" })).toBe("var(--uxms-gradient-studio-g-dusk--success)");
    expect(overlay({ gradientIntent: "component", tone: "tone.success" })).toBe("var(--uxms-gradient-studio-g-dusk--success)");
    // System (no Intent) is neutral; an intent missing from the palette keeps the gradient as authored.
    expect(overlay({ gradientIntent: "component" })).toBe("var(--uxms-gradient-studio-g-dusk--neutral)");
    expect(overlay({ gradientIntent: "danger" })).toBe("var(--uxms-gradient-studio-g-dusk)");
    // A direction redraws the chosen (intent-matched) gradient's stops linearly at that angle.
    expect(overlay({ gradientDirection: "up-left", gradientIntent: "success" })).toBe("linear-gradient(315deg, var(--uxms-gradient-studio-g-dusk--success-stops))");
    // Center redraws it radially inward: the start color on the edges, the end in the center.
    expect(overlay({ gradientDirection: "center" })).toBe("radial-gradient(ellipse farthest-corner at center, var(--uxms-gradient-studio-g-dusk-stops-inward))");
    const css = new Map(toCssDeclarations(compileTheme({ themeId: "corporate", mode: "light", density: "comfortable" }, undefined, extended)));
    expect(css.get("--uxms-gradient-studio-g-dusk-stops")).toBe("var(--uxms-color-studio-gradient-g-dusk-0) 0%, var(--uxms-color-studio-gradient-g-dusk-1) 100%");
    expect(css.get("--uxms-gradient-studio-g-dusk-stops-inward")).toBe("var(--uxms-color-studio-gradient-g-dusk-1) 0%, var(--uxms-color-studio-gradient-g-dusk-0) 100%");
    expect(css.get("--uxms-semantic-gradient-brand-stops")).toMatch(/^var\(--uxms-gradient-.+-stops\)$/);
  });

  it("aims and tints the default Intent fade overlay", () => {
    const media = ctx.components.require("media");
    const config = createEmptyConfiguration();
    const style = (instance: Record<string, string>) => compileInstanceStyle(media, effectiveProperties(media, "corporate", config, instance, ctx), ctx);
    expect(style({})).not.toHaveProperty("--uxms-component-media-overlay-angle");
    expect(style({ gradientDirection: "down" })["--uxms-component-media-overlay-angle"]).toBe("180deg");
    expect(style({ gradientDirection: "center" })["--uxms-component-media-overlay-fade"]).toBe("radial-gradient(ellipse farthest-corner at center, transparent 0%, var(--uxms-component-media-overlay-tint) 100%)");
    expect(style({ tone: "tone.success" })["--uxms-component-media-overlay-tint"]).toBe("var(--uxms-semantic-color-success-bg)");
    expect(style({ tone: "tone.success", gradientIntent: "danger" })["--uxms-component-media-overlay-tint"]).toBe("var(--uxms-semantic-color-danger-bg)");
  });

  it("resolves responsive configuration before Storybook instance args", () => {
    const config = {
      ...createEmptyConfiguration(),
      properties: {
        global: {},
        components: {},
        breakpoints: { md: { components: { button: { size: "lg" } } } },
      },
    };
    const button = ctx.components.require("button");
    const wide = effectiveProperties(button, "corporate", config, {}, ctx, undefined, "md");
    expect(wide.size).toMatchObject({ value: "lg", source: "component" });
    expect(wide.size!.chain.at(-1)?.detail).toBe("Responsive (md)");
    const wider = effectiveProperties(button, "corporate", config, {}, ctx, undefined, "lg");
    expect(wider.size!.value).toBe("lg");
    expect(wider.size!.chain.at(-1)?.detail).toBe("Responsive (md)");
    const storyOverride = effectiveProperties(button, "corporate", config, { size: "sm" }, ctx, undefined, "md");
    expect(storyOverride.size).toMatchObject({ value: "sm", source: "instance" });
  });
});

describe("persistence", () => {
  it("saves revisions, reloads them and restores earlier versions", () => {
    const storage = new MemoryStorage();
    let t = 0;
    const store = new ConfigurationStore(storage, DEFAULT_STORAGE_KEY, () => new Date(Date.UTC(2025, 0, 1, 0, 0, t++)));
    const first = store.save({ ...createEmptyConfiguration("a", "A"), tokens: { "control-shape": "shape.pill" } });
    const second = store.save({ ...first, tokens: { "control-shape": "shape.none" } });
    expect([first.revision, second.revision]).toEqual([1, 2]);

    const reopened = new ConfigurationStore(storage);
    expect(reopened.loadActive()?.tokens["control-shape"]).toBe("shape.none");
    expect(reopened.load("a", 1)?.tokens["control-shape"]).toBe("shape.pill");
    expect(reopened.history("a").map((v) => v.revision)).toEqual([1, 2]);
  });

  it("caps history", () => {
    const store = new ConfigurationStore(new MemoryStorage());
    let config = createEmptyConfiguration("b", "B");
    for (let i = 0; i < MAX_HISTORY + 5; i++) config = store.save(config);
    expect(store.history("b")).toHaveLength(MAX_HISTORY);
  });

  it("migrates unversioned documents and rejects newer schemas", () => {
    expect(migrateConfiguration({ schemaVersion: 1, id: "x", tokens: { a: 1 } }).properties).toEqual({ global: {}, components: {}, breakpoints: {} });
    expect(() => migrateConfiguration({ schemaVersion: 99 })).toThrow(/newer/);
    // Saved Studio gradients that used the retired shade 1000 move to Black on load/import/restore, once.
    const gradients = JSON.stringify([{ id: "dusk", name: "Dusk", kind: "linear", direction: "right", start: { source: "color_system_slate.shade-1000", opacity: 60, position: 0 }, end: { source: "basic-white", opacity: 100, position: 100 } }]);
    const saved = { schemaVersion: 1, id: "x", stories: { "studio-1-foundations--color": { color_gradients: gradients } } };
    const once = migrateConfiguration(saved);
    expect(JSON.parse(String(once.stories["studio-1-foundations--color"]!["color_gradients"]))[0].start).toEqual({ source: "basic-black", opacity: 60, position: 0 });
    expect(migrateConfiguration(once)).toEqual(once);
    expect(importConfigurationJson(JSON.stringify(saved)).stories).toEqual(once.stories);
    expect(() => migrateConfiguration("nope")).toThrow();
  });

  it("round-trips JSON export/import", () => {
    const config = {
      ...createEmptyConfiguration("c", "C"),
      recipes: { button: "button.quiet" },
      authoredComponents: {
        "profile-card": {
          schemaVersion: 1 as const,
          id: "profile-card",
          name: "Profile card",
          description: "A reusable profile summary.",
          root: { kind: "text" as const, text: "Profile" },
          properties: [{ id: "title", label: "Title", type: "text" as const, defaultValue: "Profile", binding: { nodePath: [], property: "text" } }],
          slots: [],
          runtimes: ["react" as const, "custom-element" as const],
        },
      },
      storyDocumentation: { "studio-2-primitives-button--playground": { summary: "Primary action", usage: "Use for the main action." } },
    };
    expect(importConfigurationJson(exportConfigurationJson(config))).toEqual(config);
    expect(configurationHash({ ...config, storyDocumentation: undefined })).not.toBe(configurationHash(config));
    expect(() => importConfigurationJson("{not json")).toThrow();
  });

  it("round-trips responsive overrides and migrates older configurations to an empty breakpoint map", () => {
    const config = {
      ...createEmptyConfiguration("responsive", "Responsive"),
      properties: {
        global: {},
        components: {},
        breakpoints: { md: { components: { button: { size: "lg" } } } },
      },
    };
    expect(importConfigurationJson(exportConfigurationJson(config)).properties.breakpoints).toEqual(config.properties.breakpoints);
    expect(migrateConfiguration({ schemaVersion: 1, id: "legacy" }).properties.breakpoints).toEqual({});
  });
});

describe("webfont export", () => {
  it("includes @font-face rules only for fonts used by the exported themes", () => {
    const config = createEmptyConfiguration("fonts", "Fonts");
    const corporate = exportCss(config, ctx, { themes: ["corporate"] });
    expect(corporate).toContain('font-family: "Inter";');
    expect(corporate).toContain('font-family: "Cairo";');
    expect(corporate).not.toContain('font-family: "Manrope";');
    expect(exportCss(config, ctx, { themes: ["playful"], fontBaseUrl: "/assets/fonts" })).toContain('url("/assets/fonts/manrope-latin-wght-normal.woff2")');
    expect(exportCss(config, ctx, { themes: ["luxury"] })).not.toContain("@font-face");
  });
});
