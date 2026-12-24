import { cssVarName, resolvedCssValue, resolveTokenSets, toCssDeclarations, toCssRule, type ResolveResult } from "@uxms/token-resolver";
import { CONTRAST_SETS, FOUNDATION_FIELDS, NEAR_BLACK, OFF_WHITE, flattenFoundations, foundationTokens, foundationValueAt, hexToOklch, oklchAtLuminance, relativeLuminance, oklchDistance, systemSchemeFromBrand, wcagContrast, type ContrastLevel, alias, getTheme, themeTokenStack, COLOR_MODES, DENSITIES, flattenTokens, type ColorMode, type DesignToken, type Density, type FoundationField, type FoundationValue, type TokenGroup, type TokenSet } from "@uxms/token-registry";
import { LETTER_SPACINGS, LINE_HEIGHTS, TEXT_TRANSFORMS, TYPE_SCALE_BASES, TYPE_SCALE_RATIOS, fontFaceCss, fontsForTypography, typographyTokenSet, type FontDefinition } from "@uxms/typography-engine";
import { checkFoundationValue, type StudioConfiguration, type TypographyOverrides, type TypographyRoleOverride } from "@uxms/validation-engine";
import { aliasTarget, foundationValueProblem, themePaletteSet } from "@uxms/token-registry";
import type { ThemeDefinition, ThemeTypography } from "@uxms/token-registry";
import type { StudioContext } from "./context.js";
import { configurationHash } from "./hash.js";
import { extendStudioContext } from "./extensions.js";
import { spacingScaleError, SPACE_UNIT_PATH, PADDING_AXES, PADDING_PATTERNS, paddingSteps, densityShiftedSteps, densityAutoHeight, DENSITY_INDICATOR_HEIGHT_GROUPS, DENSITY_INDICATOR_LADDER_PATTERN, DENSITY_SHIFT_PATH, DENSITY_TOUCH_TARGET_PX, DENSITY_HEIGHT_SIZES, DENSITY_PADDING_LADDER, DENSITY_SPACE_MIN, densityDefaultPaddingIndices, densityHeightOverridePath, densityPaddingOverridePath, densityResolvedValues, densityStateOf, type DensityHeightSize, type DensityState, type PaddingPattern } from "@uxms/token-registry";

const TOUCH_TARGET_PATH = "semantic.size.touch-target-min";

export interface CompileTarget {
  themeId: string;
  mode: ColorMode;
  density: Density;
  /** Defaults to "standard". */
  contrast?: ContrastLevel;
}

function setPath(group: TokenGroup, path: string, value: string | DesignToken) {
  const parts = path.split(".");
  let node = group as Record<string, unknown>;
  for (const part of parts.slice(0, -1)) node = (node[part] ??= {}) as Record<string, unknown>;
  node[parts[parts.length - 1]!] = typeof value === "string" ? { $value: value } : value;
}

/**
 * Converts the configuration's global token layer into one DTCG override set: slot aliases first
 * (approved choices and step grids), then foundation literals with `$type` (bounded values on
 * allow-listed paths the profile exposes). Invalid entries are skipped (and reported by validation).
 */
export function overrideTokenSet(config: Pick<StudioConfiguration, "tokens"> & Partial<Pick<StudioConfiguration, "foundations" | "spacing">>, ctx: StudioContext, defaults: { spaceUnit?: number } = {}): TokenSet {
  const tokens: TokenGroup = {};
  for (const slot of ctx.slots) {
    const value = config.tokens[slot.id];
    if (value === undefined) continue;
    if (slot.kind === "choice") {
      const choice = typeof value === "string" ? ctx.choices.get(value) : undefined;
      if (!choice || choice.category !== slot.category) continue;
      for (const [role, target] of Object.entries(slot.targets)) {
        const source = choice.tokens[role];
        if (source) setPath(tokens, target, alias(source));
      }
    } else if (typeof value === "number" && value >= slot.min && value <= slot.max && (value - slot.min) % slot.step === 0) {
      setPath(tokens, slot.target, alias(slot.tokenPattern.replace("{n}", String(value))));
    }
  }
  const fields = ctx.foundations ?? FOUNDATION_FIELDS;
  for (const [path, value] of [...derivedSystemSeeds(config, fields), ...flattenFoundations(config.foundations, fields)]) {
    const field = fields.get(path);
    if (!field || checkFoundationValue(field, value) !== undefined) continue;
    for (const [target, token] of foundationTokens(field, value as FoundationValue)) setPath(tokens, target, token);
  }
  if (config.spacing && !spacingScaleError(config.spacing)) {
    // The configuration's base unit, else the theme's own (a token file may set grid.space-unit), else 4.
    const unit = foundationValueAt(config.foundations, SPACE_UNIT_PATH) ?? defaults.spaceUnit;
    const base = unit === 8 ? 8 : 4;
    for (const [id, multiplier] of Object.entries(config.spacing)) {
      setPath(tokens, `space.${id}`, { $type: "dimension", $value: { value: multiplier * base, unit: "px" } });
    }
  }
  return { id: "studio.global", layer: "override", label: "Studio global overrides", tokens };
}

