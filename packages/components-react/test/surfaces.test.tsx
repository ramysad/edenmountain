// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render } from "@testing-library/react";
import { Card } from "@uxms/components-react";
import { compileTheme, createDefaultStudioContext } from "@uxms/configuration-compiler";

afterEach(cleanup);
const ctx = createDefaultStudioContext();

describe("surfaces, glow and media aspect", () => {
  it("keeps default Card fills and overlays, enabling gradient layers only when selected", () => {
    const { container, rerender } = render(<Card title="Default" />);
    const card = container.querySelector("article")!;
    expect(card.hasAttribute("data-gradient-fill")).toBe(false);
    expect(card.hasAttribute("data-gradient-overlay")).toBe(false);
    rerender(<Card title="Gradient" contentPlacement="overlay" gradientFill="gradient.dusk" gradientOverlay="gradient.mist" />);
    expect(card.getAttribute("data-gradient-fill")).toBe("true");
    expect(card.getAttribute("data-gradient-overlay")).toBe("true");
    expect(card.getAttribute("style")).toContain("--uxms-component-card-fill-gradient");
    expect(card.getAttribute("style")).toContain("--uxms-component-card-overlay-gradient");
    expect(container.querySelector(".uxms-card__media")?.getAttribute("data-overlay")).toBe("gradient");
    rerender(<Card title="Reset" gradientFill="inherit" gradientOverlay="inherit" />);
    expect(card.hasAttribute("data-gradient-fill")).toBe(false);
    expect(card.hasAttribute("data-gradient-overlay")).toBe(false);
  });
  it("resolves the accent glow in every theme and follows the accent palette", () => {
    for (const theme of ctx.themes) {
      const result = compileTheme({ themeId: theme.id, mode: "dark", density: "comfortable" }, { tokens: { "surface-elevation": "elevation.glow" } }, ctx);
      expect(result.issues).toEqual([]);
      expect(result.tokens.get("semantic.shadow.raised")?.aliasChain).toContain("semantic.shadow.glow");
    }
    const violet = compileTheme({ themeId: "corporate", mode: "light", density: "comfortable" }, { tokens: { "accent-palette": "palette.violet" } }, ctx);
    expect(JSON.stringify(violet.tokens.get("semantic.shadow.glow")?.value)).toContain(String(violet.tokens.get("color.violet.400")?.value));
  });

  it("renders patterned surfaces, glow elevation and approved media aspect ratios", () => {
    const { container } = render(<Card title="T" surface="surface.patterned" elevation="elevation.glow" media mediaAspect="4:3" />);
    const card = container.querySelector("article")!;
    expect(card.dataset["surface"]).toBe("surface.patterned");
    expect(card.getAttribute("style")).toContain("--uxms-component-card-shadow: var(--uxms-semantic-shadow-glow)");
    expect(container.querySelector(".uxms-card__media")?.getAttribute("data-aspect")).toBe("4:3");
  });
});
