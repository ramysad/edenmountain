import React from "react";

/**
 * 16px layout glyphs for the Controls panel, modelled on the Figma UI3 right panel: align, distribute, direction,
 * wrap, placement, gap, padding, resizing, columns, corner radius, stroke weight, opacity and max width.
 *
 * One stroke style (1.25px, round caps, `currentColor`, no fill except where a bar is the meaning), so the set sits
 * next to the 14px @storybook/icons the panel already uses. Glyphs are decorative (`aria-hidden`); the control that
 * shows one always carries the full name as its accessible name and tooltip.
 *
 * `x` glyphs describe horizontal positions (left, center, right, stretch width) and `y` glyphs vertical ones (top,
 * middle, bottom, stretch height). Glyphs whose meaning follows the reading direction (start, end) are listed in
 * `DIRECTIONAL_GLYPHS` and mirror when the preview is right-to-left.
 */

type Shape = { t: "line"; x1: number; y1: number; x2: number; y2: number; faint?: boolean }
  | { t: "rect"; x: number; y: number; w: number; h: number; solid?: number }
  | { t: "path"; d: string; solid?: number };

const line = (x1: number, y1: number, x2: number, y2: number, faint = false): Shape => ({ t: "line", x1, y1, x2, y2, ...(faint ? { faint } : {}) });
/** `solid` is the fill opacity (0 to 1) of a bar; omitted means outline only. */
const rect = (x: number, y: number, w: number, h: number, solid?: number): Shape => ({ t: "rect", x, y, w, h, ...(solid ? { solid } : {}) });
const path = (d: string, solid?: number): Shape => ({ t: "path", d, ...(solid ? { solid } : {}) });
const BAR = 0.3;

/** The same drawing on the other axis: swaps x and y so every `x` glyph has a `y` twin that cannot drift out of step. */
function transpose(shapes: readonly Shape[]): Shape[] {
  return shapes.map((shape): Shape => {
    if (shape.t === "line") return line(shape.y1, shape.x1, shape.y2, shape.x2, shape.faint);
    if (shape.t === "rect") return rect(shape.y, shape.x, shape.h, shape.w, shape.solid);
    return path(shape.d.replace(/([MLHVCSQTAZmlhvcsqtaz])([^MLHVCSQTAZmlhvcsqtaz]*)/g, (_, command: string, args: string) => {
      const numbers = args.match(/-?\d*\.?\d+/g)?.map(Number) ?? [];
      const swap = (pairs: number[]) => pairs.map((n, i) => (i % 2 ? pairs[i - 1]! : pairs[i + 1] ?? n));
      switch (command) {
        case "H": return `V${args}`;
        case "h": return `v${args}`;
        case "V": return `H${args}`;
        case "v": return `h${args}`;
        default: return `${command}${swap(numbers).join(" ")}`;
      }
    }), shape.solid);
  });
}

/* Frames for alignment: a bar is an item, a line is the frame edge it aligns to. Horizontal-position (`x`) versions. */
const ALIGN_X: Record<string, Shape[]> = {
  start: [line(2.5, 2, 2.5, 14), rect(4.5, 3.75, 8, 3, BAR), rect(4.5, 9.25, 5, 3, BAR)],
  center: [line(8, 2, 8, 14), rect(3, 3.75, 10, 3, BAR), rect(5, 9.25, 6, 3, BAR)],
  end: [line(13.5, 2, 13.5, 14), rect(3.5, 3.75, 8, 3, BAR), rect(6.5, 9.25, 5, 3, BAR)],
  stretch: [line(2.5, 2, 2.5, 14), line(13.5, 2, 13.5, 14), rect(4.5, 3.75, 7, 3, BAR), rect(4.5, 9.25, 7, 3, BAR)],
};

/* Distribution along the axis: tall items packed against the frame edges (faint lines). */
const JUSTIFY_X: Record<string, Shape[]> = {
  start: [line(1.5, 2, 1.5, 14, true), rect(3.5, 4, 3, 8, BAR), rect(8, 4, 3, 8, BAR)],
  center: [line(1.5, 2, 1.5, 14, true), line(14.5, 2, 14.5, 14, true), rect(4.25, 4, 3, 8, BAR), rect(8.75, 4, 3, 8, BAR)],
  end: [line(14.5, 2, 14.5, 14, true), rect(5, 4, 3, 8, BAR), rect(9.5, 4, 3, 8, BAR)],
  between: [line(1.5, 2, 1.5, 14, true), line(14.5, 2, 14.5, 14, true), rect(3.5, 4, 3, 8, BAR), rect(9.5, 4, 3, 8, BAR)],
};

