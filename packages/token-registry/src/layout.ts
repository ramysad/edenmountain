import type { GapStep } from "./gap.js";
import type { DesignToken, TokenGroup } from "./types.js";

/**
 * The Unified Grid. The macro grid places containers on the page (12/8/4 fluid columns); semantic size tokens decide
 * how many columns a container spans at each viewport. Margins and gutters alias the spacing and Inline gap scales, so
 * the grid follows edits to the base unit and never introduces its own pixel values.
 */
export const LAYOUT_VIEWPORTS = ["desktop", "tablet", "mobile"] as const;
export type LayoutViewport = (typeof LAYOUT_VIEWPORTS)[number];

export interface MacroGridViewport {
  label: string;
  columns: number;
  /** Semantic spacing step for the outer layout margins. */
  margin: "sm" | "lg" | "xl";
  /** Semantic Inline gap step for the column gutters. */
  gutter: Extract<GapStep, "md" | "lg">;
  /** Primitive breakpoint from which this viewport applies; mobile is the base below the first threshold. */
  breakpoint?: "md" | "lg";
}

export const MACRO_GRID: Record<LayoutViewport, MacroGridViewport> = {
  desktop: { label: "Desktop", columns: 12, margin: "xl", gutter: "lg", breakpoint: "lg" },
  tablet: { label: "Tablet", columns: 8, margin: "lg", gutter: "lg", breakpoint: "md" },
  // Mobile margins use spacing-sm (16px), the semantic step for baseline mobile edge margins.
  mobile: { label: "Mobile", columns: 4, margin: "sm", gutter: "md" },
};

/** Desktop stays fluid up to this width; beyond it the inline margins become auto and centre the UI. */
export const LAYOUT_MAX_WIDTH = 1440;

export interface LayoutSizeDefinition {
  size: LayoutSize;
  spans: Record<LayoutViewport, number>;
  /** Bypasses the outer layout margins; vetoed on forms and data. */
  bleed?: boolean;
  rule: string;
}

export const LAYOUT_SIZE_IDS = ["full-bleed", "full-width", "xlarge", "large", "half", "medium", "small", "xsmall"] as const;
export type LayoutSize = (typeof LAYOUT_SIZE_IDS)[number];

/** The Responsive Collapse Matrix: semantic size token → column span per viewport. */
export const LAYOUT_SIZES: readonly LayoutSizeDefinition[] = [
  { size: "full-bleed", spans: { desktop: 12, tablet: 8, mobile: 4 }, bleed: true, rule: "Bypasses outer margins. Strictly for maps, hero media and footers; vetoed on forms and data." },
  { size: "full-width", spans: { desktop: 12, tablet: 8, mobile: 4 }, rule: "Standard edge-to-edge data container. Respects layout margins." },
  { size: "xlarge", spans: { desktop: 9, tablet: 8, mobile: 4 }, rule: "Leaves exactly 3 columns for a context sidebar on desktop. Snaps to full on tablet." },
  { size: "large", spans: { desktop: 8, tablet: 8, mobile: 4 }, rule: "The standard width for central data ledgers, leaving 4 empty or sidebar columns." },
  { size: "half", spans: { desktop: 6, tablet: 4, mobile: 4 }, rule: "50/50 split on desktop and tablet. Stacks full-width on mobile." },
  { size: "medium", spans: { desktop: 4, tablet: 4, mobile: 4 }, rule: "1/3 layout on desktop, half-width on tablet. Stacks full-width on mobile." },
  { size: "small", spans: { desktop: 3, tablet: 4, mobile: 2 }, rule: "1/4 layout on desktop. Half-width on tablet (avoids orphan 3-column grids). Half on mobile." },
  { size: "xsmall", spans: { desktop: 2, tablet: 2, mobile: 2 }, rule: "Strictly for dense, one-dimensional data widgets such as small stat counters." },
];

export const layoutSpanPath = (size: LayoutSize, viewport: LayoutViewport) => `semantic.layout.span.${size}.${viewport}`;
export const layoutColumnsPath = (viewport: LayoutViewport) => `semantic.layout.columns.${viewport}`;
export const layoutMarginPath = (viewport: LayoutViewport) => `semantic.layout.margin.${viewport}`;
export const layoutGutterPath = (viewport: LayoutViewport) => `semantic.layout.gutter.${viewport}`;
export const LAYOUT_ROW_GAP_PATH = "semantic.layout.row-gap";
export const LAYOUT_MAX_WIDTH_PATH = "semantic.layout.max-width";

const perViewport = (value: (viewport: LayoutViewport) => DesignToken): TokenGroup =>
  Object.fromEntries(LAYOUT_VIEWPORTS.map(viewport => [viewport, value(viewport)]));

/** `semantic.layout`: column counts and spans are numbers; margins, gutters and row gap alias the spacing grid. */
export function layoutTokenGroup(): TokenGroup {
  return {
    $description: "Unified Grid: 12/8/4 fluid columns with semantic size spans. Margins and gutters alias spacing and Inline gap tokens.",
    columns: perViewport(viewport => ({ $type: "number", $value: MACRO_GRID[viewport].columns })),
    margin: perViewport(viewport => ({ $type: "dimension", $value: `{semantic.spacing.${MACRO_GRID[viewport].margin}}` })),
    gutter: perViewport(viewport => ({ $type: "dimension", $value: `{semantic.gap.inline.${MACRO_GRID[viewport].gutter}}` })),
    "row-gap": { $type: "dimension", $value: "{semantic.gap.stack.lg}" },
    "max-width": { $type: "dimension", $value: { value: LAYOUT_MAX_WIDTH, unit: "px" } },
    span: Object.fromEntries(LAYOUT_SIZES.map(({ size, spans }) => [size, perViewport(viewport => ({ $type: "number", $value: spans[viewport] }))])),
  };
}
