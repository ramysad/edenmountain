import { cssVarName, resolvedCssValue, type ResolveResult } from "@uxms/token-resolver";
import { hexToOklch, isHex, oklchDistance, interactivePaddingPattern, FINITE_RADII, FULL_ROUND_COMPONENTS, GAP_AXES, GAP_TAXONOMY, PADDING_AXES, PADDING_PATTERNS, SEMANTIC_RADII, SEMANTIC_SPACING, type GapAxis, type PaddingPattern } from "@uxms/token-registry";
import type { CompositionNode } from "./index.js";
import { DATA_CONTENT, gridTrackCount, type DataContent } from "./grid.js";

/**
 * Deterministic guardrails for generated UI: raw values become structural semantic tokens. Every snap names the token
 * it chose, so callers can report what was intercepted. Non-padding references and keywords pass through unchanged;
 * padding always resolves to a structural archetype.
 */

export interface StyleSnap {
  property: string;
  from: string;
  to: string;
  token: string;
}

export interface GovernedStyle {
  style: Record<string, string>;
  snaps: StyleSnap[];
}

type Candidate = { path: string; value: number };

const KEYWORD = /^(?:0|auto|none|inherit|initial|unset|revert|transparent|currentcolor|normal)$/i;
const ref = (path: string) => `var(${cssVarName(path)})`;

function numericCandidates(result: ResolveResult, paths: readonly string[], read: (css: string, path: string) => number | undefined): Candidate[] {
  return paths.flatMap((path) => {
    const css = resolvedCssValue(result, path);
    const value = css === undefined ? undefined : read(css, path);
    return value === undefined ? [] : [{ path, value }];
  });
}

const nearest = (candidates: readonly Candidate[], value: number) =>
  candidates.reduce<Candidate | undefined>((best, candidate) => (!best || Math.abs(candidate.value - value) < Math.abs(best.value - value) ? candidate : best), undefined);

const lengthPx = (text: string): number | undefined => {
  const match = /^(-?\d*\.?\d+)(px|rem|em)?$/i.exec(text.trim());
  if (!match) return undefined;
  const value = Number(match[1]);
  return !match[2] || match[2].toLowerCase() === "px" ? value : value * 16;
};

const fluidMaxPx = (result: ResolveResult) => (_css: string, path: string): number | undefined => {
  const token = result.tokens.get(path)?.value as { max?: { value?: number; unit?: string }; value?: number; unit?: string } | undefined;
  const dim = token?.max ?? token;
  return typeof dim?.value === "number" ? (dim.unit === "rem" ? dim.value * 16 : dim.value) : undefined;
};

/* Colour --------------------------------------------------------------------------------------- */