/** System seeds the brand harmony fills in when the brand accent is set and the system seed is not. */
const SYSTEM_SEED_PATHS = { danger: "color.red.500", warning: "color.amber.500", success: "color.green.500", slate: "color.slate.500", neutral: "brand.neutral.500" } as const;

/**
 * The System scheme follows the brand: when a configuration seeds the brand accent but leaves a system seed unset, that
 * seed comes from `systemSchemeFromBrand` (a brand colour matching the intent is used directly; otherwise the intent is
 * generated in the brand's OKLCH harmony). Explicit system seeds always win; derived seeds are never stored.
 */
export function derivedSystemSeeds(config: Partial<Pick<StudioConfiguration, "foundations">>, fields: ReadonlyMap<string, FoundationField> = FOUNDATION_FIELDS): Array<[string, string]> {
  const accent = foundationValueAt(config.foundations, "brand.accent.500");
  const accentField = fields.get("brand.accent.500");
  // Only a valid accent seed drives the harmony; an invalid one is skipped like any other invalid value.
  if (typeof accent !== "string" || !accentField || checkFoundationValue(accentField, accent) !== undefined) return [];
  const scheme = systemSchemeFromBrand([accent]);
  return Object.entries(SYSTEM_SEED_PATHS).flatMap(([intent, path]) =>
    fields.has(path) && foundationValueAt(config.foundations, path) === undefined ? [[path, scheme[intent as keyof typeof SYSTEM_SEED_PATHS]] as [string, string]] : []);
}

export type TokenConfiguration = Pick<StudioConfiguration, "tokens"> & Partial<Pick<StudioConfiguration, "registry" | "typography" | "foundations" | "spacing">>;

/** Theme typography with configuration font assignments applied (the scale and weights stay the theme's). */
export function applyTypographyOverrides(typography: ThemeTypography, overrides: TypographyOverrides | undefined, fonts?: StudioContext["fonts"]): ThemeTypography {
  if (!overrides) return typography;
  const scale = {
    base: overrides.scale?.base && (TYPE_SCALE_BASES as readonly number[]).includes(overrides.scale.base) ? overrides.scale.base : typography.scale.base,
    ratio: overrides.scale?.ratio && (TYPE_SCALE_RATIOS as readonly number[]).includes(overrides.scale.ratio) ? overrides.scale.ratio : typography.scale.ratio,
  };
  const withScale = { ...typography, scale, ...(overrides.fluid !== undefined ? { fluid: overrides.fluid } : {}) };
  if (!overrides.roles) return withScale;
  const pick = <T extends string>(value: T | undefined, allowed: readonly string[]) => (value && allowed.includes(value) ? value : undefined);
  // Unknown or wrong-script fonts are reported by validation and ignored here so rendering never throws.
  const usable = (id: string | undefined, script: "latin" | "arabic") => (id && (!fonts || fonts.get(id)?.scripts.includes(script)) ? id : undefined);
  const roles = { ...typography.roles };
  for (const [role, scripts] of Object.entries(overrides.roles) as Array<[keyof ThemeTypography["roles"], TypographyRoleOverride | undefined]>) {
    const current = roles[role];
    if (!current || !scripts) continue;
    const latin = usable(scripts.latin, "latin");
    const arabic = usable(scripts.arabic, "arabic");
    const letterSpacing = pick(scripts.letterSpacing, Object.keys(LETTER_SPACINGS));
    const lineHeight = pick(scripts.lineHeight, Object.keys(LINE_HEIGHTS));
    const textTransform = pick(scripts.textTransform, TEXT_TRANSFORMS);
    roles[role] = {
      ...current,
      ...(latin ? { latin } : {}),
      ...(arabic ? { arabic } : {}),
      ...(letterSpacing ? { letterSpacing } : {}),
      ...(lineHeight ? { lineHeight } : {}),
      ...(textTransform ? { textTransform } : {}),
    };
  }
  return { ...withScale, roles };
}