/** Popup (a bar) on the named side of its trigger (a small outlined box). Top version; the others are derived. */
const PLACE_TOP: Shape[] = [rect(3, 2.5, 10, 4, BAR), rect(5.5, 9.5, 5, 4)];

const ARROW_DOWN: Shape[] = [line(8, 2.5, 8, 13.5), path("M4.5 10 8 13.5 11.5 10")];
const ARROW_RIGHT: Shape[] = transpose(ARROW_DOWN);

export type LayoutGlyphId =
  | "align-x-start" | "align-x-center" | "align-x-end" | "align-x-stretch"
  | "align-y-start" | "align-y-center" | "align-y-end" | "align-y-stretch"
  | "justify-x-start" | "justify-x-center" | "justify-x-end" | "justify-x-between"
  | "justify-y-start" | "justify-y-center" | "justify-y-end" | "justify-y-between"
  | "direction-vertical" | "direction-horizontal" | "wrap-off" | "wrap-on"
  | "place-top" | "place-bottom" | "place-start" | "place-end"
  | "gap" | "padding" | "padding-x" | "padding-y" | "hug" | "fill" | "columns"
  | "corner-top-left" | "corner-top-right" | "corner-bottom-left" | "corner-bottom-right" | "count" | "max"
  | "edge-left" | "edge-right" | "slant"
  | "radius" | "stroke" | "opacity" | "max-width" | "size" | "aspect-ratio"
  | "ratio-21-9" | "ratio-16-9" | "ratio-3-2" | "ratio-4-3" | "ratio-1-1" | "ratio-3-4" | "ratio-2-3" | "ratio-9-16" | "ratio-9-21";

const flipY = (shapes: readonly Shape[]): Shape[] => shapes.map((shape): Shape => {
  if (shape.t === "line") return line(shape.x1, 16 - shape.y1, shape.x2, 16 - shape.y2, shape.faint);
  if (shape.t === "rect") return rect(shape.x, 16 - shape.y - shape.h, shape.w, shape.h, shape.solid);
  return shape;
});

const MAX_WIDTH: Shape[] = [line(2.5, 2.5, 2.5, 13.5), line(13.5, 2.5, 13.5, 13.5), line(4.75, 8, 11.25, 8), path("M6.25 6.5 4.75 8l1.5 1.5"), path("M9.75 6.5 11.25 8l-1.5 1.5")];
const CORNER: Shape[] = [path("M2.5 13.5v-5a6 6 0 0 1 6-6h5")];
const SLANTED_LEFT: Shape[] = [line(6, 2.5, 14, 2.5), line(2, 13.5, 14, 13.5), line(6, 2.5, 2, 13.5), line(14, 2.5, 14, 13.5)];
const SLANTED_RIGHT: Shape[] = [line(2, 2.5, 14, 2.5), line(2, 13.5, 10, 13.5), line(2, 2.5, 2, 13.5), line(14, 2.5, 10, 13.5)];
const CORNER_ROTATIONS: Partial<Record<LayoutGlyphId, number>> = {
  "corner-top-right": 90, "corner-bottom-right": 180, "corner-bottom-left": 270,
};