function toHex(text: string): string | undefined {
  const value = text.trim().toLowerCase();
  if (/^#[\da-f]{3}$/.test(value)) return `#${[...value.slice(1)].map((c) => c + c).join("")}`;
  if (/^#[\da-f]{6}(?:[\da-f]{2})?$/.test(value)) return value.slice(0, 7);
  const rgb = /^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)/.exec(value);
  if (rgb) return `#${rgb.slice(1, 4).map((n) => Math.min(255, Number(n)).toString(16).padStart(2, "0")).join("")}`;
  return undefined;
}

/** The semantic colour token nearest (OKLab ΔE) to a raw colour, from the client's compiled registry. */
export function snapColor(value: string, result: ResolveResult): { token: string; css: string; distance: number } | undefined {
  const hex = toHex(value);
  if (!hex) return undefined;
  let best: { token: string; distance: number } | undefined;
  for (const [path] of result.tokens) {
    if (!path.startsWith("semantic.color.")) continue;
    const css = resolvedCssValue(result, path);
    if (!css || !isHex(css) || (css.length === 9 && !css.endsWith("ff"))) continue;
    const distance = oklchDistance(css, hex);
    if (!best || distance < best.distance) best = { token: path, distance };
  }
  return best && { ...best, css: ref(best.token) };
}

/* Scales --------------------------------------------------------------------------------------- */

export const SPACING_TOKENS = SEMANTIC_SPACING.map(({ name }) => `semantic.spacing.${name}`);
export const RADIUS_TOKENS = SEMANTIC_RADII.map(({ name }) => `semantic.radius.${name}`);
export const FINITE_RADIUS_TOKENS = FINITE_RADII.map(({ name }) => `semantic.radius.${name}`);
export const BORDER_WIDTH_TOKENS = ["semantic.border.width.hairline", "semantic.border.width.thin", "semantic.border.width.thick"];
export const LAYER_TOKENS = ["canvas", "surface", "navigation", "overlays", "toasts"].map((tier) => `semantic.layer.${tier}`);
export const DURATION_TOKENS = ["fast", "base", "slow"].map((speed) => `semantic.motion.duration.${speed}`);
export const ELEVATION_TOKENS = [1, 2, 3, 4, 5].map((level) => `semantic.elevation.level-${level}`);

const pxReader = (css: string) => lengthPx(css);
const msReader = (css: string) => { const match = /^([\d.]+)(ms|s)$/.exec(css); return match ? Number(match[1]) * (match[2] === "s" ? 1000 : 1) : undefined; };
const numberReader = (css: string) => (Number.isFinite(Number(css)) ? Number(css) : undefined);

function snapWith(paths: readonly string[], value: number, result: ResolveResult, read: (css: string, path: string) => number | undefined) {
  const best = nearest(numericCandidates(result, paths, read), value);
  return best && { token: best.path, css: ref(best.path), value: best.value };
}

export const snapSpacing = (px: number, result: ResolveResult) => snapWith(SPACING_TOKENS, px, result, pxReader);
/** The nearest finite radius step; ties resolve to the smaller step so a nested corner never outgrows its container. */
export const snapRadius = (px: number, result: ResolveResult) => snapWith(FINITE_RADIUS_TOKENS, Math.max(0, px), result, pxReader);
export const snapBorderWidth = (px: number, result: ResolveResult) => snapWith(BORDER_WIDTH_TOKENS, px, result, pxReader);
export const snapLayer = (zIndex: number, result: ResolveResult) => snapWith(LAYER_TOKENS, zIndex, result, numberReader);
export const snapDuration = (ms: number, result: ResolveResult) => snapWith(DURATION_TOKENS, ms, result, msReader);

/** The semantic text style whose (maximum) size is nearest; typography is never emitted as raw pixels. */
export function snapFontSize(px: number, result: ResolveResult) {
  const paths = [...result.tokens.keys()].filter((path) => /^semantic\.text\.[a-z0-9-]+\.size$/.test(path));
  return snapWith(paths, px, result, fluidMaxPx(result));
}

/** The elevation level whose blur is nearest to a raw box-shadow. */
export function snapShadow(value: string, result: ResolveResult) {
  const lengths = value.match(/-?\d*\.?\d+px/g)?.map((length) => lengthPx(length)!) ?? [];
  const blur = lengths[2] ?? lengths[1] ?? 0;
  return snapWith(ELEVATION_TOKENS, blur, result, (_css, path) => {
    const layer = (result.tokens.get(path)?.value as Array<{ blur?: { value?: number } }> | undefined)?.[0];
    return typeof layer?.blur?.value === "number" ? layer.blur.value : 0;
  });
}

/* Interceptor ---------------------------------------------------------------------------------- */

const kebab = (name: string) => name.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);
const COLOR_PROPS = /^(?:color|background|background-color|border(?:-(?:top|right|bottom|left|block|inline)(?:-(?:start|end))?)?-color|outline-color|fill|stroke|caret-color|text-decoration-color)$/;
const SPACING_PROPS = /^(?:padding|margin|gap|row-gap|column-gap|inset)(?:-(?:top|right|bottom|left|block|inline|block-start|block-end|inline-start|inline-end))?$/;
const PADDING_PROP = /^padding(?:-(?:top|right|bottom|left|block|inline|block-start|block-end|inline-start|inline-end))?$/;

