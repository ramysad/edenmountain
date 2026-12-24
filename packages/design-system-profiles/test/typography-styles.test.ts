import { describe, expect, it } from "vitest";
import { compileTheme, createDefaultStudioContext, exportCss } from "@uxms/configuration-compiler";
import { MemoryStorage } from "@uxms/configuration-compiler";
import { resolvedCssValue } from "@uxms/token-resolver";
import { StudioStateStore } from "@uxms/storybook-addon-studio";
import { createEmptyConfiguration, validateConfiguration } from "@uxms/validation-engine";

const ctx = createDefaultStudioContext();
const target = { themeId: "corporate", mode: "light" as const, density: "comfortable" as const };
const css = (config: Parameters<typeof compileTheme>[1], path: string) => resolvedCssValue(compileTheme(target, config, ctx), path);

describe("typography role styles and scale", () => {
  it("emits default role styles for every role", () => {
    const result = compileTheme(target, undefined, ctx);
    expect(result.issues).toEqual([]);
    for (const role of ["display", "heading", "body", "label", "mono"]) {
      expect(resolvedCssValue(result, `semantic.font.role.${role}.letter-spacing`)).toBe("0em");
      expect(resolvedCssValue(result, `semantic.font.role.${role}.text-transform`)).toBe("none");
    }
    // Display and heading leading is tight (1.1–1.2); body stays at the readable 1.5 range.
    expect(resolvedCssValue(result, "semantic.font.role.heading.line-height")).toBe("1.15");
  });

  it("applies approved letter spacing, line height and transform overrides", () => {
    const config = { ...createEmptyConfiguration(), typography: { roles: { label: { letterSpacing: "wider" as const, textTransform: "uppercase" as const, lineHeight: "tight" as const } } } };
    expect(validateConfiguration(config, ctx)).toEqual([]);
    expect(css(config, "semantic.font.role.label.letter-spacing")).toBe("0.08em");
    expect(css(config, "semantic.font.role.label.text-transform")).toBe("uppercase");
    expect(css(config, "semantic.font.role.label.line-height")).toBe("1.15");
  });

  it("renders fluid sizes as clamp() for large steps only and keeps tokens type-safe", () => {
    const config = { ...createEmptyConfiguration(), typography: { fluid: true } };
    const result = compileTheme(target, config, ctx);
    expect(result.issues).toEqual([]);
    expect(resolvedCssValue(result, "semantic.font.size.3xl")).toMatch(/^clamp\([\d.]+rem, -?[\d.]+rem \+ [\d.]+vw, [\d.]+rem\)$/);
    expect(resolvedCssValue(result, "semantic.font.size.md")).toBe("1rem");
    expect(resolvedCssValue(result, "component.card.title-font-size")).toMatch(/^clamp\(/);
    expect(exportCss(config, ctx)).toContain("clamp(");
  });

  it("changes the scale only to approved values", () => {
    expect(css({ ...createEmptyConfiguration(), typography: { scale: { base: 18, ratio: 1.5 } } }, "semantic.font.size.lg")).toBe("1.688rem");
    const issues = validateConfiguration({ ...createEmptyConfiguration(), typography: { scale: { base: 13, ratio: 1.3 }, roles: { body: { letterSpacing: "huge" as never } } } }, ctx);
    expect(issues.map((i) => i.path)).toEqual(expect.arrayContaining(["typography.scale.base", "typography.scale.ratio", "typography.roles.body.letterSpacing"]));
  });

  it("keeps scale and fluid settings when role fonts change in the Studio store", () => {
    const store = new StudioStateStore(ctx, new MemoryStorage());
    store.setTypographyScale("ratio", 1.25);
    store.setTypographyFluid(true);
    store.setTypographyRole("heading", "latin", "manrope");
    store.setTypographyRoleStyle("heading", "textTransform", "capitalize");
    expect(store.state.draft.typography).toEqual({ scale: { ratio: 1.25 }, fluid: true, roles: { heading: { latin: "manrope", textTransform: "capitalize" } } });
    store.setTypographyRole("heading", "latin", undefined);
    store.setTypographyRoleStyle("heading", "textTransform", undefined);
    store.setTypographyScale("ratio", undefined);
    store.setTypographyFluid(undefined);
    expect(store.state.draft.typography).toBeUndefined();
  });
});
