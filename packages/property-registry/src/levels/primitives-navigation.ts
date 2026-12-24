import type { PropertyDefinition } from "../index.js";
import { seg } from "../options.js";

/** Properties first introduced by this family. Reuse existing properties wherever possible. */
export const PRIMITIVES_NAVIGATION_PROPERTIES: readonly PropertyDefinition[] = [
  { id: "bordered", kind: "boolean", control: "toggle", group: "appearance", affects: "structure", label: "Border", description: "Draw an outer border using the foundation border width and color." },
  { id: "collapse", kind: "boolean", control: "toggle", group: "behavior", affects: "structure", label: "Collapse middle items", description: "With more than four items, the middle items collapse behind a \"Show N more\" button that expands the trail in place." },
  { id: "siblingCount", kind: "step", control: "slider", min: 0, max: 3, step: 1, unit: "", group: "layout", affects: "structure", label: "Sibling pages", description: "Pages shown on each side of the current page before the range collapses into an ellipsis." },
  { id: "showEdges", kind: "boolean", control: "toggle", group: "content", affects: "structure", label: "First and last buttons", description: "Add \"First page\" and \"Last page\" buttons at the ends." },
  { id: "collapsed", kind: "boolean", control: "toggle", group: "layout", affects: "structure", label: "Collapsed (icon only)", description: "Show only the icon; the label stays available as visually hidden text and a title." },
  { id: "currentStep", kind: "step", control: "slider", min: 1, max: 8, step: 1, unit: "", group: "state", affects: "behavior", label: "Current step", description: "Step the user is on (1-based); earlier steps show as completed." },
  { id: "placement", kind: "enum", control: "segmented", group: "layout", affects: "structure", label: "Placement", description: "Preferred side of the trigger; flips to the opposite side when it would leave the viewport. Start and end follow the reading direction.", options: seg("top", "bottom", "start", "end") },
  { id: "tooltipDensity", kind: "enum", control: "segmented", group: "layout", affects: "structure", label: "Density", description: "Padding around the tooltip text: Compact 4 × 8px, Default 8 × 12px or Relaxed 12 × 16px, from foundation spacing.", options: seg("compact", "default", "relaxed") },
  { id: "menuAlign", kind: "enum", control: "segmented", group: "layout", affects: "structure", label: "Menu alignment", description: "Align the menu with the start or end edge of its button.", options: seg("start", "end") },
  { id: "indicatorIcon", kind: "icon", control: "search-select", allowNone: false, group: "icon", affects: "structure", label: "Indicator icon", description: "Decorative icon that turns half a revolution when its panel expands." },
  { id: "indicatorPosition", kind: "enum", control: "segmented", group: "icon", affects: "structure", label: "Indicator position", description: "Place the indicator before or after the heading text. Start and end follow the reading direction.", options: seg("start", "end") },
  { id: "initiallyOpen", kind: "boolean", control: "toggle", group: "state", affects: "behavior", label: "Initially open", description: "Start expanded; the button still toggles it." },
  { id: "toastStatus", kind: "enum", control: "segmented", group: "state", affects: "token", label: "Notification status", description: "Tone and icon of the notification; errors are announced assertively, others politely.", options: seg("info", "success", "warning", "error") },
  { id: "actionLabel", kind: "text", control: "text", maxLength: 40, group: "content", affects: "structure", label: "Action label", description: "Optional action button (empty = none). Notifications with an action never dismiss themselves." },
  { id: "sortDirection", kind: "enum", control: "segmented", group: "state", affects: "behavior", label: "Sort direction", description: "Initial direction; the toggle button switches it and the change is announced.", options: seg("ascending", "descending") },
];
