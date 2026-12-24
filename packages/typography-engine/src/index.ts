import type { Actor, FontDefinition, FontFile, Script, ThemeTypography, TokenGroup, TokenSet } from "@uxms/token-registry";
import { FONT_ASSETS } from "./generated/font-assets.js";

// Font metadata types live in token-registry so a theme definition can declare the fonts its roles use.
export type { FontDefinition, FontFile, Script } from "@uxms/token-registry";
export type FontRole = keyof ThemeTypography["roles"];

export class FontPermissionError extends Error {
  override name = "FontPermissionError";
}

export class FontRegistry {
  readonly #fonts = new Map<string, FontDefinition>();
  constructor(fonts: readonly FontDefinition[] = []) {
    fonts.forEach((f) => this.#add(f));
  }
  #add(font: FontDefinition) {
    if (this.#fonts.has(font.id)) throw new Error(`Font "${font.id}" already registered`);
    if (font.weights.length === 0) throw new Error(`Font "${font.id}" declares no weights`);
    if (font.scripts.length === 0) throw new Error(`Font "${font.id}" declares no scripts`);
    if (font.source.kind === "self-hosted") {
      for (const file of font.source.files) {
        if (!/^(\/|\.\/|https:\/\/)/.test(file.url) || /^javascript:/i.test(file.url)) throw new Error(`Font "${font.id}" has an unsafe source URL`);
        if (/["'()\\;{}\s]/.test(file.url)) throw new Error(`Font "${font.id}" source URL contains characters that are not allowed in CSS url()`);
        if (file.unicodeRange !== undefined && !/^U\+[0-9A-F?]+(-[0-9A-F]+)?(,\s*U\+[0-9A-F?]+(-[0-9A-F]+)?)*$/i.test(file.unicodeRange)) throw new Error(`Font "${font.id}" has an invalid unicode-range`);
      }
    }
    this.#fonts.set(font.id, font);
  }
  register(font: FontDefinition, actor: Actor): void {
    if (actor.role !== "admin") throw new FontPermissionError("Only administrators may register fonts");
    this.#add(font);
  }
  get(id: string): FontDefinition | undefined {
    return this.#fonts.get(id);
  }
  require(id: string): FontDefinition {
    const font = this.#fonts.get(id);
    if (!font) throw new Error(`Unknown font "${id}"`);
    return font;
  }
  list(script?: Script): FontDefinition[] {
    const all = [...this.#fonts.values()];
    return script ? all.filter((f) => f.scripts.includes(script)) : all;
  }
}

const SYSTEM_NOTE = "Operating-system font; nothing is downloaded or bundled.";

const range = (min: number, max: number) => Array.from({ length: Math.floor((max - min) / 100) + 1 }, (_, i) => min + i * 100);
const files = (id: keyof typeof FONT_ASSETS): FontFile[] =>
  FONT_ASSETS[id].files.map(({ weight, style, url, unicodeRange }) => ({ weight: typeof weight === "number" ? weight : [weight[0], weight[1]], style, url, unicodeRange }));

/**
 * Only system stacks are rendered by default. Named web fonts are registered as metadata so
 * administrators can see licensing before self-hosting them; they render only if installed locally.
 */
export const DEFAULT_FONTS: readonly FontDefinition[] = [
  { id: "system-sans", label: "System Sans", family: "system-ui", category: "sans", scripts: ["latin"], weights: [400, 500, 600, 700, 800], fallback: ["-apple-system", "Segoe UI", "Roboto", "Helvetica Neue", "Arial", "sans-serif"], source: { kind: "system", note: SYSTEM_NOTE }, license: { spdx: "N/A", note: "Platform font" } },
  { id: "system-serif", label: "System Serif", family: "Iowan Old Style", category: "serif", scripts: ["latin"], weights: [400, 500, 600, 700], fallback: ["Palatino Linotype", "Palatino", "Georgia", "ui-serif", "serif"], source: { kind: "system", note: SYSTEM_NOTE }, license: { spdx: "N/A", note: "Platform font" } },
  { id: "system-rounded", label: "System Rounded", family: "ui-rounded", category: "rounded", scripts: ["latin"], weights: [400, 600, 700, 800], fallback: ["SF Pro Rounded", "Arial Rounded MT Bold", "system-ui", "sans-serif"], source: { kind: "system", note: SYSTEM_NOTE }, license: { spdx: "N/A", note: "Platform font" } },
  { id: "system-mono", label: "System Mono", family: "ui-monospace", category: "mono", scripts: ["latin"], weights: [400, 600], fallback: ["SFMono-Regular", "Menlo", "Consolas", "monospace"], source: { kind: "system", note: SYSTEM_NOTE }, license: { spdx: "N/A", note: "Platform font" } },
  { id: "system-arabic", label: "System Arabic Sans", family: "Geeza Pro", category: "sans", scripts: ["arabic"], weights: [400, 700], fallback: ["Noto Sans Arabic", "Segoe UI", "Tahoma", "sans-serif"], source: { kind: "system", note: SYSTEM_NOTE }, license: { spdx: "N/A", note: "Platform font" } },
  { id: "system-arabic-naskh", label: "System Arabic Naskh", family: "Al Nile", category: "naskh", scripts: ["arabic"], weights: [400, 700], fallback: ["Noto Naskh Arabic", "Traditional Arabic", "Times New Roman", "serif"], source: { kind: "system", note: SYSTEM_NOTE }, license: { spdx: "N/A", note: "Platform font" } },
  { id: "inter", label: "Inter", family: "Inter", category: "sans", scripts: ["latin"], weights: range(100, 900), fallback: ["system-ui", "sans-serif"], source: { kind: "self-hosted", files: files("inter") }, license: { spdx: "OFL-1.1", note: `Variable font, @fontsource-variable/inter ${FONT_ASSETS.inter.version}` } },
  { id: "manrope", label: "Manrope", family: "Manrope", category: "sans", scripts: ["latin"], weights: range(200, 800), fallback: ["system-ui", "sans-serif"], source: { kind: "self-hosted", files: files("manrope") }, license: { spdx: "OFL-1.1", note: `Variable font, @fontsource-variable/manrope ${FONT_ASSETS.manrope.version}` } },
  { id: "cairo", label: "Cairo", family: "Cairo", category: "kufi", scripts: ["arabic", "latin"], weights: range(200, 1000), fallback: ["Geeza Pro", "Tahoma", "sans-serif"], source: { kind: "self-hosted", files: files("cairo") }, license: { spdx: "OFL-1.1", note: `Variable font, @fontsource-variable/cairo ${FONT_ASSETS.cairo.version}` } },
  { id: "tajawal", label: "Tajawal", family: "Tajawal", category: "sans", scripts: ["arabic", "latin"], weights: [300, 400, 500, 700, 800], fallback: ["Geeza Pro", "Tahoma", "sans-serif"], source: { kind: "self-hosted", files: files("tajawal") }, license: { spdx: "OFL-1.1", note: `Static weights, @fontsource/tajawal ${FONT_ASSETS.tajawal.version}` } },
  { id: "ibm-plex-sans-arabic", label: "IBM Plex Sans Arabic", family: "IBM Plex Sans Arabic", category: "sans", scripts: ["arabic", "latin"], weights: [400, 500, 600, 700], fallback: ["Geeza Pro", "Tahoma", "sans-serif"], source: { kind: "metadata-only", note: "Not bundled. Self-host the OFL files to enable." }, license: { spdx: "OFL-1.1" } },
];

export function createDefaultFontRegistry(): FontRegistry {
  return new FontRegistry(DEFAULT_FONTS);
}

/** Fonts referenced by a theme's roles, deduplicated, in role order. */
export function fontsForTypography(typography: ThemeTypography, fonts: FontRegistry): FontDefinition[] {
  const ids = new Set(Object.values(typography.roles).flatMap((role) => [role.latin, role.arabic]));
  return [...ids].map((id) => fonts.require(id));
}

export interface FontFaceOptions {
  /** Replaces the `./fonts/` prefix of bundled files, e.g. "/static/fonts/" or a CDN origin. */
  baseUrl?: string;
}

/** @font-face rules for self-hosted fonts. System and metadata-only fonts produce nothing. */
export function fontFaceCss(fonts: readonly FontDefinition[], options: FontFaceOptions = {}): string {
  const rules: string[] = [];
  for (const font of fonts) {
    if (font.source.kind !== "self-hosted") continue;
    for (const file of font.source.files) {
      const url = options.baseUrl && file.url.startsWith("./fonts/") ? options.baseUrl.replace(/\/?$/, "/") + file.url.slice("./fonts/".length) : file.url;
      const weight = typeof file.weight === "number" ? String(file.weight) : `${file.weight[0]} ${file.weight[1]}`;
      const format = /\.ttf(?:[?#]|$)/i.test(url) ? "truetype" : /\.otf(?:[?#]|$)/i.test(url) ? "opentype" : /\.woff(?:[?#]|$)/i.test(url) ? "woff" : "woff2";
      rules.push(
        [
          "@font-face {",
          `  font-family: "${font.family}";`,
          `  font-style: ${file.style};`,
          `  font-weight: ${weight};`,
          "  font-display: swap;",
          `  src: url("${url}") format("${format}");`,
          ...(file.unicodeRange ? [`  unicode-range: ${file.unicodeRange};`] : []),
          "}",
        ].join("\n"),
      );
    }
  }
  return rules.join("\n");
}

const GENERIC = new Set(["serif", "sans-serif", "monospace", "cursive", "fantasy", "system-ui", "ui-serif", "ui-sans-serif", "ui-monospace", "ui-rounded"]);

export function fontStack(font: FontDefinition): string[] {
  return [font.family, ...font.fallback];
}

/**
 * Put both selected families ahead of their fallbacks so a Latin fallback cannot mask the Arabic face.
 */
export function roleStack(latin: FontDefinition, arabic: FontDefinition): string[] {
  const latinStack = fontStack(latin);
  const arabicStack = fontStack(arabic);
  const generic = [...latinStack, ...arabicStack].find((f) => ["serif", "sans-serif", "monospace"].includes(f)) ?? "sans-serif";
  const named = [...new Set([latin.family, arabic.family, ...latin.fallback, ...arabic.fallback])].filter((f) => !["serif", "sans-serif", "monospace"].includes(f));
  return [...new Set([...named, generic])];
}

export function nearestWeight(font: FontDefinition, weight: number): number {
  return font.weights.reduce((best, w) => (Math.abs(w - weight) < Math.abs(best - weight) ? w : best), font.weights[0]!);
}

/** Approved type-scale values; configurations may only choose from these. */
export const TYPE_SCALE_BASES = [14, 15, 16, 17, 18] as const;
export const TYPE_SCALE_RATIOS = [1.125, 1.2, 1.25, 1.333, 1.414, 1.5] as const;
export const LETTER_SPACINGS = { tight: -0.02, normal: 0, wide: 0.04, wider: 0.08 } as const;
export const LINE_HEIGHTS = { tight: 1.15, snug: 1.3, normal: 1.5, relaxed: 1.7 } as const;
export const TEXT_TRANSFORMS = ["none", "uppercase", "lowercase", "capitalize"] as const;
/** Role defaults used when a theme or configuration does not set a style. Display and heading stay at 110–120%, body at 140–150%. */
export const ROLE_LINE_HEIGHTS = { display: "tight", heading: "tight", body: "normal", label: "snug", mono: "normal" } as const;
/** Line heights each role may use: tight leading for display and heading, accessible leading for body. */
export const ROLE_LEADING: Record<"display" | "heading" | "body" | "label" | "mono", readonly (keyof typeof LINE_HEIGHTS)[]> = {
  display: ["tight"],
  heading: ["tight"],
  body: ["normal"],
  label: ["tight", "snug", "normal"],
  mono: ["normal"],
};
/** Fluid sizes: steps from lg upward shrink to this share of their size on a 360px viewport. */
export const FLUID_MIN_SHARE = 0.8;
export const FLUID_VIEWPORTS = { min: 360, max: 1280 } as const;

export const SCALE_STEPS = { xs: -2, sm: -1, md: 0, lg: 1, xl: 2, "2xl": 3, "3xl": 4, "4xl": 5 } as const;
export type ScaleStep = keyof typeof SCALE_STEPS;

export function scaleSizePx(base: number, ratio: number, exponent: number): number {
  return Math.round(base * ratio ** exponent);
}

/**
 * The collapsed semantic taxonomy. Raw HTML levels are never visual tokens: a text style names its intent. Display,
 * heading and body sizes are always fluid `clamp()`; label and mono keep a fixed size and a fixed line box.
 */
export const TEXT_STYLES = {
  "display-l": { role: "display", step: "4xl" },
  "display-m": { role: "display", step: "3xl" },
  "display-s": { role: "display", step: "2xl" },
  "heading-xl": { role: "heading", step: "2xl" },
  "heading-l": { role: "heading", step: "xl" },
  "heading-m": { role: "heading", step: "lg" },
  "heading-s": { role: "heading", step: "md" },
  "body-l": { role: "body", step: "lg" },
  "body-m": { role: "body", step: "md" },
  "body-s": { role: "body", step: "sm" },
  label: { role: "label", step: "sm" },
  "label-small": { role: "label", step: "xs" },
  mono: { role: "mono", step: "sm" },
  "mono-small": { role: "mono", step: "xs" },
} as const satisfies Record<string, { role: keyof ThemeTypography["roles"]; step: ScaleStep }>;
export type TextStyleId = keyof typeof TEXT_STYLES;

/** Share of the maximum size each fluid role keeps on the smallest viewport; body never drops below 0.875rem. */
const FLUID_ROLE_MIN = { display: 0.7, heading: 0.8, body: 0.9 } as const;
const BODY_FLOOR_REM = 0.875;

/** The fixed line box of a label: 140% of its size, rounded up to the 4px grid (a 14px label gets 20px). */
export function labelLineBoxPx(sizeRem: number): number {
  return Math.ceil((sizeRem * 16 * 1.4) / 4) * 4;
}

/** `clamp()` bounds of a fluid text style, or `undefined` for fixed label and mono styles. */
export function textStyleRange(style: TextStyleId, scale: ThemeTypography["scale"]): { min: number; max: number } | undefined {
  const { role, step } = TEXT_STYLES[style];
  if (role === "label" || role === "mono") return undefined;
  const max = modularScale(scale)[step];
  const share = FLUID_ROLE_MIN[role];
  const min = role === "body" ? Math.min(max, Math.max(BODY_FLOOR_REM, max * share)) : max * share;
  return { min: Math.round(min * 1000) / 1000, max };
}

/** Modular scale in rem, rounded to 0.001rem. */
export function modularScale(scale: ThemeTypography["scale"]): Record<ScaleStep, number> {
  return Object.fromEntries(
    Object.entries(SCALE_STEPS).map(([name, exp]) => [name, Math.round(((scale.base * scale.ratio ** exp) / 16) * 1000) / 1000]),
  ) as Record<ScaleStep, number>;
}

const ARABIC = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/g;
const LATIN = /[A-Za-z\u00C0-\u024F]/g;

export function detectScript(text: string): Script {
  const arabic = text.match(ARABIC)?.length ?? 0;
  const latin = text.match(LATIN)?.length ?? 0;
  return arabic > latin ? "arabic" : "latin";
}

/** Generates the DTCG typography set (semantic.font.*) for a theme. */
export function typographyTokenSet(themeId: string, typography: ThemeTypography, fonts: FontRegistry): TokenSet {
  const family: Record<string, unknown> = { $type: "fontFamily" };
  const role: Record<string, unknown> = {};
  for (const [name, spec] of Object.entries(typography.roles)) {
    const latin = fonts.require(spec.latin);
    const arabic = fonts.require(spec.arabic);
    family[name] = { $value: roleStack(latin, arabic), $description: `${latin.label} + ${arabic.label}` };
    const lineHeight = (spec.lineHeight && ROLE_LEADING[name as keyof typeof ROLE_LEADING]?.includes(spec.lineHeight) ? spec.lineHeight : undefined)
      ?? ROLE_LINE_HEIGHTS[name as keyof typeof ROLE_LINE_HEIGHTS] ?? "normal";
    role[name] = {
      weight: { $type: "fontWeight", $value: nearestWeight(latin, spec.weight) },
      "letter-spacing": { $type: "dimension", $value: { value: LETTER_SPACINGS[spec.letterSpacing ?? "normal"], unit: "em" } },
      "line-height": { $type: "number", $value: `{semantic.font.line-height.${lineHeight}}` },
      "text-transform": { $type: "textTransform", $value: spec.textTransform ?? "none" },
    };
  }
  const sizes = modularScale(typography.scale);
  const fluidFrom = SCALE_STEPS.lg;
  const size = (step: string, rem: number) =>
    typography.fluid && SCALE_STEPS[step as ScaleStep] >= fluidFrom
      ? {
          $type: "fluidDimension",
          $value: {
            min: { value: Math.round(rem * FLUID_MIN_SHARE * 1000) / 1000, unit: "rem" },
            max: { value: rem, unit: "rem" },
            minViewport: { value: FLUID_VIEWPORTS.min, unit: "px" },
            maxViewport: { value: FLUID_VIEWPORTS.max, unit: "px" },
          },
        }
      : { $value: { value: rem, unit: "rem" } };
  const tokens: TokenGroup = {
    semantic: {
      font: {
        family,
        role,
        size: {
          $type: "dimension",
          ...Object.fromEntries(Object.entries(sizes).map(([k, v]) => [k, size(k, v)])),
        },
        weight: { $type: "fontWeight", regular: { $value: 400 }, medium: { $value: 500 }, semibold: { $value: 600 }, bold: { $value: 700 } },
        "line-height": { $type: "number", ...Object.fromEntries(Object.entries(LINE_HEIGHTS).map(([k, v]) => [k, { $value: v }])), arabic: { $value: 1.75 } },
        numeric: { $type: "fontVariantNumeric", tabular: { $value: "tabular-nums" }, proportional: { $value: "normal" } },
      },
      text: textStyleTokens(typography),
    },
  } as TokenGroup;
  return { id: `typography.${themeId}`, layer: "theme", label: `Typography · ${themeId}`, tokens };
}

function textStyleTokens(typography: ThemeTypography): TokenGroup {
  const sizes = modularScale(typography.scale);
  const group: Record<string, unknown> = {};
  for (const [id, { role, step }] of Object.entries(TEXT_STYLES) as Array<[TextStyleId, (typeof TEXT_STYLES)[TextStyleId]]>) {
    const range = textStyleRange(id, typography.scale);
    const rem = sizes[step];
    group[id] = {
      size: range
        ? { $type: "fluidDimension", $value: { min: { value: range.min, unit: "rem" }, max: { value: range.max, unit: "rem" }, minViewport: { value: FLUID_VIEWPORTS.min, unit: "px" }, maxViewport: { value: FLUID_VIEWPORTS.max, unit: "px" } } }
        : { $type: "dimension", $value: { value: rem, unit: "rem" } },
      "line-height": role === "label"
        ? { $type: "dimension", $value: { value: labelLineBoxPx(rem), unit: "px" } }
        : { $type: "number", $value: `{semantic.font.role.${role}.line-height}` },
      weight: { $type: "fontWeight", $value: `{semantic.font.role.${role}.weight}` },
      family: { $type: "fontFamily", $value: `{semantic.font.family.${role}}` },
      "letter-spacing": { $type: "dimension", $value: `{semantic.font.role.${role}.letter-spacing}` },
    };
  }
  return group as TokenGroup;
}
