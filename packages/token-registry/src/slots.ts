import type { ChoiceCategory } from "./choices.js";

/**
 * A global token slot is a designer-editable entry point into the semantic layer.
 * Choice slots map a choice's roles onto target token paths; step slots map a
 * discrete step onto a primitive token pattern (e.g. opacity.{n}).
 */
export type TokenSlot =
  | {
      id: string;
      kind: "choice";
      label: string;
      description: string;
      category: ChoiceCategory;
      /** choice role → target token path that will be re-aliased */
      targets: Record<string, string>;
    }
  | {
      id: string;
      kind: "step";
      label: string;
      description: string;
      min: number;
      max: number;
      step: number;
      unit: "%";
      target: string;
      /** `{n}` is replaced by the chosen step to form the referenced primitive path */
      tokenPattern: string;
    };

const STEPS = ["50", "100", "200", "300", "400", "500", "600", "700", "800", "900", "950"];

const shapeTargets = (scope: "control" | "surface") => ({
  radius: `semantic.radius.${scope}`,
  corners: `semantic.corners.${scope}`,
  clip: `semantic.clip.${scope}`,
  focusOffset: `semantic.focus-offset.${scope}`,
});

export const GLOBAL_TOKEN_SLOTS: readonly TokenSlot[] = [
  {
    id: "accent-palette",
    kind: "choice",
    label: "Accent palette",
    description: "Re-aliases brand.accent.* — every accent role in every component follows.",
    category: "palette",
    targets: Object.fromEntries(STEPS.map((s) => [s, `brand.accent.${s}`])),
  },
  {
    id: "neutral-palette",
    kind: "choice",
    label: "Neutral palette",
    description: "Re-aliases brand.neutral.* used by surfaces, text and borders.",
    category: "neutral-palette",
    targets: Object.fromEntries(STEPS.map((s) => [s, `brand.neutral.${s}`])),
  },
  { id: "control-shape", kind: "choice", label: "Control shape", description: "semantic.radius/corners/clip.control (buttons, inputs).", category: "shape", targets: shapeTargets("control") },
  { id: "surface-shape", kind: "choice", label: "Surface shape", description: "semantic.radius/corners/clip.surface (cards, panels).", category: "shape", targets: shapeTargets("surface") },
  { id: "surface-elevation", kind: "choice", label: "Surface elevation", description: "semantic.shadow.raised.", category: "elevation", targets: { shadow: "semantic.shadow.raised" } },
  { id: "brand-gradient", kind: "choice", label: "Brand gradient", description: "semantic.gradient.brand (media fills).", category: "gradient", targets: { gradient: "semantic.gradient.brand" } },
  ...["xs", "sm", "md", "lg", "xl", "2xl", "3xl"].map((size): TokenSlot => ({
    id: `icon-size-${size}`, kind: "choice", label: `Icon ${size.toUpperCase()}`,
    description: `Map size.icon.${size} to a semantic spacing token.`, category: "spacing-scale",
    targets: { space: `size.icon.${size}` },
  })),
  {
    id: "overlay-opacity",
    kind: "step",
    label: "Overlay opacity",
    description: "semantic.opacity.overlay in 10% steps.",
    min: 0,
    max: 100,
    step: 10,
    unit: "%",
    target: "semantic.opacity.overlay",
    tokenPattern: "opacity.{n}",
  },
];

/** Slots retired by the colour architecture; saved values for them are dropped on load. */
export const RETIRED_TOKEN_SLOTS: readonly string[] = ["disabled-opacity"];