export interface PaddingContext {
  pattern?: PaddingPattern;
  dir?: "ltr" | "rtl";
}

/** The parent boundary used by the concentric-radius and gap-containment guardrails. */
export interface LayoutContainer {
  radius?: string | number;
  padding: string | number;
}
export type RadiusContainer = LayoutContainer & { radius: string | number };

export interface StyleContext extends PaddingContext {
  /** Enables inner radius = container radius − padding and gap < container padding. */
  container?: LayoutContainer;
  /** Determines flex gap axes; grid uses row-gap as stack and column-gap as inline. */
  layout?: "flex" | "grid";
  /** Flex main axis; defaults to row. */
  flexDirection?: "row" | "row-reverse" | "column" | "column-reverse";
  /** Full-round geometries this element may use; omitted means both are allowed. */
  fullRound?: readonly FullRound[];
  /** The element is intrinsically pill or circle shaped, so no default radius is emitted for it. */
  intrinsicFullRound?: boolean;
  /** Multi-row data (form, table, ledger): requires a CSS grid, and a mobile collapse above two columns. */
  content?: DataContent;
}

type FullRound = "pill" | "circle";
type RadiusValue = { px: number } | { round: FullRound };

const RADIUS_PROP = /^border(?:-[a-z]+)*-radius$/;
const GAP_PROP = /^(?:gap|row-gap|column-gap)$/;
const fullRoundToken = (round: FullRound) => `semantic.radius.${round}`;

function tokenPathFor(part: string, result: ResolveResult): string | undefined {
  const reference = /^var\((--uxms-[a-z0-9-]+)\)$/.exec(part);
  return reference ? [...result.tokens.keys()].find(path => cssVarName(path) === reference[1]) : undefined;
}

/** Reads one corner value; pill and circle are recognised by token or by their geometry, never by a guessed length. */
function radiusValue(part: string | number, result: ResolveResult, depth = 0): RadiusValue {
  const text = typeof part === "number" ? `${part}px` : part.trim();
  const path = tokenPathFor(text, result);
  if (path && /(?:^|\.)(pill|circle)$/.test(path) && /^(?:semantic\.)?radius\./.test(path)) return { round: path.endsWith("pill") ? "pill" : "circle" };
  if (path && depth === 0) {
    const css = resolvedCssValue(result, path);
    if (css !== undefined) return radiusValue(css, result, 1);
  }
  if (/^50%$/.test(text)) return { round: "circle" };
  const px = /^(?:0|\d*\.?\d+(?:px|rem|em)?)$/i.test(text) ? lengthPx(text) : undefined;
  if (px === undefined) throw new Error(`Unsupported border radius "${part}": use a semantic radius token, a non-negative length or 50% for a circle.`);
  const largest = Math.max(...numericCandidates(result, FINITE_RADIUS_TOKENS, pxReader).map(candidate => candidate.value));
  // A length far beyond the largest finite step only expresses "fully rounded".
  return px > largest * 2 ? { round: "pill" } : { px };
}

function singleLengthPx(value: string | number, result: ResolveResult, name: string): number {
  const text = String(typeof value === "number" ? `${value}px` : value).trim();
  const path = tokenPathFor(text, result);
  const css = path ? resolvedCssValue(result, path) : text;
  const px = css === undefined ? undefined : lengthPx(css);
  if (px === undefined || px < 0 || /\s/.test(css!)) throw new Error(`Unsupported container ${name} "${value}": use one resolved token or non-negative length.`);
  return px;
}

/**
 * Corner radii map to the semantic scale. Inside a padded container the concentric law rewrites every finite corner to
 * the step nearest container radius − padding; pill and circle keep their full curvature and are never adjusted.
 */
