export const SPACE_MULTIPLIERS = [1, 2, 3, 4, 5, 6, 8, 10, 12, 16, 24] as const;
export const MAX_SPACE_MULTIPLIER = 256;
export type SpacingOverrides = Record<string, number>;

export const SEMANTIC_SPACING = [
  { name: "3xs", step: 1, description: "Tight component internals, such as the icon-to-text gap in a small label." },
  { name: "2xs", step: 2, description: "Standard component internals, squish button padding, or closely related list items." },
  { name: "xs", step: 3, description: "Tight container padding, small tooltips, or dense data grids." },
  { name: "sm", step: 4, description: "Baseline mobile edge margins and standard card padding." },
  { name: "md", step: 6, description: "Structural separation between distinct sections within one container." },
  { name: "lg", step: 8, description: "Major section gaps or loose modal padding." },
  { name: "xl", step: 10, description: "Page-level hierarchy breaks." },
  { name: "2xl", step: 12, description: "Minimum 48px touch target height at the 4px base, and macro-layout spacing." },
  { name: "3xl", step: 16, description: "Hero section padding or empty-state vertical centering." },
  { name: "4xl", step: 24, description: "Major viewport breaks or bottom-of-page scroll clearances." },
] as const;

/** Stable step ids keep semantic aliases intact when a multiplier is edited. */
export function spacingMultipliers(overrides?: SpacingOverrides): SpacingOverrides {
  return { ...Object.fromEntries(SPACE_MULTIPLIERS.map(step => [String(step), step])), ...overrides };
}

export function spacingScaleError(value: unknown): string | undefined {
  if (value === undefined) return undefined;
  if (!value || typeof value !== "object" || Array.isArray(value)) return "Spacing multipliers must be a map of space ids to whole numbers.";
  for (const [id, multiplier] of Object.entries(value)) {
    if (!/^[1-9]\d*$/.test(id) || Number(id) > MAX_SPACE_MULTIPLIER ||
      !Number.isInteger(multiplier) || multiplier < 1 || multiplier > MAX_SPACE_MULTIPLIER) {
      return `Space ${id}: enter a whole multiplier from 1 to ${MAX_SPACE_MULTIPLIER}.`;
    }
  }
  const steps = Object.values(spacingMultipliers(value as SpacingOverrides));
  if (new Set(steps).size !== steps.length) return "Space multipliers must be unique.";
  const core = SPACE_MULTIPLIERS.map(step => (value as SpacingOverrides)[String(step)] ?? step);
  if (!core.some(block => core.some(inline => inline / block >= 1.5 && inline / block <= 2))) {
    return "The core spacing grid must retain a 1.5-2x pair for structural Squish padding.";
  }
  return undefined;
}

export function nextSpaceMultiplier(overrides?: SpacingOverrides): number | undefined {
  const steps = Object.values(spacingMultipliers(overrides)).sort((a, b) => a - b);
  const last = steps[steps.length - 1]!;
  const next = last + (last - steps[steps.length - 2]!);
  return next <= MAX_SPACE_MULTIPLIER ? next : undefined;
}
