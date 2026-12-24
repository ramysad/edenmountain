import type { PropertyDefinition } from "../index.js";
import { seg } from "../options.js";

/** Generic properties used by several families (layout, forms, display, navigation). Reuse instead of redefining. */
export const SHARED_LEVEL_PROPERTIES: readonly PropertyDefinition[] = [
  { id: "axis", kind: "enum", control: "segmented", group: "layout", affects: "structure", label: "Direction", description: "Lay items out vertically or horizontally.", options: seg("vertical", "horizontal") },
  { id: "gap", kind: "choice", category: "spacing", control: "select", group: "layout", affects: "token", label: "Gap", description: "Space between items, from the spacing scale." },
  { id: "align", kind: "enum", control: "segmented", group: "layout", affects: "structure", label: "Align", description: "Cross-axis alignment of items.", options: seg("start", "center", "end", "stretch") },
  { id: "justify", kind: "enum", control: "segmented", group: "layout", affects: "structure", label: "Justify", description: "Main-axis distribution of items.", options: [...seg("start", "center", "end"), { value: "between", label: "Space between" }] },
  { id: "wrap", kind: "boolean", control: "toggle", group: "layout", affects: "structure", label: "Wrap", description: "Let items wrap onto new lines instead of overflowing." },
  { id: "required", kind: "boolean", control: "toggle", group: "state", affects: "accessibility", label: "Required", description: "Marks the field required (announced, and shown with an indicator)." },
  { id: "leadingIcon", kind: "boolean", control: "toggle", group: "icon", affects: "structure", label: "Leading icon", description: "Show the leading icon chosen in the selector beside it." },
  { id: "descriptionPlacement", kind: "enum", control: "segmented", group: "content", affects: "structure", label: "Description style", description: "Show the description as text below the label or behind an info icon after the label (on hover and focus).", options: [{ value: "below", label: "Below" }, { value: "tooltip", label: "Info icon" }], visibleWhen: [{ property: "description", notEquals: "" }] },
  { id: "labelStyle", kind: "enum", control: "segmented", group: "appearance", affects: "structure", label: "Label style", description: "Standard keeps the label above the field; Floating places it inside a taller field and raises it on focus or value.", options: seg("standard", "floating") },
  { id: "messagePlacement", kind: "enum", control: "segmented", group: "state", affects: "structure", label: "Message placement", description: "Show the status message as a line below the field or in a status-colored tooltip on focus and hover.", options: seg("below", "tooltip") },
  { id: "messageIcon", kind: "boolean", control: "toggle", group: "state", affects: "structure", label: "Message icon", description: "Lead the status message with its status icon.", visibleWhen: [{ property: "status", notEquals: "default" }] },
  { id: "placeholder", kind: "text", control: "text", maxLength: 120, group: "content", affects: "content", label: "Placeholder", description: "Example input; never a replacement for the label." },
  { id: "value", kind: "step", control: "slider", min: 0, max: 100, step: 1, unit: "", group: "state", affects: "behavior", label: "Value", description: "Current value (0–100)." },
  { id: "showValue", kind: "boolean", control: "toggle", group: "content", affects: "content", label: "Show value", description: "Display the current value as text." },
  { id: "removable", kind: "boolean", control: "toggle", group: "behavior", affects: "structure", label: "Removable", description: "Show a remove button with an accessible name." },
  { id: "title", kind: "text", control: "text", maxLength: 120, group: "content", affects: "content", label: "Title", description: "Heading text." },
  { id: "headingLevel", kind: "enum", control: "segmented", group: "accessibility", affects: "accessibility", label: "Heading level", description: "Semantic heading element used for the title.", options: [{ value: "h1", label: "H1" }, { value: "h2", label: "H2" }, { value: "h3", label: "H3" }, { value: "h4", label: "H4" }] },
];
