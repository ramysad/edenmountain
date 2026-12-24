export const SHADE_STEPS = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 1000];
/**
 * Shades of the Studio ramps: the same eleven steps the compiler emits as `brand.accent.50` ... `.950`, so a swatch is
 * always a token components can use. The other systems keep the 50-1000 scale of their own ramps (`SHADE_STEPS`).
 */
export const STUDIO_SHADE_STEPS = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950];
export const OPACITY_STEPS = [100, 80, 60, 40, 20, 10];
export const SYSTEM_COLORS = ['slate', 'neutral', 'success', 'warning', 'danger', 'focus'];
/** Absolute anchors: pure black and white are never emitted. */
export const NEAR_BLACK = '#121212';
export const OFF_WHITE = '#fafafa';

/*
 * OKLCH scale, kept identical to `oklchScaleStep` in packages/token-registry/src/color-science.ts (a test checks
 * parity): the seed's OKLCH hue and chroma, with the lightness solved so each step has the same WCAG luminance in
 * every family.
 */
const STEP_CONTRAST = { 50: 1.08, 100: 1.18, 200: 1.4, 300: 1.85, 400: 2.7, 500: 3.9, 600: 5.2, 700: 7.5, 800: 10.5, 900: 13.5, 950: 16, 1000: 17.4 };
const STEP_CHROMA = { 50: 0.22, 100: 0.38, 200: 0.58, 300: 0.78, 400: 0.94, 500: 1, 600: 1, 700: 0.92, 800: 0.8, 900: 0.66, 950: 0.52, 1000: 0.4 };
const toLinear = c => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const toGamma = c => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);
function stepTable(table, step) {
  if (table[step] !== undefined) return table[step];
  const keys = Object.keys(table).map(Number).sort((a, b) => a - b);
  const upper = keys.find(key => key > step);
  const lower = keys[keys.indexOf(upper) - 1];
  return table[lower] + ((table[upper] - table[lower]) * (step - lower)) / (upper - lower);
}

function oklab(hex) {
  const [r, g, b] = colorChannels(hex).map(channel => toLinear(channel / 255));
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}

function oklch(hex) {
  const [, A, B] = oklab(hex);
  const c = Math.hypot(A, B);
  return { c, h: c < 1e-6 ? 0 : ((Math.atan2(B, A) * 180) / Math.PI + 360) % 360 };
}

/** The step whose shade is perceptually closest (OKLab distance) to `value`: where the picked colour sits on its scale. */
export function nearestShade(value, shades) {
  const target = oklab(value.slice(0, 7));
  let best;
  for (const shade of shades) {
    const distance = Math.hypot(...oklab(shade.value.slice(0, 7)).map((channel, index) => channel - target[index]));
    if (!best || distance < best.distance) best = { step: shade.step, distance };
  }
  return best?.step;
}

function linear(L, c, h) {
  const A = c * Math.cos((h * Math.PI) / 180);
  const B = c * Math.sin((h * Math.PI) / 180);
  const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3;
  const m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3;
  const s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3;
  return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
}

const inGamut = rgb => rgb.every(v => v >= -1e-5 && v <= 1 + 1e-5);
function gamutChroma(L, c, h) {
  if (inGamut(linear(L, c, h))) return c;
  let lo = 0;
  let hi = c;
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2;
    if (inGamut(linear(L, mid, h))) lo = mid; else hi = mid;
  }
  return lo;
}

function luminanceAt(L, c, h) {
  const [r, g, b] = linear(L, gamutChroma(L, c, h), h).map(v => Math.min(1, Math.max(0, v)));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

const scaleCache = new Map();
function scaleStep(seed, step) {
  const key = `${seed.slice(0, 7).toLowerCase()}|${step}`;
  if (scaleCache.has(key)) return scaleCache.get(key);
  const { c: seedChroma, h } = oklch(seed.slice(0, 7));
  const c = seedChroma * stepTable(STEP_CHROMA, step);
  const target = 1.05 / stepTable(STEP_CONTRAST, step) - 0.05;
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    if (luminanceAt(mid, c, h) < target) lo = mid; else hi = mid;
  }
  const L = Math.min(1, Math.max(0, (lo + hi) / 2));
  const value = '#' + linear(L, gamutChroma(L, c, h), h).map(v => Math.round(Math.min(1, Math.max(0, toGamma(v))) * 255).toString(16).padStart(2, '0')).join('');
  scaleCache.set(key, value);
  return value;
}

export function colorChannels(value) {
  if (!/^#(?:[\da-f]{6}|[\da-f]{8})$/i.test(value)) {
    throw new TypeError(`Expected a six- or eight-digit hex color, received ${value}`);
  }
  return [1, 3, 5].map(index => parseInt(value.slice(index, index + 2), 16));
}

/** The OKLCH scale of `seed`; `main` marks the step closest to the seed (the picked colour). */
export function colorScale(seed, anchor = 500, steps = SHADE_STEPS) {
  colorChannels(seed);
  if (!SHADE_STEPS.includes(anchor) || anchor === 1000) throw new RangeError(`Unsupported anchor shade: ${anchor}`);
  const shades = steps.map(step => ({ step, value: scaleStep(seed, step) }));
  const main = nearestShade(seed, shades);
  return shades.map(shade => ({ ...shade, main: shade.step === main }));
}

/** WCAG 2.x relative luminance of a colour shown at `opacity` over the swatch card. */
function swatchLuminance(value, opacity) {
  return colorChannels(value).map(channel => toLinear((channel * opacity / 100 + 229 * (1 - opacity / 100)) / 255))
    .reduce((sum, channel, index) => sum + channel * [.2126, .7152, .0722][index], 0);
}

/** The near-black or off-white anchor with the higher contrast on the swatch. */
export function swatchText(value, opacity = 100) {
  const luminance = swatchLuminance(value, opacity);
  const ratio = anchor => { const other = swatchLuminance(anchor, 100); return (Math.max(luminance, other) + 0.05) / (Math.min(luminance, other) + 0.05); };
  const best = ratio(NEAR_BLACK) >= ratio(OFF_WHITE) ? NEAR_BLACK : OFF_WHITE;
  if (ratio(best) >= 4.5) return best;
  // Mid-tone swatches (such as #8b5cf6) fall just short with either anchor; step toward, never to, pure black or white.
  const stronger = best === NEAR_BLACK ? '#0a0a0a' : '#fefefe';
  return ratio(stronger) > ratio(best) ? stronger : best;
}
