import { SPACE_MULTIPLIERS } from "./spacing.js";
import type { TokenGroup } from "./types.js";

export const PADDING_PATTERNS = {
  "inset-none": [0, 0, 0],
  "inset-xs": [2, 2, 2],
  "inset-sm": [3, 3, 3],
  "inset-md": [4, 4, 4],
  "inset-lg": [6, 6, 6],
  "squish-sm": [2, 3, 3],
  "squish-md": [2, 4, 4],
  "squish-lg": [3, 6, 6],
  "stretch-sm": [3, 2, 2],
  "stretch-md": [4, 3, 3],
  "squish-icon-leading": [2, 3, 4],
  "squish-icon-trailing": [2, 4, 3],
  "squish-icon-leading-sm": [2, 2, 3],
  "squish-icon-trailing-sm": [2, 3, 2],
  "squish-icon-leading-lg": [3, 5, 6],
  "squish-icon-trailing-lg": [3, 6, 5],
  "squish-icon-both": [2, 3, 3],
  "squish-icon-both-sm": [2, 2, 2],
  "squish-icon-both-lg": [3, 5, 5],
} as const;

export type PaddingPattern = keyof typeof PADDING_PATTERNS;
export const PADDING_AXES = ["block", "inline-start", "inline-end"] as const;

export function interactivePaddingPattern(size: "sm" | "md" | "lg", leading: boolean, trailing: boolean, iconOnly = false): PaddingPattern {
  if (iconOnly) return "inset-none";
  if (!leading && !trailing) return `squish-${size}`;
  const position = leading && trailing ? "both" : leading ? "leading" : "trailing";
  const suffix: "" | "-sm" | "-lg" = size === "md" ? "" : size === "sm" ? "-sm" : "-lg";
  return `squish-icon-${position}${suffix}`;
}

/** Rebind to valid primitive pairs when an edited grid changes their ratio or adjacency. */
export function paddingSteps(pattern: PaddingPattern, read: (step: number) => number = step => step): readonly [number, number, number] {
  const desired = PADDING_PATTERNS[pattern];
  if (pattern.startsWith("inset-")) return desired;
  const steps = SPACE_MULTIPLIERS.map(step => {
    const value = read(step);
    if (!Number.isFinite(value) || value <= 0) throw new Error(`Padding requires a positive spacing value for Space ${step}.`);
    return { step, value };
  }).sort((a, b) => a.value - b.value);
  if (pattern.includes("-icon-")) {
    const size = pattern.endsWith("-sm") ? "sm" : pattern.endsWith("-lg") ? "lg" : "md";
    const [block, text] = paddingSteps(`squish-${size}`, read);
    const adjacent = steps[steps.findIndex(candidate => candidate.step === text) - 1];
    if (!adjacent) throw new Error(`The spacing grid cannot satisfy padding-${pattern}.`);
    return [
      block,
      pattern.includes("leading") || pattern.includes("both") ? adjacent.step : text,
      pattern.includes("trailing") || pattern.includes("both") ? adjacent.step : text,
    ];
  }
  const pairs = steps.flatMap(block => steps.flatMap(inline => {
    const ratio = inline.value / block.value;
    if (pattern.startsWith("stretch-") ? block.value <= inline.value : ratio < 1.5 || ratio > 2) return [];
    return [{
      steps: [block.step, inline.step, inline.step] as const,
      distance: (block.value - read(desired[0])) ** 2 + (inline.value - read(desired[1])) ** 2 + (inline.value - read(desired[2])) ** 2,
    }];
  }));
  pairs.sort((a, b) => a.distance - b.distance);
  if (!pairs[0]) throw new Error(`The spacing grid cannot satisfy padding-${pattern}.`);
  return pairs[0].steps;
}

