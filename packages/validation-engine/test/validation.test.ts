import { describe, expect, it } from "vitest";
import { compileTheme, createDefaultStudioContext } from "@uxms/configuration-compiler";
import { hasIconAlias } from "@uxms/icon-engine";
import { COLOR_MODES } from "@uxms/token-registry";
import { checkContrast, contrastRatio, createEmptyConfiguration, validateConfiguration } from "@uxms/validation-engine";
import type { AuthoredComponentDefinition } from "@uxms/composition-engine";

const ctx = createDefaultStudioContext({ has: hasIconAlias });
const config = (patch: Partial<ReturnType<typeof createEmptyConfiguration>>) => ({ ...createEmptyConfiguration(), ...patch });

describe("configuration validation", () => {
  it("validates saved preview typography without affecting legacy configurations", () => {
    const previewTypography = { fontExpressive: "auto", fontInformative: "Lato", typeScale: 1.25, baselineFont: 16, weights: { h1: 600, body: 400 } };
    expect(validateConfiguration(config({ previewTypography }), ctx)).toEqual([]);
    // Theme-provided ratios such as Minor Third remain valid saved settings.
    expect(validateConfiguration(config({ previewTypography: { ...previewTypography, typeScale: 1.2 } }), ctx)).toEqual([]);
    for (const patch of [{ baselineFont: 33 }, { baselineFont: 16.5 }, { typeScale: 2 }, { fontExpressive: "" }, { weights: { h1: 1200 } }, { weights: { "bad style": 400 } }]) {
      expect(validateConfiguration(config({ previewTypography: { ...previewTypography, ...patch } }), ctx).map(issue => issue.code)).toContain("invalid-preview-typography");
    }
  });

  it("accepts an empty configuration", () => {
    expect(validateConfiguration(createEmptyConfiguration(), ctx)).toEqual([]);
  });

  it("rejects unknown slots, raw colors and off-grid steps", () => {
    const codes = validateConfiguration(config({ tokens: { "made-up": "x", "accent-palette": "#ff0000", "overlay-opacity": 35 } }), ctx).map((i) => i.code);
    expect(codes).toEqual(expect.arrayContaining(["unknown-slot", "invalid-token-choice"]));
    expect(codes.filter((c) => c === "invalid-token-choice")).toHaveLength(2);
  });

  it("detects illegal property combinations from component rules", () => {
    const issues = validateConfiguration(config({ properties: { global: {}, components: { button: { iconOnly: true, iconStart: "none" } } } }), ctx);
    expect(issues.map((i) => i.code)).toEqual(expect.arrayContaining(["rule:icon-only-needs-icon"]));
    const card = validateConfiguration(config({ properties: { global: {}, components: { card: { orientation: "horizontal", media: false } } } }), ctx);
    expect(card.map((i) => i.code)).toContain("rule:horizontal-needs-media");
  });

  it("reports unknown recipes, mismatched recipes and non-inheritable globals", () => {
    const codes = validateConfiguration(config({ recipes: { button: "card.feature", input: "input.nope" }, properties: { global: { appearance: "ghost" }, components: {} } }), ctx).map((i) => i.code);
    expect(codes).toEqual(expect.arrayContaining(["recipe-mismatch", "unknown-recipe", "not-inheritable"]));
  });

  it("rejects unknown icons", () => {
    const codes = validateConfiguration(config({ properties: { global: {}, components: { button: { iconStart: "action.nope" } } } }), ctx).map((i) => i.code);
    expect(codes).toContain("invalid-value");
  });

  it("validates saved slot compositions against the component registry", () => {
    const invalid = validateConfiguration(config({
      composition: {
        kind: "component",
        component: "button",
        slots: { badge: [{ kind: "text", text: "New" }] },
      },
    }), ctx);
    expect(invalid.map((issue) => issue.code)).toContain("composition:unknown-slot");

    const valid = validateConfiguration(config({
      composition: {
        kind: "component",
        component: "card",
        slots: {
          title: [{ kind: "text", text: "Review" }],
          actions: [{ kind: "component", component: "button", slots: { label: [{ kind: "text", text: "Open" }] } }],
        },
      },
    }), ctx);
    expect(valid).toEqual([]);

    const invalidProps = validateConfiguration(config({
      composition: {
        kind: "component",
        component: "button",
        props: { appearance: "unregistered-appearance", iconOnly: true },
      },
    }), ctx);
    expect(invalidProps.map((issue) => issue.code)).toContain("composition:invalid-component-props");
  });

  it("validates authored component identity, root composition and public bindings", () => {
    const definition: AuthoredComponentDefinition = {
      schemaVersion: 1,
      id: "profile-card",
      name: "Profile card",
      description: "A reusable profile summary.",
      root: { kind: "component", component: "button", props: { label: "Continue" } },
      properties: [{ id: "label", label: "Label", type: "text", defaultValue: "Continue", binding: { nodePath: [], property: "label" } }],
      slots: [{ id: "label", label: "Label", description: "Button text", accepts: ["text"], min: 0, max: 1, binding: { nodePath: [], slot: "label" } }],
      runtimes: ["react", "custom-element"],
    };
    expect(validateConfiguration(config({ authoredComponents: { "profile-card": definition } }), ctx)).toEqual([]);

    const invalid = validateConfiguration(config({ authoredComponents: {
      "not-profile-card": {
        ...definition,
        properties: [{ ...definition.properties[0]!, binding: { nodePath: [], property: "missing" } }],
        slots: [{ ...definition.slots[0]!, binding: { nodePath: [], slot: "unknown" } }],
      },
    } }), ctx);
    expect(invalid.map(issue => issue.code)).toEqual(expect.arrayContaining([
      "authored-component-id",
      "authored-component-property-type",
      "authored-component-slot-binding",
    ]));
  });

  it("validates breakpoint ids, responsive values and effective component rules", () => {
    const unknown = validateConfiguration(config({
      properties: {
        global: {},
        components: {},
        breakpoints: { madeUp: { components: { button: { size: "huge" } } } },
      },
    }), ctx);
    expect(unknown.map((issue) => issue.code)).toContain("unknown-breakpoint");

    const rule = validateConfiguration(config({
      properties: {
        global: {},
        components: {},
        breakpoints: { md: { components: { card: { orientation: "horizontal", media: false } } } },
      },
    }), ctx);
    expect(rule.map((issue) => issue.code)).toContain("rule:horizontal-needs-media");

    expect(validateConfiguration(config({
      properties: {
        global: {},
        components: {},
        breakpoints: { md: { global: { shape: "shape.pill" }, components: { button: { size: "lg" } } } },
      },
    }), ctx)).toEqual([]);
  });
});

