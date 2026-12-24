import React, { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { TYPOGRAPHY_STYLE_PRESETS } from "./constants.js";
import { useCanvasGridPreference } from "./experience.js";
import "./measurement-canvas.css";

const GRID_STEP = 8;
const MAJOR_STEP = 64;
const RULER_SIZE = 28;
const SIDES = ["top", "right", "bottom", "left"] as const;
type Sides<T> = Record<(typeof SIDES)[number], T>;
type Side = (typeof SIDES)[number];
type RangeKind = "component" | "padding" | "margin" | "gap";
interface RulerBand {
  id: string;
  kind: RangeKind;
  side?: Side;
  start: number;
  size: number;
  value: number;
  /** Canvas region a hover guide outlines when the band belongs to an inner part. */
  region?: { x: number; y: number; width: number; height: number };
}
interface Inspection { axis: "x" | "y"; id: string }

interface BoxModel {
  padding: Sides<number>;
  border: Sides<number>;
  margin: Sides<number | "auto">;
}

export function readBoxModel(element: Element): BoxModel {
  const style = getComputedStyle(element);
  function length(property: string): number {
    const value = style.getPropertyValue(property);
    const number = Number(value.slice(0, -2));
    if (!value.endsWith("px") || !Number.isFinite(number)) {
      throw new Error(`Cannot measure ${property}: expected resolved CSS pixels, received "${value}".`);
    }
    return number;
  }
  function margin(side: (typeof SIDES)[number]): number | "auto" {
    const property = `margin-${side}`;
    return style.getPropertyValue(property) === "auto" ? "auto" : length(property);
  }
  return {
    padding: { top: length("padding-top"), right: length("padding-right"), bottom: length("padding-bottom"), left: length("padding-left") },
    border: { top: length("border-top-width"), right: length("border-right-width"), bottom: length("border-bottom-width"), left: length("border-left-width") },
    margin: { top: margin("top"), right: margin("right"), bottom: margin("bottom"), left: margin("left") },
  };
}

function pixels(value: number | "auto"): string {
  return value === "auto" ? value : String(Math.round(value * 100) / 100);
}

/** The space a flex or grid gap leaves between two adjacent children, in plot coordinates. */
export interface GapRegion { id: string; axis: "x" | "y"; x: number; y: number; width: number; height: number; value: number }

/**
 * Gaps of a flex or grid component: each pair of in-flow children separated by exactly the computed column-gap
 * (side by side) or row-gap (stacked). Spacing from margins or justify-content is not a gap and is not reported.
 */
export function measureGaps(element: Element, viewport: { left: number; top: number }): GapRegion[] {
  const style = getComputedStyle(element);
  if (!/(^|-)(flex|grid)$/.test(style.display)) return [];
  const column = parseFloat(style.columnGap) || 0;
  const row = parseFloat(style.rowGap) || 0;
  if (!column && !row) return [];
  const boxes = [...element.children].filter(child => {
    const childStyle = getComputedStyle(child);
    return childStyle.display !== "none" && childStyle.position !== "absolute" && childStyle.position !== "fixed";
  }).map(child => child.getBoundingClientRect()).filter(box => box.width > 0 || box.height > 0);
  const gaps = new Map<string, GapRegion>();
  const near = (a: number, b: number) => Math.abs(a - b) < 0.75;
  for (const a of boxes) for (const b of boxes) {
    if (a === b) continue;
    if (column && near(b.left - a.right, column) && Math.min(a.bottom, b.bottom) > Math.max(a.top, b.top)) {
      const top = Math.min(a.top, b.top);
      const region = { axis: "x" as const, x: a.right - viewport.left, y: top - viewport.top, width: column, height: Math.max(a.bottom, b.bottom) - top, value: column };
      gaps.set(`x:${Math.round(region.x)}:${Math.round(region.y)}`, { ...region, id: "" });
    }
    if (row && near(b.top - a.bottom, row) && Math.min(a.right, b.right) > Math.max(a.left, b.left)) {
      const left = Math.min(a.left, b.left);
      const region = { axis: "y" as const, x: left - viewport.left, y: a.bottom - viewport.top, width: Math.max(a.right, b.right) - left, height: row, value: row };
      gaps.set(`y:${Math.round(region.x)}:${Math.round(region.y)}`, { ...region, id: "" });
    }
  }
  return [...gaps.values()].sort((a, b) => a.axis.localeCompare(b.axis) || a.x - b.x || a.y - b.y)
    .map((gap, index, all) => ({ ...gap, id: `gap-${gap.axis}-${all.slice(0, index).filter(other => other.axis === gap.axis).length}` }));
}

/** Classes that are never measured as parts: layout chrome and accessibility helpers, not component anatomy. */
const UNMEASURED_ROOTS = new Set(["uxms-icon", "uxms-visually-hidden", "uxms-sr-only", "uxms-motion-frame", "uxms-canvas"]);
const MAX_DISCOVERED_PARTS = 8;

function humanizeClass(name: string): string {
  const words = name.replace(/^uxms-/, "").split(/[-_]+/).filter(Boolean);
  return words.map((word, index) => index ? word : word[0]!.toUpperCase() + word.slice(1)).join(" ");
}

/**
 * Inner parts measured when a story declares none, so every component gets the same treatment as Button and
 * Accordion: the root's own BEM elements (`uxms-checkbox__row`) and nested registry components (`uxms-button`
 * inside CodeBlock). Only parts that own padding or a gap are kept; repeated matches share one part.
 */
export function discoverParts(element: Element): Array<{ label: string; elements: Element[] }> {
  const root = [...element.classList].find(name => /^uxms-[a-z0-9-]+$/.test(name) && !name.includes("--"));
  if (!root) return [];
  const groups = new Map<string, { label: string; elements: Element[] }>();
  for (const candidate of element.querySelectorAll("[class]")) {
    if (!(candidate instanceof HTMLElement)) continue;
    const classes = [...candidate.classList];
    const own = classes.find(name => name.startsWith(`${root}__`) && !name.includes("--"));
    const nested = classes.find(name => /^uxms-[a-z0-9-]+$/.test(name) && name !== root && !UNMEASURED_ROOTS.has(name));
    const key = own ?? nested;
    if (!key) continue;
    const rect = candidate.getBoundingClientRect();
    if (rect.width < 1 || rect.height < 1) continue;
    let spacing: boolean;
    try {
      const { padding } = readBoxModel(candidate);
      spacing = SIDES.some(side => padding[side] > 0) || measureGaps(candidate, { left: 0, top: 0 }).length > 0;
    } catch {
      // A discovered element that cannot be measured is skipped; only the root's own measurement may fail loudly.
      continue;
    }
    if (!spacing) continue;
    const group = groups.get(key) ?? { label: humanizeClass(own ? key.slice(root.length + 2) : key), elements: [] };
    group.elements.push(candidate);
    groups.set(key, group);
    if (groups.size > MAX_DISCOVERED_PARTS) break;
  }
  return [...groups.values()].slice(0, MAX_DISCOVERED_PARTS);
}

/** A run of visible text and the Typography foundation style it renders in. */
export interface TextStyleMark { id: string; x: number; y: number; width: number; height: number; style: string; detail: string }

/** Presets sharing a size step are told apart by family, weight and line-height; ties keep this order (Body over Paragraph). */
const STYLE_ORDER = ["body", "p", "label", "small", "caption", "code", "tiny"];
const PRESETS = [...TYPOGRAPHY_STYLE_PRESETS].sort((a, b) => {
  const rank = (variant: string) => (STYLE_ORDER.indexOf(variant) + 1 || 99);
  return rank(a.variant) - rank(b.variant);
});
/** Presets without their own size variable use the step of the same exponent. */
const STEP_VARIABLE: Record<number, string> = { 0: "p", [-1]: "small", [-2]: "tiny" };

function round(value: number): string {
  return String(Math.round(value * 100) / 100);
}

/**
 * Names the Typography foundation style of each distinct text run inside `element`. The size must equal a style's
 * step (`--font-size-<style>`); family, weight and line-height then choose between styles on that step. Text whose
 * size matches no step is reported as "Custom", never as the nearest style. One mark per element class and style.
 */
export function readTextStyles(element: Element, viewport: { left: number; top: number }): TextStyleMark[] {
  const root = getComputedStyle(element);
  const steps = new Map<string, number>();
  for (const preset of PRESETS) {
    const variable = root.getPropertyValue(`--font-size-${preset.variant}`).trim()
      || root.getPropertyValue(`--font-size-${STEP_VARIABLE[preset.exponent] ?? preset.variant}`).trim();
    const size = parseFloat(variable);
    if (variable.endsWith("px") && Number.isFinite(size)) steps.set(preset.variant, size);
  }
  if (!steps.size) return [];
  const marks: TextStyleMark[] = [];
  const seen = new Set<string>();
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const owner = node.parentElement;
    if (!owner || !node.textContent?.trim()) continue;
    const range = document.createRange();
    range.selectNodeContents(node);
    const rects = [...range.getClientRects()].filter(rect => rect.width > 0 && rect.height > 0);
    if (!rects.length) continue;
    const style = getComputedStyle(owner);
    if (style.visibility === "hidden" || parseFloat(style.opacity) === 0 || owner.closest("[aria-hidden=true] svg, .uxms-visually-hidden, .uxms-sr-only")) continue;
    const box = { left: Math.min(...rects.map(rect => rect.left)), top: Math.min(...rects.map(rect => rect.top)),
      right: Math.max(...rects.map(rect => rect.right)), bottom: Math.max(...rects.map(rect => rect.bottom)) };
    if (box.right - box.left < 2 || owner.getBoundingClientRect().width <= 1) continue;
    const size = parseFloat(style.fontSize);
    const weight = Number(style.fontWeight) || 400;
    const lineHeight = style.lineHeight === "normal" ? undefined : parseFloat(style.lineHeight);
    const mono = /mono|courier|consolas|menlo/i.test(style.fontFamily);
    let best: { label: string; score: number } | undefined;
    for (const preset of PRESETS) {
      const step = steps.get(preset.variant);
      if (step === undefined || Math.abs(step - size) > 0.5) continue;
      const score = (mono !== (preset.fontKind === "mono") ? 10 : 0) + Math.abs(preset.weight - weight) / 100
        + (lineHeight ? Math.abs(preset.lineHeight - lineHeight / size) * 10 : 0);
      if (!best || score < best.score - 0.001) best = { label: preset.label, score };
    }
    const label = best?.label ?? "Custom";
    const detail = `${round(size)}${lineHeight ? `/${round(lineHeight)}` : ""} · ${weight}`;
    const key = `${owner.className}|${label}|${detail}`;
    if (seen.has(key)) continue;
    seen.add(key);
    marks.push({ id: `type-${marks.length}`, x: box.left - viewport.left, y: box.top - viewport.top,
      width: box.right - box.left, height: box.bottom - box.top, style: label, detail });
  }
  return marks;
}

