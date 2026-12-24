// @vitest-environment jsdom
import React from "react";
import { afterEach, expect, it } from "vitest";
import { cleanup, render } from "@testing-library/react";
import { DIRECTIONAL_GLYPHS, LayoutGlyph, glyphLabel, isLayoutGlyph, resolveGlyphId, type LayoutGlyphId } from "../src/layout-glyphs.js";

afterEach(cleanup);

const ALL: LayoutGlyphId[] = [
  "align-x-start", "align-x-center", "align-x-end", "align-x-stretch", "align-y-start", "align-y-center", "align-y-end", "align-y-stretch",
  "justify-x-start", "justify-x-center", "justify-x-end", "justify-x-between", "justify-y-start", "justify-y-center", "justify-y-end", "justify-y-between",
  "direction-vertical", "direction-horizontal", "wrap-off", "wrap-on", "place-top", "place-bottom", "place-start", "place-end",
  "gap", "padding", "padding-x", "padding-y", "hug", "fill", "columns", "radius", "stroke", "opacity", "max-width", "size",
  "corner-top-left", "corner-top-right", "corner-bottom-left", "corner-bottom-right", "count", "max",
];

it.each(ALL)("draws %s as a 16px decorative currentColor glyph with a full name", id => {
  expect(isLayoutGlyph(id)).toBe(true);
  const { container } = render(<LayoutGlyph id={id} />);
  const svg = container.querySelector("svg")!;
  expect([svg.getAttribute("width"), svg.getAttribute("height"), svg.getAttribute("viewBox")]).toEqual(["16", "16", "0 0 16 16"]);
  expect(svg.getAttribute("aria-hidden")).toBe("true");
  expect(svg.getAttribute("stroke")).toBe("currentColor");
  expect(svg.children.length).toBeGreaterThan(0);
  expect(glyphLabel(id)).toMatch(/\w/);
  expect(svg.innerHTML).not.toMatch(/NaN|undefined/);
});

it("transposes each horizontal-position glyph into its vertical twin", () => {
  const x = render(<LayoutGlyph id="align-x-start" />).container.querySelector("svg")!;
  const y = render(<LayoutGlyph id="align-y-start" />).container.querySelector("svg")!;
  const line = (svg: SVGElement) => svg.querySelector("line")!;
  expect([line(x).getAttribute("x1"), line(x).getAttribute("y1"), line(x).getAttribute("x2"), line(x).getAttribute("y2")]).toEqual(["2.5", "2", "2.5", "14"]);
  expect([line(y).getAttribute("x1"), line(y).getAttribute("y1"), line(y).getAttribute("x2"), line(y).getAttribute("y2")]).toEqual(["2", "2.5", "14", "2.5"]);
});

it("mirrors only direction-sensitive glyphs in right-to-left", () => {
  expect([...DIRECTIONAL_GLYPHS].sort()).toEqual(["align-x-end", "align-x-start", "direction-horizontal", "justify-x-end", "justify-x-start", "place-end", "place-start", "wrap-off", "wrap-on"]);
  for (const id of ALL) {
    const { container } = render(<LayoutGlyph id={id} rtl />);
    expect(container.querySelector("svg")!.style.transform).toBe(DIRECTIONAL_GLYPHS.has(id) ? "scaleX(-1)" : "");
    cleanup();
  }
  expect(glyphLabel("align-x-start")).toBe("Align left");
  expect(glyphLabel("align-x-start", true)).toBe("Align right");
  expect(glyphLabel("align-y-start", true)).toBe("Align top");
});

it("resolves axis templates", () => {
  expect(resolveGlyphId("align-*-start", "y")).toBe("align-y-start");
  expect(resolveGlyphId("hug", "x")).toBe("hug");
  expect(isLayoutGlyph("nope")).toBe(false);
});

it("orients the four physical corners without mirroring them in RTL", () => {
  for (const [id, rotation] of [
    ["corner-top-left", null], ["corner-top-right", "rotate(90 8 8)"],
    ["corner-bottom-left", "rotate(270 8 8)"], ["corner-bottom-right", "rotate(180 8 8)"],
  ] as const) {
    const { container } = render(<LayoutGlyph id={id} rtl />);
    expect(container.querySelector("path")!.getAttribute("transform")).toBe(rotation);
    expect(container.querySelector("svg")!.hasAttribute("data-mirrored")).toBe(false);
    cleanup();
  }
});
