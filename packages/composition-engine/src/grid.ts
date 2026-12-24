import { cssVarName, resolvedCssValue, type ResolveResult } from "@uxms/token-resolver";
import {
  LAYOUT_MAX_WIDTH_PATH,
  LAYOUT_ROW_GAP_PATH,
  LAYOUT_SIZES,
  LAYOUT_VIEWPORTS,
  MACRO_GRID,
  layoutColumnsPath,
  layoutGutterPath,
  layoutMarginPath,
  layoutSpanPath,
  type LayoutSize,
  type LayoutViewport,
} from "@uxms/token-registry";

/**
 * The Unified Grid compiler. Designers assign a semantic size token (`size-half`); the compiler emits the column span
 * for every viewport, the macro grid's media queries and the mobile collapse of micro grids. Every length it writes is
 * a token reference: breakpoints come from the primitive breakpoint tokens, never from literals in this file.
 */

/** Multi-row data that must use a localized CSS grid, never flexbox. */
export const DATA_CONTENT = ["form", "table", "ledger"] as const;
export type DataContent = (typeof DATA_CONTENT)[number];

const ref = (path: string) => `var(${cssVarName(path)})`;

/** Accepts the designer token (`size-half`) or its bare id (`half`). */
export function parseLayoutSize(token: string): LayoutSize {
  const id = token.trim().replace(/^size-/, "");
  const match = LAYOUT_SIZES.find(item => item.size === id);
  if (!match) throw new Error(`Unknown layout size "${token}": use one of ${LAYOUT_SIZES.map(item => `size-${item.size}`).join(", ")}.`);
  return match.size;
}

export interface LayoutPlacement {
  size: LayoutSize;
  /** Columns spanned per viewport (desktop 12, tablet 8, mobile 4 columns). */
  spans: Record<LayoutViewport, number>;
  /** Bypasses the outer layout margins. */
  bleed: boolean;
  /** Data attribute the compiled macro grid reads. */
  attributes: { "data-layout-size": LayoutSize };
}

/** Resolves a size token to its spans. `size-full-bleed` is vetoed on forms and data. */
export function layoutPlacement(token: string, options: { content?: DataContent } = {}): LayoutPlacement {
  const size = parseLayoutSize(token);
  const definition = LAYOUT_SIZES.find(item => item.size === size)!;
  if (definition.bleed && options.content) {
    throw new Error(`size-${size} is vetoed on ${options.content} content: data must respect the layout margins; use size-full-width.`);
  }
  return { size, spans: { ...definition.spans }, bleed: Boolean(definition.bleed), attributes: { "data-layout-size": size } };
}

function breakpointPx(result: ResolveResult, id: string): number {
  const css = resolvedCssValue(result, `breakpoint.${id}`);
  const match = css && /^(\d+(?:\.\d+)?)px$/.exec(css);
  if (!match) throw new Error(`Breakpoint token breakpoint.${id} must resolve to a pixel dimension.`);
  return Number(match[1]);
}

/** Mobile-first media conditions: mobile is the base, tablet and desktop start at their breakpoint tokens. */
export function layoutMediaQueries(result: ResolveResult): Record<LayoutViewport, string | undefined> {
  return Object.fromEntries(LAYOUT_VIEWPORTS.map(viewport => {
    const breakpoint = MACRO_GRID[viewport].breakpoint;
    return [viewport, breakpoint ? `(min-width: ${breakpointPx(result, breakpoint)}px)` : undefined];
  })) as Record<LayoutViewport, string | undefined>;
}

/** Below the tablet breakpoint (< 768px by default). */
export function mobileMediaQuery(result: ResolveResult): string {
  return `(max-width: ${breakpointPx(result, MACRO_GRID.tablet.breakpoint!) - 0.02}px)`;
}

const rule = (selector: string, declarations: Record<string, string>) =>
  `${selector} {\n${Object.entries(declarations).map(([property, value]) => `  ${property}: ${value};`).join("\n")}\n}`;
const indent = (css: string) => css.split("\n").map(line => `  ${line}`).join("\n");

/**
 * Stylesheet for the macro grid on `selector`. Children opt into a span with `data-layout-size`; unsized children span
 * the full width. Below max-width the grid is fluid edge to edge minus the margins; beyond it the inline margins become
 * auto and centre the layout.
 */
