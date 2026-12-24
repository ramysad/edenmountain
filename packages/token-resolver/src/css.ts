import { aliasTarget, type DimensionValue, type FluidDimensionValue, type ShadowLayer, type GradientStop, type BorderValue, type TokenType, type TokenValue } from "@uxms/token-registry";
import type { ResolveResult, ResolvedToken } from "./resolve.js";

export const DEFAULT_PREFIX = "uxms";

export function cssVarName(path: string, prefix = DEFAULT_PREFIX): string {
  return `--${prefix}-${path.replace(/\./g, "-")}`;
}

const GENERIC_FAMILIES = new Set(["serif", "sans-serif", "monospace", "cursive", "fantasy", "system-ui", "ui-serif", "ui-sans-serif", "ui-monospace", "ui-rounded", "emoji", "math", "fangsong", "-apple-system", "BlinkMacSystemFont"]);

type Ref = (path: string) => string;

const toRem = (d: DimensionValue) => (d.unit === "px" ? d.value / 16 : d.value);
const round = (n: number) => Math.round(n * 10000) / 10000;

/** clamp(min, intercept + slope·vw, max) so the length scales linearly between the two viewports. */
function fluid(v: FluidDimensionValue): string {
  const [min, max, from, to] = [toRem(v.min), toRem(v.max), toRem(v.minViewport), toRem(v.maxViewport)];
  const slope = (max - min) / (to - from);
  const intercept = min - slope * from;
  return `clamp(${round(min)}rem, ${round(intercept)}rem + ${round(slope * 100)}vw, ${round(max)}rem)`;
}

const isFluid = (v: unknown): v is FluidDimensionValue => typeof v === "object" && v !== null && "minViewport" in v && "max" in v;

function dim(v: unknown, ref: Ref): string {
  const target = aliasTarget(v);
  if (target) return ref(target);
  if (typeof v === "string") return v;
  if (isFluid(v)) return fluid(v);
  const d = v as DimensionValue;
  return `${d.value}${d.unit}`;
}
function color(v: unknown, ref: Ref): string {
  const target = aliasTarget(v);
  return target ? ref(target) : String(v);
}

function gradientStops(stops: GradientStop[], ref: Ref): string {
  return stops.map(s => `${s.alpha === undefined || s.alpha === 1 ? color(s.color, ref) : `color-mix(in srgb, ${color(s.color, ref)} ${round(s.alpha * 100)}%, transparent)`} ${round(s.position * 100)}%`).join(", ");
}

/** Name of the companion variable holding a gradient token's color stops (redrawn at another angle by components). */
export const gradientStopsVarName = (path: string, prefix = DEFAULT_PREFIX) => `${cssVarName(path, prefix)}-stops`;
/** The stops mirrored (start at 100%) for a radial gradient drawn inward: the start color on the edges, the end in the center. */
export const gradientInwardStopsVarName = (path: string, prefix = DEFAULT_PREFIX) => `${cssVarName(path, prefix)}-stops-inward`;
const inward = (stops: GradientStop[]) => [...stops].reverse().map(s => ({ ...s, position: 1 - s.position }));

