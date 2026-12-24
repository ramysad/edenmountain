import { describe, expect, it } from "vitest";
import { checkRules } from "@uxms/component-registry";
import { compileTheme, createDefaultStudioContext } from "@uxms/configuration-compiler";
import { mapNativeComponentProps } from "@uxms/design-system-profiles";

const ctx = createDefaultStudioContext();
const rules = (component: string, values: Record<string, unknown>) =>
  checkRules(ctx.components.require(component), { ...ctx.components.defaults(component), ...values } as never).map((v) => v.rule);

describe("motion and state registration", () => {
  it("registers the five motion presets plus none", () => {
    expect(ctx.choices.list("motion").map((c) => c.id)).toEqual(["motion.none", "motion.fade", "motion.slide", "motion.scale", "motion.flip", "motion.expand"]);
  });

  it("resolves every motion preset's timing tokens in every theme", () => {
    for (const theme of ctx.themes) {
      const result = compileTheme({ themeId: theme.id, mode: "light", density: "comfortable" }, undefined, ctx);
      expect(result.issues).toEqual([]);
      for (const choice of ctx.choices.list("motion")) for (const path of Object.values(choice.tokens)) expect(result.tokens.get(path)?.value, path).toBeDefined();
    }
  });

  it("declares the new states on the components that support them", () => {
    expect(ctx.components.require("button").states).toContain("selected");
    expect(ctx.components.require("card").states).toEqual(expect.arrayContaining(["selected", "expanded", "dragging"]));
  });

  it("flags unsupported state combinations", () => {
    expect(rules("button", { selected: true })).toContain("selected-needs-toggle");
    expect(rules("button", { selected: true, toggle: true })).not.toContain("selected-needs-toggle");
    expect(rules("card", { interactive: true, expandable: true })).toContain("expandable-link");
    expect(rules("card", { dragging: true, selected: true })).toContain("dragging-selected");
  });

  it("does not forward Studio-only states to native source components", () => {
    const mapped = mapNativeComponentProps("solid", "button", { toggle: true, selected: true, motion: "motion.fade" });
    expect({ ...mapped.attributes, ...mapped.properties }).toEqual({});
  });
});
