import { describe, expect, it } from "vitest";
import { compileScopedCss, compileTheme, createDefaultStudioContext, exportCss } from "@uxms/configuration-compiler";
import { resolvedCssValue } from "@uxms/token-resolver";
import { checkContrast, contrastRatio, createEmptyConfiguration } from "@uxms/validation-engine";

const ctx = createDefaultStudioContext();

describe("high-contrast mode", () => {
  it("passes every token pair and strengthens secondary text and input borders in every theme and mode", () => {
    for (const theme of ctx.themes) {
      for (const mode of ["light", "dark"] as const) {
        const standard = compileTheme({ themeId: theme.id, mode, density: "comfortable" }, undefined, ctx);
        const more = compileTheme({ themeId: theme.id, mode, density: "comfortable", contrast: "more" }, undefined, ctx);
        expect(more.issues, `${theme.id}/${mode}`).toEqual([]);
        const failing = checkContrast((p) => resolvedCssValue(more, p)).filter((c) => !c.passes);
        expect(failing.map((c) => c.usage), `${theme.id}/${mode}`).toEqual([]);
        const ratio = (r: typeof more, fg: string, bg: string) => contrastRatio(resolvedCssValue(r, fg)!, resolvedCssValue(r, bg)!)!;
        for (const [fg, bg] of [["semantic.color.text.secondary", "semantic.color.surface.raised"], ["semantic.color.border.input", "semantic.color.surface.raised"]]) {
          expect(ratio(more, fg!, bg!), `${theme.id}/${mode} ${fg}`).toBeGreaterThan(ratio(standard, fg!, bg!));
        }
        expect(resolvedCssValue(more, "semantic.focus.width")).toBe("4px");
      }
    }
  });

  it("exports opt-in and prefers-contrast blocks per theme and mode", () => {
    const css = exportCss(createEmptyConfiguration(), ctx);
    expect(css).toContain('[data-uxms-theme="luxury"][data-uxms-mode="light"][data-uxms-contrast="more"] {');
    expect(css).toContain('@media (prefers-contrast: more) {\n[data-uxms-theme="corporate"][data-uxms-mode="dark"]:not([data-uxms-contrast="standard"]) {');
  });

  it("scopes runtime CSS for each preference", () => {
    const target = { themeId: "corporate", mode: "light" as const, density: "comfortable" as const };
    const system = compileScopedCss(target, undefined, ctx, ".scope", "system", "system");
    expect(system).toMatch(/@media \(prefers-contrast: more\) \{\n\.scope \{[^}]*--uxms-semantic-color-text-secondary/);
    expect(compileScopedCss(target, undefined, ctx, ".scope", "system", "standard")).not.toContain("prefers-contrast");
    expect(compileScopedCss(target, undefined, ctx, ".scope", "system", "more")).toContain("--uxms-semantic-focus-width: var(--uxms-border-width-thick)");
  });
});
