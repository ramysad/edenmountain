import type { TokenGroup } from "./types.js";

export const GAP_AXES = ["inline", "stack"] as const;
export type GapAxis = (typeof GAP_AXES)[number];
export type GapStep = "xs" | "sm" | "md" | "lg";

export const GAP_TAXONOMY: Record<GapAxis, readonly { step: GapStep; space: number; description: string }[]> = {
  inline: [
    { step: "xs", space: 1, description: "Icon-to-text gaps inside buttons, badges and list items." },
    { step: "sm", space: 2, description: "Gaps between adjacent sibling components, such as side-by-side buttons." },
    { step: "md", space: 4, description: "Gaps between header content and trailing actions; mobile macro-grid gutters and standard micro-grid columns." },
    { step: "lg", space: 6, description: "Macro-grid gutters between columns on tablet and desktop." },
  ],
  stack: [
    { step: "xs", space: 1, description: "Title-to-subtitle gaps that keep related text together." },
    { step: "sm", space: 2, description: "Label-to-input gaps inside form groups." },
    { step: "md", space: 3, description: "Gaps between independent fields or paragraphs." },
    { step: "lg", space: 4, description: "Gaps between distinct logical sections in one container." },
  ],
};

/** Gap tokens alias the master spacing grid; they do not define a separate editable scale. */
export function gapTokenGroup(): TokenGroup {
  return Object.fromEntries(GAP_AXES.map(axis => [
    axis,
    Object.fromEntries(GAP_TAXONOMY[axis].map(({ step, space }) => [
      step,
      { $type: "dimension", $value: `{space.${space}}` },
    ])),
  ]));
}