function tokenAt(group: TokenGroup | undefined, path: string): DesignToken | undefined {
  let node: unknown = group;
  for (const key of path.split(".")) node = node && typeof node === "object" ? (node as Record<string, unknown>)[key] : undefined;
  return node && typeof node === "object" && "$value" in node ? (node as DesignToken) : undefined;
}

/** The literal value a theme gives a gridded base (its colour mode first), or undefined when it does not set one. */
function themeGridBase(theme: ThemeDefinition, mode: ColorMode, field: FoundationField): number | undefined {
  const token = tokenAt(theme.modes[mode]?.tokens, field.path) ?? tokenAt(theme.base.tokens, field.path);
  if (!token || aliasTarget(token.$value) !== undefined || field.type !== "dimension") return undefined;
  const value = token.$value as { value?: unknown; unit?: unknown };
  if (typeof value !== "object" || value === null || typeof value.value !== "number" || value.unit !== field.unit) {
    throw new RangeError(`Theme "${theme.id}": ${field.path} must be a ${field.unit} dimension, for example { "value": ${field.grid?.base ?? 4}, "unit": "${field.unit}" }`);
  }
  return value.value;
}

/**
 * Scale bases a theme sets (`grid.space-unit`, `grid.radius-base`, `grid.chamfer-base`) re-derive their scales exactly as
 * the same Studio foundation edit would, so a token file changes the grid without restating every step. The derived steps
 * sit above the theme's own layers: once a base differs from the system default, it wins over literal steps (they are
 * derived tokens). A base outside its bounds throws, so token-set loaders reject the file with that message.
 */
export function themeGridSet(theme: ThemeDefinition, mode: ColorMode, fields: ReadonlyMap<string, FoundationField> = FOUNDATION_FIELDS): TokenSet | undefined {
  const tokens: TokenGroup = {};
  for (const field of fields.values()) {
    if (field.type !== "dimension" || !field.grid) continue;
    const base = themeGridBase(theme, mode, field);
    if (base === undefined || base === field.grid.base) continue;
    const problem = foundationValueProblem(field, base);
    if (problem) throw new RangeError(`Theme "${theme.id}": ${problem}`);
    for (const [path, token] of foundationTokens(field, base)) setPath(tokens, path, token);
  }
  return Object.keys(tokens).length ? { id: `${theme.id}.${mode}.grid`, layer: "theme", label: `${theme.label} · derived scales`, tokens } : undefined;
}

export function tokenStack(target: CompileTarget, config: TokenConfiguration | undefined, baseCtx: StudioContext): TokenSet[] {
  // The configuration is the source of truth for its own registrations.
  const ctx = config ? extendStudioContext(baseCtx, config.registry) : baseCtx;
  const theme = ctx.themes.find((t) => t.id === target.themeId) ?? getTheme(target.themeId);
  const stack = themeTokenStack(theme, target.mode, target.density, target.contrast);
  // High contrast is re-asserted last: designer overrides beat theme, mode, density and bridges,
  // and only high contrast beats designer overrides (its paths are never slot targets).
  const contrast = target.contrast === "more" ? CONTRAST_SETS[target.mode] : undefined;
  const [primitives, ...foundation] = stack.foundation.filter((set) => set !== contrast);
  const registered = ctx.registryExtensions?.tokens;
  const palettes = themePaletteSet(ctx.themes);
  const fields = ctx.foundations ?? FOUNDATION_FIELDS;
  const grid = themeGridSet(theme, target.mode, fields);
  const spaceField = fields.get(SPACE_UNIT_PATH);
  const spaceUnit = spaceField ? themeGridBase(theme, target.mode, spaceField) : undefined;
  return [
    ...(primitives ? [primitives] : []),
    ...(palettes ? [palettes] : []),
    ...(registered ? [registered] : []),
    ...foundation,
    ...(grid ? [grid] : []),
    typographyTokenSet(theme.id, applyTypographyOverrides(theme.typography, config?.typography, ctx.fonts), ctx.fonts),
    ...stack.density,
    ...stack.component,
    ...(config ? [overrideTokenSet(config, ctx, spaceUnit === undefined ? {} : { spaceUnit })] : []),
    ...(contrast ? [contrast] : []),
  ];
}

