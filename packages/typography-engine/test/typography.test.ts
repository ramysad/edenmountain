import { describe, expect, it } from "vitest";
import { THEMES, flattenTokens } from "@uxms/token-registry";
import { DEFAULT_FONTS, FontPermissionError, FontRegistry, ROLE_LEADING, TEXT_STYLES, createDefaultFontRegistry, detectScript, labelLineBoxPx, modularScale, nearestWeight, roleStack, textStyleRange, typographyTokenSet } from "@uxms/typography-engine";

const fonts = createDefaultFontRegistry();

describe("typography engine", () => {
  it("registers Latin and Arabic fonts with fallbacks ending in a generic family", () => {
    expect(fonts.list("arabic").length).toBeGreaterThan(0);
    expect(fonts.list("latin").length).toBeGreaterThan(0);
    for (const font of fonts.list()) expect(["sans-serif", "serif", "monospace", "system-ui"]).toContain(font.fallback.at(-1));
  });

  it("builds bilingual role stacks without duplicates", () => {
    const latin = fonts.require("system-sans");
    const arabic = fonts.require("system-arabic");
    const stack = roleStack(latin, arabic);
    expect(stack.slice(0, 2)).toEqual([latin.family, arabic.family]);
    expect(new Set(stack).size).toBe(stack.length);
  });

  it("computes a modular scale in rem", () => {
    const scale = modularScale({ base: 16, ratio: 1.25 });
    expect(scale.md).toBe(1);
    expect(scale.lg).toBe(1.25);
    expect(scale.sm).toBe(0.8);
  });

  it("snaps to available weights and detects scripts", () => {
    expect(nearestWeight({ ...fonts.require("system-sans"), weights: [400, 700] }, 650)).toBe(700);
    expect(detectScript("مرحبا بالعالم")).toBe("arabic");
    expect(detectScript("Hello")).toBe("latin");
  });

  it("only admins register fonts, and unsafe URLs are rejected", () => {
    const font = { ...fonts.require("system-sans"), id: "custom" };
    expect(() => fonts.register(font, { id: "d", role: "designer" })).toThrow(FontPermissionError);
    expect(() =>
      fonts.register({ ...font, id: "evil", source: { kind: "self-hosted", files: [{ weight: 400, style: "normal", url: "javascript:alert(1)" }] } }, { id: "a", role: "admin" }),
    ).toThrow(/unsafe/);
  });

  it("emits a token set for every theme", () => {
    for (const theme of THEMES) {
      // A theme may declare brand fonts of its own; the Studio context registers them.
      const registry = theme.fonts?.length ? new FontRegistry([...DEFAULT_FONTS, ...theme.fonts]) : fonts;
      const set = typographyTokenSet(theme.id, theme.typography, registry);
      expect(set.id).toBe(`typography.${theme.id}`);
    }
  });
});

describe("semantic text taxonomy", () => {
  const scale = { base: 16, ratio: 1.25 };

  it("collapses HTML levels into intent-named styles", () => {
    expect(Object.keys(TEXT_STYLES)).toEqual(["display-l", "display-m", "display-s", "heading-xl", "heading-l", "heading-m", "heading-s", "body-l", "body-m", "body-s", "label", "label-small", "mono", "mono-small"]);
    expect(Object.keys(TEXT_STYLES).some((id) => /^h[1-6]$/.test(id))).toBe(false);
  });

  it("makes display, heading and body fluid; label and mono keep a fixed size", () => {
    const display = textStyleRange("display-l", scale)!;
    expect(display.min).toBeCloseTo(display.max * 0.7, 2);
    const heading = textStyleRange("heading-l", scale)!;
    expect(heading.min).toBeCloseTo(heading.max * 0.8, 2);
    // Body never shrinks below 0.875rem (14px), and never above its own size.
    expect(textStyleRange("body-m", scale)!.min).toBe(0.9);
    expect(textStyleRange("body-s", scale)!.min).toBe(0.8);
    expect(textStyleRange("label", scale)).toBeUndefined();
    expect(textStyleRange("mono", scale)).toBeUndefined();
  });

  it("gives labels a fixed 140% line box on the 4px grid", () => {
    expect(labelLineBoxPx(0.875)).toBe(20); // 14px label
    expect(labelLineBoxPx(0.75)).toBe(20); // 12px * 1.4 = 16.8 → 20
    expect(labelLineBoxPx(1)).toBe(24);
  });

  it("keeps display and heading leading tight and body leading accessible", () => {
    expect(ROLE_LEADING.display).toEqual(["tight"]);
    expect(ROLE_LEADING.heading).toEqual(["tight"]);
    expect(ROLE_LEADING.body).toEqual(["normal"]);
    const theme = THEMES[0]!;
    const loose = typographyTokenSet(theme.id, { ...theme.typography, roles: { ...theme.typography.roles, heading: { ...theme.typography.roles.heading, lineHeight: "relaxed" } } }, fonts);
    const tokens = new Map(flattenTokens(loose).map((token) => [token.path, token.value]));
    expect(tokens.get("semantic.font.role.heading.line-height")).toBe("{semantic.font.line-height.tight}");
  });

  it("emits text style tokens and the tabular numerals token", () => {
    const theme = THEMES[0]!;
    const tokens = new Map(flattenTokens(typographyTokenSet(theme.id, theme.typography, fonts)).map((token) => [token.path, token]));
    expect(tokens.get("semantic.font.numeric.tabular")?.value).toBe("tabular-nums");
    expect(tokens.get("semantic.text.display-l.size")?.type).toBe("fluidDimension");
    expect(tokens.get("semantic.text.label.line-height")?.value).toEqual({ value: labelLineBoxPx(modularScale(theme.typography.scale).sm), unit: "px" });
    for (const id of Object.keys(TEXT_STYLES)) for (const part of ["size", "line-height", "weight", "family", "letter-spacing"]) expect(tokens.has(`semantic.text.${id}.${part}`), `${id}.${part}`).toBe(true);
  });
});
