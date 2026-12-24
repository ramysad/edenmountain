import { describe, expect, it } from "vitest";
import { createEmptyConfiguration } from "@uxms/validation-engine";
import { createDefaultStudioContext } from "@uxms/configuration-compiler";
import {
  PROFILE_COVERAGE,
  SOLID_PROFILE,
  DESIGN_SYSTEM_PROFILES,
  compileNativeShowcasePatch,
  mapNativeComponentProps,
} from "@uxms/design-system-profiles";

describe("native design-system profiles", () => {
  it("registers Solid as the only native design-system profile", () => {
    expect(DESIGN_SYSTEM_PROFILES.list().map((profile) => profile.id)).toEqual(["solid"]);
    expect(createDefaultStudioContext().themes.map(theme => theme.id)).toContain("eden-mountain");
  });

  it("preserves Solid's source inventory and capabilities", () => {
    expect(SOLID_PROFILE.contexts).toHaveLength(9);
    expect(PROFILE_COVERAGE.solid.nativeComponents).toBe(6);
  });

  it("maps canonical controls to the actual custom-element API", () => {
    expect(mapNativeComponentProps("solid", "button", { appearance: "outline", size: "lg", label: "Explore", iconStart: "action.add" })).toEqual({
      attributes: { variant: "secondary", size: "large", "leading-icon": "plus" },
      properties: {},
      text: "Explore",
    });
    expect(mapNativeComponentProps("solid", "input", { inputType: "url", iconWeight: "bold", message: "Check this value" })).toMatchObject({
      attributes: { type: "url" },
      properties: { iconWeight: "bold", message: "Check this value" },
    });
  });

  it("maps authored Studio tokens into source-owned native variables", () => {
    const configuration = { ...createEmptyConfiguration(), tokens: { "accent-palette": "palette.violet", "overlay-opacity": 70, "control-shape": "shape.none" } };
    const solid = compileNativeShowcasePatch("solid", { themeId: "corporate", mode: "light", density: "comfortable", dir: "ltr", component: "button" }, configuration);
    expect(solid.overrides["--brand-1-600"]).toMatch(/^#/);
    expect(solid.overrides["--opacity-overlay"]).toBe("0.7");
    expect(solid.overrides["--radius-md"]).toBe("0px");
  });

  it("maps native input state controls with disabled and read-only precedence", () => {
    const target = { themeId: "corporate", mode: "light" as const, density: "comfortable" as const, dir: "ltr" as const, component: "input" as const };
    expect(compileNativeShowcasePatch("solid", target, undefined, { status: "error", readOnly: true }).settings.fieldState).toBe("readonly");
  });

  it("does not fall back to showcase icons when the canonical component selects none", () => {
    const target = { themeId: "corporate", mode: "light" as const, density: "comfortable" as const, dir: "ltr" as const, component: "button" as const };
    expect(compileNativeShowcasePatch("solid", target, undefined).settings).toMatchObject({ leading: false, trailing: false });
    expect(compileNativeShowcasePatch("solid", target, undefined, { iconStart: "action.add" }).settings).toMatchObject({ leading: true, leadingIcon: "plus" });
  });

  it("applies responsive component layers at the active native-preview breakpoint", () => {
    const configuration = {
      ...createEmptyConfiguration(),
      properties: {
        global: {},
        components: { button: { size: "sm" } },
        breakpoints: { md: { components: { button: { size: "lg" } } } },
      },
    };
    const base = { themeId: "corporate", mode: "light" as const, density: "comfortable" as const, dir: "ltr" as const, component: "button" as const };
    expect(compileNativeShowcasePatch("solid", base, configuration).settings.size).toBe("small");
    expect(compileNativeShowcasePatch("solid", { ...base, activeBreakpoint: "md" }, configuration).settings.size).toBe("large");
  });

  it("passes the Storybook motion preference into the native showcase", () => {
    const target = { themeId: "corporate", mode: "light" as const, density: "comfortable" as const, dir: "ltr" as const, component: "button" as const, motion: "reduce" as const };
    expect(compileNativeShowcasePatch("solid", target, undefined).settings.motion).toBe("reduce");
  });
});