export function compileMacroGridCss(result: ResolveResult, selector = ".uxms-macro-grid"): string {
  const queries = layoutMediaQueries(result);
  const viewportRules = (viewport: LayoutViewport) => [
    rule(selector, {
      "--_layout-columns": ref(layoutColumnsPath(viewport)),
      "--_layout-margin": ref(layoutMarginPath(viewport)),
      "--_layout-gutter": ref(layoutGutterPath(viewport)),
    }),
    ...LAYOUT_SIZES.map(({ size }) => rule(`${selector} > [data-layout-size="${size}"]`, { "grid-column": `span ${ref(layoutSpanPath(size, viewport))}` })),
  ].join("\n");
  const base = [
    rule(selector, {
      "box-sizing": "border-box",
      display: "grid",
      "grid-template-columns": "repeat(var(--_layout-columns), minmax(0, 1fr))",
      "column-gap": "var(--_layout-gutter)",
      "row-gap": ref(LAYOUT_ROW_GAP_PATH),
      "inline-size": "100%",
      "max-inline-size": ref(LAYOUT_MAX_WIDTH_PATH),
      "margin-inline": "auto",
      "padding-inline": "var(--_layout-margin)",
    }),
    rule(`${selector} > *`, { "min-inline-size": "0", "grid-column": "1 / -1" }),
    rule(`${selector} > [data-layout-size="full-bleed"]`, { "margin-inline": "calc(-1 * var(--_layout-margin))" }),
  ];
  return [
    ...base,
    viewportRules("mobile"),
    ...(["tablet", "desktop"] as const).map(viewport => `@media ${queries[viewport]} {\n${indent(viewportRules(viewport))}\n}`),
  ].join("\n");
}

/* Micro grid ----------------------------------------------------------------------------------- */

export interface MicroGridSpec {
  content: DataContent;
  /** Column count, or fluid tracks (`1fr`, `2fr`, `minmax(0, 1fr)`, `minmax(min-content, 1fr)`). */
  columns: number | readonly string[];
  /** Standard uses gap-inline-md; Tight uses gap-inline-sm. */
  columnGap?: "standard" | "tight";
  /** Field separates stacked fields (gap-stack-md); Label joins a label to its input (gap-stack-sm). */
  rowGap?: "field" | "label";
}

export interface CompiledMicroGrid {
  /** Base declarations (kebab-case), as `governStyle` emits them. */
  style: Record<string, string>;
  /** Base rule plus, above two columns, the mobile collapse to a single column. */
  css: string;
  columns: number;
  collapses: boolean;
}

const FLUID_TRACK = /^(?:\d*\.?\d+fr|minmax\(\s*(?:0|auto|min-content|max-content)\s*,\s*\d*\.?\d+fr\s*\))$/;

/** Internal component scaffolding for key-value pairs, ledgers and multi-input forms. */
export function compileMicroGrid(spec: MicroGridSpec, result: ResolveResult, selector: string): CompiledMicroGrid {
  if (!(DATA_CONTENT as readonly string[]).includes(spec.content)) throw new Error(`Unknown micro grid content "${spec.content}".`);
  let template: string;
  let columns: number;
  if (typeof spec.columns === "number") {
    if (!Number.isInteger(spec.columns) || spec.columns < 1 || spec.columns > 12) throw new Error(`Micro grid columns must be a whole number from 1 to 12, not ${spec.columns}.`);
    columns = spec.columns;
    template = `repeat(${columns}, minmax(0, 1fr))`;
  } else {
    const invalid = spec.columns.find(track => !FLUID_TRACK.test(track.trim()));
    if (!spec.columns.length || invalid !== undefined) throw new Error(`Micro grid track "${invalid ?? ""}" is not fluid: use 1fr or minmax(0, 1fr) tracks.`);
    columns = spec.columns.length;
    template = spec.columns.map(track => track.trim()).join(" ");
  }
  const style = {
    display: "grid",
    "grid-template-columns": template,
    "column-gap": ref(`semantic.gap.inline.${spec.columnGap === "tight" ? "sm" : "md"}`),
    "row-gap": ref(`semantic.gap.stack.${spec.rowGap === "label" ? "sm" : "md"}`),
  };
  const collapses = columns > 2;
  const css = [
    rule(selector, style),
    ...(collapses ? [`@media ${mobileMediaQuery(result)} {\n${indent(rule(selector, { "grid-template-columns": "minmax(0, 1fr)" }))}\n}`] : []),
  ].join("\n");
  return { style, css, columns, collapses };
}

/** Top-level tracks of a grid-template-columns value; `repeat(n, …)` expands, auto-fill/auto-fit returns undefined. */
export function gridTrackCount(value: string): number | undefined {
  const tracks: string[] = [];
  let depth = 0;
  let current = "";
  for (const char of value.trim()) {
    if (char === "(") depth += 1;
    if (char === ")") depth -= 1;
    if (/\s/.test(char) && depth === 0) { if (current) tracks.push(current); current = ""; continue; }
    current += char;
  }
  if (current) tracks.push(current);
  let count = 0;
  for (const track of tracks) {
    if (/^\[.*\]$/.test(track)) continue;
    const repeat = /^repeat\(\s*([^,]+),(.*)\)$/.exec(track);
    if (!repeat) { count += 1; continue; }
    const times = Number(repeat[1]!.trim());
    if (!Number.isInteger(times)) return undefined;
    count += times * (gridTrackCount(repeat[2]!) ?? Number.NaN);
  }
  return Number.isNaN(count) ? undefined : count;
}
