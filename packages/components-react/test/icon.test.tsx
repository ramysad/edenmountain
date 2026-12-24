// @vitest-environment jsdom
import { afterEach, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { Icon, ICON_SIZES, type IconSize } from "../src/Icon.js";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

afterEach(cleanup);

it("maps every named size to its matching design-system token", () => {
  const tokens = JSON.parse(readFileSync(resolve("packages/token-registry/src/tokens/primitives.tokens.json"), "utf8"));
  for (const [size, pixels] of Object.entries(ICON_SIZES)) {
    expect(tokens.size.icon[size].$value).toEqual({ value: pixels, unit: "px" });
    const { unmount } = render(<Icon name="object.star" size={size as IconSize} label="Star" />);
    const svg = screen.getByRole("img", { name: "Star" });
    expect(svg.getAttribute("width")).toBe(`var(--uxms-size-icon-${size}, ${pixels}px)`);
    expect(svg.getAttribute("height")).toBe(svg.getAttribute("width"));
    unmount();
  }
});

it("preserves default sizing, custom CSS lengths and decorative accessibility", () => {
  const { container, rerender } = render(<Icon name="action.add" />);
  expect(container.querySelector("svg")?.getAttribute("width")).toBe("1.25em");
  expect(container.querySelector("svg")?.getAttribute("aria-hidden")).toBe("true");
  rerender(<Icon name="action.add" size="1.5rem" label="Add" />);
  expect(screen.getByRole("img", { name: "Add" }).getAttribute("width")).toBe("1.5rem");
});