describe("contrast", () => {
  it("computes WCAG ratios", () => {
    expect(contrastRatio("#000000", "#ffffff")).toBeCloseTo(21, 0);
    expect(contrastRatio("#777777", "#ffffff")).toBeCloseTo(4.48, 1);
  });

  it("every theme × mode × approved accent/neutral palette passes the default contrast pairs", () => {
    const failures: string[] = [];
    const accents = ctx.choices.list("palette").map((c) => c.id);
    const neutrals = ctx.choices.list("neutral-palette").map((c) => c.id);
    for (const theme of ctx.themes) {
      for (const mode of COLOR_MODES) {
        for (const accent of [undefined, ...accents]) {
          for (const neutral of [undefined, ...neutrals]) {
            const tokens: Record<string, string> = {};
            if (accent) tokens["accent-palette"] = accent;
            if (neutral) tokens["neutral-palette"] = neutral;
            const result = compileTheme({ themeId: theme.id, mode, density: "comfortable" }, { tokens }, ctx);
            for (const r of checkContrast((p) => result.tokens.get(p)?.value as string | undefined)) {
              if (!r.passes) failures.push(`${theme.id}/${mode}/${accent ?? "-"}/${neutral ?? "-"}: ${r.foreground} on ${r.background} = ${r.ratio?.toFixed(2)}`);
            }
          }
        }
      }
    }
    expect(failures).toEqual([]);
  }, 30_000); // every theme × mode × accent × neutral palette, theme palettes included

  it("pairs every theme gradient with readable foreground tokens", () => {
    const failures: string[] = [];
    for (const theme of ctx.themes) {
      for (const mode of COLOR_MODES) {
        const result = compileTheme({ themeId: theme.id, mode, density: "comfortable" }, undefined, ctx);
        const gradient = result.tokens.get("semantic.gradient.brand")?.value as Array<{ color: string }> | undefined;
        const foregrounds = ["semantic.color.gradient.fg", "semantic.color.gradient.muted"];
        for (const foregroundPath of foregrounds) {
          const foreground = result.tokens.get(foregroundPath)?.value as string | undefined;
          for (const stop of gradient ?? []) {
            const ratio = foreground ? contrastRatio(foreground, stop.color) : undefined;
            if (ratio === undefined || ratio < 4.5) failures.push(`${theme.id}/${mode}: ${foregroundPath} on ${stop.color} = ${ratio ?? "unresolved"}`);
          }
        }
      }
    }
    expect(failures).toEqual([]);
  });
});