function gapText(gaps: GapRegion[]): string {
  const values = (axis: "x" | "y") => [...new Set(gaps.filter(gap => gap.axis === axis).map(gap => `${pixels(gap.value)} px`))].join(" / ");
  const column = values("x");
  const row = values("y");
  return column && row ? `column ${column}, row ${row}` : column || row;
}

function sideValues(values: Sides<number | "auto">): string {
  return SIDES.map(side => `${side} ${pixels(values[side])}${values[side] === "auto" ? "" : " px"}`).join(", ");
}

interface MeasuredBox {
  x: number;
  y: number;
  width: number;
  height: number;
  boxModel: BoxModel;
  gaps: GapRegion[];
}

/**
 * A declared inner part (Accordion header, panel) whose own padding and gaps are annotated. The first visible match
 * carries the labels and legend; `repeats` are the other visible matches (every row), which get fills only.
 */
interface MeasuredPart extends MeasuredBox { id: string; label: string; repeats: MeasuredBox[] }

interface Measurement extends MeasuredBox {
  plotWidth: number;
  plotHeight: number;
  scrollable: boolean;
  parts: MeasuredPart[];
  texts: TextStyleMark[];
}

export function rulerTicks(length: number, origin: number): Array<{ value: number; position: number; major: boolean }> {
  const ticks = [];
  for (let value = Math.ceil(-origin / GRID_STEP) * GRID_STEP; value <= length - origin; value += GRID_STEP) {
    ticks.push({ value: Object.is(value, -0) ? 0 : value, position: origin + value, major: value % MAJOR_STEP === 0 });
  }
  return ticks;
}