/** Viewports narrower than this are treated as mobile by the Compact density touch-target interceptor. */
export const DENSITY_MOBILE_MAX_WIDTH = 767.98;
/** WCAG touch target the compiler enforces on interactive primitives under Compact density on mobile. */
export const DENSITY_TOUCH_TARGET_PX = 48;
export const DENSITY_HEIGHT_SIZES = ["sm", "md", "lg"] as const;
export type DensityHeightSize = (typeof DENSITY_HEIGHT_SIZES)[number];
export const DENSITY_STATES = ["compact", "default", "relaxed"] as const;
export type DensityState = (typeof DENSITY_STATES)[number];
export type DensityShift = -1 | 0 | 1;
export const DENSITY_STATE_SHIFT: Readonly<Record<DensityState, DensityShift>> = { compact: -1, default: 0, relaxed: 1 };
export const densityStateOf = (shift: DensityShift): DensityState => shift < 0 ? "compact" : shift > 0 ? "relaxed" : "default";
export const DENSITY_HEIGHT_OVERRIDE_PATH = "grid.density-height";
/** Optional inline (horizontal) padding per control size, stored as a Space index (Space n = n × base unit). */
export const DENSITY_PADDING_OVERRIDE_PATH = "grid.density-padding";

/**
 * Component heights below the control ladder (status indicators) that Global UI Density moves one step along every
 * `size.icon.*` and `size.control.*` primitive, e.g. Badge 20/24/28px → Compact 16/20/24px, Relaxed 24/28/32px.
 */
export const DENSITY_INDICATOR_HEIGHT_GROUPS = ["component.badge.height"] as const;
export const DENSITY_INDICATOR_LADDER_PATTERN = /^size\.(?:icon\.[a-z0-9]+|control\.\d+)$/;

export function densityHeightOverridePath(density: DensityState, size: DensityHeightSize): string {
  return `${DENSITY_HEIGHT_OVERRIDE_PATH}.${density}.${size}`;
}

export function densityPaddingOverridePath(density: DensityState, size: DensityHeightSize): string {
  return `${DENSITY_PADDING_OVERRIDE_PATH}.${density}.${size}`;
}

/** Shift a default control height by one adjacent primitive size step, clamped to the available ladder. */
export function densityAutoHeight(defaultPx: number, shift: -1 | 0 | 1, ladder: readonly number[]): number {
  if (!shift) return defaultPx;
  const scale = [...new Set(ladder)].sort((a, b) => a - b);
  const index = scale.indexOf(defaultPx);
  return index < 0 ? defaultPx : scale[Math.max(0, Math.min(scale.length - 1, index + shift))]!;
}

export interface DensityHeightIssue {
  size: DensityHeightSize;
  message: string;
}

export type DensityOverrideKind = "height" | "padding";

const DENSITY_KIND_TEXT: Record<DensityOverrideKind, { noun: string; ladder: (ladder: readonly number[]) => string; value: (value: number) => string }> = {
  height: { noun: "height", ladder: ladder => `a size.control value (${ladder.join(", ")}px)`, value: value => `${value}px` },
  padding: { noun: "padding", ladder: ladder => `a Space index (Space ${ladder[0]}–${ladder.at(-1)})`, value: value => `Space ${value}` },
};

/**
 * Resolve one density state's Small/Medium/Large values (control heights in px or inline padding Space indices).
 * Auto moves each Default value one step along the ladder (`shift`); an override must be a ladder value, sit on the
 * state's side of Default (Compact below, Relaxed above; Default may pick any value) and keep Small < Medium < Large.
 * Invalid overrides safely fall back to Auto and are returned as issues for the editor and validator.
 */