function governRadius(declarations: Readonly<Record<string, string | number>>, result: ResolveResult, context: StyleContext): GovernedStyle {
  const entries = Object.entries(declarations).filter(([name]) => RADIUS_PROP.test(kebab(name)));
  const concentric = context.container?.radius !== undefined ? concentricRadiusToken(context.container as RadiusContainer, result) : undefined;
  const allowed = new Set<FullRound>(context.fullRound ?? ["pill", "circle"]);
  const finite = (value: RadiusValue) => {
    if ("px" in value) return concentric ?? snapRadius(value.px, result)!;
    if (allowed.has(value.round)) return { token: fullRoundToken(value.round), css: ref(fullRoundToken(value.round)) };
    // A reserved full-round geometry becomes the permitted one, else the largest finite step, unless the container decides.
    if (value.round === "circle" && allowed.has("pill")) return { token: fullRoundToken("pill"), css: ref(fullRoundToken("pill")) };
    const largest = FINITE_RADIUS_TOKENS.at(-1)!;
    return concentric ?? { token: largest, css: ref(largest) };
  };
  const style: Record<string, string> = {};
  const snaps: StyleSnap[] = [];
  for (const [name, raw] of entries) {
    const property = kebab(name);
    const value = String(raw).trim();
    if (value.includes("/")) throw new Error(`Unsupported border radius "${value}": elliptical radii are not part of the semantic scale.`);
    const parts = value.split(/\s+/);
    if (parts.length > (property === "border-radius" ? 4 : 1)) throw new Error(`Too many radius values for ${property}.`);
    const mapped = parts.map(part => {
      const path = tokenPathFor(part, result);
      if (!concentric && path?.startsWith("semantic.radius.") && !/\.(?:pill|circle)$/.test(path)) return { token: path, css: part };
      return finite(radiusValue(part, result));
    });
    const to = mapped.map(part => part.css).join(" ");
    style[property] = to;
    if (to !== value) snaps.push({ property, from: value, to, token: [...new Set(mapped.map(part => part.token))].join(" ") });
  }
  if (!entries.length && concentric && !context.intrinsicFullRound) style["border-radius"] = concentric.css;
  return { style, snaps };
}

function paddingValues(value: string | number, result: ResolveResult): number[] {
  const parts = (typeof value === "number" ? `${value}px` : value).trim().split(/\s+/);
  if (!parts.length || parts.length > 4) throw new Error(`Unsupported padding "${value}": use a structural padding token or non-negative pixel lengths.`);
  return parts.map(part => {
    const reference = /^var\(--uxms-([a-z0-9-]+)\)$/.exec(part);
    const path = reference && [...result.tokens.keys()].find(path => cssVarName(path) === `--uxms-${reference[1]}`);
    const css = path ? resolvedCssValue(result, path) : part;
    const match = css && /^(?:0|(\d*\.?\d+)px)$/.exec(css);
    if (!match) throw new Error(`Unsupported padding "${part}": use a resolved token or non-negative pixel lengths.`);
    return Number(match[1] ?? 0);
  });
}

function gapAxis(property: "row-gap" | "column-gap", layout: "flex" | "grid", direction: StyleContext["flexDirection"]): GapAxis {
  if (layout === "grid") return property === "row-gap" ? "stack" : "inline";
  const mainAxis = direction?.startsWith("column") ? "stack" : "inline";
  return property === "column-gap" ? mainAxis : mainAxis === "stack" ? "inline" : "stack";
}

function gapPx(value: string, result: ResolveResult): number {
  const path = tokenPathFor(value, result);
  const css = path ? resolvedCssValue(result, path) : value;
  const px = css === undefined ? undefined : lengthPx(css);
  if (px === undefined || px < 0) throw new Error(`Unsupported gap "${value}": use a semantic gap token or non-negative pixel length.`);
  return px;
}

function parentPaddingForAxis(container: LayoutContainer, axis: GapAxis, result: ResolveResult): number {
  const [top, right = top!, bottom = top!, left = right] = paddingValues(container.padding, result);
  return axis === "inline" ? Math.min(right, left) : Math.min(top!, bottom);
}

