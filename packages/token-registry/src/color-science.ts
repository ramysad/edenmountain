/**
 * OKLCH colour science for the Studio colour engine: conversions, sRGB gamut mapping, WCAG 2.x relative luminance and
 * contrast, and scale generation. A scale keeps the seed's OKLCH hue and chroma; its lightness is solved per step so
 * every family reaches the same WCAG relative luminance there. Equal OKLCH lightness alone does not give equal WCAG
 * contrast across hues, so step 500 of Danger and step 500 of Success have the same contrast ratio by construction.
 */

export type Oklch = { l: number; c: number; h: number };

/** Absolute anchors. Pure #000000 and #ffffff are never emitted by the engine. */
export const NEAR_BLACK = "#121212";
export const OFF_WHITE = "#fafafa";

/** The eleven compiled steps of every family (50 lightest, 950 darkest). */
export const SCALE_STEPS = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950] as const;
export type ScaleStep = (typeof SCALE_STEPS)[number];

/**
 * Target WCAG contrast against white per step. Steps used for text and solid fills pass AA: 600 and darker reach 4.5:1 on
 * off-white, 300 and lighter reach 4.5:1 with near-black text. 1000 is the deepest step some source systems display.
 */
const STEP_CONTRAST: Record<number, number> = { 50: 1.08, 100: 1.18, 200: 1.4, 300: 1.85, 400: 2.7, 500: 3.9, 600: 5.2, 700: 7.5, 800: 10.5, 900: 13.5, 950: 16, 1000: 17.4 };
/** Share of the seed's chroma each step keeps; the extremes desaturate so tints stay clean and shades stay deep. */
const STEP_CHROMA: Record<number, number> = { 50: 0.22, 100: 0.38, 200: 0.58, 300: 0.78, 400: 0.94, 500: 1, 600: 1, 700: 0.92, 800: 0.8, 900: 0.66, 950: 0.52, 1000: 0.4 };

const HEX = /^#(?:[\da-f]{6}|[\da-f]{8})$/i;

const toLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const toGamma = (c: number) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);

export function isHex(value: unknown): value is string {
  return typeof value === "string" && HEX.test(value);
}

function linearRgb(hex: string): [number, number, number] {
  if (!isHex(hex)) throw new TypeError(`Expected a six- or eight-digit hex color, received ${String(hex)}`);
  return [1, 3, 5].map((at) => toLinear(parseInt(hex.slice(at, at + 2), 16) / 255)) as [number, number, number];
}

