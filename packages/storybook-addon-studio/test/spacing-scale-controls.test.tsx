// @vitest-environment jsdom
import React, { useState } from "react";
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { themes } from "storybook/theming";
import { ThemeProvider, convert } from "storybook/theming/emotion";
import { SPACE_MULTIPLIERS, type SpacingOverrides } from "@uxms/token-registry";
import { SpacingScaleControls } from "../src/spacing-scale-controls.js";
import { DesignerSurface } from "../src/designer-surface.js";

afterEach(cleanup);

function Harness({ onChange = () => {}, unit = 4, initial }: { onChange?: (value: SpacingOverrides | undefined) => void; unit?: number; initial?: SpacingOverrides }) {
  const [overrides, setOverrides] = useState(initial);
  return <ThemeProvider theme={convert(themes.light)}><DesignerSurface>
    <SpacingScaleControls overrides={overrides} unit={unit} onChange={value => { setOverrides(value); onChange(value); }} />
  </DesignerSurface></ThemeProvider>;
}

it("applies multipliers on Enter or blur, keeps invalid drafts, steps and resets independently", () => {
  const change = vi.fn();
  render(<Harness onChange={change} />);
  const input = screen.getByRole("spinbutton", { name: "Space 4 multiplier" });
  fireEvent.change(input, { target: { value: "7" } });
  expect(change).not.toHaveBeenCalled();
  fireEvent.keyDown(input, { key: "Enter" });
  expect(screen.getByLabelText("Space 4 value").textContent).toBe("28px");
  fireEvent.change(input, { target: { value: "2" } });
  fireEvent.blur(input);
  expect(screen.getByRole("alert").textContent).toMatch(/unique/);
  expect(input.getAttribute("aria-invalid")).toBe("true");
  expect((input as HTMLInputElement).value).toBe("2");
  expect(screen.getByLabelText("Space 4 value").textContent).toBe("28px");
  fireEvent.change(input, { target: { value: "" } });
  fireEvent.keyDown(input, { key: "Enter" });
  expect(screen.getByRole("alert").textContent).toMatch(/whole multiplier/);
  fireEvent.change(input, { target: { value: "7" } });
  fireEvent.keyDown(input, { key: "Enter" });
  fireEvent.click(screen.getByRole("button", { name: "Increase space 4 multiplier" }));
  expect(screen.getByRole("alert").textContent).toMatch(/unique/);
  fireEvent.click(screen.getByRole("button", { name: "Reset space 4" }));
  expect(screen.getByLabelText("Space 4 value").textContent).toBe("16px");
  expect(screen.queryByRole("alert")).toBeNull();
});

it("adds the next interval and derives added values from the current base", () => {
  render(<Harness unit={8} />);
  fireEvent.click(screen.getByRole("button", { name: "+ Add space" }));
  expect(screen.getByRole("spinbutton", { name: "Space 32 multiplier" })).toBeTruthy();
  expect(screen.getByLabelText("Space 32 value").textContent).toBe("256px");
  fireEvent.click(screen.getByRole("button", { name: "+ Add space" }));
  expect(screen.getByLabelText("Space 40 value").textContent).toBe("320px");
  fireEvent.click(screen.getByRole("button", { name: "Reset space 32" }));
  expect(screen.queryByRole("spinbutton", { name: "Space 32 multiplier" })).toBeNull();
});

it("does not overwrite a stable step id when its former multiplier is the next interval", () => {
  render(<Harness initial={{ "24": 7, "16": 18 }} />);
  fireEvent.click(screen.getByRole("button", { name: "+ Add space" }));
  expect(screen.getByLabelText("Space 24 value").textContent).toBe("28px");
  expect(screen.getByLabelText("Space 25 value").textContent).toBe("96px");
});

it("keeps a draft and reports an error when an edit would leave no valid structural padding pair", () => {
  const change = vi.fn();
  const initial = Object.fromEntries(SPACE_MULTIPLIERS.map((step, index) => [String(step), index === 0 ? 60 : 100 + index]));
  render(<Harness initial={initial} onChange={change} />);
  const input = screen.getByRole("spinbutton", { name: "Space 1 multiplier" });
  fireEvent.change(input, { target: { value: "99" } });
  fireEvent.keyDown(input, { key: "Enter" });
  expect(screen.getByRole("alert").textContent).toMatch(/structural Squish padding/);
  expect((input as HTMLInputElement).value).toBe("99");
  expect(input.getAttribute("aria-invalid")).toBe("true");
  expect(screen.getByLabelText("Space 1 value").textContent).toBe("240px");
  expect(change).not.toHaveBeenCalled();
});
