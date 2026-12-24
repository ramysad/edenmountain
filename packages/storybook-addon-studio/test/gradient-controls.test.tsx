// @vitest-environment jsdom
import React, { useState } from "react";
import { afterEach, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { themes } from "storybook/theming";
import { ThemeProvider, convert } from "storybook/theming/emotion";
import {
  DesignerControls,
  type DesignerArgType,
} from "../src/designer-controls.js";
import { nextDirection, redrawGradient } from "../src/gradient-controls.js";

afterEach(cleanup);
const types: Record<string, DesignerArgType> = {
  color_brand_primary_brand: {
    name: "Primary brand",
    control: "color",
    studioColorLabelKey: "color_brand_primary_brand_label",
    studioDefaultValue: "#3986eb",
    studioDefaultToken: "brand.accent.500",
    table: { category: "Brand colors" },
  },
  color_system_success: {
    name: "Success",
    control: "color",
    studioColorLabelKey: "color_system_success_label",
    studioDefaultValue: "#1f9d55",
    studioDefaultToken: "color.green.500",
    table: { category: "System colors" },
  },
  color_brand_collection: {
    control: "text",
    studioColorCollection: true,
    table: { category: "Brand colors" },
  },
  color_opacity_scale: {
    control: "text",
    studioOpacityScale: true,
    table: { category: "Opacity scale" },
  },
  color_gradients: {
    control: "text",
    studioGradients: true,
    table: { category: "Gradient" },
  },
};
function Controls() {
  const [args, setArgs] = useState<Record<string, unknown>>({});
  return (
    <ThemeProvider theme={convert(themes.light)}>
      <DesignerControls
        args={args}
        initialArgs={{}}
        argTypes={types}
        onChange={(patch) => setArgs((current) => ({ ...current, ...patch }))}
        onReset={() => setArgs({})}
      />
    </ThemeProvider>
  );
}

it("reconciles an atomic source-and-gradient reset without rendering dangling optimistic definitions", () => {
  const args = {
    color_brand_collection: JSON.stringify({ added: [{ id: "added", name: "Added", value: "#123456" }], removed: [] }),
    color_gradients: JSON.stringify([{ id: "g-added", name: "Added gradient", kind: "linear", direction: "right",
      start: { source: "brand-added", opacity: 100, position: 0 }, end: { source: "basic-white", opacity: 100, position: 100 } }]),
  };
  const surface = (args: Record<string, unknown>) => <ThemeProvider theme={convert(themes.light)}><DesignerControls args={args} initialArgs={{}}
    argTypes={types} onChange={() => {}} onReset={() => {}} /></ThemeProvider>;
  const view = render(surface(args));
  expect(screen.getByRole("button", { name: "Edit Added gradient", exact: true })).toBeTruthy();
  view.rerender(surface({ color_gradients: "[]" }));
  expect(screen.queryByRole("button", { name: "Edit Added gradient", exact: true })).toBeNull();
  expect(screen.queryByRole("alert")).toBeNull();
});

it("adds linked gradients, expands one editor, preserves directions, validates positions and unique names", () => {
  render(<Controls />);
  fireEvent.click(screen.getByRole("button", { name: "+ Add Gradient" }));
  expect(
    screen.getByRole("combobox", { name: "Start color" }).textContent,
  ).toContain("Primary brand · Main");
  expect(
    screen.getByRole("combobox", { name: "End color" }).textContent,
  ).toContain("Primary brand · 1000");
  fireEvent.click(screen.getByRole("radio", { name: "Point up-left" }));
  // The center dot is Radial and stays in sync with Type; Linear restores the last arrow.
  fireEvent.click(screen.getByRole("radio", { name: "Radial from center" }));
  expect((screen.getByRole("radio", { name: "Radial" }) as HTMLInputElement).checked).toBe(true);
  fireEvent.click(screen.getByRole("radio", { name: "Linear" }));
  expect(
    screen
      .getByRole("radio", { name: "Point up-left" })
      .getAttribute("aria-checked"),
  ).toBe("true");
  fireEvent.click(
    screen.getByRole("button", { name: "Increase start position" }),
  );
  expect(
    (
      screen.getByRole("spinbutton", {
        name: "Start position",
      }) as HTMLInputElement
    ).value,
  ).toBe("5");
  fireEvent.change(screen.getByRole("spinbutton", { name: "Start position" }), {
    target: { value: "100" },
  });
  expect(screen.getByRole("alert").textContent).toMatch(/lower/);
  fireEvent.change(screen.getByRole("spinbutton", { name: "Start position" }), {
    target: { value: "10" },
  });
  fireEvent.click(screen.getByRole("button", { name: "+ Add Gradient" }));
  // Each row is swatch / name / intent without visible labels; only the latest editor is open.
  expect(screen.getAllByRole("radiogroup", { name: "Gradient direction" })).toHaveLength(1);
  expect(screen.getByRole("button", { name: "Edit Gradient 2" }).getAttribute("aria-expanded")).toBe("true");
  expect(screen.getByRole("button", { name: "Edit Gradient 1" }).getAttribute("aria-expanded")).toBe("false");
  expect(screen.getByRole("img", { name: "Gradient 2 preview" }).getAttribute("style")).toContain("linear-gradient(90deg");
  fireEvent.change(screen.getByRole("textbox", { name: "Gradient 2 name" }), {
    target: { value: "Gradient 1" },
  });
  expect(screen.getByRole("alert").textContent).toMatch(/unique/);
  expect((screen.getByRole("textbox", { name: "Gradient 2 name" }) as HTMLInputElement).value).toBe("Gradient 1");
  fireEvent.blur(screen.getByRole("textbox", { name: "Gradient 2 name" }));
  expect((screen.getByRole("textbox", { name: "Gradient 2 name" }) as HTMLInputElement).value).toBe("Gradient 2");
  fireEvent.change(screen.getByRole("textbox", { name: "Gradient 2 name" }), { target: { value: "Dawn" } });
  expect(screen.getByRole("button", { name: "Edit Dawn" })).toBeTruthy();
});

it("blocks deleting referenced colors and opacity steps and supports deleting all gradients", () => {
  render(<Controls />);
  fireEvent.click(screen.getByRole("button", { name: "+ Add color" }));
  fireEvent.click(screen.getByRole("button", { name: "+ Add Gradient" }));
  fireEvent.click(
    screen.getByRole("button", { name: "Delete an opacity step" }),
  );
  fireEvent.click(screen.getByRole("button", { name: "Delete 100% opacity" }));
  expect(screen.getByRole("alert").textContent).toContain("Gradient 1");
  fireEvent.click(screen.getByRole("button", { name: "Delete a brand color" }));
  fireEvent.click(
    screen.getByRole("button", { name: "Delete Primary brand", exact: true }),
  );
  expect(
    screen
      .getAllByRole("alert")
      .some((alert) => alert.textContent?.includes("Gradient 1")),
  ).toBe(true);
  fireEvent.click(screen.getByRole("button", { name: "Delete a gradient" }));
  fireEvent.click(
    screen.getByRole("button", { name: "Delete Gradient 1", exact: true }),
  );
  expect(screen.queryByRole("button", { name: "Edit Gradient 1" })).toBeNull();
});

it("creates gradients in an intent, offers only its shades and remaps both endpoints when the intent changes", () => {
  render(<Controls />);
  fireEvent.click(screen.getByRole("button", { name: "+ Add Gradient" }));
  expect(screen.getByRole("combobox", { name: "Gradient 1 intent" }).textContent).toContain("Brand");
  expect(screen.queryByRole("searchbox", { name: "Find gradient color" })).toBeNull();
  fireEvent.click(screen.getByRole("combobox", { name: "Start color" }));
  const listbox = document.getElementById(screen.getByRole("combobox", { name: "Start color" }).getAttribute("aria-controls") ?? "")!;
  const shades = within(listbox).getAllByRole("option").map((option) => option.textContent ?? "");
  expect(shades.length).toBeGreaterThan(1);
  expect(shades.every((label) => label.includes("Primary brand"))).toBe(true);
  fireEvent.keyDown(screen.getByRole("combobox", { name: "Start color" }), { key: "Escape" });
  fireEvent.click(screen.getByRole("combobox", { name: "Gradient 1 intent" }));
  fireEvent.click(screen.getByRole("option", { name: /Success/ }));
  expect(screen.getByRole("combobox", { name: "Start color" }).textContent).toContain("Success · Main");
  expect(screen.getByRole("combobox", { name: "End color" }).textContent).toContain("Success · 1000");
});

it("lays out inward arrows around a selectable center dot and moves with arrow keys", () => {
  expect(nextDirection("right", "ArrowRight")).toBe("center");
  expect(nextDirection("center", "ArrowRight")).toBe("left");
  expect(nextDirection("left", "ArrowRight")).toBe("right");
  expect(nextDirection("up", "ArrowDown")).toBe("down");
  expect(nextDirection("up", "ArrowUp")).toBe("center");
  expect(nextDirection("up-left", "ArrowLeft")).toBe("up");
  expect(nextDirection("down-right", "ArrowDown")).toBe("right");
  expect(nextDirection("right", "Enter")).toBeUndefined();
  render(<Controls />);
  fireEvent.click(screen.getByRole("button", { name: "+ Add Gradient" }));
  const grid = screen.getByRole("radiogroup", { name: "Gradient direction" });
  const cells = [...grid.querySelectorAll("[role=radio]")];
  // Each cell is the edge the gradient starts from, its arrow pointing inward.
  expect(cells.map((cell) => cell.getAttribute("aria-label"))).toEqual([
    "Point down-right", "Point down", "Point down-left", "Point right", "Radial from center", "Point left", "Point up-right", "Point up", "Point up-left",
  ]);
  expect(cells[0]!.getAttribute("title")).toBe("From upper left toward lower right");
  const right = screen.getByRole("radio", { name: "Point right" });
  expect(right.getAttribute("tabindex")).toBe("0");
  fireEvent.keyDown(right, { key: "ArrowUp" });
  const downRight = screen.getByRole("radio", { name: "Point down-right" });
  expect(downRight.getAttribute("aria-checked")).toBe("true");
  expect(document.activeElement).toBe(downRight);
});

it("redraws a gradient's stops in a grid direction", () => {
  expect(redrawGradient("linear-gradient(315deg, rgba(1, 2, 3, 0.4) 10%, transparent 100%)", "right"))
    .toBe("linear-gradient(90deg, rgba(1, 2, 3, 0.4) 10%, transparent 100%)");
  // Center draws inward: the start color on the edges (100%), the end color in the center (0%).
  expect(redrawGradient("linear-gradient(0deg, #fff, transparent)", "center"))
    .toBe("radial-gradient(ellipse farthest-corner at center, transparent 0%, #fff 100%)");
  expect(redrawGradient("radial-gradient(ellipse farthest-corner at center, #000 0%, #fff 90%)", "up"))
    .toBe("linear-gradient(0deg, #fff 10%, #000 100%)");
});
