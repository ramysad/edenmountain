// @vitest-environment jsdom
import { afterEach, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { composeStories } from "@storybook/react";
import * as stories from "../stories/Button.stories.js";
import { compileTheme, createDefaultStudioContext } from "@uxms/configuration-compiler";
import { resolvedCssValue } from "@uxms/token-resolver";

afterEach(cleanup);

const { Playground } = composeStories(stories);

it.each([
  ["primary", "solid"], ["secondary", "outline"], ["tertiary", "ghost"],
] as const)("supports %s in Playground while intent and size change", (variant, appearance) => {
  render(<Playground variant={variant} intent="destructive" size="sm" label="Delete file" />);
  const button = screen.getByRole("button", { name: "Delete file" });
  expect(button.getAttribute("data-appearance")).toBe(appearance);
  expect(button.getAttribute("data-size")).toBe("sm");
  expect(button.style.getPropertyValue("--uxms-component-button-tone-bg")).toContain("danger");
});

it("previews states and supplies an accessible Lucide icon-only default without leaking control args", () => {
  const { rerender } = render(<Playground iconOnly label="Settings" statePreview="loading" />);
  const button = screen.getByRole("button", { name: "Settings" });
  expect(button.getAttribute("data-icon-only")).toBe("true");
  expect(button.getAttribute("aria-busy")).toBe("true");
  expect(button.querySelector('[data-icon="lucide:plus"]')).toBeTruthy();
  expect(button.hasAttribute("statePreview")).toBe(false);
  expect(button.hasAttribute("leadingIcon")).toBe(false);
  rerender(<Playground leadingIcon iconStart="lucide:alarm-clock" statePreview="disabled" />);
  expect(screen.getByRole("button").hasAttribute("disabled")).toBe(true);
  expect(screen.getByRole("button").querySelector('[data-icon="lucide:alarm-clock"]')).toBeTruthy();
});

it("applies independent state shade overrides without leaking them or changing other states", () => {
  const resolved = compileTheme({ themeId: "corporate", mode: "light", density: "comfortable" }, undefined, createDefaultStudioContext());
  const { rerender } = render(<Playground statePreview="hover" hoverShade={300} label="Save" />);
  const button = screen.getByRole("button", { name: "Save" });
  expect(button.style.getPropertyValue("--uxms-component-button-tone-bg-hover")).toBe(resolvedCssValue(resolved, "color.blue.300"));
  expect(button.hasAttribute("hoverShade")).toBe(false);
  rerender(<Playground statePreview="default" hoverShade={300} label="Save" />);
  expect(button.style.getPropertyValue("--uxms-component-button-tone-bg-hover")).not.toBe(resolvedCssValue(resolved, "color.blue.300"));
  rerender(<Playground statePreview="disabled" intent="destructive" disabledShade={300} label="Save" />);
  expect(button.disabled).toBe(true);
  expect(button.style.getPropertyValue("--uxms-semantic-color-disabled-bg")).toBe(resolvedCssValue(resolved, "color.slate.300"));
  expect(button.hasAttribute("disabledShade")).toBe(false);
});

it.each([undefined, "default", "none"] as const)("keeps %s interactive without forced state attributes and preserves authored flags", (statePreview) => {
  const { rerender } = render(<Playground statePreview={statePreview} label="Save naturally" />);
  const button = screen.getByRole("button", { name: "Save naturally" });
  expect(button.hasAttribute("data-preview-state")).toBe(false);
  expect(button.hasAttribute("studioState")).toBe(false);
  expect(button.disabled).toBe(false);
  rerender(<Playground statePreview={statePreview} label="Save naturally" disabled />);
  expect(button.disabled).toBe(true);
  rerender(<Playground statePreview={statePreview} label="Save naturally" loading />);
  expect(button.getAttribute("aria-busy")).toBe("true");
});

it.each(["disabled", "loading"] as const)("returns from %s to interactive Default and retains its shade override", (statePreview) => {
  const { rerender } = render(<Playground statePreview={statePreview} label="Save" />);
  const button = screen.getByRole("button", { name: "Save" });
  rerender(<Playground statePreview="default" defaultShade={300} label="Save" />);
  const resolved = compileTheme({ themeId: "corporate", mode: "light", density: "comfortable" }, undefined, createDefaultStudioContext());
  expect(button.hasAttribute("data-preview-state")).toBe(false);
  expect(button.disabled).toBe(false);
  expect(button.hasAttribute("aria-busy")).toBe(false);
  expect(button.hasAttribute("aria-disabled")).toBe(false);
  expect(button.style.getPropertyValue("--uxms-component-button-tone-bg")).toBe(resolvedCssValue(resolved, "color.blue.300"));
});
