import primitives from "./tokens/primitives.tokens.json" with { type: "json" };
import semanticBase from "./tokens/semantic.base.tokens.json" with { type: "json" };
import semanticLight from "./tokens/semantic.light.tokens.json" with { type: "json" };
import semanticDark from "./tokens/semantic.dark.tokens.json" with { type: "json" };
import corporate from "./tokens/theme.corporate.tokens.json" with { type: "json" };
import luxury from "./tokens/theme.luxury.tokens.json" with { type: "json" };
import luxuryLight from "./tokens/theme.luxury.light.tokens.json" with { type: "json" };
import playful from "./tokens/theme.playful.tokens.json" with { type: "json" };
import edenMountain from "./tokens/theme.eden-mountain.tokens.json" with { type: "json" };
import components from "./tokens/component.tokens.json" with { type: "json" };
import primitivesLayoutTokens from "./tokens/component.primitives-layout.tokens.json" with { type: "json" };
import primitivesFormsTokens from "./tokens/component.primitives-forms.tokens.json" with { type: "json" };
import primitivesDisplayTokens from "./tokens/component.primitives-display.tokens.json" with { type: "json" };
import primitivesNavigationTokens from "./tokens/component.primitives-navigation.tokens.json" with { type: "json" };
import compositesTokens from "./tokens/component.composites.tokens.json" with { type: "json" };
import compositesFeedbackTokens from "./tokens/component.composites-feedback.tokens.json" with { type: "json" };
import complexNavigationTokens from "./tokens/component.complex-navigation.tokens.json" with { type: "json" };
import complexDataTokens from "./tokens/component.complex-data.tokens.json" with { type: "json" };
import complexFormsTokens from "./tokens/component.complex-forms.tokens.json" with { type: "json" };
import templatesTokens from "./tokens/component.templates.tokens.json" with { type: "json" };
import contrastMoreLight from "./tokens/contrast.more.light.tokens.json" with { type: "json" };
import contrastMoreDark from "./tokens/contrast.more.dark.tokens.json" with { type: "json" };
import type { TokenGroup, TokenSet } from "./types.js";
import { paddingTokenGroup } from "./padding.js";
import { radiusScaleTokens } from "./radius.js";
import { gapTokenGroup } from "./gap.js";
import { layoutTokenGroup } from "./layout.js";
import { studioMotionTokens } from "./motion.js";
import { ChoiceRegistry, createDefaultChoiceRegistry, type Choice } from "./choices.js";
import { RAMP_STEPS } from "./ramp.js";

export type ColorMode = "light" | "dark";
export type Density = "compact" | "comfortable" | "spacious";
export const COLOR_MODES: readonly ColorMode[] = ["light", "dark"];
export const DENSITIES: readonly Density[] = ["compact", "comfortable", "spacious"];

const set = (id: string, layer: TokenSet["layer"], label: string, tokens: unknown): TokenSet => ({
  id,
  layer,
  label,
  tokens: tokens as TokenGroup,
});

const chamfer = Object.fromEntries(Object.entries(primitives.radius).filter(([step]) => step !== "pill" && step !== "circle"));
const radiusBase = (primitives.grid["radius-base"].$value as { value: number }).value;
const slantBase = (primitives.grid["slant-base"].$value as { value: number }).value;
const slant = {
  $type: primitives.radius.$type,
  ...Object.fromEntries(Object.entries(primitives.radius)
  .filter(([step]) => !step.startsWith("$") && step !== "pill" && step !== "circle")
  .map(([step, token]) => {
    const radius = (token as { $value: { value: number; unit: string } }).$value;
    return [step, { $value: { value: (radius.value * slantBase) / radiusBase, unit: "%" } }];
  })),
};
export const PRIMITIVE_SET = set("primitives", "primitive", "Primitives", { ...primitives, chamfer, slant, ...studioMotionTokens() });
export interface BreakpointDefinition {
  id: string;
  minWidth: number;
  unit: "px";
}

