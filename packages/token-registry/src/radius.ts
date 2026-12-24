import type { TokenGroup } from "./types.js";

/**
 * The semantic corner-radius scale. Finite steps alias the radius primitives derived from the base radius
 * (XS ½×, S 1×, M 2×, L 3×, XL 4×, 2XL 6×); Sharp, Pill and Circle are fixed endpoints.
 */
export const SEMANTIC_RADII = [
  { name: "sharp", primitive: "radius.none", label: "Sharp" },
  { name: "xs", primitive: "radius.xs", label: "XS" },
  { name: "sm", primitive: "radius.sm", label: "Sm" },
  { name: "md", primitive: "radius.md", label: "Md" },
  { name: "lg", primitive: "radius.lg", label: "Lg" },
  { name: "xl", primitive: "radius.xl", label: "XL" },
  { name: "2xl", primitive: "radius.2xl", label: "2XL" },
  { name: "pill", primitive: "radius.pill", label: "Pill" },
  { name: "circle", primitive: "radius.circle", label: "Circle" },
] as const;

export type SemanticRadius = (typeof SEMANTIC_RADII)[number]["name"];

/** Full-round geometries keep their curvature on absolute bounding boxes; the concentric law never applies to them. */
export const FULL_ROUND_RADII = ["pill", "circle"] as const satisfies readonly SemanticRadius[];
export const FINITE_RADII = SEMANTIC_RADII.filter(({ name }) => !(FULL_ROUND_RADII as readonly string[]).includes(name));

/** Components allowed to use each full-round geometry; every other component is limited to the finite scale. */
export const FULL_ROUND_COMPONENTS: Record<(typeof FULL_ROUND_RADII)[number], readonly string[]> = {
  pill: ["badge", "button"],
  circle: ["avatar", "avatar-group", "icon-button"],
};

/** Semantic radius steps as aliases, merged beside the control/surface role radii. */
export function radiusScaleTokens(): TokenGroup {
  return Object.fromEntries(SEMANTIC_RADII.map(({ name, primitive }) => [name, { $type: "dimension", $value: `{${primitive}}` }]));
}
