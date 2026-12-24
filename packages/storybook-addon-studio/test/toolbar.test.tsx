// @vitest-environment jsdom
import React from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { themes } from "storybook/theming";
import { ThemeProvider, convert } from "storybook/theming/emotion";
import { EditElementsTool, GridTool, MeasureTool, PreviewAsTool, PreviewLanguageTool, PreviewModeTool } from "../src/toolbar.js";
import { EDIT_MODE_GLOBAL } from "../src/constants.js";
import { PREVIEW_DEFAULTS, TYPOGRAPHY_DEFAULTS } from "../src/settings.js";

const state = vi.hoisted(() => ({
  args: undefined as Record<string, unknown> | undefined,
  globals: { uxmsMode: "light" } as Record<string, unknown>,
  updateArgs: vi.fn(),
  updateGlobals: vi.fn(),
  resetArgs: vi.fn(),
}));
vi.mock("storybook/manager-api", () => ({
  useArgs: () => [state.args, state.updateArgs, state.resetArgs],
  useGlobals: () => [state.globals, state.updateGlobals],
}));
vi.mock("storybook/internal/components", () => {
  type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & { ariaLabel?: string | false; tooltip?: string; variant?: string; padding?: string; pressed?: boolean };
  const strip = ({ ariaLabel, tooltip: _tooltip, variant: _variant, padding: _padding, pressed: _pressed, ...rest }: ButtonProps) => ({ ...rest, ...(ariaLabel ? { "aria-label": ariaLabel } : {}) });
  const Button = ({ children, ...props }: ButtonProps) => <button type="button" {...strip(props)}>{children}</button>;
  const ToggleButton = ({ children, ...props }: ButtonProps) => <button type="button" aria-pressed={Boolean(props.pressed)} {...strip(props)}>{children}</button>;
  const PopoverProvider = ({ children, popover }: { children: React.ReactNode; popover: React.ReactNode | ((api: { onHide: () => void }) => React.ReactNode) }) =>
    <>{children}{typeof popover === "function" ? popover({ onHide: () => {} }) : popover}</>;
  const Passthrough = ({ children }: { children?: React.ReactNode }) => <>{children}</>;
  const ActionList = Object.assign(({ children }: { children?: React.ReactNode }) => <div>{children}</div>, {
    Item: ({ children, active: _active }: { children?: React.ReactNode; active?: boolean }) => <div>{children}</div>,
    Action: ({ children, onClick }: { children?: React.ReactNode; onClick?: () => void; ariaLabel?: string | false }) => <button type="button" onClick={onClick}>{children}</button>,
    Icon: Passthrough,
    Text: Passthrough,
  });
  return { Button, ToggleButton, PopoverProvider, ActionList };
});
afterEach(cleanup);

beforeEach(() => {
  state.args = undefined;
  state.globals = { uxmsMode: "light" };
  state.updateArgs.mockClear();
  state.updateGlobals.mockClear();
  state.resetArgs.mockClear();
});

it("toggles the grid without replacing the selected background", () => {
  state.globals = { backgrounds: { value: "page", grid: true } };
  const { rerender } = render(<GridTool />);
  const grid = screen.getByRole("button", { name: "Grid visibility" });
  expect(grid.getAttribute("aria-pressed")).toBe("true");
  fireEvent.click(grid);
  expect(state.updateGlobals).toHaveBeenLastCalledWith({ backgrounds: { value: "page", grid: false } });
  state.globals = { backgrounds: { value: "page", grid: false } };
  rerender(<GridTool />);
  fireEvent.click(grid);
  expect(state.updateGlobals).toHaveBeenLastCalledWith({ backgrounds: { value: "page", grid: true } });
  expect(state.updateArgs).not.toHaveBeenCalled();
});