export function densityStepValues(
  kind: DensityOverrideKind,
  shift: DensityShift,
  defaults: readonly [number, number, number],
  ladder: readonly number[],
  overrides: readonly [number | undefined, number | undefined, number | undefined],
): { values: readonly [number, number, number]; issues: DensityHeightIssue[] } {
  const auto = defaults.map(value => densityAutoHeight(value, shift, ladder)) as [number, number, number];
  const text = DENSITY_KIND_TEXT[kind];
  const scale = [...new Set(ladder)].sort((a, b) => a - b);
  const density = shift < 0 ? "Compact" : shift > 0 ? "Relaxed" : "Default";
  const valid = [false, false, false];
  const values = [...auto] as [number, number, number];
  const issues: DensityHeightIssue[] = [];

  for (const [index, override] of overrides.entries()) {
    if (override === undefined) continue;
    const size = DENSITY_HEIGHT_SIZES[index]!;
    if (!scale.includes(override)) {
      issues.push({ size, message: `${density} ${size.toUpperCase()} ${text.noun} must use ${text.ladder(scale)}.` });
    } else if (shift < 0 ? override >= defaults[index]! : shift > 0 ? override <= defaults[index]! : false) {
      issues.push({ size, message: `${density} ${size.toUpperCase()} ${text.noun} must be ${shift < 0 ? "smaller" : "larger"} than its Default value (${text.value(defaults[index]!)}).` });
    } else {
      values[index] = override;
      valid[index] = true;
    }
  }

  for (let index = 0; index < values.length - 1; index++) {
    if (values[index]! < values[index + 1]!) continue;
    const sizeIndex = valid[index + 1] ? index + 1 : valid[index] ? index : -1;
    if (sizeIndex < 0) continue;
    const size = DENSITY_HEIGHT_SIZES[sizeIndex]!;
    issues.push({ size, message: `${density} ${text.noun} must keep Small < Medium < Large; reset or change the ${size.toUpperCase()} override.` });
    values[sizeIndex] = auto[sizeIndex]!;
    valid[sizeIndex] = false;
  }
  return { values, issues };
}

/** Control heights for one density state; see `densityStepValues`. */
export function densityHeightValues(
  shift: DensityShift,
  defaults: readonly [number, number, number],
  ladder: readonly number[],
  overrides: readonly [number | undefined, number | undefined, number | undefined],
): { values: readonly [number, number, number]; issues: DensityHeightIssue[] } {
  return densityStepValues("height", shift, defaults, ladder, overrides);
}

/** The primitive Space index range Global UI Density moves along (Space n = n × the base unit). */
export const DENSITY_SPACE_MIN = 1;
export const DENSITY_SPACE_MAX = 24;
/** Space indices a padding override may choose. */
export const DENSITY_PADDING_LADDER: readonly number[] = Array.from({ length: DENSITY_SPACE_MAX - DENSITY_SPACE_MIN + 1 }, (_, index) => DENSITY_SPACE_MIN + index);

/** Inline (text-side) Space index of the Default squish padding for each control size. */
export function densityDefaultPaddingIndices(read?: (step: number) => number): readonly [number, number, number] {
  return DENSITY_HEIGHT_SIZES.map(size => paddingSteps(`squish-${size}`, read)[1]) as unknown as [number, number, number];
}

/**
 * Effective Small/Medium/Large values for a density state: Default overrides first set the Default values, then the
 * active Compact/Relaxed state shifts from them and applies its own overrides.
 */
export function densityResolvedValues(
  kind: DensityOverrideKind,
  shift: DensityShift,
  systemDefaults: readonly [number, number, number],
  ladder: readonly number[],
  overrides: { default: readonly [number | undefined, number | undefined, number | undefined]; active: readonly [number | undefined, number | undefined, number | undefined] },
): { defaults: readonly [number, number, number]; values: readonly [number, number, number] } {
  const defaults = densityStepValues(kind, 0, systemDefaults, ladder, overrides.default).values;
  return { defaults, values: shift ? densityStepValues(kind, shift, defaults, ladder, overrides.active).values : defaults };
}

/**
 * Global UI Density: moves each Space index (base-unit multiple) exactly `shift` consecutive steps along Space 1–24
 * (Space n → Space n ± 1), clamped to Space 1 and Space 24. Index 0 (inset-none) never moves; an index already
 * beyond Space 24 may move down but never further up.
 */
export function densityShiftedSteps(steps: readonly [number, number, number], shift: number): readonly [number, number, number] {
  if (!shift) return steps;
  const move = (index: number) => index <= 0 ? index
    : Math.min(Math.max(index + shift, DENSITY_SPACE_MIN), Math.max(DENSITY_SPACE_MAX, index));
  return [move(steps[0]), move(steps[1]), move(steps[2])];
}

export function paddingTokenGroup(): TokenGroup {
  return Object.fromEntries(Object.keys(PADDING_PATTERNS).map(name => {
    const steps = paddingSteps(name as PaddingPattern);
    return [name, Object.fromEntries(PADDING_AXES.map((axis, index) =>
      [axis, { $type: "dimension", $value: `{space.${steps[index]}}` }]))];
  }));
}