function rulerBands(measurement: MeasuredBox, axis: "x" | "y"): RulerBand[] {
  const horizontal = axis === "x";
  const origin = horizontal ? measurement.x : measurement.y;
  const occupied = horizontal ? measurement.width : measurement.height;
  const { padding, border, margin } = measurement.boxModel;
  const leading = horizontal ? "left" : "top";
  const trailing = horizontal ? "right" : "bottom";
  const contentStart = origin + border[leading] + padding[leading];
  const contentEnd = origin + occupied - border[trailing] - padding[trailing];
  const ranges: RulerBand[] = [
    { id: `border-${leading}`, kind: "component", side: leading, start: origin, size: border[leading], value: border[leading] },
    { id: "content", kind: "component", start: contentStart, size: Math.max(0, contentEnd - contentStart), value: occupied },
    { id: `border-${trailing}`, kind: "component", side: trailing, start: origin + occupied - border[trailing], size: border[trailing], value: border[trailing] },
    { id: `padding-${leading}`, kind: "padding", side: leading, start: origin + border[leading], size: padding[leading], value: padding[leading] },
    { id: `padding-${trailing}`, kind: "padding", side: trailing, start: contentEnd, size: padding[trailing], value: padding[trailing] },
  ];
  for (const side of [leading, trailing] as const) {
    const value = margin[side];
    if (value !== "auto" && value !== 0) {
      const edge = side === leading ? origin : origin + occupied;
      const outside = side === leading ? edge - value : edge + value;
      ranges.push({ id: `margin-${side}`, kind: "margin", side, start: Math.min(edge, outside), size: Math.abs(value), value });
    }
  }
  for (const gap of measurement.gaps.filter(gap => gap.axis === axis)) {
    ranges.push({ id: gap.id, kind: "gap", start: horizontal ? gap.x : gap.y, size: gap.value, value: gap.value });
  }
  return ranges.filter(range => range.size > 0);
}

/**
 * Ruler bands including declared parts: each part's padding and gaps are projected like Button's own (identical spans
 * from repeated rows appear once), and blue covers only the remaining spans so colors never overlap.
 */
