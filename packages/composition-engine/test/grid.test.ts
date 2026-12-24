import { describe, expect, it } from "vitest";
import { compileTheme, createDefaultStudioContext } from "@uxms/configuration-compiler";
import { compileMacroGridCss, compileMicroGrid, governStyle, gridTrackCount, layoutMediaQueries, layoutPlacement } from "@uxms/composition-engine";
import { resolvedCssValue } from "@uxms/token-resolver";

const result = compileTheme({ themeId: "corporate", mode: "light", density: "comfortable" }, undefined, createDefaultStudioContext());
const css = (path: string) => resolvedCssValue(result, path);

describe("Unified Grid", () => {
  it("resolves margins and gutters through the spacing and Inline gap tokens", () => {
    expect(["desktop", "tablet", "mobile"].map(viewport => [css(`semantic.layout.columns.${viewport}`), css(`semantic.layout.margin.${viewport}`), css(`semantic.layout.gutter.${viewport}`)])).toEqual([
      ["12", "40px", "24px"],
      ["8", "32px", "24px"],
      ["4", "16px", "16px"],
    ]);
    expect(css("semantic.layout.max-width")).toBe("1440px");
  });

  it("snaps size tokens to per-viewport spans, stacks half and medium on mobile and vetoes full-bleed data", () => {
    expect(layoutPlacement("size-half").spans).toEqual({ desktop: 6, tablet: 4, mobile: 4 });
    expect(layoutPlacement("size-medium").spans).toEqual({ desktop: 4, tablet: 4, mobile: 4 });
    expect(layoutPlacement("size-small").spans).toEqual({ desktop: 3, tablet: 4, mobile: 2 });
    expect(layoutPlacement("full-bleed")).toMatchObject({ bleed: true, attributes: { "data-layout-size": "full-bleed" } });
    expect(() => layoutPlacement("size-full-bleed", { content: "table" })).toThrow(/vetoed on table/);
    expect(() => layoutPlacement("size-400px")).toThrow(/Unknown layout size/);
  });

  it("compiles mobile-first media queries from the breakpoint tokens with token-only declarations", () => {
    expect(layoutMediaQueries(result)).toEqual({ desktop: "(min-width: 1024px)", tablet: "(min-width: 768px)", mobile: undefined });
    const sheet = compileMacroGridCss(result, ".page");
    expect(sheet).toContain("grid-template-columns: repeat(var(--_layout-columns), minmax(0, 1fr));");
    expect(sheet).toContain("--_layout-columns: var(--uxms-semantic-layout-columns-mobile);");
    expect(sheet).toMatch(/@media \(min-width: 1024px\) \{[\s\S]*\.page > \[data-layout-size="half"\] \{\s*grid-column: span var\(--uxms-semantic-layout-span-half-desktop\);/);
    expect(sheet).toContain("margin-inline: calc(-1 * var(--_layout-margin));");
    // No raw lengths other than the breakpoint conditions.
    expect(sheet.replace(/@media \([^)]*\)/g, "")).not.toMatch(/\d(?:px|rem)/);
  });

  it("builds data micro grids from fluid tracks and collapses more than two columns on mobile", () => {
    const ledger = compileMicroGrid({ content: "ledger", columns: 3 }, result, ".ledger");
    expect(ledger.style).toEqual({
      display: "grid",
      "grid-template-columns": "repeat(3, minmax(0, 1fr))",
      "column-gap": "var(--uxms-semantic-gap-inline-md)",
      "row-gap": "var(--uxms-semantic-gap-stack-md)",
    });
    expect(ledger.css).toContain("@media (max-width: 767.98px) {\n  .ledger {\n    grid-template-columns: minmax(0, 1fr);");
    const form = compileMicroGrid({ content: "form", columns: ["minmax(0, 2fr)", "1fr"], columnGap: "tight", rowGap: "label" }, result, ".form");
    expect(form).toMatchObject({ collapses: false, style: { "column-gap": "var(--uxms-semantic-gap-inline-sm)", "row-gap": "var(--uxms-semantic-gap-stack-sm)" } });
    expect(form.css).not.toContain("@media");
    expect(() => compileMicroGrid({ content: "form", columns: ["120px", "1fr"] }, result, ".x")).toThrow(/not fluid/);
  });

  it("rejects fixed widths, fixed tracks and flexbox data in generated styles", () => {
    for (const declarations of [{ width: "320px" }, { maxWidth: 1440 }, { inlineSize: "calc(100% - 24px)" }, { minWidth: "20rem" }, { gridTemplateColumns: "200px 1fr" }]) {
      expect(() => governStyle(declarations, result), JSON.stringify(declarations)).toThrow(/Fixed|fixed lengths/);
    }
    expect(governStyle({ width: "100%", maxWidth: "var(--uxms-semantic-layout-max-width)", minWidth: 0 }, result).style).toEqual({ width: "100%", "max-width": "var(--uxms-semantic-layout-max-width)", "min-width": "0" });
    expect(() => governStyle({ display: "flex", flexWrap: "wrap" }, result, { content: "ledger" })).toThrow(/must use a CSS grid/);
    expect(() => governStyle({ display: "grid", gridTemplateColumns: "repeat(3, 1fr)" }, result, { content: "table" })).toThrow(/mobile collapse/);
    expect(governStyle({ display: "grid", gridTemplateColumns: "minmax(0, 1fr) 1fr" }, result, { content: "form" }).style["grid-template-columns"]).toBe("minmax(0, 1fr) 1fr");
    expect(governStyle({ display: "flex", gap: 8 }, result).style.display).toBe("flex");
  });

  it("counts top-level grid tracks", () => {
    expect(gridTrackCount("repeat(3, minmax(0, 1fr))")).toBe(3);
    expect(gridTrackCount("[label] 1fr [value] minmax(0, 2fr)")).toBe(2);
    expect(gridTrackCount("repeat(auto-fit, minmax(0, 1fr))")).toBeUndefined();
  });
});