/** Formats a (possibly alias-containing) DTCG value as CSS; aliases are rendered through `ref`. */
export function formatCssValue(type: TokenType | undefined, value: TokenValue, ref: Ref, extensions?: Record<string, unknown>): string {
  const target = aliasTarget(value);
  if (target) return ref(target);
  switch (type) {
    case "color":
    case "alphaColor": {
      if (typeof value === "string") return value;
      const v = value as { color: string; alpha: number };
      return `color-mix(in srgb, ${color(v.color, ref)} ${round(v.alpha * 100)}%, transparent)`;
    }
    case "dimension":
    case "cornerRadius":
    case "fluidDimension":
      return dim(value, ref);
    case "duration": {
      const d = value as unknown as { value: number; unit: string };
      return `${d.value}${d.unit}`;
    }
    case "cubicBezier":
      return `cubic-bezier(${(value as number[]).join(", ")})`;
    case "fontFamily": {
      const list = Array.isArray(value) ? (value as string[]) : [String(value)];
      return list.map((f) => (GENERIC_FAMILIES.has(f) || /^["']/.test(f) ? f : `"${f}"`)).join(", ");
    }
    case "shadow": {
      const layers = (Array.isArray(value) ? value : [value]) as ShadowLayer[];
      return layers
        .map((l) => `${l.inset ? "inset " : ""}${dim(l.offsetX, ref)} ${dim(l.offsetY, ref)} ${dim(l.blur, ref)} ${dim(l.spread, ref)} ${color(l.color, ref)}`)
        .join(", ");
    }
    case "gradient": {
      const stops = value as GradientStop[];
      const geometry = extensions?.["studio.gradient"] as { kind: "linear" | "radial"; direction: string } | undefined;
      const directions = ["up", "up-right", "right", "down-right", "down", "down-left", "left", "up-left"];
      if (geometry?.kind === "radial") return `radial-gradient(ellipse farthest-corner at center, ${gradientStops(inward(stops), ref)})`;
      return `linear-gradient(${geometry ? directions.indexOf(geometry.direction) * 45 : 135}deg, ${gradientStops(stops, ref)})`;
    }
    case "border": {
      const b = value as BorderValue;
      return `${dim(b.width, ref)} ${b.style} ${color(b.color, ref)}`;
    }
    default:
      return String(value);
  }
}

export interface CssOptions {
  prefix?: string;
  /** `var`: aliases become var() references so runtime overrides propagate; `value`: literal resolved values. */
  references?: "var" | "value";
  filter?: (token: ResolvedToken) => boolean;
}

export function toCssDeclarations(result: ResolveResult, options: CssOptions = {}): Array<[string, string]> {
  const prefix = options.prefix ?? DEFAULT_PREFIX;
  const mode = options.references ?? "var";
  const ref: Ref = (path) => `var(${cssVarName(path, prefix)})`;
  const out: Array<[string, string]> = [];
  for (const token of [...result.tokens.values()].sort((a, b) => a.path.localeCompare(b.path))) {
    if (options.filter && !options.filter(token)) continue;
    if (mode === "value") {
      if (token.value === undefined) continue;
      out.push([cssVarName(token.path, prefix), formatCssValue(token.type, token.value, ref, token.extensions)]);
    } else {
      out.push([cssVarName(token.path, prefix), formatCssValue(token.type, token.extensions?.["studio.gradientSource"] ? token.value! : token.raw, ref, token.extensions)]);
    }
    if (token.type === "gradient") {
      const raw = mode === "value" || token.extensions?.["studio.gradientSource"] ? token.value : token.raw;
      const target = aliasTarget(raw);
      if (target) {
        out.push([gradientStopsVarName(token.path, prefix), `var(${gradientStopsVarName(target, prefix)})`]);
        out.push([gradientInwardStopsVarName(token.path, prefix), `var(${gradientInwardStopsVarName(target, prefix)})`]);
      } else if (Array.isArray(raw)) {
        out.push([gradientStopsVarName(token.path, prefix), gradientStops(raw as GradientStop[], ref)]);
        out.push([gradientInwardStopsVarName(token.path, prefix), gradientStops(inward(raw as GradientStop[]), ref)]);
      }
    }
  }
  return out;
}

export function toCssRule(selector: string, declarations: Array<[string, string]>): string {
  return `${selector} {\n${declarations.map(([k, v]) => `  ${k}: ${v};`).join("\n")}\n}\n`;
}

/** Resolved literal CSS value for a token path (useful for inspectors and contrast checks). */
export function resolvedCssValue(result: ResolveResult, path: string): string | undefined {
  const token = result.tokens.get(path);
  if (!token || token.value === undefined) return undefined;
  return formatCssValue(token.type, token.value, (p) => p, token.extensions);
}
