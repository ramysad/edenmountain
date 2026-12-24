import { describe, expect, it } from "vitest";
import { createDefaultStudioContext, compileTheme } from "@uxms/configuration-compiler";
import { createEmptyConfiguration } from "@uxms/validation-engine";
import { withFoundationValue } from "@uxms/token-registry";
import { conciseValue, defaultThemeResolution } from "../src/design-values.js";
import { fieldLabel } from "../src/designer-controls.js";
import { optionTokenPresentation } from "../src/foundation-controls.js";
import { withoutStudioPreviewArgs, studioPreviewArgs } from "../src/preview.js";

const ctx = createDefaultStudioContext();

describe("token-only defaults name the approved choice", () => {
  it("shows the choice with its value, the raw value without a match, and the choice alone for long values", () => {
    expect(conciseValue("9999px", "Pill")).toBe("Pill · 9999px");
    expect(conciseValue("7px", undefined)).toBe("7px");
    expect(conciseValue("linear-gradient(135deg, #123456, #abcdef)", "Mist")).toBe("Mist");
    expect(conciseValue("linear-gradient(135deg, #123456, #abcdef)", undefined)).toBe("Linear · 135deg");
  });
});

describe("option tokens resolve live", () => {
  const resolved = defaultThemeResolution(ctx)!;
  const type = {
    name: "Duration", control: { type: "select", labels: { "semantic.motion.duration.base": "Base", "semantic.motion.easing": "Theme easing" } },
    options: ["semantic.motion.duration.base", "semantic.motion.easing"],
    studioOptionTokens: { "semantic.motion.duration.base": "semantic.motion.duration.base", "semantic.motion.easing": "semantic.motion.easing" },
  };

  it("adds short values to the label and every value to the description", () => {
    const presented = optionTokenPresentation(type, resolved);
    const labels = (presented.control as { labels: Record<string, string> }).labels;
    expect(labels["semantic.motion.duration.base"]).toMatch(/^Base · \d+m?s$/);
    expect(labels["semantic.motion.easing"]).toBe("Theme easing");
    expect(presented.studioOptionDescriptions!["semantic.motion.easing"]).toMatch(/^semantic\.motion\.easing · cubic-bezier/);
  });

  it("shows the fixed motion durations, which an edit cannot change", () => {
    const edited = compileTheme({ themeId: ctx.themes[0]!.id, mode: "light", density: "comfortable" },
      { ...createEmptyConfiguration(), foundations: withFoundationValue(undefined, "duration.base", 340) }, ctx);
    const labels = (optionTokenPresentation(type, edited).control as { labels: Record<string, string> }).labels;
    expect(labels["semantic.motion.duration.base"]).toBe("Base · 200ms");
  });

  it.each(["radius", "chamfer"])("shows live numbers and scale labels inside %s corner fields while retaining named token choices", factor => {
    const cornerType = {
      name: "Top left", studioCorner: "top-left" as const,
      control: { type: "select", labels: { none: "Sharp", xs: "XS", sm: "Sm" } },
      studioOptionTokens: { none: `${factor}.none`, xs: `${factor}.xs`, sm: `${factor}.sm` },
    };
    const defaults = optionTokenPresentation(cornerType, resolved);
    expect(defaults.studioOptionTriggerLabels).toEqual({ none: "0 · Sharp", xs: "2 · XS", sm: "4 · Sm" });
    expect(defaults.control).toMatchObject({ labels: { none: "Sharp · 0px", sm: "Sm · 4px" } });
    expect(defaults.studioOptionDescriptions?.sm).toBe(`${factor}.sm · 4px`);
    const edited = compileTheme({ themeId: ctx.themes[0]!.id, mode: "light", density: "comfortable" },
      { ...createEmptyConfiguration(), foundations: withFoundationValue(undefined, `grid.${factor}-base`, 6) }, ctx);
    expect(optionTokenPresentation(cornerType, edited).studioOptionTriggerLabels).toEqual({ none: "0 · Sharp", xs: "3 · XS", sm: "6 · Sm" });
    expect(optionTokenPresentation({ ...cornerType, studioCorner: undefined }, resolved).studioOptionTriggerLabels).toBeUndefined();
  });

  it("reports a corner token that cannot supply a pixel amount", () => {
    expect(() => optionTokenPresentation({ studioCorner: "top-left", studioOptionTokens: { sm: "radius.missing" } }, resolved)).toThrow(/pixel dimension for radius.missing/);
  });
});

describe("preview-only args stay out of the story", () => {
  it("removes the Studio frame args and keeps the rest", () => {
    const args = { ...studioPreviewArgs, label: "Continue", size: "md" };
    expect(withoutStudioPreviewArgs(args)).toEqual({ label: "Continue", size: "md" });
    expect(args.studioAppearance).toBe("default");
  });
});

describe("raw argType keys become human labels", () => {
  it("keeps declared names and sentence-cases inferred keys", () => {
    expect(fieldLabel("tone", { name: "Tone" })).toBe("Tone");
    expect(fieldLabel("defaultValue", { name: "defaultValue" })).toBe("Default value");
    expect(fieldLabel("maxSize", {})).toBe("Maximum size");
    expect(fieldLabel("supportHref", {})).toBe("Support link URL");
    expect(fieldLabel("src", {})).toBe("Source");
    expect(fieldLabel("rows", {})).toBe("Rows");
  });
});