function snapGap(axis: GapAxis, px: number, container: LayoutContainer | undefined, result: ResolveResult): { token: string; css: string; value: number } {
  const paths = GAP_TAXONOMY[axis].map(({ step }) => `semantic.gap.${axis}.${step}`);
  const candidates = numericCandidates(result, paths, pxReader).sort((a, b) => a.value - b.value);
  let selected = nearest(candidates, px);
  if (!selected) throw new Error(`No semantic ${axis} gap tokens are available.`);
  if (container) {
    const padding = parentPaddingForAxis(container, axis, result);
    if (selected.value >= padding) {
      let index = candidates.indexOf(selected);
      do { index -= 1; selected = candidates[index]; } while (selected && selected.value >= padding);
      if (!selected) throw new Error(`No semantic ${axis} gap is smaller than the parent ${padding}px padding.`);
    }
  }
  return { token: selected.path, css: ref(selected.path), value: selected.value };
}

/** Rewrites gap declarations to inline/stack tokens and enforces a strict gap < parent-padding boundary. */
function governGap(declarations: Readonly<Record<string, string | number>>, result: ResolveResult, context: StyleContext): GovernedStyle {
  const entries = Object.entries(declarations).filter(([name]) => GAP_PROP.test(kebab(name)));
  if (!entries.length) return { style: {}, snaps: [] };
  const declaredDisplay = String(declarations["display"] ?? "");
  const layout = context.layout ?? (declaredDisplay.includes("flex") ? "flex" : "grid");
  const direction = context.flexDirection ?? String(declarations["flexDirection"] ?? declarations["flex-direction"] ?? "row") as StyleContext["flexDirection"];
  const axes = {
    "row-gap": gapAxis("row-gap", layout, direction),
    "column-gap": gapAxis("column-gap", layout, direction),
  } as const;
  const values: Partial<Record<"row-gap" | "column-gap", { token: string; css: string; value: number }>> = {};
  const sources: Array<{ property: string; from: string; mapped: Array<{ token: string; css: string; value: number }> }> = [];
  for (const [rawName, rawValue] of entries) {
    const property = kebab(rawName);
    const parts = String(rawValue).trim().split(/\s+/);
    if (!parts.length || parts.length > (property === "gap" ? 2 : 1)) throw new Error(`Unsupported ${property} "${rawValue}": use one or two semantic gap values.`);
    const targets = property === "gap" ? ["row-gap", "column-gap"] as const : [property as "row-gap" | "column-gap"];
    const mapped = targets.map((target, index) => snapGap(axes[target], gapPx(parts[index] ?? parts[0]!, result), context.container, result));
    targets.forEach((target, index) => { values[target] = mapped[index]!; });
    sources.push({ property, from: String(rawValue), mapped });
  }
  const style = Object.fromEntries(Object.entries(values).map(([property, token]) => [property, token!.css]));
  const snaps = sources.filter(({ property, from, mapped }) => {
    const to = property === "gap" ? mapped.map(item => item.css).join(" ") : mapped[0]!.css;
    return from !== to;
  }).map(({ property, from, mapped }) => ({
    property,
    from,
    to: mapped.map(item => item.css).join(" "),
    token: mapped.map(item => item.token).join(" "),
  }));
  return { style, snaps };
}