function readBreakpoints(source: unknown): readonly BreakpointDefinition[] {
  if (!source || typeof source !== "object" || !("breakpoint" in source)) {
    throw new Error("Primitive tokens must define breakpoint dimensions");
  }
  const group = source.breakpoint;
  if (!group || typeof group !== "object") throw new Error("Primitive breakpoint tokens must be an object");
  return Object.entries(group)
    .filter(([id]) => !id.startsWith("$"))
    .map(([id, token]) => {
      if (!token || typeof token !== "object" || !("$value" in token)) {
        throw new Error(`Primitive breakpoint "${id}" is missing a value`);
      }
      const value = token.$value;
      if (!value || typeof value !== "object" || !("value" in value) || !("unit" in value)
        || typeof value.value !== "number" || !Number.isFinite(value.value)
        || value.unit !== "px") {
        throw new Error(`Primitive breakpoint "${id}" must be a pixel dimension`);
      }
      return { id, minWidth: value.value, unit: "px" as const };
    })
    .sort((a, b) => a.minWidth - b.minWidth);
}

/** Ordered viewport thresholds read directly from the DTCG primitive breakpoint tokens. */
export const BREAKPOINTS = readBreakpoints(primitives);
export const SEMANTIC_BASE_SET = set("semantic.base", "semantic", "Semantic base", {
  ...semanticBase,
  semantic: {
    ...semanticBase.semantic,
    radius: { ...semanticBase.semantic.radius, ...radiusScaleTokens() },
    gap: gapTokenGroup(),
    space: {
      ...semanticBase.semantic.space,
      gap: {
        sm: { $type: "dimension", $value: "{semantic.gap.inline.sm}" },
        md: { $type: "dimension", $value: "{semantic.gap.inline.md}" },
      },
    },
    padding: paddingTokenGroup(),
    layout: layoutTokenGroup(),
  },
});
export const MODE_SETS: Record<ColorMode, TokenSet> = {
  light: set("semantic.light", "mode", "Light mode", semanticLight),
  dark: set("semantic.dark", "mode", "Dark mode", semanticDark),
};
/** Component tokens: the core file plus one file per level family (no component id may appear twice). */
const LEVEL_COMPONENT_TOKENS = [primitivesLayoutTokens, primitivesFormsTokens, primitivesDisplayTokens, primitivesNavigationTokens, compositesTokens, compositesFeedbackTokens, complexNavigationTokens, complexDataTokens, complexFormsTokens, templatesTokens];
function mergeComponentTokens(base: { component: Record<string, unknown> }, extra: ReadonlyArray<{ component: Record<string, unknown> }>) {
  const component = { ...base.component };
  for (const file of extra) {
    for (const [id, group] of Object.entries(file.component)) {
      if (id in component) throw new Error(`Component tokens for "${id}" are defined twice`);
      component[id] = group;
    }
  }
  return { component };
}
export const COMPONENT_SET = set("component", "component", "Component tokens", mergeComponentTokens(components, LEVEL_COMPONENT_TOKENS));

/** "more" strengthens secondary text, borders, input boundaries and focus rings above every theme. */
export type ContrastLevel = "standard" | "more";
export const CONTRAST_LEVELS: readonly ContrastLevel[] = ["standard", "more"];
export const CONTRAST_SETS: Record<ColorMode, TokenSet> = {
  light: set("contrast.more.light", "mode", "High contrast · light", contrastMoreLight),
  dark: set("contrast.more.dark", "mode", "High contrast · dark", contrastMoreDark),
};

/** Font role assignment per script; ids refer to the typography-engine font registry. */
export type LetterSpacingId = "tight" | "normal" | "wide" | "wider";
export type LineHeightId = "tight" | "snug" | "normal" | "relaxed";
export type TextTransformId = "none" | "uppercase" | "lowercase" | "capitalize";

export interface TypographyRoleStyle {
  latin: string;
  arabic: string;
  weight: number;
  letterSpacing?: LetterSpacingId;
  lineHeight?: LineHeightId;
  textTransform?: TextTransformId;
}

export type Script = "latin" | "arabic";