export function compileTheme(target: CompileTarget, config: TokenConfiguration | undefined, ctx: StudioContext): ResolveResult {
  const stack = tokenStack(target, config, ctx);
  const first = resolveTokenSets(stack);
  const legacyDensityShift = target.density === "compact" ? -1 : target.density === "spacious" ? 1 : 0;
  const guard = guardTokenSet(first, target.mode, ctx.profile.id === "studio", legacyDensityShift);
  if (!guard) return first;
  // Guards sit above designer overrides; high contrast (always last when present) still wins.
  const at = target.contrast === "more" ? stack.length - 1 : stack.length;
  return resolveTokenSets([...stack.slice(0, at), guard, ...stack.slice(at)]);
}

const TONES = ["accent", "neutral", "danger", "success", "warning"] as const;
const AA = 4.5;
/** Text-on-surface pairs the typography failsafe keeps at WCAG AA: foreground role → the surfaces it sits on. */
const TEXT_PAIRS: ReadonlyArray<[string, readonly string[]]> = [
  ["semantic.color.text.primary", ["semantic.color.surface.page", "semantic.color.surface.raised", "semantic.color.surface.sunken", "semantic.color.surface.accent-subtle"]],
  ["semantic.color.text.secondary", ["semantic.color.surface.raised", "semantic.color.surface.sunken"]],
  ["semantic.color.text.muted", ["semantic.color.surface.raised"]],
  ["semantic.color.text.accent", ["semantic.color.surface.raised"]],
  ...TONES.map((tone): [string, readonly string[]] => [`semantic.color.${tone}.text`, ["semantic.color.surface.raised", `semantic.color.${tone}.subtle`, `semantic.color.${tone}.surface-default`]]),
];
const TEXT_CANDIDATES = ["semantic.color.text.primary", "semantic.color.text.secondary", "semantic.color.text.muted", "semantic.color.text.accent", ...TONES.flatMap((tone) => [`semantic.color.${tone}.text`, `semantic.color.${tone}.bg-active`, `semantic.color.${tone}.bg-hover`])];
/** Text drawn on the brand gradient must pass on every gradient stop. */
const GRADIENT_TEXT = ["semantic.color.gradient.fg", "semantic.color.gradient.muted"];
const opaque = (value: string | undefined) => (value && /^#[\da-f]{6}(?:ff)?$/i.test(value) ? value.slice(0, 7).toLowerCase() : undefined);

export function resolvePaletteScale(result: ResolveResult, tokenPath: string): { family: string; step: number; steps: number[] } {
  const token = result.tokens.get(tokenPath);
  const scalePath = token && [...token.aliasChain, tokenPath].filter(path => /^(?:brand|color)\..+\.\d+$/.test(path)).at(-1);
  if (!scalePath) throw new Error(`${tokenPath} requires a palette scale alias.`);
  const split = scalePath.lastIndexOf(".");
  const family = scalePath.slice(0, split);
  const steps = [...result.tokens.keys()].filter(path => path.startsWith(`${family}.`) && /^\d+$/.test(path.slice(family.length + 1)))
    .map(path => Number(path.slice(family.length + 1))).sort((a, b) => a - b);
  return { family, step: Number(scalePath.slice(split + 1)), steps };
}

export function readablePaletteForeground(background: string, foreground: string | undefined): string {
  const candidates = [foreground, OFF_WHITE, NEAR_BLACK, "#ffffff", "#000000"].filter((color): color is string => Boolean(opaque(color)));
  const readable = candidates.find(color => wcagContrast(color, background) >= AA);
  if (!readable) throw new Error(`Palette shade ${background} has no readable foreground.`);
  return readable;
}

function readSpacePx(result: ResolveResult, path: string): number {
  const value = resolvedCssValue(result, path);
  if (!value || !/^\d+(?:\.\d+)?px$/.test(value)) throw new Error(`Padding requires a resolved pixel dimension for ${path}.`);
  return Number.parseFloat(value);
}

/**
 * Compile-time guards. Returns a token set with the corrections, or `undefined` when nothing needs correcting:
 * - Dynamic contrast override: a tone's on-colour (fg) that misses 4.5:1 on its default, hover or pressed fill becomes
 *   the near-black or off-white anchor, whichever passes (near-black for light brand colours).
 * - Typography failsafe: text that misses 4.5:1 on a surface it sits on moves to the nearest (OKLCH) semantic text
 *   value that passes on every one of those surfaces.
 * - Global density: one Space index of semantic padding/inset, one control-size step, bounded density overrides,
 *   and Compact's mobile touch-target floor.
 * - Z-axis: in dark mode raised surfaces and the five elevation levels are strictly lighter than the page.
 */
export function guardTokenSet(result: ResolveResult, mode: ColorMode, buttonPaletteStates = true, densityFallback: -1 | 0 | 1 = 0): TokenSet | undefined {
  const tokens: TokenGroup = {};
  let changed = false;
  const densityToken = result.tokens.get(DENSITY_SHIFT_PATH);
  const shiftValue = densityToken?.value;
  const configuredDensity = densityToken?.layer !== "primitive";
  const densityShift = configuredDensity && (shiftValue === -1 || shiftValue === 0 || shiftValue === 1) ? shiftValue : densityFallback;
  const readSpace = (step: number) => readSpacePx(result, `space.${step}`);
  const overrideNumber = (path: string) => {
    const value = result.tokens.get(path)?.value;
    if (typeof value === "number") return value;
    return value && typeof value === "object" && "value" in value && value.unit === "px" && typeof value.value === "number" ? value.value : undefined;
  };
  const activeDensity = densityStateOf(densityShift);
  const overridesFor = (path: (state: DensityState, size: DensityHeightSize) => string) => ({
    default: DENSITY_HEIGHT_SIZES.map(size => overrideNumber(path("default", size))) as [number | undefined, number | undefined, number | undefined],
    active: DENSITY_HEIGHT_SIZES.map(size => densityShift ? overrideNumber(path(activeDensity, size)) : undefined) as [number | undefined, number | undefined, number | undefined],
  });
  const hasOverride = (overrides: ReturnType<typeof overridesFor>) => [...overrides.default, ...overrides.active].some(value => value !== undefined);
  // Density moves along consecutive Space indices (n × base unit). A missing primitive is emitted as that exact grid multiple.
  const spaceSource = (index: number) => result.tokens.has(`space.${index}`)
    ? alias(`space.${index}`)
    : { value: index * readSpacePx(result, SPACE_UNIT_PATH), unit: "px" as const };
  const paddingSource = (step: number) => densityShift ? spaceSource(densityShiftedSteps([step, 0, 0], densityShift)[0]) : alias(`space.${step}`);
  // Small/Medium/Large horizontal padding: Default overrides, then the active state's Auto shift or override.
  const paddingOverrides = overridesFor(densityPaddingOverridePath);
  const systemPadding = densityDefaultPaddingIndices(readSpace);
  const inlinePadding = densityShift || hasOverride(paddingOverrides)
    ? densityResolvedValues("padding", densityShift, systemPadding, DENSITY_PADDING_LADDER, paddingOverrides).values
    : undefined;
  for (const pattern of Object.keys(PADDING_PATTERNS) as PaddingPattern[]) {
    const steps = paddingSteps(pattern, readSpace);
    const sizeIndex = inlinePadding && pattern.startsWith("squish-")
      ? DENSITY_HEIGHT_SIZES.indexOf(pattern.endsWith("-sm") ? "sm" : pattern.endsWith("-lg") ? "lg" : "md") : -1;
    for (const [index, axis] of PADDING_AXES.entries()) {
      const path = `semantic.padding.${pattern}.${axis}`;
      // Inline axes keep their optical offset from the text side (an icon side stays one step tighter).
      const source = index > 0 && sizeIndex >= 0
        ? spaceSource(Math.max(DENSITY_SPACE_MIN, inlinePadding![sizeIndex]! - (systemPadding[sizeIndex]! - steps[index]!)))
        : paddingSource(steps[index]!);
      if (JSON.stringify(result.tokens.get(path)?.raw) === JSON.stringify(source)) continue;
      setPath(tokens, path, { $type: "dimension", $value: source });
      changed = true;
    }
  }
  if (densityShift) {
    for (const size of ["sm", "md", "lg"] as const) {
      const path = `semantic.space.inset.${size}`;
      const source = result.tokens.get(path)?.raw;
      const match = typeof source === "string" ? /^\{space\.(\d+)\}$/.exec(source) : undefined;
      if (!match) continue;
      const shifted = spaceSource(densityShiftedSteps([Number(match[1]), 0, 0], densityShift)[0]);
      if (JSON.stringify(source) === JSON.stringify(shifted)) continue;
      setPath(tokens, path, { $type: "dimension", $value: shifted });
      changed = true;
    }
  }
  const heightOverrides = overridesFor(densityHeightOverridePath);
  if (densityShift || hasOverride(heightOverrides)) {
    const defaultHeights = DENSITY_HEIGHT_SIZES.map(size => readSpacePx(result, `semantic.size.control.${size}`)) as [number, number, number];
    const ladder = [...result.tokens.keys()]
      .filter(path => /^size\.control\.\d+$/.test(path))
      .map(path => readSpacePx(result, path))
      .sort((a, b) => a - b);
    const { values } = densityResolvedValues("height", densityShift, defaultHeights, ladder, heightOverrides);
    for (const [index, size] of DENSITY_HEIGHT_SIZES.entries()) {
      const path = `semantic.size.control.${size}`;
      const height = values[index]!;
      const primitive = [...result.tokens.keys()].find(tokenPath =>
        /^size\.control\.\d+$/.test(tokenPath) && resolvedCssValue(result, tokenPath) === `${height}px`);
      const value = primitive ? alias(primitive) : { value: height, unit: "px" as const };
      if (JSON.stringify(result.tokens.get(path)?.raw) === JSON.stringify(value)) continue;
      setPath(tokens, path, { $type: "dimension", $value: value });
      changed = true;
    }
  }
  if (densityShift) {
    const ladderPaths = [...result.tokens.keys()].filter(path => DENSITY_INDICATOR_LADDER_PATTERN.test(path));
    const ladder = ladderPaths.map(path => readSpacePx(result, path));
    for (const group of DENSITY_INDICATOR_HEIGHT_GROUPS) {
      for (const size of DENSITY_HEIGHT_SIZES) {
        const path = `${group}.${size}`;
        if (!result.tokens.has(path)) continue;
        const height = densityAutoHeight(readSpacePx(result, path), densityShift, ladder);
        const primitive = ladderPaths[ladder.indexOf(height)];
        const value = primitive ? alias(primitive) : { value: height, unit: "px" as const };
        if (JSON.stringify(result.tokens.get(path)?.raw) === JSON.stringify(value)) continue;
        setPath(tokens, path, { $type: "dimension", $value: value });
        changed = true;
      }
    }
  }
  // Compact density on mobile: interactive primitives keep a 48px bounding box (read by component CSS below 768px).
  if (densityShift === -1 && resolvedCssValue(result, TOUCH_TARGET_PATH) !== `${DENSITY_TOUCH_TARGET_PX}px`) {
    setPath(tokens, TOUCH_TARGET_PATH, { $type: "dimension", $value: { value: DENSITY_TOUCH_TARGET_PX, unit: "px" } });
    changed = true;
  }
  const value = (path: string) => opaque(resolvedCssValue(result, path));
  if (buttonPaletteStates && result.tokens.has("component.button.tone.bg")) {
    for (const tone of ["accent", "neutral", "danger"]) {
      const { family, step, steps } = resolvePaletteScale(result, `semantic.color.${tone}.bg`);
      for (const [state, delta] of [["hover", 100], ["active", -100]] as const) {
        const next = Math.max(steps[0]!, Math.min(steps.at(-1)!, step + delta));
        const path = `${family}.${next}`;
        const background = value(path);
        if (!background) throw new Error(`Button ${tone} ${state} requires the palette step ${path}.`);
        const foreground = value(`semantic.color.${tone}.fg`);
        const readable = readablePaletteForeground(background, foreground);
        setPath(tokens, `component.button.intent.${tone}.bg-${state}`, { $type: "color", $value: alias(path) });
        setPath(tokens, `component.button.intent.${tone}.fg-${state}`, { $type: "color", $value: readable });
        if (tone === "accent") {
          for (const role of ["bg", "fg"]) setPath(tokens, `component.button.tone.${role}-${state}`, { $type: "color", $value: alias(`component.button.intent.accent.${role}-${state}`) });
        }
      }
    }
    changed = true;
  }
  const gradientStops = (result.tokens.get("semantic.gradient.brand")?.value as Array<{ color?: unknown }> | undefined ?? [])
    .map((stop) => (typeof stop.color === "string" ? opaque(stop.color) : undefined)).filter((stop): stop is string => stop !== undefined);
  for (const tone of TONES) {
    const fills = ["bg", "bg-hover", "bg-active"].map((state) => value(`semantic.color.${tone}.${state}`)).filter((fill): fill is string => fill !== undefined);
    const fg = value(`semantic.color.${tone}.fg`);
    if (!fg || !fills.length || Math.min(...fills.map((fill) => wcagContrast(fg, fill))) >= AA) continue;
    const [best] = [OFF_WHITE, NEAR_BLACK].map((anchor) => ({ anchor, ratio: Math.min(...fills.map((fill) => wcagContrast(anchor, fill))) })).sort((a, b) => b.ratio - a.ratio);
    setPath(tokens, `semantic.color.${tone}.fg`, { $type: "color", $value: best!.anchor });
    changed = true;
  }
  for (const [foreground, surfaces] of [...TEXT_PAIRS, ...GRADIENT_TEXT.map((path): [string, readonly string[]] => [path, []])]) {
    const fg = value(foreground);
    const backgrounds = [...surfaces.map(value).filter((bg): bg is string => bg !== undefined), ...(GRADIENT_TEXT.includes(foreground) ? gradientStops : [])];
    const passes = (color: string) => backgrounds.every((bg) => wcagContrast(color, bg) >= AA);
    if (!fg || !backgrounds.length || passes(fg)) continue;
    const replacement = TEXT_CANDIDATES.filter((path) => path !== foreground)
      .map((path) => ({ path, color: value(path) }))
      .filter((candidate): candidate is { path: string; color: string } => candidate.color !== undefined && passes(candidate.color))
      .sort((a, b) => oklchDistance(a.color, fg) - oklchDistance(b.color, fg))[0];
    const anchor = [NEAR_BLACK, OFF_WHITE].find(passes);
    if (replacement) setPath(tokens, foreground, { $type: "color", $value: replacement.color });
    else if (anchor) setPath(tokens, foreground, { $type: "color", $value: anchor });
    else continue;
    changed = true;
  }
  if (mode === "dark") {
    const page = value("semantic.color.surface.page");
    if (page) {
      const base = relativeLuminance(page);
      const { h, c } = hexToOklch(page);
      // Five levels from just above the page to the lightest surface that keeps muted text at AA.
      const top = Math.max(base + 0.02, 0.065);
      const levels = [1, 2, 3, 4, 5].map((n) => oklchAtLuminance(h, c, base + ((top - base) * n) / 5));
      levels.forEach((level, at) => setPath(tokens, `semantic.color.surface.level-${at + 1}`, { $type: "color", $value: level }));
      const raised = value("semantic.color.surface.raised");
      if (raised && relativeLuminance(raised) <= base) setPath(tokens, "semantic.color.surface.raised", { $type: "color", $value: levels[0]! });
      changed = true;
    }
    // Dark mode: elevation is surface lightness, never a drop shadow (themes and overrides included). The accent glow is
    // a brand effect, not elevation, and is kept, including when a surface elevation explicitly chooses it.
    for (const token of result.tokens.values()) {
      if (token.type !== "shadow" || !/^semantic\.(?:shadow\.(?:raised|overlay)$|elevation\.)/.test(token.path) || token.raw === "{shadow.none}") continue;
      if (token.aliasChain?.includes("semantic.shadow.glow")) continue;
      setPath(tokens, token.path, { $type: "shadow", $value: "{shadow.none}" });
      changed = true;
    }
  }
  return changed ? { id: "studio.guard", layer: "override", label: "Compiler guards (contrast, elevation, padding)", tokens } : undefined;
}

const REDUCED_MOTION_PATHS = ["semantic.motion.duration.fast", "semantic.motion.duration.base", "semantic.motion.duration.slow",
  ...[...FOUNDATION_FIELDS.values()].filter(field => field.path.startsWith("motion.studio.") && field.type === "duration").map(field => field.path)];

function reducedMotionDeclarations(prefix?: string): Array<[string, string]> {
  return REDUCED_MOTION_PATHS.map((p) => [cssVarName(p, prefix), "0ms"]);
}

/** CSS for one theme/mode/density under a single selector (used by the runtime provider). */
export type ContrastPreference = ContrastLevel | "system";

/** Declarations that change when high contrast is applied on top of the same theme and mode. */
function contrastDeclarations(target: CompileTarget, config: TokenConfiguration | undefined, ctx: StudioContext): Array<[string, string]> {
  const standard = new Map(toCssDeclarations(compileTheme({ ...target, contrast: "standard" }, config, ctx)));
  return toCssDeclarations(compileTheme({ ...target, contrast: "more" }, config, ctx)).filter(([k, v]) => standard.get(k) !== v);
}

export function compileScopedCss(target: CompileTarget, config: TokenConfiguration | undefined, ctx: StudioContext, selector: string, reducedMotion: "system" | "reduce" | "no-preference" = "system", contrast: ContrastPreference = "standard"): string {
  const result = compileTheme({ ...target, contrast: contrast === "more" ? "more" : "standard" }, config, ctx);
  let css = toCssRule(selector, toCssDeclarations(result));
  if (contrast === "system") css += `@media (prefers-contrast: more) {\n${toCssRule(selector, contrastDeclarations(target, config, ctx))}}\n`;
  if (reducedMotion === "reduce") css += toCssRule(selector, reducedMotionDeclarations());
  if (reducedMotion === "system") css += `@media (prefers-reduced-motion: reduce) {\n${toCssRule(selector, reducedMotionDeclarations())}}\n`;
  return css;
}

export interface ExportOptions {
  themes?: string[];
  modes?: ColorMode[];
  generator?: string;
  /** Where the bundled font files are served from (default "./fonts/", relative to the page). */
  fontBaseUrl?: string;
}

/** @font-face rules for every self-hosted font used by the given themes. */
export function themeFontFaceCss(themeIds: readonly string[], ctx: StudioContext, baseUrl?: string, overrides?: TypographyOverrides): string {
  const fonts = new Map<string, FontDefinition>();
  for (const id of themeIds) {
    const theme = ctx.themes.find((t) => t.id === id);
    if (!theme) continue;
    for (const font of fontsForTypography(applyTypographyOverrides(theme.typography, overrides, ctx.fonts), ctx.fonts)) fonts.set(font.id, font);
  }
  return fontFaceCss([...fonts.values()], baseUrl ? { baseUrl } : {});
}

/**
 * Reproducible distribution CSS: a full base block for the first theme/mode, then only the
 * declarations that differ for every other theme × mode, density blocks and reduced motion.
 * Output depends only on the configuration and registries (no timestamps), so it can be diffed.
 */
export function exportCss(config: StudioConfiguration, baseCtx: StudioContext, options: ExportOptions = {}): string {
  const ctx = extendStudioContext(baseCtx, config.registry);
  const themes = options.themes ?? ctx.themes.map((t) => t.id);
  const modes = options.modes ?? [...COLOR_MODES];
  const [firstTheme] = themes;
  if (!firstTheme) throw new Error("exportCss needs at least one theme");
  const base = toCssDeclarations(compileTheme({ themeId: firstTheme, mode: modes[0]!, density: "comfortable" }, config, ctx));
  const baseMap = new Map(base);
  const header = [
    "/*",
    ` * ${options.generator ?? "UX/UI Master Studio"} — design tokens as CSS custom properties`,
    ` * configuration: ${config.name} (${config.id}) revision ${config.revision}`,
    ` * hash: ${configurationHash(config)}`,
    ` * usage: <div data-uxms-theme="${firstTheme}" data-uxms-mode="${modes[0]}" data-uxms-density="comfortable">`,
    " */",
    "",
  ].join("\n");
  const faces = themeFontFaceCss(themes, ctx, options.fontBaseUrl, config.typography);
  let css = header + (faces ? `${faces}\n` : "") + toCssRule(`:root,\n[data-uxms-theme]`, base);
  for (const themeId of themes) {
    for (const mode of modes) {
      const decls = toCssDeclarations(compileTheme({ themeId, mode, density: "comfortable" }, config, ctx)).filter(([k, v]) => baseMap.get(k) !== v);
      if (decls.length) css += toCssRule(`[data-uxms-theme="${themeId}"][data-uxms-mode="${mode}"]`, decls);
    }
  }
  // High contrast: explicit opt-in, or the OS preference unless the page pins "standard".
  for (const themeId of themes) {
    for (const mode of modes) {
      const decls = contrastDeclarations({ themeId, mode, density: "comfortable" }, config, ctx);
      if (!decls.length) continue;
      const scope = `[data-uxms-theme="${themeId}"][data-uxms-mode="${mode}"]`;
      css += toCssRule(`${scope}[data-uxms-contrast="more"]`, decls);
      css += `@media (prefers-contrast: more) {\n${toCssRule(`${scope}:not([data-uxms-contrast="standard"])`, decls)}}\n`;
    }
  }
  for (const density of DENSITIES) {
    const decls = toCssDeclarations(compileTheme({ themeId: firstTheme, mode: modes[0]!, density }, config, ctx))
      .filter(([path, value]) => baseMap.get(path) !== value);
    if (decls.length) css += toCssRule(`[data-uxms-theme][data-uxms-density="${density}"]`, decls);
  }
  css += toCssRule(`[data-uxms-theme][data-uxms-motion="reduce"]`, reducedMotionDeclarations());
  css += `@media (prefers-reduced-motion: reduce) {\n${toCssRule(`[data-uxms-theme]:not([data-uxms-motion="no-preference"])`, reducedMotionDeclarations())}}\n`;
  return css;
}