const SHAPES: Record<LayoutGlyphId, Shape[]> = {
  "align-x-start": ALIGN_X["start"]!, "align-x-center": ALIGN_X["center"]!, "align-x-end": ALIGN_X["end"]!, "align-x-stretch": ALIGN_X["stretch"]!,
  "align-y-start": transpose(ALIGN_X["start"]!), "align-y-center": transpose(ALIGN_X["center"]!), "align-y-end": transpose(ALIGN_X["end"]!), "align-y-stretch": transpose(ALIGN_X["stretch"]!),
  "justify-x-start": JUSTIFY_X["start"]!, "justify-x-center": JUSTIFY_X["center"]!, "justify-x-end": JUSTIFY_X["end"]!, "justify-x-between": JUSTIFY_X["between"]!,
  "justify-y-start": transpose(JUSTIFY_X["start"]!), "justify-y-center": transpose(JUSTIFY_X["center"]!), "justify-y-end": transpose(JUSTIFY_X["end"]!), "justify-y-between": transpose(JUSTIFY_X["between"]!),
  "direction-vertical": ARROW_DOWN,
  "direction-horizontal": ARROW_RIGHT,
  "wrap-off": [line(2.5, 8, 13.5, 8), path("M10 4.5 13.5 8 10 11.5")],
  "wrap-on": [path("M2.5 4.5h10a2.5 2.5 0 0 1 0 5H4.5"), path("M7 6.75 4.5 9.5 7 12")],
  "place-top": PLACE_TOP,
  "place-bottom": flipY(PLACE_TOP),
  "place-start": transpose(PLACE_TOP),
  "place-end": transpose(flipY(PLACE_TOP)),
  gap: [rect(2.5, 3, 3, 10), rect(10.5, 3, 3, 10), line(7, 8, 9, 8)],
  padding: [rect(2.5, 2.5, 11, 11), rect(5.75, 5.75, 4.5, 4.5, BAR)],
  "padding-x": [rect(2.5, 2.5, 11, 11), line(5.5, 5.5, 5.5, 10.5), line(10.5, 5.5, 10.5, 10.5)],
  "padding-y": [rect(2.5, 2.5, 11, 11), line(5.5, 5.5, 10.5, 5.5), line(5.5, 10.5, 10.5, 10.5)],
  hug: [rect(5.5, 4.5, 5, 7), path("M2 6.5 3.75 8 2 9.5"), path("M14 6.5 12.25 8 14 9.5")],
  fill: [rect(2.5, 2.5, 11, 11), line(7.5, 8, 4.75, 8), path("M6.25 6.5 4.75 8l1.5 1.5"), line(8.5, 8, 11.25, 8), path("M9.75 6.5 11.25 8l-1.5 1.5")],
  columns: [rect(2.5, 2.5, 3, 11), rect(6.5, 2.5, 3, 11), rect(10.5, 2.5, 3, 11)],
  radius: CORNER,
  "corner-top-left": CORNER, "corner-top-right": CORNER, "corner-bottom-left": CORNER, "corner-bottom-right": CORNER,
  "edge-left": SLANTED_LEFT, "edge-right": SLANTED_RIGHT, slant: [SLANTED_LEFT[2]!, SLANTED_RIGHT[3]!],
  stroke: [path("M2.5 3.5h11"), path("M2.5 8h11"), path("M2.5 12.5h11")],
  opacity: [path("M8 2.5a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11Z"), path("M8 2.5v11a5.5 5.5 0 0 0 0-11Z", 1)],
  count: [line(5, 3, 4, 13), line(11, 3, 10, 13), line(2.5, 6.5, 13.5, 6.5), line(2, 10, 13, 10)],
  max: [line(3, 4, 13, 4), line(8, 13, 8, 5), path("M5.5 7.5 8 5l2.5 2.5")],
  "max-width": MAX_WIDTH,
  size: transpose(MAX_WIDTH),
  "aspect-ratio": [rect(2.5, 4, 11, 8), path("M5 8.5V6.5h2"), path("M11 7.5v2H9")],
  // Each ratio drawn to scale in an 11px box, so options preview their shape.
  "ratio-21-9": [rect(2.5, 5.625, 11, 4.75)],
  "ratio-16-9": [rect(2.5, 4.875, 11, 6.25)],
  "ratio-3-2": [rect(2.5, 4.375, 11, 7.25)],
  "ratio-4-3": [rect(2.5, 3.875, 11, 8.25)],
  "ratio-1-1": [rect(2.5, 2.5, 11, 11)],
  "ratio-3-4": [rect(3.875, 2.5, 8.25, 11)],
  "ratio-2-3": [rect(4.375, 2.5, 7.25, 11)],
  "ratio-9-16": [rect(4.875, 2.5, 6.25, 11)],
  "ratio-9-21": [rect(5.625, 2.5, 4.75, 11)],
};

/** Glyphs whose meaning follows the reading direction (start, end, the inline axis); they mirror in right-to-left. */
export const DIRECTIONAL_GLYPHS: ReadonlySet<LayoutGlyphId> = new Set<LayoutGlyphId>([
  "align-x-start", "align-x-end", "justify-x-start", "justify-x-end",
  "direction-horizontal", "wrap-off", "wrap-on", "place-start", "place-end",
]);

