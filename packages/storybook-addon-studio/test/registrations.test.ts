import { describe, expect, it } from "vitest";
import { MemoryStorage, compileTheme, createDefaultStudioContext, exportCss, extendStudioContext } from "@uxms/configuration-compiler";
import { hasIconAlias, resolveIcon } from "@uxms/icon-engine";
import { StudioStateStore } from "@uxms/storybook-addon-studio";
import { OFF_WHITE, generateColorRamp, oklchScaleStep, wcagContrast } from "@uxms/token-registry";
import { createEmptyConfiguration, paletteExtension, shapeExtension, validateConfiguration } from "@uxms/validation-engine";

const ctx = createDefaultStudioContext({ has: hasIconAlias });
const admin = { id: "ada", role: "admin" as const };
const designer = { id: "dee", role: "designer" as const };
const target = { themeId: "corporate", mode: "light" as const, density: "comfortable" as const };
const icon = { alias: "brand.leaf", label: "Leaf", body: '<path fill="currentColor" d="M4 20C4 9 11 4 20 4c0 9-5 16-16 16z"/>', width: 24, height: 24, license: "Proprietary" };

describe("colour ramps", () => {
  it("keeps the seed's hue at a fixed contrast per step and orders lightness from 50 to 950", () => {
    const ramp = generateColorRamp("#0f766e");
    expect(ramp["600"]).toBe(oklchScaleStep("#0f766e", 600));
    expect(wcagContrast(ramp["600"], OFF_WHITE)).toBeGreaterThanOrEqual(4.5);
    const luminance = (hex: string) => Number.parseInt(hex.slice(1, 3), 16) + Number.parseInt(hex.slice(3, 5), 16) + Number.parseInt(hex.slice(5, 7), 16);
    const values = Object.values(ramp).map(luminance);
    for (let i = 1; i < values.length; i++) expect(values[i]).toBeLessThan(values[i - 1]!);
  });
});

