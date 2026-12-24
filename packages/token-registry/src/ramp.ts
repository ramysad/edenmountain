import { oklchScaleStep } from "./color-science.js";

/** Steps of every registered color ramp, lightest first. */
export const RAMP_STEPS = ["50", "100", "200", "300", "400", "500", "600", "700", "800", "900", "950"] as const;

const HEX = /^#([0-9a-f]{6})$/i;

export function isHexColor(value: string): boolean {
  return HEX.test(value);
}

/**
 * The 11-step OKLCH scale of a seed: the seed's hue and chroma at a fixed WCAG luminance per step, so equal steps of
 * different families have equal contrast. Registered palettes, colour seeds and the primitive families share it.
 */
export function generateColorRamp(baseHex: string): Record<(typeof RAMP_STEPS)[number], string> {
  if (!HEX.test(baseHex)) throw new Error(`Expected a 6-digit hex color, received "${baseHex}"`);
  return Object.fromEntries(RAMP_STEPS.map((step) => [step, oklchScaleStep(baseHex, Number(step))])) as Record<(typeof RAMP_STEPS)[number], string>;
}

/** The seed of each primitive colour family; `primitives.tokens.json` holds the scale generated from it. */
export const PRIMITIVE_RAMP_SEEDS: Readonly<Record<string, string>> = {
  slate: "#7b879c", stone: "#8f8579", blue: "#3986eb", indigo: "#767edf", teal: "#189692", gold: "#ae7e1c",
  violet: "#a06ee1", coral: "#e7563f", emerald: "#24986a", red: "#e4575c", amber: "#c3740c", green: "#299959",
};
