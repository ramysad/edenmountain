import type { PropertyDefinition } from "../index.js";

/** Properties first introduced by this family. Reuse existing properties wherever possible. */
export const PRIMITIVES_LAYOUT_PROPERTIES: readonly PropertyDefinition[] = [
  { id: "minItemWidth", kind: "enum", control: "segmented", group: "layout", affects: "token", label: "Minimum item width", description: "Narrowest an item may get before the grid wraps it onto a new row.", options: [{ value: "sm", label: "S" }, { value: "md", label: "M" }, { value: "lg", label: "L" }] },
  { id: "columns", kind: "step", control: "slider", min: 0, max: 12, step: 1, unit: "", zeroLabel: "Auto", group: "layout", affects: "structure", label: "Columns", description: "Fixed column count from the md breakpoint up; 0 fits as many columns as the minimum item width allows." },
  { id: "containerWidth", kind: "enum", control: "segmented", group: "layout", affects: "token", label: "Max width", description: "Largest inline size of the centred content column.", options: [{ value: "sm", label: "S" }, { value: "md", label: "M" }, { value: "lg", label: "L" }, { value: "xl", label: "XL" }, { value: "full", label: "Full" }] },
  { id: "space", kind: "choice", category: "spacing", control: "select", group: "layout", affects: "token", label: "Space", description: "Amount of empty space, from the spacing scale." },
  { id: "focusable", kind: "boolean", control: "toggle", group: "accessibility", affects: "accessibility", label: "Reveal on focus", description: "Show the hidden content while it (or a link inside it) has keyboard focus — the skip-link pattern." },
];