function measuredBands(measurement: Measurement, axis: "x" | "y"): RulerBand[] {
  const root = rulerBands(measurement, axis);
  if (!measurement.parts.length) return root;
  const seen = new Set<string>();
  const spacing: RulerBand[] = [];
  for (const part of measurement.parts) [part, ...part.repeats].forEach((box, index) => {
    const prefix = `${part.id}-${index ? `r${index}-` : ""}`;
    const { paddingBoxes } = measurementRegions(box);
    for (const band of rulerBands(box, axis)) {
      if (band.kind !== "padding" && band.kind !== "gap") continue;
      const key = `${band.kind}:${band.start.toFixed(2)}:${band.size.toFixed(2)}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const region = band.kind === "gap" ? box.gaps.find(gap => gap.id === band.id) : paddingBoxes.find(padding => padding.id === band.id);
      spacing.push({ ...band, id: `${prefix}${band.id}`, region });
    }
  });
  const own = root.filter(band => band.id !== "content");
  const origin = axis === "x" ? measurement.x : measurement.y;
  const occupied = axis === "x" ? measurement.width : measurement.height;
  const taken = [...own.filter(band => band.kind !== "margin"), ...spacing].map(band => [band.start, band.start + band.size] as const)
    .sort((a, b) => a[0] - b[0]);
  const free: Array<[number, number]> = [];
  let cursor = origin;
  for (const [start, end] of taken) {
    if (start > cursor + 0.01) free.push([cursor, start]);
    cursor = Math.max(cursor, end);
  }
  if (origin + occupied > cursor + 0.01) free.push([cursor, origin + occupied]);
  const longest = free.reduce((best, span, index) => span[1] - span[0] > free[best]![1] - free[best]![0] ? index : best, 0);
  const content = free.map(([start, end], index): RulerBand => ({
    id: index === longest ? "content" : `content-${index}`, kind: "component", start, size: end - start, value: occupied }));
  return [...own, ...content, ...spacing];
}

function MeasurementRuler({ axis, measurement, onInspect }: {
  axis: "x" | "y"; measurement: Measurement; onInspect: (inspection: Inspection | undefined) => void;
}) {
  const horizontal = axis === "x";
  const origin = horizontal ? measurement.x : measurement.y;
  const length = horizontal ? measurement.plotWidth : measurement.plotHeight;
  const occupied = horizontal ? measurement.width : measurement.height;
  const ranges = measuredBands(measurement, axis);
  function label(text: string, start: number, size: number, className: string, key: string) {
    const visibleStart = Math.max(0, start);
    const visibleEnd = Math.min(length, start + size);
    if (visibleEnd - visibleStart < text.length * 6.2 + 2) return null;
    const center = (visibleStart + visibleEnd) / 2;
    return <text key={key} className={className} data-dimension={key}
      x={horizontal ? center : undefined} y={horizontal ? 24 : undefined} textAnchor="middle"
      transform={horizontal ? undefined : `translate(24 ${center}) rotate(-90)`}>{text}</text>;
  }
  function band(range: RulerBand) {
    return <rect key={range.id} data-inspect-range={`${axis}-${range.id}`} data-kind={range.kind}
      className={range.kind === "component" ? "uxms-measurement-range" : `uxms-measurement-${range.kind}-range`}
      data-spacing={range.kind === "component" ? undefined : range.kind} data-side={range.side} data-size={range.value}
      x={horizontal ? range.start : RULER_SIZE / 2} y={horizontal ? RULER_SIZE / 2 : range.start}
      width={horizontal ? range.size : RULER_SIZE / 2} height={horizontal ? RULER_SIZE / 2 : range.size}
      onMouseEnter={() => onInspect({ axis, id: range.id })} onMouseLeave={() => onInspect(undefined)} />;
  }
  const content = ranges.find(range => range.id === "content");
  return <svg className={`uxms-measurement-ruler uxms-measurement-ruler--${axis}`} aria-hidden="true" focusable="false"
    width={horizontal ? length : RULER_SIZE} height={horizontal ? RULER_SIZE : length}>
    <g data-axis={axis}>{ranges.filter(range => range.kind !== "margin").map(band)}</g>
    {ranges.filter(range => range.kind === "margin").map(band)}
    {rulerTicks(length, origin).map(tick => <g key={tick.value} data-coordinate={tick.value}>
      <line className={tick.major ? "uxms-measurement-tick uxms-measurement-tick--major" : "uxms-measurement-tick"}
        x1={horizontal ? tick.position : RULER_SIZE} x2={horizontal ? tick.position : tick.major ? 14 : 21}
        y1={horizontal ? RULER_SIZE : tick.position} y2={horizontal ? tick.major ? 14 : 21 : tick.position} />
      {tick.major && <text
        x={horizontal ? Math.min(tick.position + 3, length - 3) : undefined} y={horizontal ? 10 : undefined}
        textAnchor={horizontal && tick.position > length - 28 ? "end" : undefined}
        transform={horizontal ? undefined : `translate(10 ${tick.position - 3}) rotate(-90)`}>{tick.value}</text>}
    </g>)}
    <line className="uxms-measurement-origin" data-origin={axis}
      x1={horizontal ? origin : 12} x2={horizontal ? origin : RULER_SIZE}
      y1={horizontal ? 12 : origin} y2={horizontal ? RULER_SIZE : origin} />
    {content && label(pixels(occupied), content.start, content.size, "uxms-measurement-size-label", axis)}
    {ranges.filter(range => range.kind !== "component").map(range => label(pixels(range.value), range.start, range.size,
      `uxms-measurement-${range.kind}-label`, range.id))}
  </svg>;
}

function measurementRegions(measurement: MeasuredBox) {
  const { x, y, width, height, boxModel: { padding, border, margin } } = measurement;
  const innerX = x + border.left;
  const innerY = y + border.top;
  const innerWidth = Math.max(0, width - border.left - border.right);
  const innerHeight = Math.max(0, height - border.top - border.bottom);
  const contentHeight = Math.max(0, innerHeight - padding.top - padding.bottom);
  const contentY = innerY + padding.top;
  const paddingBoxes = [
    { id: "padding-top", side: "top", x: innerX, y: innerY, width: innerWidth, height: padding.top },
    { id: "padding-bottom", side: "bottom", x: innerX, y: innerY + innerHeight - padding.bottom, width: innerWidth, height: padding.bottom },
    { id: "padding-left", side: "left", x: innerX, y: contentY, width: padding.left, height: contentHeight },
    { id: "padding-right", side: "right", x: innerX + innerWidth - padding.right, y: contentY, width: padding.right, height: contentHeight },
  ];
  const margins = SIDES.flatMap(side => {
    const value = margin[side];
    if (value === "auto" || value === 0) return [];
    const horizontal = side === "left" || side === "right";
    const edge = side === "left" ? x : side === "right" ? x + width : side === "top" ? y : y + height;
    const outside = side === "left" || side === "top" ? edge - value : edge + value;
    return [{ id: `margin-${side}`, side, x: horizontal ? Math.min(edge, outside) : x, y: horizontal ? y : Math.min(edge, outside),
      width: horizontal ? Math.abs(value) : width, height: horizontal ? height : Math.abs(value) }];
  });
  return { paddingBoxes, margins };
}

/** Content box of a part; on light parts it stands in for the blue that Button's own fill shows between its padding. */
function partContent({ x, y, width, height, boxModel: { padding, border } }: MeasuredBox) {
  return { x: x + border.left + padding.left, y: y + border.top + padding.top,
    width: Math.max(0, width - border.left - border.right - padding.left - padding.right),
    height: Math.max(0, height - border.top - border.bottom - padding.top - padding.bottom) };
}

function RulerGuides({ measurement, inspection }: { measurement: Measurement; inspection: Inspection }) {
  const band = measuredBands(measurement, inspection.axis).find(range => range.id === inspection.id);
  const regions = measurementRegions(measurement);
  const region = band?.kind === "component" ? measurement : band?.region
    ?? [...regions.paddingBoxes, ...regions.margins, ...measurement.gaps].find(region => region.id === inspection.id);
  if (!band || !region) return null;
  const start = band.kind === "component" ? inspection.axis === "x" ? measurement.x : measurement.y : band.start;
  const end = start + (band.kind === "component" ? inspection.axis === "x" ? measurement.width : measurement.height : band.size);
  const path = inspection.axis === "x"
    ? `M ${start} 0 V ${region.y + region.height} M ${end} 0 V ${region.y + region.height}`
    : `M 0 ${start} H ${region.x + region.width} M 0 ${end} H ${region.x + region.width}`;
  return <svg className="uxms-measurement-guides" data-guide={`${inspection.axis}-${inspection.id}`} data-kind={band.kind}
    aria-hidden="true" focusable="false">
    <path d={path} />
    <rect x={region.x} y={region.y} width={region.width} height={region.height} />
  </svg>;
}

interface AnnotationDimension {
  id: string;
  axis: "x" | "y";
  kind: "padding" | "gap" | "component";
  start: number;
  size: number;
  text: string;
  /** Edge the extension lines leave from: the owner's top (x axis) or left (y axis). */
  edge: number;
  side?: Side;
  part?: string;
}
interface LabelBox { x: number; y: number; width: number; height: number }
interface PlacedDimension extends AnnotationDimension {
  line: number;
  textX: number;
  textY: number;
  rotated: boolean;
  box: LabelBox;
}

function annotationLayout(dimensions: AnnotationDimension[], bounds: Record<string, LabelBox>, measurement: Measurement, compact = false): PlacedDimension[] {
  const placed: PlacedDimension[] = [];
  function intersects(a: LabelBox, b: LabelBox, gap: number) {
    return a.x < b.x + b.width + gap && a.x + a.width + gap > b.x
      && a.y < b.y + b.height + gap && a.y + a.height + gap > b.y;
  }
  function lineBox(dimension: PlacedDimension): LabelBox {
    return dimension.axis === "x"
      ? { x: dimension.start, y: dimension.line - 4, width: dimension.size, height: 8 }
      : { x: dimension.line - 4, y: dimension.start, width: 8, height: dimension.size };
  }
  for (const dimension of dimensions) {
    const glyph = bounds[dimension.id]!;
    const horizontal = dimension.axis === "x";
    const callout = !horizontal && compact;
    const origin = horizontal ? measurement.y : measurement.x;
    const center = dimension.start + dimension.size / 2;
    let offset = 12;
    if (dimension.kind === "component" && !callout) {
      for (const previous of placed.filter(item => item.kind !== "component")) {
        offset = Math.max(offset, origin - (horizontal ? previous.box.y : previous.box.x) + 12);
      }
    }
    let candidate: PlacedDimension;
    do {
      const line = callout ? measurement.x - (dimension.kind !== "component" ? 8 : 20) : origin - offset;
      const below = callout && dimension.side === "bottom";
      const box: LabelBox = horizontal || callout ? {
        x: Math.max(8, Math.min(measurement.plotWidth - glyph.width - 8,
          (callout ? line : center) - glyph.width / 2)),
        y: callout && below ? measurement.y + measurement.height + offset : (callout ? measurement.y - offset : line) - 8 - glyph.height,
        width: glyph.width, height: glyph.height,
      } : {
        x: line - 8 - glyph.height, y: center - glyph.width / 2,
        width: glyph.height, height: glyph.width,
      };
      candidate = { ...dimension, line, box, rotated: !horizontal && !callout,
        textX: horizontal || callout ? box.x - glyph.x : box.x - glyph.y,
        textY: horizontal || callout ? box.y - glyph.y : box.y + glyph.x + glyph.width };
      offset += glyph.height + 16;
    } while (placed.some(previous => intersects(candidate.box, previous.box, 8)
      || intersects(candidate.box, lineBox(previous), 2)
      || (!callout && intersects(lineBox(candidate), previous.box, 2))));
    placed.push(candidate);
  }
  // Full-width previews keep narrow side gutters: move vertical labels into exterior callouts.
  // Inner-part vertical padding stays as fills plus legend there; stacked callouts would be unreadable.
  return !compact && placed.some(item => item.axis === "y" && item.box.x < 4)
    ? annotationLayout(dimensions.filter(item => !(item.part && item.axis === "y")), bounds, measurement, true) : placed;
}

interface PlacedTextStyle { mark: TextStyleMark; text: string; dot: { x: number; y: number }; label?: { x: number; y: number }; path?: string; number?: number }

/**
 * Typography callouts: a grey dot on each text run with a leader to its style name. Labels sit in the free space to the
 * right of the component; without it they stack in rows below the component and its dimension labels. When neither fits
 * above the legend, each run gets a numbered dot and the legend lists the numbered styles.
 */
function typographyLayout(measurement: Measurement, placed: PlacedDimension[], legendLines: number): PlacedTextStyle[] {
  const { x, y, width, height, plotWidth, plotHeight, texts } = measurement;
  if (!texts.length) return [];
  const labels = texts.map(mark => `${mark.style} · ${mark.detail}`);
  const widest = Math.max(...labels.map(text => text.length * 6.2));
  const right = x + width;
  if (plotWidth - right >= widest + 40) {
    let previous = -Infinity;
    return texts.map((mark, index) => ({ mark, index })).sort((a, b) => a.mark.y - b.mark.y).map(({ mark, index }) => {
      const dot = { x: mark.x + mark.width + 4, y: mark.y + mark.height / 2 };
      const labelY = Math.max(dot.y, previous + 16);
      previous = labelY;
      const label = { x: right + 28, y: labelY };
      return { mark, text: labels[index]!, dot, label, path: `M ${dot.x} ${dot.y} H ${right + 12} L ${label.x - 4} ${label.y}` };
    });
  }
  const below = Math.max(y + height, ...placed.map(item => item.box.y > y + height / 2 ? item.box.y + item.box.height : -Infinity));
  const rows = texts.length;
  const legendTop = plotHeight - (legendLines + rows) * 16 - 32;
  if (below + 24 + rows * 16 > legendTop) {
    return texts.map((mark, index) => ({ mark, text: labels[index]!, number: index + 1, dot: { x: mark.x + mark.width + 8, y: mark.y + Math.min(8, mark.height / 2) } }));
  }
  return texts.map((mark, index) => {
    // Earlier rows keep their leaders furthest along the line, so later leaders never cross an earlier label.
    const lineX = Math.min(mark.x + mark.width - 2, mark.x + 4 + (rows - 1 - index) * 8);
    const labelY = below + 24 + index * 16;
    const label = { x: Math.max(8, Math.min(plotWidth - labels[index]!.length * 6.2 - 8, lineX + 6)), y: labelY };
    const dot = { x: lineX, y: mark.y + mark.height - 1 };
    return { mark, text: labels[index]!, dot, label, path: `M ${dot.x} ${dot.y} V ${labelY - 4} H ${label.x - 2}` };
  });
}

function MeasurementAnnotations({ measurement }: { measurement: Measurement }) {
  const { x, y, width, height, gaps, parts, boxModel: { padding, margin } } = measurement;
  const { margins } = measurementRegions(measurement);
  const owners: Array<{ prefix: string; part?: string; box: MeasuredBox }> = [
    { prefix: "", box: measurement },
    ...parts.map(part => ({ prefix: `${part.id}-`, part: part.id, box: part })),
  ];
  const svg = useRef<SVGSVGElement>(null);
  const [bounds, setBounds] = useState<Record<string, LabelBox>>({});
  const dimensions: AnnotationDimension[] = owners.flatMap(({ prefix, part, box }) => {
    const owned: AnnotationDimension[] = (["x", "y"] as const).flatMap(axis => rulerBands(box, axis)
      .filter(band => band.kind === "padding")
      .map(band => ({ id: `${prefix}${band.id}`, axis, kind: "padding" as const, start: band.start, size: band.size,
        text: `${pixels(band.value)} px`, edge: axis === "x" ? box.y : box.x, side: band.side, part })));
    // Gaps repeat between every pair of children; one dimension per axis names the value.
    for (const axis of ["x", "y"] as const) {
      const gap = box.gaps.find(candidate => candidate.axis === axis);
      if (gap) owned.push({ id: `${prefix}${gap.id}`, axis, kind: "gap", start: axis === "x" ? gap.x : gap.y, size: gap.value,
        text: `${pixels(gap.value)} px`, edge: axis === "x" ? gap.y : gap.x, part });
    }
    return owned;
  });
  dimensions.push(
    { id: "width", axis: "x", kind: "component", start: x, size: width, text: `${pixels(width)} px`, edge: y },
    { id: "height", axis: "y", kind: "component", start: y, size: height, text: `${pixels(height)} px`, edge: x },
  );
  const labelKey = dimensions.map(dimension => `${dimension.id}:${dimension.text}`).join("|");
  useLayoutEffect(() => {
    const labels = svg.current!.querySelectorAll<SVGTextElement>("[data-annotation-label]");
    function measureLabels() {
      const next: Record<string, LabelBox> = {};
      for (const label of labels) {
        const box = label.getBBox();
        next[label.dataset.annotationLabel!] = { x: box.x, y: box.y, width: box.width, height: box.height };
      }
      setBounds(previous => Object.keys(previous).length === Object.keys(next).length
        && Object.entries(next).every(([id, box]) => {
          const before = previous[id];
          return before && (["x", "y", "width", "height"] as const).every(key => Math.abs(before[key] - box[key]) < 0.01);
        }) ? previous : next);
    }
    const observer = new ResizeObserver(measureLabels);
    for (const label of labels) observer.observe(label);
    measureLabels();
    return () => observer.disconnect();
  }, [labelKey]);
  const layout = dimensions.every(dimension => bounds[dimension.id])
    ? annotationLayout(dimensions, bounds, measurement) : undefined;
  const legendLines = (parts.length === 0 || SIDES.some(side => padding[side] !== 0) ? 1 : 0) + (SIDES.some(side => margin[side] !== 0) ? 1 : 0)
    + (gaps.length > 0 ? 1 : 0) + parts.reduce((count, part) => count + (part.gaps.length ? 1 : 0)
      + (part.gaps.length === 0 || SIDES.some(side => part.boxModel.padding[side] !== 0) ? 1 : 0), 0);
  const typography = layout ? typographyLayout(measurement, layout, legendLines) : [];
  return <>
    <svg ref={svg} className="uxms-measurement-annotations" aria-hidden="true" focusable="false">
      {[...owners, ...parts.flatMap(part => part.repeats.map((box, index) => ({ prefix: `${part.id}-r${index + 1}-`, part: part.id, box })))].flatMap(({ prefix, part, box }) => [
        ...(part ? [partContent(box)].filter(region => region.width > 0 && region.height > 0).map(region =>
          <rect key={`${prefix}content`} data-annotation={`${prefix}content`} data-part={part}
            className="uxms-measurement-content-range" x={region.x} y={region.y} width={region.width} height={region.height} />) : []),
        ...measurementRegions(box).paddingBoxes.filter(region => region.width > 0 && region.height > 0).map(region =>
          <rect key={`${prefix}${region.side}`} data-annotation={`${prefix}padding-${region.side}`} data-part={part}
            className="uxms-measurement-padding-range" x={region.x} y={region.y} width={region.width} height={region.height} />),
        ...box.gaps.map(gap => <rect key={`${prefix}${gap.id}`} data-annotation={`${prefix}${gap.id}`} data-part={part}
          className="uxms-measurement-gap-range" x={gap.x} y={gap.y} width={gap.width} height={gap.height} />),
      ])}
      {margins.map(box => <rect key={box.side} data-annotation={`margin-${box.side}`} className="uxms-measurement-margin-range"
        x={box.x} y={box.y} width={box.width} height={box.height} />)}
      {layout?.map(dimension => {
        const { axis, start, size, line, box, rotated, edge } = dimension;
        const end = start + size;
        const caps = axis === "x"
          ? `M ${start} ${line - 4} v 8 M ${start} ${line} H ${end} M ${end} ${line - 4} v 8`
          : `M ${line - 4} ${start} h 8 M ${line} ${start} V ${end} M ${line - 4} ${end} h 8`;
        const callout = axis === "y" && !rotated;
        const leader = callout
          ? `M ${line} ${start + size / 2} V ${box.y < y ? box.y + box.height + 4 : box.y - 4} H ${box.x + box.width / 2}`
          : axis === "x"
            ? `M ${start} ${edge - 2} V ${line + 4} M ${end} ${edge - 2} V ${line + 4}`
            : `M ${edge - 2} ${start} H ${line + 4} M ${edge - 2} ${end} H ${line + 4}`;
        return <g key={dimension.id} data-annotation-dimension={dimension.id} data-kind={dimension.kind} data-part={dimension.part}>
          <path className="uxms-measurement-extension-line" d={leader} />
          <path className="uxms-measurement-dimension-line" d={caps} />
        </g>;
      })}
      {dimensions.map(dimension => {
        const position = layout?.find(item => item.id === dimension.id);
        return <text key={dimension.id} data-annotation-label={dimension.id} data-part={dimension.part}
          data-padding-value={dimension.kind === "padding" ? dimension.side : undefined}
          data-gap-value={dimension.kind === "gap" ? dimension.axis : undefined}
          className={dimension.kind === "component" ? "uxms-measurement-annotation-label" : `uxms-measurement-${dimension.kind}-value`}
          visibility={position ? undefined : "hidden"}
          transform={position ? `translate(${position.textX} ${position.textY})${position.rotated ? " rotate(-90)" : ""}` : undefined}
          textAnchor="middle">{dimension.text}</text>;
      })}
      {typography.map(({ mark, text, dot, label, path, number }) => <g key={mark.id} className="uxms-measurement-type" data-type-style={mark.style}>
        {path && <path className="uxms-measurement-type-line" d={path} />}
        {number === undefined
          ? <circle className="uxms-measurement-type-dot" cx={dot.x} cy={dot.y} r={2} />
          : <><circle className="uxms-measurement-type-marker" cx={dot.x} cy={dot.y} r={7} />
            <text className="uxms-measurement-type-number" x={dot.x} y={dot.y} textAnchor="middle" dominantBaseline="central">{number}</text></>}
        {label && <text className="uxms-measurement-type-label" x={label.x} y={label.y} dominantBaseline="middle">{text}</text>}
      </g>)}
    </svg>
    <div className="uxms-measurement-legend" aria-hidden="true">
      {(parts.length === 0 || SIDES.some(side => padding[side] !== 0)) && <div className="uxms-measurement-padding-label">Padding: {sideValues(padding)}</div>}
      {SIDES.some(side => margin[side] !== 0) && <div className="uxms-measurement-margin-label">Margin: {sideValues(margin)}</div>}
      {gaps.length > 0 && <div className="uxms-measurement-gap-label">Gap: {gapText(gaps)}</div>}
      {parts.map(part => <React.Fragment key={part.id}>
        {(part.gaps.length === 0 || SIDES.some(side => part.boxModel.padding[side] !== 0)) && <div className="uxms-measurement-padding-label" data-part={part.id}>{part.label} padding: {sideValues(part.boxModel.padding)}</div>}
        {part.gaps.length > 0 && <div className="uxms-measurement-gap-label" data-part={part.id}>{part.label} gap: {gapText(part.gaps)}</div>}
      </React.Fragment>)}
      {typography.filter(item => item.number !== undefined).map(item => <div key={item.mark.id} className="uxms-measurement-type-legend">{item.number} {item.text}</div>)}
    </div>
  </>;
}

export function MeasurementCanvas({ target, parts, direction = "ltr", annotations = false, gridEnabled = false, onGridChange, grid: localGrid, children }: {
  target: string; parts?: Array<{ selector: string; label: string }>; direction?: "ltr" | "rtl"; annotations?: boolean; gridEnabled?: boolean; onGridChange?: (enabled: boolean) => void;
  /** A locally owned Grid state (Docs preview windows); it never touches the shared toolbar preference. */
  grid?: "on" | "off"; children: ReactNode;
}) {
  const partsKey = JSON.stringify(parts ?? []);
  const plot = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const descriptionId = useId();
  const [measurement, setMeasurement] = useState<Measurement>();
  const [inspection, setInspection] = useState<Inspection>();
  const active = Boolean(measurement);
  const preferredGrid = useCanvasGridPreference(gridEnabled, localGrid ? undefined : onGridChange, active && !localGrid);
  const grid = localGrid ?? preferredGrid;
  const refresh = useRef<() => void>();

  useEffect(() => {
    const plotElement = plot.current!;
    const contentElement = content.current!;
    let animationFrame = 0;
    let observed: Element | undefined;
    const resize = new ResizeObserver(schedule);

    function measure() {
      const candidates = contentElement.querySelectorAll(target);
      const element = candidates[0];
      const frameElement = contentElement.firstElementChild;
      // Comparison specimens keep their original layout; only a single component root is measured, optionally inside
      // plain unclassed <div> sizing wrappers that hold nothing else.
      let wrapper = element?.parentElement;
      while (wrapper && wrapper !== frameElement && wrapper.tagName === "DIV" && !wrapper.classList.length && wrapper.childElementCount === 1) wrapper = wrapper.parentElement;
      if (candidates.length !== 1 || !element || wrapper !== frameElement || frameElement?.childElementCount !== 1) {
        setMeasurement(undefined);
        if (observed) resize.unobserve(observed);
        observed = undefined;
        return;
      }
      if (observed !== element) {
        if (observed) resize.unobserve(observed);
        resize.observe(element);
        observed = element;
      }
      const box = element.getBoundingClientRect();
      const viewport = plotElement.getBoundingClientRect();
      const declared: Array<{ selector: string; label: string }> = JSON.parse(partsKey);
      const groups = declared.length
        ? declared.map(({ selector, label }) => ({ label, elements: [...element.querySelectorAll(selector)] }))
        : discoverParts(element);
      const measuredParts = groups.flatMap(({ label, elements }, index): MeasuredPart[] => {
        const instances = elements.flatMap((candidate): MeasuredBox[] => {
          const rect = candidate.getBoundingClientRect();
          if (rect.width <= 0 || rect.height <= 0) return [];
          return [{ x: rect.left - viewport.left, y: rect.top - viewport.top, width: rect.width, height: rect.height,
            boxModel: readBoxModel(candidate), gaps: measureGaps(candidate, viewport) }];
        });
        const [first, ...repeats] = instances;
        return first ? [{ ...first, id: `part-${index}`, label, repeats }] : [];
      });
      const next: Measurement = {
        x: box.left - viewport.left,
        y: box.top - viewport.top,
        width: box.width,
        height: box.height,
        plotWidth: viewport.width,
        plotHeight: viewport.height,
        scrollable: plotElement.scrollWidth > plotElement.clientWidth + 1 || plotElement.scrollHeight > plotElement.clientHeight + 1,
        boxModel: readBoxModel(element),
        gaps: measureGaps(element, viewport),
        parts: measuredParts,
        texts: readTextStyles(element, viewport),
      };
      setMeasurement(previous => previous && JSON.stringify(previous) === JSON.stringify(next) ? previous : next);
    }

    function schedule() {
      cancelAnimationFrame(animationFrame);
      animationFrame = requestAnimationFrame(measure);
    }

    refresh.current = schedule;
    resize.observe(plotElement);
    const mutations = new MutationObserver(schedule);
    mutations.observe(contentElement, { childList: true, subtree: true, characterData: true, attributes: true });
    plotElement.addEventListener("scroll", schedule);
    window.addEventListener("resize", schedule);
    document.fonts?.addEventListener("loadingdone", schedule);
    measure();
    return () => {
      cancelAnimationFrame(animationFrame);
      resize.disconnect();
      mutations.disconnect();
      plotElement.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      document.fonts?.removeEventListener("loadingdone", schedule);
      refresh.current = undefined;
    };
  }, [target, partsKey]);
  useEffect(() => { refresh.current?.(); }, [children, direction]);
  useEffect(() => { setInspection(undefined); }, [grid, active, target]);

  const gridStyle: CSSProperties & { "--uxms-measurement-origin-x"?: string; "--uxms-measurement-origin-y"?: string } = measurement ? {
    "--uxms-measurement-origin-x": `${measurement.x}px`,
    "--uxms-measurement-origin-y": `${measurement.y}px`,
  } : {};

  return <div className="uxms-measurement-canvas" data-active={measurement ? "true" : "false"} data-grid={grid}
    onKeyDown={event => { if (event.key === "Escape") setInspection(undefined); }}>
    {measurement && <>
      {grid === "on" && <>
        <div className="uxms-measurement-corner" aria-hidden="true">px</div>
        <MeasurementRuler axis="x" measurement={measurement} onInspect={setInspection} />
        <MeasurementRuler axis="y" measurement={measurement} onInspect={setInspection} />
      </>}
      {annotations && <MeasurementAnnotations measurement={measurement} />}
      {grid === "on" && inspection && <RulerGuides measurement={measurement} inspection={inspection} />}
    </>}
    <div ref={plot} className="uxms-measurement-plot" style={gridStyle} data-grid={grid}
      role={measurement ? "region" : undefined} aria-label={measurement ? "Component preview" : undefined}
      aria-describedby={measurement ? descriptionId : undefined} tabIndex={measurement?.scrollable ? 0 : undefined}>
      <div ref={content} className="uxms-measurement-content" dir={direction}>{children}</div>
    </div>
    {measurement && <output id={descriptionId} className="uxms-measurement-description" aria-live="off">
      Width {Math.round(measurement.width * 100) / 100} px; height {Math.round(measurement.height * 100) / 100} px. Component origin: 0, 0.
      {" "}Padding: {sideValues(measurement.boxModel.padding)}. Margin: {sideValues(measurement.boxModel.margin)}.
      {measurement.gaps.length > 0 && ` Gap: ${gapText(measurement.gaps)}.`}
      {measurement.parts.map(part => `${part.gaps.length === 0 || SIDES.some(side => part.boxModel.padding[side] !== 0) ? ` ${part.label} padding: ${sideValues(part.boxModel.padding)}.` : ""}${part.gaps.length ? ` ${part.label} gap: ${gapText(part.gaps)}.` : ""}`).join("")}
      {measurement.texts.length > 0 && ` Text styles: ${measurement.texts.map(mark => `${mark.style} ${mark.detail}`).join(", ")}.`}
    </output>}
  </div>;
}