/** All generated padding declarations are treated together; later longhands cannot bypass the archetype. */
function governPadding(declarations: Readonly<Record<string, string | number>>, result: ResolveResult, context: PaddingContext): GovernedStyle {
  const entries = Object.entries(declarations).filter(([name]) => PADDING_PROP.test(kebab(name)));
  if (!entries.length && !context.pattern) return { style: {}, snaps: [] };
  const sides = [0, 0, 0, 0];
  const start = context.dir === "rtl" ? 1 : 3;
  const end = context.dir === "rtl" ? 3 : 1;
  for (const [name, raw] of entries) {
    const property = kebab(name);
    const values = paddingValues(raw, result);
    let indices: number[];
    if (property === "padding") {
      const [a, b = a!, c = a!, d = b] = values;
      sides.splice(0, 4, a!, b, c, d);
      continue;
    }
    if (property === "padding-block") indices = [0, 2];
    else if (property === "padding-inline") indices = [start, end];
    else indices = [{ "padding-top": 0, "padding-right": 1, "padding-bottom": 2, "padding-left": 3, "padding-block-start": 0, "padding-block-end": 2, "padding-inline-start": start, "padding-inline-end": end }[property]!];
    if (values.length > indices.length) throw new Error(`Too many lengths for ${property}.`);
    indices.forEach((side, index) => { sides[side] = values[index] ?? values[0]!; });
  }
  const block = (sides[0]! + sides[2]!) / 2;
  const inline = (sides[1]! + sides[3]!) / 2;
  const family = sides.every(value => value === 0) ? "inset-" : block === inline ? "inset-" : block > inline ? "stretch-" : "squish-";
  const authoredPatterns = entries.map(([, value]) => /^var\(--uxms-semantic-padding-(.+)-(?:block|inline-start|inline-end)\)$/.exec(String(value))?.[1]);
  const authored = authoredPatterns[0];
  const forced = context.pattern ?? (authored && authoredPatterns.every(pattern => pattern === authored) && authored in PADDING_PATTERNS ? authored : undefined);
  const candidates = (Object.keys(PADDING_PATTERNS) as PaddingPattern[]).filter(pattern =>
    forced ? pattern === forced : pattern.startsWith(family) && !pattern.includes("-icon-") && (pattern !== "inset-none" || sides.every(value => value === 0)));
  const ranked = candidates.map(pattern => {
    const values = PADDING_AXES.map(axis => {
      const value = resolvedCssValue(result, `semantic.padding.${pattern}.${axis}`);
      if (!value || !/^\d+(?:\.\d+)?px$/.test(value)) throw new Error(`Missing or invalid structural padding token: ${pattern}.${axis}.`);
      return Number.parseFloat(value);
    });
    return { pattern, distance: (values[0]! - sides[0]!) ** 2 + (values[0]! - sides[2]!) ** 2 + (values[1]! - sides[start]!) ** 2 + (values[2]! - sides[end]!) ** 2 };
  }).sort((a, b) => a.distance - b.distance);
  const pattern = ranked[0]?.pattern;
  if (!pattern) throw new Error("No structural padding archetype matches the generated component.");
  const style = Object.fromEntries(PADDING_AXES.map(axis => [`padding-${axis}`, ref(`semantic.padding.${pattern}.${axis}`)]));
  const to = Object.values(style).join(" ");
  const snaps = entries.filter(([name, value]) => style[kebab(name)] !== String(value)).map(([name, value]) =>
    ({ property: kebab(name), from: String(value), to, token: `semantic.padding.${pattern}` }));
  return { style, snaps };
}

/** Inspects the declared component payload; callers need not infer icon asymmetry or reserved geometry from raw CSS. */
export function governComponentStyle(node: Extract<CompositionNode, { kind: "component" }>, declarations: Readonly<Record<string, string | number>>, result: ResolveResult, dir: "ltr" | "rtl" = "ltr", container?: LayoutContainer): GovernedStyle {
  const props = node.props ?? {};
  const size = props["size"] === "sm" || props["size"] === "lg" ? props["size"] : "md";
  const hasIcon = (name: string) => (typeof props[name] === "string" && props[name] !== "none" && props[name] !== "") || Boolean(node.slots?.[name]?.some(child => child.kind === "icon"));
  const iconOnly = props["iconOnly"] === true && hasIcon("iconStart");
  let pattern: PaddingPattern | undefined;
  if (node.component === "button" || node.component === "input" || node.component === "badge") {
    pattern = interactivePaddingPattern(size, hasIcon("iconStart") || node.component !== "button" && props["loading"] === true, hasIcon("iconEnd"), iconOnly);
  } else if (node.component === "dialog") pattern = "inset-lg";
  else if (node.component === "card") pattern = "inset-md";
  else if (node.component === "empty-state") pattern = `inset-${size}`;
  else if (node.component === "list") pattern = "stretch-sm";
  else if (node.component === "menu") pattern = size === "sm" ? "stretch-sm" : "stretch-md";
  else if (node.component === "table") pattern = props["tableDensity"] === "compact" ? "stretch-sm" : "stretch-md";
  else if (node.component === "simple-table") pattern = props["dense"] === true ? "stretch-sm" : "stretch-md";
  const fullRound = (Object.keys(FULL_ROUND_COMPONENTS) as FullRound[]).filter(round =>
    FULL_ROUND_COMPONENTS[round].includes(node.component) || (round === "circle" && node.component === "button" && iconOnly));
  const intrinsicFullRound = ["avatar", "avatar-group", "badge", "switch"].includes(node.component) || props["shape"] === "shape.pill" || props["shape"] === "shape.circle";
  return governStyle(declarations, result, { ...(pattern ? { pattern } : {}), dir, fullRound, intrinsicFullRound, ...(container ? { container } : {}) });
}

