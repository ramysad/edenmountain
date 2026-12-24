import { describe, expect, it } from "vitest";
import { createDefaultComponentRegistry } from "@uxms/component-registry";
import { compileTheme, createDefaultStudioContext } from "@uxms/configuration-compiler";
import { createEmptyConfiguration } from "@uxms/validation-engine";
import {
  colorHue,
  concentricRadius,
  concentricRadiusToken,
  governStyle,
  governComponentStyle,
  normalizeIntentProps,
  numericVariantFor,
  snapColor,
  snapDuration,
  snapFontSize,
  snapLayer,
  snapShadow,
  snapSpacing,
  validateComposition,
} from "@uxms/composition-engine";
import { createDefaultPropertyRegistry } from "@uxms/property-registry";
import { resolvedCssValue } from "@uxms/token-resolver";
import { PADDING_AXES, PADDING_PATTERNS } from "@uxms/token-registry";

const ctx = createDefaultStudioContext();
const result = compileTheme({ themeId: "corporate", mode: "light", density: "comfortable" }, undefined, ctx);

describe("token snapping", () => {
  it("derives structural padding from the primitive grid, with squish ratios and adjacent icon offsets", () => {
    for (const name of Object.keys(PADDING_PATTERNS)) {
      const values = PADDING_AXES.map(axis => Number.parseFloat(resolvedCssValue(result, `semantic.padding.${name}.${axis}`)!));
      expect(values.every(Number.isFinite)).toBe(true);
      const [block, start, end] = values as [number, number, number];
      if (name.startsWith("inset-")) expect(values).toEqual([block, block, block]);
      else if (name.startsWith("stretch-")) expect(block).toBeGreaterThan(start);
      else if (!name.includes("-icon-")) {
        expect(Math.max(start, end) / block).toBeGreaterThanOrEqual(1.5);
        expect(Math.max(start, end) / block).toBeLessThanOrEqual(2);
      }
    }
    expect(resolvedCssValue(result, "semantic.padding.squish-icon-leading.inline-start")).toBe("12px");
    expect(resolvedCssValue(result, "semantic.padding.squish-icon-leading.inline-end")).toBe("16px");
    expect(resolvedCssValue(result, "semantic.padding.squish-icon-trailing.inline-end")).toBe("12px");
  });
  it("snaps raw colours to the nearest semantic colour", () => {
    const danger = resolvedCssValue(result, "semantic.color.danger.bg")!;
    const snap = snapColor(danger, result)!;
    expect(snap.token.startsWith("semantic.color.")).toBe(true);
    expect(resolvedCssValue(result, snap.token)).toBe(danger);
    expect(snap.css).toMatch(/^var\(--uxms-semantic-color-/);
    expect(snapColor("not-a-colour", result)).toBeUndefined();
  });

  it("snaps lengths, layers, durations, type sizes and shadows to their governed scales", () => {
    // The full semantic scale includes the 96px Space 24 endpoint.
    expect(snapSpacing(13, result)?.token).toBe("semantic.spacing.xs"); // 12px
    expect(snapSpacing(30, result)?.token).toBe("semantic.spacing.lg"); // 32px
    expect(snapSpacing(95, result)?.token).toBe("semantic.spacing.4xl");
    expect(snapLayer(9999, result)?.token).toBe("semantic.layer.toasts");
    expect(snapLayer(150, result)?.value).toBeGreaterThanOrEqual(100);
    expect(snapDuration(170, result)?.token).toBe("semantic.motion.duration.fast");
    expect(snapDuration(450, result)?.token).toBe("semantic.motion.duration.slow");
    expect(snapFontSize(13, result)?.token).toMatch(/^semantic\.text\.[a-z0-9-]+\.size$/);
    expect(snapShadow("0 18px 40px rgba(0,0,0,.2)", result)?.token).toBe("semantic.elevation.level-5");
  });

  it("intercepts a generated style object and reports each snap", () => {
    const { style, snaps } = governStyle({ padding: "15px 9px", zIndex: 1300, transitionDuration: "250ms", color: "#e4575c", display: "flex", margin: "var(--x)" }, result);
    expect(style["padding-block"]).toBe("var(--uxms-semantic-padding-stretch-sm-block)");
    expect(style["padding-inline-start"]).toBe("var(--uxms-semantic-padding-stretch-sm-inline-start)");
    expect(style["padding"]).toBeUndefined();
    expect(style["z-index"]).toMatch(/^var\(--uxms-semantic-layer-/);
    expect(style["transition-duration"]).toMatch(/^var\(--uxms-semantic-motion-duration-/);
    expect(style["color"]).toMatch(/^var\(--uxms-semantic-color-/);
    expect(style["display"]).toBe("flex"); // undeclared properties pass through
    expect(style["margin"]).toBe("var(--x)"); // already governed
    expect(snaps.map((snap) => snap.property).sort()).toEqual(["color", "padding", "transition-duration", "z-index"]);
  });

  it("maps generated gaps to the direction-specific semantic inline and stack scales", () => {
    expect(governStyle({ gap: 14 }, result)).toEqual({
      style: {
        "row-gap": "var(--uxms-semantic-gap-stack-md)",
        "column-gap": "var(--uxms-semantic-gap-inline-md)",
      },
      snaps: [{
        property: "gap",
        from: "14",
        to: "var(--uxms-semantic-gap-stack-md) var(--uxms-semantic-gap-inline-md)",
        token: "semantic.gap.stack.md semantic.gap.inline.md",
      }],
    });
    expect(governStyle({ rowGap: "var(--uxms-semantic-gap-stack-sm)", columnGap: "4px" }, result).style).toEqual({
      "row-gap": "var(--uxms-semantic-gap-stack-sm)",
      "column-gap": "var(--uxms-semantic-gap-inline-xs)",
    });
    expect(governStyle({ display: "flex", flexDirection: "column", gap: 14 }, result).style).toEqual({
      display: "flex",
      "flex-direction": "column",
      "row-gap": "var(--uxms-semantic-gap-inline-md)",
      "column-gap": "var(--uxms-semantic-gap-stack-md)",
    });
    expect(governStyle({ display: "flex", flexDirection: "row", rowGap: 14, columnGap: 14 }, result).style).toEqual({
      display: "flex",
      "flex-direction": "row",
      "row-gap": "var(--uxms-semantic-gap-stack-md)",
      "column-gap": "var(--uxms-semantic-gap-inline-md)",
    });
  });

  it("downgrades gaps until each axis is strictly smaller than its container padding", () => {
    expect(governStyle({ gap: 16 }, result, { container: { padding: 8 } }).style).toEqual({
      "row-gap": "var(--uxms-semantic-gap-stack-xs)",
      "column-gap": "var(--uxms-semantic-gap-inline-xs)",
    });
    expect(governStyle({ gap: 8 }, result, { container: { padding: "8px 12px" } }).style).toEqual({
      "row-gap": "var(--uxms-semantic-gap-stack-xs)",
      "column-gap": "var(--uxms-semantic-gap-inline-sm)",
    });
    expect(() => governStyle({ gap: 4 }, result, { container: { padding: 4 } })).toThrow(/No semantic .* gap is smaller than the parent 4px padding/);
    for (const gap of ["normal", "-2px", "10%", "calc(1rem + 2px)", "var(--unknown)", "1px 2px 3px"]) {
      expect(() => governStyle({ gap }, result), gap).toThrow(/gap/i);
    }
  });

  it("selects optical padding from actual icon slots and props, not a raw padding suggestion", () => {
    const text = governComponentStyle({ kind: "component", component: "button", props: { label: "Save" } }, { padding: "13px 15px" }, result);
    expect(text.style["padding-block"]).toContain("squish-md-block");
    const leading = governComponentStyle({ kind: "component", component: "button", slots: { iconStart: [{ kind: "icon", alias: "action.add" }] } }, { padding: "13px 15px" }, result);
    expect(leading.style["padding-inline-start"]).toContain("squish-icon-leading-inline-start");
    expect(leading.snaps[0]?.token).toBe("semantic.padding.squish-icon-leading");
    const trailing = governComponentStyle({ kind: "component", component: "button", props: { iconEnd: "action.arrow-forward", size: "lg" } }, {}, result, "rtl");
    expect(trailing.style["padding-inline-end"]).toContain("squish-icon-trailing-lg-inline-end");
    const both = governComponentStyle({ kind: "component", component: "button", props: { iconStart: "action.add", iconEnd: "action.arrow-forward" } }, {}, result);
    expect(both.style["padding-block"]).toContain("squish-icon-both-block");
  });

  it("governs mixed longhands atomically, is idempotent and rejects unresolvable padding", () => {
    const governed = governStyle({ padding: "8px 16px", paddingInlineStart: 11 }, result);
    expect(Object.keys(governed.style).sort()).toEqual(["padding-block", "padding-inline-end", "padding-inline-start"]);
    expect(governStyle(governed.style, result)).toEqual({ style: governed.style, snaps: [] });
    const optical = governComponentStyle({ kind: "component", component: "button", props: { iconStart: "action.add" } }, {}, result);
    expect(governStyle(optical.style, result)).toEqual({ style: optical.style, snaps: [] });
    expect(governStyle({ padding: 0 }, result).style["padding-block"]).toContain("inset-none-block");
    expect(governStyle({ padding: "12px" }, result).style["padding-block"]).toContain("inset-sm-block");
    expect(governStyle({ padding: 16 }, result).style["padding-block"]).toContain("inset-md-block");
    for (const padding of ["-4px", "10%", "calc(1rem + 2px)", "var(--unknown)", "inherit", "8px 16px 4px 12px 20px"]) {
      expect(() => governStyle({ padding }, result), padding).toThrow(/padding|Padding/);
    }
  });

  it.each([
    ["card", {}, "inset-md"], ["dialog", {}, "inset-lg"], ["empty-state", { size: "sm" }, "inset-sm"],
    ["list", {}, "stretch-sm"], ["menu", {}, "stretch-md"], ["table", {}, "stretch-md"], ["table", { tableDensity: "compact" }, "stretch-sm"], ["simple-table", { dense: true }, "stretch-sm"],
  ] as const)("maps %s payloads to their component's structural default", (component, props, pattern) => {
    expect(governComponentStyle({ kind: "component", component, props }, {}, result).style["padding-block"]).toBe(`var(--uxms-semantic-padding-${pattern}-block)`);
  });
});

describe("intent, numerals and geometry", () => {
  it("maps an explicit intent to the component tone and never bleeds an unknown intent", () => {
    expect(normalizeIntentProps({ label: "Pay", intent: "primary" })).toEqual({ label: "Pay", tone: "tone.accent" });
    expect(normalizeIntentProps({ label: "Delete", intent: "danger" })).toEqual({ label: "Delete", tone: "tone.danger" });
    expect(normalizeIntentProps({ label: "X", intent: "sparkly" })).toEqual({ label: "X" });
    const props = { label: "Keep" };
    expect(normalizeIntentProps(props)).toBe(props);
  });

  it("gives financial and data intents tabular numerals", () => {
    expect(numericVariantFor("transaction-history")).toBe("tabular-nums");
    expect(numericVariantFor("pricing")).toBe("tabular-nums");
    expect(numericVariantFor("hero")).toBeUndefined();
  });

  it("derives concentric radii and reports nested elements that break them", () => {
    expect(concentricRadius(16, 8)).toBe(8);
    expect(concentricRadius(4, 8)).toBe(0);
    expect(Math.round(colorHue("#e4575c")!)).toBeGreaterThan(0);
    const registry = createDefaultComponentRegistry(createDefaultPropertyRegistry());
    const card = (childRadius: number | "pill" | "circle", parentRadius: number | "pill" = 16) => ({
      kind: "component" as const, component: "card", props: { r: parentRadius, p: 8 },
      slots: { title: [{ kind: "text" as const, text: "T" }], actions: [{ kind: "component" as const, component: "button", props: { label: "A", r: childRadius } }] },
    });
    const options = { radiusOf: (node: { props?: Record<string, unknown> }) => node.props?.["r"] as number | "pill" | "circle" | undefined, paddingOf: (node: { props?: Record<string, unknown> }) => node.props?.["p"] as number | undefined };
    expect(validateComposition(card(8), registry, options).filter((issue) => issue.code === "concentric-radius")).toEqual([]);
    const issues = validateComposition(card(16), registry, options).filter((issue) => issue.code === "concentric-radius");
    expect(issues).toHaveLength(1);
    expect(issues[0]!.message).toMatch(/16px − 8px padding = 8px/);
    expect(validateComposition(card("pill"), registry, options).filter((issue) => issue.code === "concentric-radius")).toEqual([]);
    expect(validateComposition(card(16, "pill"), registry, options).filter((issue) => issue.code === "concentric-radius")).toEqual([]);
  });
});

describe("corner radius governance", () => {
  const radius = (name: string, compiled = result) => resolvedCssValue(compiled, `semantic.radius.${name}`);
  const button = { kind: "component" as const, component: "button", props: { label: "Save" } };
  const container = { radius: 16, padding: 12 };

  it("publishes the semantic scale from the base radius with fixed Sharp, Pill and Circle endpoints", () => {
    expect(["sharp", "xs", "sm", "md", "lg", "xl", "2xl", "pill", "circle"].map(name => radius(name))).toEqual(["0px", "2px", "4px", "8px", "12px", "16px", "24px", "9999px", "50%"]);
    const larger = compileTheme({ themeId: "corporate", mode: "light", density: "comfortable" }, { ...createEmptyConfiguration(), foundations: { grid: { "radius-base": 6 } } }, ctx);
    expect(["sharp", "xs", "xl", "2xl", "pill", "circle"].map(name => radius(name, larger))).toEqual(["0px", "3px", "24px", "36px", "9999px", "50%"]);
  });

  it("snaps raw radii to the scale, keeps role tokens and rejects values outside it", () => {
    const governed = governStyle({ borderRadius: "7px 3px 999px 50%", borderTopLeftRadius: 13 }, result);
    expect(governed.style["border-radius"]).toBe("var(--uxms-semantic-radius-md) var(--uxms-semantic-radius-xs) var(--uxms-semantic-radius-pill) var(--uxms-semantic-radius-circle)");
    expect(governed.style["border-top-left-radius"]).toBe("var(--uxms-semantic-radius-lg)");
    expect(governed.snaps.map(snap => snap.property)).toEqual(["border-radius", "border-top-left-radius"]);
    expect(governStyle(governed.style, result)).toEqual({ style: governed.style, snaps: [] });
    expect(governStyle({ borderRadius: "var(--uxms-semantic-radius-control)" }, result).snaps).toEqual([]);
    for (const value of ["10%", "4px / 8px", "inherit", "var(--unknown)", "-2px"]) expect(() => governStyle({ borderRadius: value }, result), value).toThrow(/radius/i);
  });

  it("rewrites a nested element to outer radius minus padding before rendering", () => {
    const nested = governComponentStyle(button, { borderRadius: "16px" }, result, "ltr", container);
    expect(nested.style["border-radius"]).toBe("var(--uxms-semantic-radius-sm)");
    expect(nested.snaps).toEqual([{ property: "border-radius", from: "16px", to: "var(--uxms-semantic-radius-sm)", token: "semantic.radius.sm" }]);
    expect(governComponentStyle(button, {}, result, "ltr", container).style["border-radius"]).toBe("var(--uxms-semantic-radius-sm)");
    expect(concentricRadiusToken({ radius: 8, padding: 12 }, result)?.token).toBe("semantic.radius.sharp");
    expect(concentricRadiusToken({ radius: "var(--uxms-semantic-radius-xl)", padding: "var(--uxms-semantic-padding-inset-sm-block)" }, result)?.token).toBe("semantic.radius.sm");
    const larger = compileTheme({ themeId: "corporate", mode: "light", density: "comfortable" }, { ...createEmptyConfiguration(), foundations: { grid: { "radius-base": 6 } } }, ctx);
    expect(concentricRadiusToken({ radius: "var(--uxms-semantic-radius-xl)", padding: 12 }, larger)?.token).toBe("semantic.radius.md");
  });

  it("never applies the concentric law to pill or circle geometry and reserves them for their components", () => {
    expect(governComponentStyle({ kind: "component", component: "badge" }, { borderRadius: 9999 }, result, "ltr", container).style["border-radius"]).toBe("var(--uxms-semantic-radius-pill)");
    expect(governComponentStyle({ kind: "component", component: "avatar" }, { borderRadius: "50%" }, result, "ltr", container).style["border-radius"]).toBe("var(--uxms-semantic-radius-circle)");
    expect(governComponentStyle({ kind: "component", component: "avatar" }, {}, result, "ltr", container).style["border-radius"]).toBeUndefined();
    expect(governComponentStyle({ ...button, props: { shape: "shape.pill" } }, {}, result, "ltr", container).style["border-radius"]).toBeUndefined();
    expect(governComponentStyle({ kind: "component", component: "button", props: { iconStart: "action.add", iconOnly: true } }, { borderRadius: "50%" }, result).style["border-radius"]).toBe("var(--uxms-semantic-radius-circle)");
    expect(governComponentStyle(button, { borderRadius: "50%" }, result).style["border-radius"]).toBe("var(--uxms-semantic-radius-pill)");
    expect(governComponentStyle({ kind: "component", component: "card" }, { borderRadius: 9999 }, result).style["border-radius"]).toBe("var(--uxms-semantic-radius-2xl)");
    expect(governComponentStyle(button, { borderRadius: 16 }, result, "ltr", { radius: 9999, padding: 12 }).style["border-radius"]).toBe("var(--uxms-semantic-radius-xl)");
  });
});