/** WCAG 2.x relative luminance of the opaque part of a colour. */
export function relativeLuminance(hex: string): number {
  const [r, g, b] = linearRgb(hex);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG 2.x contrast ratio of two opaque colours, unrounded. */
export function wcagContrast(a: string, b: string): number {
  const [hi, lo] = [relativeLuminance(a), relativeLuminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

function linearToOklch([r, g, b]: [number, number, number]): Oklch {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  const c = Math.hypot(A, B);
  return { l: L, c, h: c < 1e-6 ? 0 : ((Math.atan2(B, A) * 180) / Math.PI + 360) % 360 };
}

function oklchToLinear({ l: L, c, h }: Oklch): [number, number, number] {
  const A = c * Math.cos((h * Math.PI) / 180);
  const B = c * Math.sin((h * Math.PI) / 180);
  const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3;
  const m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3;
  const s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
}

export function hexToOklch(hex: string): Oklch {
  return linearToOklch(linearRgb(hex));
}

const inGamut = (rgb: readonly number[]) => rgb.every((v) => v >= -1e-5 && v <= 1 + 1e-5);

/** The largest chroma ≤ `c` that stays inside sRGB at this lightness and hue (CSS Color 4 style chroma reduction). */
function gamutChroma(l: number, c: number, h: number): number {
  if (inGamut(oklchToLinear({ l, c, h }))) return c;
  let lo = 0;
  let hi = c;
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2;
    if (inGamut(oklchToLinear({ l, c: mid, h }))) lo = mid;
    else hi = mid;
  }
  return lo;
}

export function oklchToHex(color: Oklch): string {
  const l = Math.min(1, Math.max(0, color.l));
  const rgb = oklchToLinear({ l, c: gamutChroma(l, Math.max(0, color.c), color.h), h: color.h });
  return `#${rgb.map((v) => Math.round(Math.min(1, Math.max(0, toGamma(v))) * 255).toString(16).padStart(2, "0")).join("")}`;
}

const luminanceOf = (l: number, c: number, h: number) => {
  const [r, g, b] = oklchToLinear({ l, c: gamutChroma(l, c, h), h }).map((v) => Math.min(1, Math.max(0, v))) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

/** The in-gamut colour with this OKLCH hue and chroma whose WCAG relative luminance equals `luminance`. */
export function oklchAtLuminance(hue: number, chroma: number, luminance: number): string {
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    if (luminanceOf(mid, chroma, hue) < luminance) lo = mid;
    else hi = mid;
  }
  return oklchToHex({ l: (lo + hi) / 2, c: chroma, h: hue });
}

/** Linear interpolation over the defined steps, so an intermediate shade such as 750 sits between 700 and 800. */
function stepTable(table: Record<number, number>, step: number): number | undefined {
  if (!Number.isFinite(step) || step < 50 || step > 1000) return undefined;
  if (table[step] !== undefined) return table[step];
  const keys = Object.keys(table).map(Number).sort((a, b) => a - b);
  const upper = keys.find((key) => key > step)!;
  const lower = keys[keys.indexOf(upper) - 1]!;
  return table[lower]! + ((table[upper]! - table[lower]!) * (step - lower)) / (upper - lower);
}

/** WCAG relative luminance a scale step targets. */
export function stepLuminance(step: number): number {
  const ratio = stepTable(STEP_CONTRAST, step);
  if (ratio === undefined) throw new RangeError(`Unsupported shade step: ${step}`);
  return 1.05 / ratio - 0.05;
}

const scaleCache = new Map<string, string>();

/** One step of the OKLCH scale for `seed` (50–1000; steps between the defined ones are interpolated). */
export function oklchScaleStep(seed: string, step: number): string {
  const key = `${seed.slice(0, 7).toLowerCase()}|${step}`;
  const cached = scaleCache.get(key);
  if (cached) return cached;
  const { c, h } = hexToOklch(seed.slice(0, 7));
  const factor = stepTable(STEP_CHROMA, step);
  if (factor === undefined) throw new RangeError(`Unsupported shade step: ${step}`);
  const value = oklchAtLuminance(h, c * factor, stepLuminance(step));
  scaleCache.set(key, value);
  return value;
}

/** All eleven compiled steps for a seed. */
export function oklchScale(seed: string): Record<ScaleStep, string> {
  return Object.fromEntries(SCALE_STEPS.map((step) => [step, oklchScaleStep(seed, step)])) as Record<ScaleStep, string>;
}

/** OKLab distance (ΔE OK) between two colours; perceptual proximity for snapping. */
export function oklchDistance(a: string, b: string): number {
  const p = hexToOklch(a.slice(0, 7));
  const q = hexToOklch(b.slice(0, 7));
  const toLab = (o: Oklch) => [o.l, o.c * Math.cos((o.h * Math.PI) / 180), o.c * Math.sin((o.h * Math.PI) / 180)];
  const [l1, a1, b1] = toLab(p);
  const [l2, a2, b2] = toLab(q);
  return Math.hypot(l1! - l2!, a1! - a2!, b1! - b2!);
}

/** The on-colour (near-black or off-white) with the higher contrast on `background`. */
export function onColorFor(background: string): { color: string; ratio: number } {
  const light = wcagContrast(OFF_WHITE, background);
  const dark = wcagContrast(NEAR_BLACK, background);
  return light >= dark ? { color: OFF_WHITE, ratio: light } : { color: NEAR_BLACK, ratio: dark };
}

/** System intents of the colour scheme and the OKLCH hue each is generated at when the brand has no matching colour. */
export const SYSTEM_INTENT_HUES = { danger: 25, warning: 70, success: 150 } as const;
export type SystemIntent = keyof typeof SYSTEM_INTENT_HUES | "slate" | "neutral" | "focus";

const hueDistance = (a: number, b: number) => Math.abs(((a - b + 540) % 360) - 180);

/**
 * The System scheme for a brand palette. A brand colour whose hue sits within 20° of an intent (and is saturated enough
 * to read as that intent) is used for it directly; otherwise the intent is generated at its canonical hue with the
 * brand palette's average chroma, so system colours harmonise with the brand. Slate and Neutral take the primary
 * brand hue at low chroma; Focus uses the primary brand colour.
 */
export function systemSchemeFromBrand(brand: readonly string[]): Record<SystemIntent, string> {
  if (!brand.length) throw new RangeError("A brand palette needs at least one colour");
  const colors = brand.map((hex) => ({ hex: hex.slice(0, 7).toLowerCase(), ...hexToOklch(hex.slice(0, 7)) }));
  const primary = colors[0]!;
  const chroma = Math.min(0.2, Math.max(0.08, colors.reduce((sum, color) => sum + color.c, 0) / colors.length));
  const intent = (hue: number) => colors.find((color) => color.c >= 0.06 && hueDistance(color.h, hue) <= 20)?.hex
    ?? oklchToHex({ l: 0.62, c: chroma, h: hue });
  return {
    danger: intent(SYSTEM_INTENT_HUES.danger),
    warning: intent(SYSTEM_INTENT_HUES.warning),
    success: intent(SYSTEM_INTENT_HUES.success),
    slate: oklchToHex({ l: 0.58, c: 0.03, h: primary.h }),
    neutral: oklchToHex({ l: 0.58, c: 0.012, h: primary.h }),
    focus: primary.hex,
  };
}