/**
 * Unified Grid rules. Widths are never absolute lengths: containers take a semantic size token in the macro grid
 * (`layoutPlacement`), internal columns use fluid tracks, and multi-row data uses a micro grid (`compileMicroGrid`).
 */
const WIDTH_PROP = /^(?:width|min-width|max-width|inline-size|min-inline-size|max-inline-size|flex-basis)$/;
const ABSOLUTE_LENGTH = /(?:^|[^\w.-])-?\d*\.?\d+(?:px|r?em)\b/i;

function governGridRules(declarations: Readonly<Record<string, string | number>>, context: StyleContext): void {
  if (context.content && !(DATA_CONTENT as readonly string[]).includes(context.content)) throw new Error(`Unknown data content "${context.content}".`);
  for (const [rawName, rawValue] of Object.entries(declarations)) {
    const property = kebab(rawName);
    const value = String(rawValue).trim();
    if (WIDTH_PROP.test(property) && ((typeof rawValue === "number" && rawValue !== 0) || ABSOLUTE_LENGTH.test(value))) {
      throw new Error(`Fixed ${property} "${value}" is not allowed: place the container in the macro grid with a size-* token, or use a fluid value.`);
    }
    if (property === "grid-template-columns" && ABSOLUTE_LENGTH.test(value)) {
      throw new Error(`Grid tracks "${value}" use fixed lengths: build columns from 1fr or minmax() tracks.`);
    }
    if (!context.content) continue;
    if (property === "display" && /flex/i.test(value)) {
      throw new Error(`${context.content} content cannot use display: ${value}; multi-row data must use a CSS grid (compileMicroGrid).`);
    }
    if (property === "grid-template-columns") {
      const tracks = gridTrackCount(value);
      if (tracks === undefined || tracks > 2) {
        throw new Error(`A ${context.content} grid with ${tracks ?? "auto-placed"} columns needs a mobile collapse to one column: generate it with compileMicroGrid.`);
      }
    }
  }
}

/**
 * Intercepts a generated style object: raw colours snap to the nearest semantic colour, lengths to the spacing scale,
 * font sizes to the text styles, radii to the semantic radius scale (concentric inside a padded container), border
 * widths, z-index values, durations and shadows to their governed tokens. Absolute widths and fixed grid tracks throw;
 * data content must use a grid. Undeclared properties pass through unchanged.
 */
