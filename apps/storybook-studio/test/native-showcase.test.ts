import { describe, expect, it } from "vitest";
import { readStudioGlobals } from "@uxms/storybook-addon-studio";
import { globalsWithAppearance } from "../stories/support.js";
import { nativeComponentArgTypes, nativeDefaultArgs, nativeInputArgTypes, nativeInstanceSettings, nativeStateArgType, nativeStateSettings } from "../stories/native-showcase.js";
import { nativePreviewSettings } from "../../../src/showcase/preview.js";
import solidButton from "../stories/SolidButton.stories.js";
import solidInput from "../stories/SolidInput.stories.js";
import { Playground as solidIcon } from "../stories/native/SolidIcon.stories.js";
import { Playground as solidTypography } from "../stories/native/SolidTypography.stories.js";
import { Playground as solidIconButton } from "../stories/native/SolidIconButton.stories.js";
import { Playground as solidButtonGroup } from "../stories/native/SolidButtonGroup.stories.js";

describe("native preview states", () => {
  it("leaves authored states alone when no state is selected", () => {
    expect({ state: "loading", ...nativeStateSettings("Button", "none") }).toEqual({ state: "loading" });
    expect({ fieldState: "readonly", ...nativeStateSettings("Input", "none") }).toEqual({ fieldState: "readonly" });
  });

  it("only accepts states supported by the native component", () => {
    expect(nativeStateSettings("Button", "disabled")).toEqual({ state: "disabled" });
    expect(nativeStateSettings("Input", "error")).toEqual({ fieldState: "error" });
    expect(nativeStateSettings("Input", "loading")).toEqual({});
    expect(nativeStateSettings("Icon", "disabled")).toEqual({});
    expect(nativeStateSettings("Typography", "default")).toEqual({});
  });

  it("starts at No state without exposing unsupported pseudo-states", () => {
    expect(nativeDefaultArgs("button").previewState).toBe("none");
    expect(nativeDefaultArgs("input").previewState).toBe("none");
    expect(nativeStateArgType("Button").options).toEqual(["none", "default", "disabled", "loading"]);
    expect(nativeStateArgType("Input").options).not.toContain("loading");
  });

  it("keeps empty field values and false booleans as explicit serializable overrides", () => {
    expect(nativeInstanceSettings("Input", { value: "", placeholder: "", previewState: "none" })).toEqual({ value: "", placeholder: "" });
    expect(nativeInstanceSettings("Icon button", { rounded: false })).toEqual({ rounded: false });
    expect(nativeInstanceSettings("Input", {})).toEqual({});
  });

  it("retains native args through preview normalization and JSON save/reload", () => {
    const args = { value: "", placeholder: "", previewState: "none" as const };
    const saved = JSON.parse(JSON.stringify(args));
    expect(nativePreviewSettings({ fieldState: "readonly", ...nativeInstanceSettings("Input", saved) })).toMatchObject({ value: "", placeholder: "", fieldState: "readonly" });
    expect(nativePreviewSettings({ component: "Typography", typographyVariant: "eyebrow", typographyAs: "span", label: "" })).toMatchObject({ typographyVariant: "eyebrow", typographyAs: "span", label: "" });
    expect(nativePreviewSettings({ iconSize: "huge", typographyAs: "script" })).not.toHaveProperty("typographyAs");
  });

  it("restricts typography styles and group layout to the owning source API", () => {
    expect(nativeComponentArgTypes("solid", "Typography")).not.toHaveProperty("typographyAs");
  });

  it("preserves simultaneous authored flags with No state and resets only for an explicit state", () => {
    expect(nativePreviewSettings(nativeInstanceSettings("Button", { disabled: true, loading: true, previewState: "none" }))).toMatchObject({ nativeDisabled: true, nativeLoading: true });
    expect(nativePreviewSettings(nativeInstanceSettings("Input", { disabled: true, readOnly: true, status: "error", previewState: "none" }))).toMatchObject({ nativeDisabled: true, nativeReadOnly: true, nativeStatus: "error" });
    expect(nativeInstanceSettings("Input", { disabled: true, readOnly: true, status: "error", previewState: "default" })).toMatchObject({ nativeDisabled: false, nativeReadOnly: false, nativeStatus: "default", fieldState: "default" });
    expect(nativeInstanceSettings("Button", { disabled: true, loading: true, previewState: "default" })).toMatchObject({ nativeDisabled: false, nativeLoading: false, state: "default" });
  });

  it("keeps every Button/Input comparison fixture reachable through Example", () => {
    for (const story of [solidButton]) {
      expect(story.args?.previewState).toBe("none");
      expect(story.argTypes?.example?.options).toEqual(["", "appearances", "sizes", "padding", "contexts", "icons", "states", "content"]);
      expect(story.argTypes?.previewState?.control).toMatchObject({ labels: { none: "No state" } });
    }
    for (const story of [solidInput]) {
      expect(story.args?.previewState).toBe("none");
      expect(story.argTypes?.example?.options).toEqual(["", "field-states", "field-sizes", "field-icons", "direction", "accessibility"]);
    }
  });

  it("publishes curated controls through native Playground entrypoints", () => {
    for (const story of [solidIcon]) {
      expect(story.parameters?.controls).toMatchObject({ disable: false });
      expect(story.argTypes).toHaveProperty("iconName");
      expect(story.argTypes).not.toHaveProperty("previewState");
    }
    for (const story of [solidTypography]) {
      expect(story.argTypes).toHaveProperty("label");
      expect(story.argTypes?.example?.options).toContain("hierarchy");
    }
    for (const story of [solidIconButton, solidButtonGroup]) {
      expect(story.args?.previewState).toBe("none");
      expect(story.argTypes).toHaveProperty("previewState");
      expect(story.parameters?.controls).toMatchObject({ disable: false });
    }
  });

  it("curates supported Solid controls without inventing icon or text states", () => {
    expect(nativeComponentArgTypes("solid", "Icon")).not.toHaveProperty("previewState");
    expect(nativeComponentArgTypes("solid", "Typography")).not.toHaveProperty("previewState");
    expect(nativeComponentArgTypes("solid", "Button group")).toHaveProperty("previewState");
    expect(nativeInputArgTypes("solid")).toHaveProperty("value");
    expect(nativeComponentArgTypes("solid", "Checkbox")).toEqual({});
  });
});

describe("native showcase appearance args", () => {
  it.each(["light", "dark"] as const)("forwards %s to the native preview globals", (appearance) => {
    expect(readStudioGlobals(globalsWithAppearance({ uxmsMode: "light" }, appearance)).mode).toBe(appearance);
  });

  it("inherits the active mode for the default appearance", () => {
    expect(readStudioGlobals(globalsWithAppearance({ uxmsMode: "dark" }, "default")).mode).toBe("dark");
  });
});
