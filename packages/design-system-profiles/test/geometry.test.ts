import { describe, expect, it } from "vitest";
import { checkRules } from "@uxms/component-registry";
import { compileInstanceStyle, compileTheme, createDefaultStudioContext, effectiveProperties } from "@uxms/configuration-compiler";
import { compileNativeShowcasePatch } from "@uxms/design-system-profiles";
import { validateTokenDocument } from "@uxms/token-registry";
import { createEmptyConfiguration } from "@uxms/validation-engine";

const ctx = createDefaultStudioContext();
const target = { themeId: "corporate", mode: "light" as const, density: "comfortable" as const };
const GEOMETRY = ["shape.circle", "shape.ellipse", "shape.cut-corner", "shape.notched", "shape.polygon", "shape.asymmetric", "shape.organic"];

describe("shape geometry", () => {
  it("registers every geometry shape with radius, corners, clip and focus-offset roles", () => {
    for (const id of GEOMETRY) {
      const choice = ctx.choices.get(id);
      expect(choice, id).toBeDefined();
      expect(Object.keys(choice!.tokens).sort()).toEqual(["clip", "corners", "focusOffset", "radius"]);
    }
    for (const choice of ctx.choices.list("shape")) expect(Object.keys(choice.tokens)).toContain("clip");
  });

  it("compiles every shape through both global shape slots without resolution issues", () => {
    for (const choice of ctx.choices.list("shape")) {
      const result = compileTheme(target, { tokens: { "control-shape": choice.id, "surface-shape": choice.id } }, ctx);
      expect(result.issues, choice.id).toEqual([]);
    }
  });

  it("propagates clipped geometry and an inset focus ring to every control", () => {
    const result = compileTheme(target, { tokens: { "control-shape": "shape.cut-corner" } }, ctx);
    for (const component of ["button", "input"]) {
      expect(result.tokens.get(`component.${component}.clip`)?.value).toMatch(/^polygon\(/);
      expect(result.tokens.get(`component.${component}.focus-offset`)?.value).toEqual({ value: -4, unit: "px" });
    }
    expect(result.tokens.get("component.card.clip")?.value).toBe("none");
  });

  it("keeps radius edits flowing into corner tokens", () => {
    const result = compileTheme(target, { tokens: { "surface-shape": "shape.pill" } }, ctx);
    expect(result.tokens.get("component.card.corners")?.aliasChain).toContain("radius.pill");
  });

  it("writes every geometry role inline for an instance shape", () => {
    const card = ctx.components.require("card");
    const style = compileInstanceStyle(card, effectiveProperties(card, "corporate", undefined, { shape: "shape.organic" }, ctx), ctx);
    expect(style).toMatchObject({
      "--uxms-component-card-corners": "var(--uxms-geometry-corners-organic)",
      "--uxms-component-card-clip": "var(--uxms-geometry-clip-none)",
      "--uxms-component-card-focus-offset": "var(--uxms-semantic-focus-offset)",
    });
  });

  it("rejects malformed geometry tokens", () => {
    const issues = validateTokenDocument({
      corners: { $type: "cornerRadius", bad: { $value: "red" } },
      clip: { $type: "clipPath", bad: { $value: "url(#x)" } },
    });
    expect(issues.map((i) => i.path)).toEqual(["corners.bad", "clip.bad"]);
  });

  it("flags unsupported geometry combinations", () => {
    const rule = (component: string, values: Record<string, unknown>) =>
      checkRules(ctx.components.require(component), { ...ctx.components.defaults(component), ...values } as never).map((v) => v.rule);
    expect(rule("button", { shape: "shape.circle" })).toContain("circle-needs-icon-only");
    expect(rule("button", { shape: "shape.circle", iconOnly: true, iconStart: "action.search", ariaLabel: "Search" })).not.toContain("circle-needs-icon-only");
    expect(rule("input", { shape: "shape.circle" })).toContain("circle-input");
    expect(rule("card", { shape: "shape.notched", elevation: "elevation.high" })).toContain("clipped-shape-elevation");
    expect(rule("card", { shape: "shape.organic", elevation: "elevation.high" })).not.toContain("clipped-shape-elevation");
  });

  it("approximates geometry with a radius in native systems and reports it", () => {
    const configuration = { ...createEmptyConfiguration(), tokens: { "control-shape": "shape.cut-corner" } };
    const patch = compileNativeShowcasePatch("solid", { ...target, dir: "ltr", component: "button" }, configuration);
    expect(patch.overrides["--radius-md"]).toBe("0px");
    expect(patch.unsupported.join(" ")).toMatch(/Cut corner geometry/);
  });
});