export function governStyle(declarations: Readonly<Record<string, string | number>>, result: ResolveResult, context: StyleContext = {}): GovernedStyle {
  governGridRules(declarations, context);
  const gap = governGap(declarations, result, context);
  const padding = governPadding(declarations, result, context);
  const radius = governRadius(declarations, result, context);
  const style = { ...gap.style, ...padding.style, ...radius.style };
  const snaps = [...gap.snaps, ...padding.snaps, ...radius.snaps];
  for (const [rawName, rawValue] of Object.entries(declarations)) {
    const property = kebab(rawName);
    if (PADDING_PROP.test(property) || RADIUS_PROP.test(property) || GAP_PROP.test(property)) continue;
    const value = String(rawValue).trim();
    const keep = () => { style[property] = value; };
    if (value.startsWith("var(") || KEYWORD.test(value)) { keep(); continue; }
    const record = (to: string, token: string) => { style[property] = to; if (to !== value) snaps.push({ property, from: value, to, token }); };
    if (COLOR_PROPS.test(property)) {
      const snap = snapColor(value, result);
      if (snap) record(snap.css, snap.token); else keep();
      continue;
    }
    const lengths = (snap: (px: number) => { token: string; css: string } | undefined) => {
      const parts = value.split(/\s+/);
      const mapped = parts.map((part) => { const px = lengthPx(part); return px === undefined || px === 0 ? { css: part } : snap(px) ?? { css: part }; });
      record(mapped.map((part) => part.css).join(" "), mapped.map((part) => ("token" in part ? part.token : "")).filter(Boolean).join(" "));
    };
    if (SPACING_PROPS.test(property)) lengths((px) => snapSpacing(Math.abs(px), result));
    else if (property === "font-size") lengths((px) => snapFontSize(px, result));
    else if (/^border(?:-(?:top|right|bottom|left|block|inline))?-width$/.test(property)) lengths((px) => snapBorderWidth(px, result));
    else if (property === "z-index" && Number.isFinite(Number(value))) { const snap = snapLayer(Number(value), result); if (snap) record(snap.css, snap.token); else keep(); }
    else if (/^(?:transition|animation)-duration$/.test(property) && msReader(value) !== undefined) { const snap = snapDuration(msReader(value)!, result); if (snap) record(snap.css, snap.token); else keep(); }
    else if (property === "box-shadow") { const snap = snapShadow(value, result); if (snap) record(snap.css, snap.token); else keep(); }
    else keep();
  }
  return { style, snaps };
}

/* Intent, numerals and geometry ---------------------------------------------------------------- */

const INTENTS = ["accent", "primary", "neutral", "danger", "success", "warning"] as const;

/**
 * Components own their semantic intent. A generated `intent` prop maps to the component's `tone` property
 * (`primary` is the accent tone); a parent's intent is never inherited by its children.
 */
export function normalizeIntentProps<T extends Record<string, unknown>>(props: T): T {
  if (!("intent" in props)) return props;
  const { intent, ...rest } = props as Record<string, unknown>;
  if (typeof intent !== "string" || !(INTENTS as readonly string[]).includes(intent)) return rest as T;
  return { ...rest, tone: `tone.${intent === "primary" ? "accent" : intent}` } as unknown as T;
}

/** Component intents whose numbers must not jitter: they get tabular figures. */
const TABULAR = /pric|transaction|ledger|history|tracking|invoice|balance|amount|timer|countdown|stat|metric|table|pagination|number|currency|escrow/i;

export function numericVariantFor(intentName: string): "tabular-nums" | undefined {
  return TABULAR.test(intentName) ? "tabular-nums" : undefined;
}

/** Concentric radius of a nested element: the parent's radius minus the padding between them, never negative. */
export function concentricRadius(parentRadius: number, padding: number): number {
  return Math.max(0, parentRadius - padding);
}

/** The semantic radius step a nested element must use: (outer − padding) snapped to the finite scale. */
export function concentricRadiusToken(container: RadiusContainer, result: ResolveResult): { token: string; css: string; value: number } | undefined {
  const outer = radiusValue(container.radius, result);
  return "px" in outer ? snapRadius(concentricRadius(outer.px, singleLengthPx(container.padding, result, "padding")), result) : undefined;
}

/** Hue (OKLCH degrees) of a colour, for tooling that groups raw colours by intent. */
export function colorHue(value: string): number | undefined {
  const hex = toHex(value);
  return hex ? hexToOklch(hex).h : undefined;
}
