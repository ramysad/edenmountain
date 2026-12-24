import type { ComponentDefinition, SlotDefinition } from "../types.js";

/** Component ids a layout primitive can arrange (text is passed as React children, not as a slot). */
const LAYOUT_CONTENT = [
  "card", "button", "input", "select", "checkbox", "tabs", "table", "calendar",
  "link", "badge", "tag", "avatar", "spinner", "progress-bar", "skeleton", "list", "key-value-row", "description-list", "code-block", "simple-table",
  "stack", "inline", "cluster", "grid", "container", "divider", "spacer", "media",
];
const firstAccepts = (first: string[]) => [...first, ...LAYOUT_CONTENT.filter((id) => !first.includes(id))];
const children = (description: string, accepts: string[] = LAYOUT_CONTENT): SlotDefinition => ({ name: "children", description, accepts, min: 0, max: 24 });
const GAP_BINDS = { space: "gap" };

export const STACK: ComponentDefinition = {
  id: "stack",
  name: "Stack",
  level: "primitive",
  family: "layout",
  reactExport: "Stack",
  status: "beta",
  description: "Vertical flex layout with a token gap; renders any block element (div, section, ul, ol…) so semantics stay native.",
  element: "div",
  interactive: false,
  capabilities: ["polymorphic", "direction-aware"],
  slots: [children("Items stacked in reading order")],
  states: ["default"],
  variants: ["gap", "align"],
  properties: [
    { property: "gap", default: "spacing.md", binds: GAP_BINDS },
    { property: "align", default: "stretch" },
  ],
  rules: [],
};

export const INLINE: ComponentDefinition = {
  id: "inline",
  name: "Inline",
  level: "primitive",
  family: "layout",
  reactExport: "Inline",
  status: "beta",
  description: "Horizontal row that follows the inline (reading) direction, so it mirrors in RTL; wraps by default to avoid overflow.",
  element: "div",
  interactive: false,
  capabilities: ["polymorphic", "direction-aware", "wrapping"],
  slots: [children("Items laid out in the inline direction", firstAccepts(["button"]))],
  states: ["default"],
  variants: ["gap", "justify", "align"],
  properties: [
    { property: "gap", default: "spacing.sm", binds: GAP_BINDS },
    { property: "align", default: "center" },
    { property: "justify", default: "start" },
    { property: "wrap", default: true },
  ],
  rules: [
    { id: "no-wrap-overflow", severity: "warning", message: "Rows that cannot wrap may overflow narrow screens; keep Wrap on unless the items always fit at 320px.", when: [{ property: "wrap", truthy: false }] },
  ],
};

export const CLUSTER: ComponentDefinition = {
  id: "cluster",
  name: "Cluster",
  level: "primitive",
  family: "layout",
  reactExport: "Cluster",
  status: "beta",
  description: "Always-wrapping group for tags, badges and button toolbars with equal row and column gaps.",
  element: "div",
  interactive: false,
  capabilities: ["polymorphic", "direction-aware", "wrapping"],
  slots: [children("Grouped items", firstAccepts(["tag", "badge", "button", "link", "avatar"]))],
  states: ["default"],
  variants: ["gap", "justify"],
  properties: [
    { property: "gap", default: "spacing.xs", binds: GAP_BINDS },
    { property: "justify", default: "start" },
    { property: "align", default: "center" },
  ],
  rules: [],
};

export const GRID: ComponentDefinition = {
  id: "grid",
  name: "Grid",
  level: "primitive",
  family: "layout",
  reactExport: "Grid",
  status: "beta",
  description: "Responsive grid that fits as many columns as a minimum item width allows, with an optional fixed column count from the md breakpoint up.",
  element: "div",
  interactive: false,
  capabilities: ["responsive", "polymorphic", "direction-aware"],
  slots: [children("Grid items")],
  states: ["default"],
  variants: ["minItemWidth", "columns", "gap"],
  properties: [
    { property: "minItemWidth", default: "md" },
    { property: "columns", default: 0 },
    { property: "gap", default: "spacing.md", binds: GAP_BINDS },
  ],
  rules: [
    { id: "many-columns", severity: "warning", message: "More than 6 fixed columns leaves very narrow items at the md breakpoint; prefer 0 (auto-fit) or fewer columns.", when: [{ property: "columns", in: [7, 8, 9, 10, 11, 12] }] },
  ],
};

export const CONTAINER: ComponentDefinition = {
  id: "container",
  name: "Container",
  level: "primitive",
  family: "layout",
  reactExport: "Container",
  status: "beta",
  description: "Centred max-width wrapper with inline padding; renders main, section, header or footer when a landmark is needed.",
  element: "div",
  interactive: false,
  capabilities: ["polymorphic", "direction-aware"],
  slots: [children("Page or section content")],
  states: ["default"],
  variants: ["containerWidth", "padding"],
  properties: [
    { property: "containerWidth", default: "lg" },
    { property: "padding", default: "spacing.md", binds: { space: "padding" } },
  ],
  rules: [],
};

export const DIVIDER: ComponentDefinition = {
  id: "divider",
  name: "Divider",
  level: "primitive",
  family: "layout",
  reactExport: "Divider",
  status: "beta",
  description: "Thematic break: a native <hr>, or role=\"separator\" with aria-orientation when vertical or labelled (the label names it).",
  element: "hr",
  interactive: false,
  capabilities: ["direction-aware", "forced-colors"],
  slots: [],
  states: ["default"],
  variants: ["axis"],
  properties: [
    { property: "axis", default: "horizontal" },
    { property: "label", default: "" },
  ],
  rules: [],
};

export const SPACER: ComponentDefinition = {
  id: "spacer",
  name: "Spacer",
  level: "primitive",
  family: "layout",
  reactExport: "Spacer",
  status: "beta",
  description: "Hidden (aria-hidden) fixed space from the spacing scale, for one-off gaps that a layout gap cannot express.",
  element: "div",
  interactive: false,
  capabilities: ["direction-aware"],
  slots: [],
  states: ["default"],
  variants: ["space", "axis"],
  properties: [
    { property: "space", default: "spacing.md", binds: { space: "size" } },
    { property: "axis", default: "vertical" },
  ],
  rules: [],
};

export const VISUALLY_HIDDEN: ComponentDefinition = {
  id: "visually-hidden",
  name: "Visually hidden",
  level: "primitive",
  family: "layout",
  reactExport: "VisuallyHidden",
  status: "beta",
  description: "Hides content visually but keeps it for assistive technology; optionally revealed while focused (skip links).",
  element: "span",
  interactive: false,
  capabilities: ["screen-reader-only", "skip-link"],
  slots: [children("Content announced to assistive technology", ["link", "button"])],
  states: ["default", "focus-visible"],
  variants: [],
  properties: [{ property: "focusable", default: false }],
  rules: [],
};

export const PRIMITIVES_LAYOUT: readonly ComponentDefinition[] = [STACK, INLINE, CLUSTER, GRID, CONTAINER, DIVIDER, SPACER, VISUALLY_HIDDEN];