it("toggles annotations independently of the grid", () => {
  const { rerender } = render(<MeasureTool />);
  const measure = screen.getByRole("button", { name: "Measure" });
  expect(measure.getAttribute("aria-pressed")).toBe("false");
  fireEvent.click(measure);
  expect(state.updateGlobals).toHaveBeenLastCalledWith({ measureEnabled: true });
  state.globals = { measureEnabled: true };
  rerender(<MeasureTool />);
  expect(measure.getAttribute("aria-pressed")).toBe("true");
  fireEvent.click(measure);
  expect(state.updateGlobals).toHaveBeenLastCalledWith({ measureEnabled: false });
  expect(state.updateArgs).not.toHaveBeenCalled();
});

it("toggles the pencil tool without editing component args", () => {
  const { rerender } = render(<EditElementsTool />);
  const edit = screen.getByRole("button", { name: "Edit elements", exact: true });
  expect(edit.getAttribute("aria-pressed")).toBe("false");
  expect(edit.textContent).toBe("");
  expect(edit.querySelector("svg")).toBeTruthy();
  fireEvent.click(edit);
  expect(state.updateGlobals).toHaveBeenLastCalledWith({ [EDIT_MODE_GLOBAL]: true });
  state.globals = { ...state.globals, [EDIT_MODE_GLOBAL]: true };
  rerender(<EditElementsTool />);
  expect(edit.getAttribute("aria-pressed")).toBe("true");
  fireEvent.click(edit);
  expect(state.updateGlobals).toHaveBeenLastCalledWith({ [EDIT_MODE_GLOBAL]: false });
  expect(state.updateArgs).not.toHaveBeenCalled();
  expect(state.resetArgs).not.toHaveBeenCalled();
});

it("keeps the Preview as summary focused on its remaining settings", () => {
  const { rerender } = render(<ThemeProvider theme={convert(themes.light)}><PreviewAsTool /></ThemeProvider>);
  expect(screen.getByRole("button", { name: /Preview as/ }).textContent).toContain("Eden Mountain");
  state.args = { studioAppearance: "dark" };
  rerender(<ThemeProvider theme={convert(themes.light)}><PreviewAsTool /></ThemeProvider>);
  expect(screen.getByRole("button", { name: /Preview as/ }).textContent).toContain("Eden Mountain");
  expect(screen.queryByRole("radiogroup", { name: "Mode" })).toBeNull();
});

it("updates the mode global and selected source appearance from the icon menu", () => {
  render(<ThemeProvider theme={convert(themes.light)}><PreviewModeTool /></ThemeProvider>);
  fireEvent.click(screen.getByRole("button", { name: "Dark" }));

  expect(state.updateArgs).toHaveBeenCalledWith({ studioAppearance: "dark" });
  expect(state.updateGlobals).toHaveBeenCalledWith({ uxmsMode: "dark" });
});

it("updates language, direction, and available story locale args from the icon menu", () => {
  state.args = { sourceLocale: "en", language: "auto" };
  render(<ThemeProvider theme={convert(themes.light)}><PreviewLanguageTool /></ThemeProvider>);
  fireEvent.click(screen.getByRole("button", { name: "Arabic" }));

  expect(state.updateArgs).toHaveBeenCalledWith({ sourceLocale: "ar", language: "ar" });
  expect(state.updateGlobals).toHaveBeenCalledWith({ uxmsDir: "rtl" });
});

it("resets the toolbar mode and the story-level appearance override", () => {
  state.args = { studioAppearance: "dark", sourceLocale: "ar", language: "ar" };
  render(<ThemeProvider theme={convert(themes.light)}><PreviewAsTool /></ThemeProvider>);
  fireEvent.click(screen.getByRole("button", { name: "Reset preview" }));

  expect(state.resetArgs).toHaveBeenCalledWith(["studioAppearance", "sourceLocale", "language"]);
  expect(state.updateGlobals).toHaveBeenCalledWith({ ...PREVIEW_DEFAULTS, ...TYPOGRAPHY_DEFAULTS });
});