/** A typeface the typography roles may reference. The typography-engine font registry holds these by id. */
export interface FontDefinition {
  id: string;
  label: string;
  /** Primary family name as written in CSS. */
  family: string;
  category: "sans" | "serif" | "rounded" | "mono" | "naskh" | "kufi";
  scripts: Script[];
  weights: number[];
  /** Fallback families after `family`, ending with a generic family. */
  fallback: string[];
  source:
    | { kind: "system"; note: string }
    | { kind: "self-hosted"; files: FontFile[] }
    | { kind: "metadata-only"; note: string };
  license: { spdx: string; note?: string };
}

export interface FontFile {
  /** A single weight, or the [min, max] axis range of a variable font. */
  weight: number | readonly [number, number];
  style: "normal" | "italic";
  url: string;
  /** Limits downloading to the script subset this file covers. */
  unicodeRange?: string;
}

export interface ThemeTypography {
  scale: { base: number; ratio: number };
  roles: Record<"display" | "heading" | "body" | "label" | "mono", TypographyRoleStyle>;
  /** Large steps scale with the viewport between 360px and 1280px. */
  fluid?: boolean;
}

export interface ThemeDefinition {
  id: string;
  label: string;
  description: string;
  base: TokenSet;
  modes: Partial<Record<ColorMode, TokenSet>>;
  typography: ThemeTypography;
  /** Brand typefaces this theme's typography roles use, added to the context's font registry next to the defaults. */
  fonts?: readonly FontDefinition[];
  /**
   * Complete 11-step colour families of this theme offered in the Studio as approved palettes, next to the Studio's
   * own. Like theme fonts, they join every context the theme is registered in, with their steps in every theme.
   */
  palettes?: readonly ThemePalette[];
  /** Property defaults contributed at the theme layer of the inheritance chain. */
  propertyDefaults: {
    global?: Record<string, unknown>;
    components?: Record<string, Record<string, unknown>>;
  };
}

export const EDEN_MOUNTAIN_THEME: ThemeDefinition = themeFromTokenFile(edenMountain as unknown as DesignSystemTokenFile);

export const THEMES: readonly ThemeDefinition[] = [
  {
    id: "corporate",
    label: "Corporate",
    description: "Calm cool neutrals, signal blue, Inter and Cairo type, precise small radii.",
    base: set("theme.corporate", "theme", "Corporate", corporate),
    modes: {},
    typography: {
      scale: { base: 16, ratio: 1.2 },
      roles: {
        display: { latin: "inter", arabic: "cairo", weight: 700 },
        heading: { latin: "inter", arabic: "cairo", weight: 650 },
        body: { latin: "inter", arabic: "cairo", weight: 400 },
        label: { latin: "inter", arabic: "cairo", weight: 600 },
        mono: { latin: "system-mono", arabic: "system-mono", weight: 400 },
      },
    },
    propertyDefaults: {},
  },
  {
    id: "luxury",
    label: "Luxury",
    description: "Warm stone, deep gold, serif display, square geometry and slower motion.",
    base: set("theme.luxury", "theme", "Luxury", luxury),
    modes: { light: set("theme.luxury.light", "theme", "Luxury · light", luxuryLight) },
    typography: {
      scale: { base: 16, ratio: 1.333 },
      roles: {
        display: { latin: "system-serif", arabic: "system-arabic-naskh", weight: 500 },
        heading: { latin: "system-serif", arabic: "system-arabic-naskh", weight: 500 },
        body: { latin: "system-sans", arabic: "system-arabic", weight: 400 },
        label: { latin: "system-sans", arabic: "system-arabic", weight: 500 },
        mono: { latin: "system-mono", arabic: "system-mono", weight: 400 },
      },
    },
    propertyDefaults: { components: { button: { appearance: "outline" }, card: { elevation: "elevation.none", border: "border.hairline" } } },
  },
  {
    id: "playful",
    label: "Playful",
    description: "Violet accent, Manrope and Tajawal type, pill controls and bouncier motion.",
    base: set("theme.playful", "theme", "Playful", playful),
    modes: {},
    typography: {
      scale: { base: 16, ratio: 1.25 },
      roles: {
        display: { latin: "manrope", arabic: "tajawal", weight: 800 },
        heading: { latin: "manrope", arabic: "tajawal", weight: 700 },
        body: { latin: "manrope", arabic: "tajawal", weight: 400 },
        label: { latin: "manrope", arabic: "tajawal", weight: 700 },
        mono: { latin: "system-mono", arabic: "system-mono", weight: 400 },
      },
    },
    propertyDefaults: { components: { card: { surface: "surface.accent-subtle" } } },
  },
  EDEN_MOUNTAIN_THEME,
];