describe("registry extensions", () => {
  it("makes a registered palette selectable by the global accent slot and exported as CSS", () => {
    const config = { ...createEmptyConfiguration(), registry: paletteExtension({ id: "lagoon", label: "Lagoon", base: "#0e7490" }), tokens: { "accent-palette": "palette.lagoon" } };
    expect(validateConfiguration(config, ctx)).toEqual([]);
    const result = compileTheme(target, config, ctx);
    expect(result.issues).toEqual([]);
    expect(result.tokens.get("brand.accent.600")?.value).toBe(oklchScaleStep("#0e7490", 600));
    expect(exportCss(config, ctx)).toContain(`--uxms-color-lagoon-600: ${oklchScaleStep("#0e7490", 600)}`);
  });

  it("registers clipped shapes that components bind like built-in geometry", () => {
    const registry = shapeExtension({ id: "ticket", label: "Ticket", kind: "clip", clip: "polygon(0 0, 100% 0, 100% 40%, 95% 50%, 100% 60%, 100% 100%, 0 100%)" });
    const config = { ...createEmptyConfiguration(), registry, tokens: { "surface-shape": "shape.ticket" } };
    expect(validateConfiguration(config, ctx)).toEqual([]);
    expect(compileTheme(target, config, ctx).tokens.get("component.card.clip")?.value).toMatch(/^polygon\(0 0/);
    expect(extendStudioContext(ctx, registry).choices.get("shape.ticket")?.tags).toContain("clipped");
  });

  it("rejects collisions, foreign roots, raw values and unsafe icons", () => {
    const issues = validateConfiguration(
      {
        ...createEmptyConfiguration(),
        registry: {
          tokens: { color: { blue: { "600": { $type: "color", $value: "#000000" } } }, semantic: { x: { $type: "color", $value: "#000000" } } },
          choices: [{ id: "palette.raw", category: "palette", label: "Raw", tokens: { "600": "#123456" } }],
          icons: [{ ...icon, alias: "brand.bad", body: '<path onclick="steal()"/>' }],
        },
      },
      ctx,
    ).map((i) => i.code);
    expect(issues).toEqual(expect.arrayContaining(["registry:token-collision", "registry:token-root", "registry:choice", "registry:icon"]));
  });

  it("does not mutate the shared base registries", () => {
    extendStudioContext(ctx, paletteExtension({ id: "orchid", label: "Orchid", base: "#a21caf" }));
    expect(ctx.choices.has("palette.orchid")).toBe(false);
  });
});

describe("store registrations", () => {
  it("lets only administrators register, and persists registrations with revisions", () => {
    const storage = new MemoryStorage();
    const store = new StudioStateStore(ctx, storage);
    expect(store.registerPalette({ id: "lagoon", label: "Lagoon", base: "#0e7490" }, designer)).toBe(false);
    expect(store.state.message).toMatch(/Only administrators/);
    expect(store.registerPalette({ id: "lagoon", label: "Lagoon", base: "#0e7490" }, admin)).toBe(true);
    expect(store.ctx.choices.has("palette.lagoon", "palette")).toBe(true);
    expect(store.state.dirty).toBe(true);
    store.setToken("accent-palette", "palette.lagoon");
    expect(store.registerShape({ id: "soft-ticket", label: "Soft ticket", kind: "corners", corners: "1rem 0.25rem" }, admin)).toBe(true);
    expect(store.registerFont({ id: "brand-sans", label: "Brand Sans", family: "Brand Sans", category: "sans", scripts: ["latin"], weights: [400, 700], fallback: ["system-ui", "sans-serif"], source: { kind: "self-hosted", files: [{ weight: [400, 700], style: "normal", url: "https://fonts.example.com/brand.woff2" }] }, license: { spdx: "OFL-1.1" } }, admin)).toBe(true);
    expect(store.registerBrandIcon(icon, admin)).toBe(true);
    expect(store.state.issues).toEqual([]);
    expect(store.save()).toBe(true);

    const reloaded = new StudioStateStore(ctx, storage);
    expect(reloaded.ctx.choices.has("shape.soft-ticket")).toBe(true);
    expect(reloaded.ctx.fonts.get("brand-sans")?.label).toBe("Brand Sans");
    expect(reloaded.state.draft.tokens["accent-palette"]).toBe("palette.lagoon");
    expect(resolveIcon("brand.leaf", "tabler")?.body).toContain("M4 20");
  });

  it("rejects an invalid registration without touching the draft", () => {
    const store = new StudioStateStore(ctx, new MemoryStorage());
    expect(store.registerPalette({ id: "blue", label: "Blue again", base: "#1d4ed8" }, admin)).toBe(false);
    expect(store.registerShape({ id: "bad", label: "Bad", kind: "clip", clip: "url(#x)" }, admin)).toBe(false);
    expect(store.registerFont({ id: "inter", label: "Inter", family: "Inter", category: "sans", scripts: ["latin"], weights: [400], fallback: ["sans-serif"], source: { kind: "system", note: "" }, license: { spdx: "OFL-1.1" } }, admin)).toBe(false);
    expect(store.state.draft.registry).toBeUndefined();
    expect(store.state.dirty).toBe(false);
  });

  it("removes a registration with its now-unused tokens and keeps registrations on reset", () => {
    const store = new StudioStateStore(ctx, new MemoryStorage());
    store.registerPalette({ id: "lagoon", label: "Lagoon", base: "#0e7490" }, admin);
    store.registerShape({ id: "chip", label: "Chip", kind: "radius", px: 6 }, admin);
    store.resetAll();
    expect(store.state.draft.registry?.choices?.map((c) => c.id)).toEqual(["palette.lagoon", "shape.chip"]);
    expect(store.unregister("choice", "palette.lagoon", designer)).toBe(false);
    expect(store.unregister("choice", "palette.lagoon", admin)).toBe(true);
    expect(store.state.draft.registry?.tokens).toEqual({ radius: { chip: { $type: "dimension", $value: { value: 6, unit: "px" } } } });
    store.unregister("choice", "shape.chip", admin);
    expect(store.state.draft.registry).toBeUndefined();
  });
});