/** Full names, used as the accessible name and tooltip of the control that shows the glyph. Directional names read in LTR; see `glyphLabel`. */
const LABELS: Record<LayoutGlyphId, string> = {
  "align-x-start": "Align left", "align-x-center": "Align horizontal center", "align-x-end": "Align right", "align-x-stretch": "Stretch width",
  "align-y-start": "Align top", "align-y-center": "Align vertical middle", "align-y-end": "Align bottom", "align-y-stretch": "Stretch height",
  "justify-x-start": "Pack left", "justify-x-center": "Pack center", "justify-x-end": "Pack right", "justify-x-between": "Space between",
  "justify-y-start": "Pack top", "justify-y-center": "Pack middle", "justify-y-end": "Pack bottom", "justify-y-between": "Space between",
  "direction-vertical": "Vertical direction", "direction-horizontal": "Horizontal direction",
  "wrap-off": "No wrap", "wrap-on": "Wrap",
  "place-top": "Top", "place-bottom": "Bottom", "place-start": "Left", "place-end": "Right",
  gap: "Gap between items", padding: "Padding", "padding-x": "Horizontal padding", "padding-y": "Vertical padding",
  hug: "Hug contents", fill: "Fill container", columns: "Columns", radius: "Corner radius", stroke: "Stroke weight", opacity: "Opacity",
  "corner-top-left": "Top left corner", "corner-top-right": "Top right corner", "corner-bottom-left": "Bottom left corner", "corner-bottom-right": "Bottom right corner",
  "edge-left": "Left edge slant", "edge-right": "Right edge slant", slant: "Slant",
  count: "Count", max: "Maximum", "max-width": "Maximum width", size: "Size", "aspect-ratio": "Aspect ratio",
  "ratio-21-9": "Aspect ratio 21:9", "ratio-16-9": "Aspect ratio 16:9", "ratio-3-2": "Aspect ratio 3:2", "ratio-4-3": "Aspect ratio 4:3", "ratio-1-1": "Aspect ratio 1:1", "ratio-3-4": "Aspect ratio 3:4", "ratio-2-3": "Aspect ratio 2:3", "ratio-9-16": "Aspect ratio 9:16", "ratio-9-21": "Aspect ratio 9:21",
};

/** Directional glyphs swap their physical side in right-to-left ("Align left" becomes "Align right"). */
const MIRRORED_LABELS: Partial<Record<LayoutGlyphId, string>> = {
  "align-x-start": "Align right", "align-x-end": "Align left", "justify-x-start": "Pack right", "justify-x-end": "Pack left",
  "place-start": "Right", "place-end": "Left",
};

export const isLayoutGlyph = (id: string): id is LayoutGlyphId => id in SHAPES;

export function glyphLabel(id: LayoutGlyphId, rtl = false): string {
  return (rtl ? MIRRORED_LABELS[id] : undefined) ?? LABELS[id];
}

/**
 * Resolve an axis-aware glyph id: `*` stands for the axis the glyph describes ("align-*-start" becomes
 * "align-y-start" for a row). Ids without `*` pass through.
 */
export function resolveGlyphId(template: string, glyphAxis: "x" | "y"): string {
  return template.replace("*", glyphAxis);
}

export function LayoutGlyph({ id, rtl = false, className }: { id: LayoutGlyphId; rtl?: boolean; className?: string }) {
  const mirror = rtl && DIRECTIONAL_GLYPHS.has(id);
  const rotation = CORNER_ROTATIONS[id];
  return <svg className={["designer-glyph", className].filter(Boolean).join(" ")} data-glyph={id} data-mirrored={mirror || undefined} width="16" height="16" viewBox="0 0 16 16"
    fill="none" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false"
    style={mirror ? { transform: "scaleX(-1)" } : undefined}>
    {SHAPES[id].map((shape, index) => {
      if (shape.t === "line") return <line key={index} x1={shape.x1} y1={shape.y1} x2={shape.x2} y2={shape.y2} {...(shape.faint ? { opacity: 0.55 } : {})} />;
      if (shape.t === "rect") return <rect key={index} x={shape.x} y={shape.y} width={shape.w} height={shape.h} rx={0.75} {...(shape.solid ? { fill: "currentColor", fillOpacity: shape.solid } : {})} />;
      return <path key={index} d={shape.d} {...(rotation ? { transform: `rotate(${rotation} 8 8)` } : {})} {...(shape.solid ? { fill: "currentColor", fillOpacity: shape.solid } : {})} />;
    })}
  </svg>;
}