/** A design system's token file (docs/tokens/README.md), as the generator writes it for the registry. */
/** A theme's colour family offered as an approved accent (`palette.*`) or neutral (`neutral.*`) palette. */
export interface ThemePalette {
  id: string;
  /** The family in the theme's base tokens: color.<family>.50 … 950, literal colours. */
  family: string;
  label: string;
  neutral: boolean;
}

export interface DesignSystemTokenFile {
  id: string;
  label: string;
  description?: string;
  tokens: { base?: unknown; light?: unknown; dark?: unknown };
  palettes?: readonly ThemePalette[];
  typography: ThemeTypography;
  fonts?: readonly FontDefinition[];
  propertyDefaults?: ThemeDefinition["propertyDefaults"];
}

/** Registers a design system from its token file, the same way for every system. */
export function themeFromTokenFile(file: DesignSystemTokenFile): ThemeDefinition {
  if (!/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(file.id)) throw new Error(`Token file id "${file.id}" must be kebab-case`);
  const modes: Partial<Record<ColorMode, TokenSet>> = {};
  for (const mode of COLOR_MODES) {
    const tokens = file.tokens[mode];
    if (tokens && typeof tokens === "object" && Object.keys(tokens).some((key) => !key.startsWith("$"))) modes[mode] = set(`theme.${file.id}.${mode}`, "theme", `${file.label} · ${mode}`, tokens);
  }
  const base = set(`theme.${file.id}`, "theme", file.label, file.tokens.base ?? {});
  for (const palette of file.palettes ?? []) paletteSteps(file.id, base.tokens, palette);
  return {
    id: file.id,
    label: file.label,
    description: file.description ?? `${file.label} design system.`,
    base,
    modes,
    typography: file.typography,
    ...(file.fonts?.length ? { fonts: file.fonts } : {}),
    ...(file.palettes?.length ? { palettes: file.palettes } : {}),
    propertyDefaults: file.propertyDefaults ?? {},
  };
}

