// @vitest-environment jsdom
import React from "react";
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { themes } from "storybook/theming";
import { ThemeProvider, convert } from "storybook/theming/emotion";
import { PaletteColorControl } from "../src/palette-color-control.js";

afterEach(cleanup);
const surface = (value: string, onChange: (value: string) => void) => (
  <ThemeProvider theme={convert(themes.light)}><PaletteColorControl label="Primary brand" name="Primary brand" value={value} onChange={onChange} /></ThemeProvider>
);
const hex = () => (screen.getByRole("textbox", { name: "Primary brand HEX" }) as HTMLInputElement).value;

it("keeps the newest typed color when older echoes of earlier submissions arrive late", () => {
  const onChange = vi.fn();
  const view = render(surface("#111111", onChange));
  fireEvent.change(screen.getByRole("textbox", { name: "Primary brand HEX" }), { target: { value: "#222222" } });
  fireEvent.change(screen.getByRole("textbox", { name: "Primary brand HEX" }), { target: { value: "#333333" } });
  expect(onChange.mock.calls.map(call => call[0])).toEqual(["#222222", "#333333"]);
  view.rerender(surface("#222222", onChange)); // echo of the first submission, one frame late
  expect(hex()).toBe("#333333");
  view.rerender(surface("#333333", onChange));
  expect(hex()).toBe("#333333");
});

it("shows a value that is not one of its own submissions (reset, import, another tab)", () => {
  const onChange = vi.fn();
  const view = render(surface("#111111", onChange));
  fireEvent.change(screen.getByRole("textbox", { name: "Primary brand HEX" }), { target: { value: "#222222" } });
  view.rerender(surface("#222222", onChange));
  view.rerender(surface("#999999", onChange));
  expect(hex()).toBe("#999999");
  // an undelivered submission does not pin the field once an unrelated value arrives
  fireEvent.change(screen.getByRole("textbox", { name: "Primary brand HEX" }), { target: { value: "#444444" } });
  view.rerender(surface("#555555", onChange));
  expect(hex()).toBe("#555555");
});
