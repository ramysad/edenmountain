import type { PropertyDefinition } from "../index.js";

/** Properties first introduced by this family. Reuse existing properties wherever possible. */
export const PRIMITIVES_FORMS_PROPERTIES: readonly PropertyDefinition[] = [
  { id: "rows", kind: "step", control: "slider", min: 2, max: 12, step: 1, unit: "", group: "layout", affects: "structure", label: "Rows", description: "Visible lines of text; the minimum height when auto-resizing." },
  { id: "autoResize", kind: "boolean", control: "toggle", group: "behavior", affects: "behavior", label: "Auto-resize", description: "Grow with the content up to a maximum height, then scroll." },
  { id: "maxLength", kind: "step", control: "slider", min: 0, max: 2000, step: 10, unit: "", zeroLabel: "No limit", group: "behavior", affects: "behavior", label: "Character limit", description: "Soft limit (0 = none). Extra characters are flagged, never cut off." },
  { id: "showCount", kind: "boolean", control: "toggle", group: "content", affects: "accessibility", label: "Character count", description: "Show a counter linked to the field; announced politely only near or over the limit." },
  { id: "multiple", kind: "boolean", control: "toggle", group: "behavior", affects: "behavior", label: "Allow multiple", description: "Allow more than one at a time: files to upload, or panels open together." },
  { id: "labelPosition", kind: "enum", control: "segmented", group: "layout", affects: "structure", label: "Label position", description: "Label and description beside the control, at its leading edge, or stacked above it.", options: [{ value: "side", label: "Side" }, { value: "top", label: "Top" }] },
  { id: "optional", kind: "boolean", control: "toggle", group: "content", affects: "content", label: "Optional", description: "Mark the field \"(optional)\" instead of showing a required indicator." },
];