/** The 11 literal steps of a theme palette, checked: a palette is a complete family the Studio did not define. */
function paletteSteps(themeId: string, tokens: TokenGroup, palette: ThemePalette): Record<string, string> {
  const where = `Theme "${themeId}" palette "${palette.id}"`;
  if (palette.id !== `${palette.neutral ? "neutral" : "palette"}.${palette.family}`) throw new Error(`${where} must have the id ${palette.neutral ? "neutral" : "palette"}.${palette.family}`);
  if (Object.hasOwn((primitives as unknown as { color?: Record<string, unknown> }).color ?? {}, palette.family)) throw new Error(`${where} reuses the Studio family color.${palette.family}`);
  const family = ((tokens as { color?: Record<string, Record<string, { $value?: unknown }>> }).color ?? {})[palette.family] ?? {};
  return Object.fromEntries(RAMP_STEPS.map((step) => {
    const value = family[step]?.$value;
    if (typeof value !== "string" || !/^#[0-9a-f]{6}$/i.test(value)) throw new Error(`${where} needs a literal colour at color.${palette.family}.${step}`);
    return [step, value];
  }));
}

const paletteSets = new WeakMap<readonly ThemeDefinition[], TokenSet | null>();

/**
 * The steps of every theme palette, as one set above the primitives: an approved palette works in every theme, as the
 * Studio palettes do, so a configuration that picks one compiles under any theme.
 */
export function themePaletteSet(themes: readonly ThemeDefinition[]): TokenSet | undefined {
  if (paletteSets.has(themes)) return paletteSets.get(themes) ?? undefined;
  const color: Record<string, unknown> = {};
  for (const theme of themes) {
    for (const palette of theme.palettes ?? []) {
      const steps = paletteSteps(theme.id, theme.base.tokens, palette);
      const family = { $type: "color", ...Object.fromEntries(Object.entries(steps).map(([step, value]) => [step, { $value: value }])) };
      // A copy of the same theme (an audit under another id) may declare it again, with the same steps.
      if (color[palette.family] && JSON.stringify(color[palette.family]) !== JSON.stringify(family)) throw new Error(`Theme "${theme.id}" palette family color.${palette.family} is already declared by another theme with other steps`);
      color[palette.family] = family;
    }
  }
  const result = Object.keys(color).length ? set("theme-palettes", "primitive", "Theme palettes", { color }) : undefined;
  paletteSets.set(themes, result ?? null);
  return result;
}

/** The approved-palette choices of these themes' palettes. */
export function themePaletteChoices(themes: readonly ThemeDefinition[]): Choice[] {
  const seen = new Set<string>();
  return themes.flatMap((theme) => (theme.palettes ?? []).filter((palette) => !seen.has(palette.id) && Boolean(seen.add(palette.id))).map((palette): Choice => ({
    id: palette.id,
    category: palette.neutral ? "neutral-palette" : "palette",
    label: palette.label,
    description: `${theme.label} brand palette.`,
    tokens: Object.fromEntries(RAMP_STEPS.map((step) => [step, `color.${palette.family}.${step}`])),
    previewRole: palette.neutral ? "500" : "600",
    tags: ["theme", theme.id],
  })));
}

/** The injected choice registry (or the defaults) plus every theme palette it lacks, as fonts are added for theme fonts. */
export function choiceRegistryForThemes(themes: readonly ThemeDefinition[], choices?: ChoiceRegistry): ChoiceRegistry {
  const base = choices ?? createDefaultChoiceRegistry();
  const missing = themePaletteChoices(themes).filter((choice) => !base.has(choice.id));
  return missing.length ? new ChoiceRegistry([...base.list(), ...missing]) : base;
}

export function getTheme(id: string): ThemeDefinition {
  const theme = THEMES.find((t) => t.id === id);
  if (!theme) throw new Error(`Unknown theme "${id}"`);
  return theme;
}

/**
 * Ordered stack (lowest precedence first) of the static sets for a theme.
 * Typography and studio overrides are inserted by the configuration compiler.
 */
/**
 * A theme's own `component.*` tokens as a set of their own. The shared component set is stacked after the theme's
 * foundation layers, so component tokens inside `theme.base` alone would be overwritten; this layer goes above it.
 */
function themeComponentSet(source: TokenSet | undefined): TokenSet[] {
  const component = source?.tokens.component;
  if (!component || typeof component !== "object") return [];
  const rootType = source.tokens.$type;
  return [{ id: `${source.id}.component`, layer: "component", label: `${source.label} · components`, tokens: { ...(rootType ? { $type: rootType } : {}), component } as TokenGroup }];
}

export function themeTokenStack(theme: ThemeDefinition, mode: ColorMode, _density: Density, contrast: ContrastLevel = "standard"): {
  foundation: TokenSet[];
  density: TokenSet[];
  component: TokenSet[];
} {
  const modeSet = theme.modes[mode];
  return {
    foundation: [PRIMITIVE_SET, SEMANTIC_BASE_SET, MODE_SETS[mode], theme.base, ...(modeSet ? [modeSet] : []), ...(contrast === "more" ? [CONTRAST_SETS[mode]] : [])],
    density: [],
    // Shared component tokens, then the theme's own (base, then the colour mode), so a token file can restyle components.
    component: [COMPONENT_SET, ...themeComponentSet(theme.base), ...themeComponentSet(modeSet)],
  };
}
