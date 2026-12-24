import { matches, type PropertyRegistry, type PropertyValues } from "@uxms/property-registry";
import type { ComponentDefinition, ComponentLevel, RuleViolation } from "./types.js";
import { CLIPPED_SHAPES, ERROR_NEEDS_MESSAGE, LABEL_REQUIRED, SHAPE_BINDS, TONE_BINDS } from "./shared.js";
import { LEVEL_COMPONENTS } from "./levels/index.js";

export * from "./types.js";
export * from "./shared.js";
export * from "./levels/index.js";

export class ComponentRegistry {
  readonly #defs = new Map<string, ComponentDefinition>();
  constructor(
    readonly properties: PropertyRegistry,
    defs: readonly ComponentDefinition[] = [],
  ) {
    defs.forEach((d) => this.register(d));
  }
  register(def: ComponentDefinition): void {
    if (this.#defs.has(def.id)) throw new Error(`Component "${def.id}" already registered`);
    const ids = new Set(def.properties.map((p) => p.property));
    for (const p of def.properties) this.properties.require(p.property);
    for (const v of def.variants) if (!ids.has(v)) throw new Error(`${def.id}: variant "${v}" is not a declared property`);
    for (const rule of def.rules) {
      for (const c of rule.when) if (!ids.has(c.property)) throw new Error(`${def.id}: rule "${rule.id}" references undeclared property "${c.property}"`);
    }
    this.#defs.set(def.id, def);
  }
  get(id: string): ComponentDefinition | undefined {
    return this.#defs.get(id);
  }
  require(id: string): ComponentDefinition {
    const def = this.#defs.get(id);
    if (!def) throw new Error(`Unknown component "${id}"`);
    return def;
  }
  list(): ComponentDefinition[] {
    return [...this.#defs.values()];
  }
  defaults(id: string): PropertyValues {
    return Object.fromEntries(this.require(id).properties.map((p) => [p.property, p.default]));
  }
}

/** Evaluates illegal-combination rules against effective property values. */
export function checkRules(def: ComponentDefinition, values: PropertyValues): RuleViolation[] {
  return def.rules
    .filter((rule) => rule.when.every((c) => matches(c, values)))
    .map((rule) => ({ component: def.id, rule: rule.id, severity: rule.severity, message: rule.message }));
}

/** Shape choices re-alias every geometry role, so moving between radius and clipped shapes never leaves stale values. */

export const BUTTON: ComponentDefinition = {
  id: "button",
  name: "Button",
  level: "primitive",
  family: "forms",
  reactExport: "Button",
  status: "beta",
  description: "Native <button> for actions. Primary, Secondary and Tertiary priorities with independent intent, size, icons and state.",
  element: "button",
  interactive: true,
  capabilities: ["icons", "loading", "icon-only", "full-width", "toggle"],
  slots: [
    { name: "label", description: "Visible text label", accepts: ["text"], min: 0, max: 1 },
    { name: "iconStart", description: "Leading icon", accepts: ["icon"], min: 0, max: 1 },
    { name: "iconEnd", description: "Trailing icon", accepts: ["icon"], min: 0, max: 1 },
  ],
  states: ["default", "hover", "focus-visible", "active", "disabled", "loading", "selected"],
  variants: ["variant"],
  properties: [
    { property: "variant", default: "inherit" },
    { property: "intent", default: "inherit" },
    { property: "appearance", default: "solid" },
    { property: "size", default: "md" },
    { property: "tone", default: "tone.accent", binds: Object.fromEntries(["bg", "bg-hover", "bg-active", "fg", "subtle", "text", "border"].map((r) => [r, `tone.${r}`])) },
    { property: "shape", default: "inherit", binds: SHAPE_BINDS, inheritable: true },
    { property: "iconStart", default: "none" },
    { property: "iconEnd", default: "none" },
    { property: "iconOnly", default: false },
    { property: "iconPack", default: "lucide", inheritable: true },
    { property: "iconWeight", default: "regular", inheritable: true },
    { property: "fullWidth", default: false },
    { property: "loading", default: false },
    { property: "disabled", default: false },
    { property: "toggle", default: false },
    { property: "selected", default: false },
    { property: "label", default: "Continue" },
    { property: "ariaLabel", default: "" },
  ],
  rules: [
    { id: "icon-only-needs-label", severity: "error", message: "Icon-only buttons need an accessible label.", when: [{ property: "iconOnly", truthy: true }, { property: "ariaLabel", equals: "" }] },
    { id: "icon-only-needs-icon", severity: "error", message: "Icon-only buttons need a leading icon.", when: [{ property: "iconOnly", truthy: true }, { property: "iconStart", equals: "none" }] },
    { id: "icon-only-single-icon", severity: "error", message: "Icon-only buttons cannot also show a trailing icon.", when: [{ property: "iconOnly", truthy: true }, { property: "iconEnd", notEquals: "none" }] },
    { id: "ghost-warning-tone", severity: "warning", message: "Ghost warning buttons lack emphasis and contrast; use solid or outline.", when: [{ property: "appearance", equals: "ghost" }, { property: "tone", equals: "tone.warning" }] },
    { id: "circle-needs-icon-only", severity: "warning", message: "The circle shape crops labelled buttons; use it for icon-only buttons.", when: [{ property: "shape", equals: "shape.circle" }, { property: "iconOnly", truthy: false }] },
    { id: "selected-needs-toggle", severity: "warning", message: "Only toggle buttons expose a selected (pressed) state; enable Toggle button.", when: [{ property: "selected", truthy: true }, { property: "toggle", truthy: false }] },
    { id: "loading-and-disabled", severity: "warning", message: "Loading and disabled together hide the busy state; choose one.", when: [{ property: "loading", truthy: true }, { property: "disabled", truthy: true }] },
  ],
};

export const INPUT: ComponentDefinition = {
  id: "input",
  name: "Input",
  level: "primitive",
  family: "forms",
  reactExport: "Input",
  status: "beta",
  description: "Labelled single-line text field with helper text and validation status.",
  element: "input",
  interactive: true,
  capabilities: ["icons", "status", "readonly", "direction-aware", "full-width"],
  composes: ["icon-button", "tooltip", "validation-message"],
  slots: [
    { name: "label", description: "Persistent visible label", accepts: ["text"], min: 1, max: 1 },
    { name: "description", description: "Helper text", accepts: ["text"], min: 0, max: 1 },
    { name: "message", description: "Status message", accepts: ["text"], min: 0, max: 1 },
    { name: "iconStart", description: "Leading decorative icon", accepts: ["icon"], min: 0, max: 1 },
    { name: "endAdornment", description: "Trailing field content, such as a clear action or loading indicator", accepts: ["text", "icon", "icon-button", "spinner"], min: 0, max: 1 },
  ],
  states: ["default", "hover", "focus-visible", "disabled", "readonly", "error", "warning", "success"],
  variants: ["size", "labelStyle", "descriptionPlacement", "status"],
  properties: [
    { property: "size", default: "md" },
    { property: "labelStyle", default: "standard" },
    { property: "status", default: "default" },
    { property: "shape", default: "inherit", binds: SHAPE_BINDS, inheritable: true },
    { property: "leadingIcon", default: true },
    { property: "iconStart", default: "none" },
    { property: "iconPack", default: "lucide", inheritable: true },
    { property: "iconWeight", default: "regular", inheritable: true },
    { property: "inputType", default: "text" },
    { property: "disabled", default: false },
    { property: "readOnly", default: false },
    { property: "fullWidth", default: false },
    { property: "label", default: "Email address" },
    { property: "description", default: "" },
    { property: "descriptionPlacement", default: "below" },
    { property: "message", default: "" },
    { property: "messagePlacement", default: "below" },
    { property: "messageIcon", default: true },
  ],
  rules: [
    { id: "label-required", severity: "error", message: "Inputs need a visible label.", when: [{ property: "label", equals: "" }] },
    { id: "error-needs-message", severity: "error", message: "Error status needs a message explaining how to fix it.", when: [{ property: "status", equals: "error" }, { property: "message", equals: "" }] },
    { id: "circle-input", severity: "error", message: "The circle shape crops text fields; choose a radius or polygon shape.", when: [{ property: "shape", equals: "shape.circle" }] },
    { id: "disabled-readonly", severity: "warning", message: "Disabled and read-only are mutually exclusive; read-only stays focusable.", when: [{ property: "disabled", truthy: true }, { property: "readOnly", truthy: true }] },
    { id: "disabled-status", severity: "warning", message: "Disabled fields should not display a validation status.", when: [{ property: "disabled", truthy: true }, { property: "status", in: ["error", "warning", "success"] }] },
  ],
};

export const CARD: ComponentDefinition = {
  id: "card",
  name: "Card",
  level: "composite",
  family: "display",
  reactExport: "Card",
  composes: ["button", "link", "media"],
  status: "beta",
  description: "Surface grouping media, heading, body and actions, with an optional whole-card link.",
  element: "article",
  interactive: false,
  capabilities: ["media", "content-overlay", "link", "slots", "motion", "disclosure", "selection", "drag-state"],
  slots: [
    { name: "media", description: "Media region (decorative unless described)", accepts: ["media"], min: 0, max: 1 },
    { name: "eyebrow", description: "Short category line", accepts: ["text"], min: 0, max: 1 },
    { name: "leading", description: "Leading icon or avatar aligned with the title", accepts: ["icon", "avatar"], min: 0, max: 1 },
    { name: "title", description: "Heading", accepts: ["text"], min: 1, max: 1 },
    { name: "body", description: "Supporting content", accepts: ["text"], min: 0, max: 1 },
    { name: "actions", description: "Footer actions", accepts: ["button"], min: 0, max: 2 },
  ],
  states: ["default", "hover", "focus-visible", "selected", "expanded", "dragging"],
  variants: ["surface", "elevation", "orientation", "mediaFit"],
  properties: [
    { property: "surface", default: "surface.raised", binds: { bg: "bg", fg: "fg", muted: "muted", border: "border-color" } },
    { property: "shape", default: "inherit", binds: SHAPE_BINDS, inheritable: true },
    { property: "elevation", default: "inherit", binds: { shadow: "shadow" }, inheritable: true },
    { property: "border", default: "border.hairline", binds: { width: "border-width", style: "border-style", color: "border-color" } },
    { property: "padding", default: "inherit", binds: { space: "padding" } },
    { property: "gradientFill", default: "inherit", binds: { gradient: "fill-gradient" } },
    { property: "orientation", default: "vertical" },
    { property: "contentPlacement", default: "flow" },
    { property: "interactive", default: false },
    // A linked card's call to action is a decorative Button or Link face; the title link stays the only stop.
    { property: "ctaVariant", default: "none" },
    { property: "ctaLabel", default: "Learn more" },
    { property: "ctaIconStart", default: "none" },
    { property: "ctaIconEnd", default: "action.arrow-forward" },
    { property: "titleLevel", default: "h3" },
    { property: "motion", default: "motion.none", binds: { duration: "motion-duration", easing: "motion-easing" } },
    { property: "media", default: true },
    // Passed to Media: Card's Intent colors the placeholder; Media owns those tokens.
    { property: "tone", default: "inherit" },
    { property: "mediaAspect", default: "16:9" },
    { property: "mediaFit", default: "cover" },
    { property: "mediaReverse", default: false },
    { property: "mediaFill", default: "inherit", binds: { gradient: "media-fill" } },
    // Shown by Media; a video plays as a muted ambient loop (with a pause button) and the image is its poster.
    { property: "mediaSrc", default: "" },
    { property: "mediaAlt", default: "" },
    { property: "videoSrc", default: "" },
    // Media's overlay model; inherit keeps the legacy scrim, or the gradient when a gradient overlay is set.
    { property: "overlayType", default: "inherit" },
    { property: "overlay", default: "overlay.scrim", binds: { color: "overlay-color" } },
    { property: "gradientOverlay", default: "inherit", binds: { gradient: "overlay-gradient" } },
    { property: "gradientIntent", default: "gradient" },
    { property: "gradientDirection", default: "inherit" },
    { property: "overlayOpacity", default: "inherit", binds: { value: "overlay-opacity" } },
    { property: "selected", default: false },
    { property: "expandable", default: false },
    { property: "expanded", default: false },
    { property: "dragging", default: false },
  ],
  rules: [
    { id: "inverse-elevation", severity: "warning", message: "High elevation on an inverse surface reads poorly; use low or flat.", when: [{ property: "surface", equals: "surface.inverse" }, { property: "elevation", equals: "elevation.high" }] },
    { id: "clipped-shape-elevation", severity: "warning", message: "Clipped shapes crop the elevation shadow; use a flat elevation or a radius shape.", when: [{ property: "shape", in: CLIPPED_SHAPES }, { property: "elevation", in: ["elevation.low", "elevation.medium", "elevation.high"] }] },
    { id: "expandable-link", severity: "error", message: "Linked cards cannot contain a disclosure button; turn off Linked card or Expandable body.", when: [{ property: "interactive", truthy: true }, { property: "expandable", truthy: true }] },
    { id: "dragging-selected", severity: "warning", message: "Show dragging and selected separately; combined they are hard to tell apart.", when: [{ property: "dragging", truthy: true }, { property: "selected", truthy: true }] },
    { id: "horizontal-needs-media", severity: "error", message: "Horizontal orientation requires the media slot.", when: [{ property: "orientation", equals: "horizontal" }, { property: "media", truthy: false }] },
    { id: "overlay-needs-media", severity: "error", message: "Overlay content placement requires the media slot.", when: [{ property: "contentPlacement", equals: "overlay" }, { property: "media", truthy: false }] },
    { id: "overlay-content-legibility", severity: "warning", message: "Content over media uses light text; keep a Solid or Gradient overlay behind it.", when: [{ property: "contentPlacement", equals: "overlay" }, { property: "overlayType", equals: "none" }] },
    { id: "overlay-content-opacity", severity: "warning", message: "Light text over media needs an overlay of at least 60%; raise the overlay opacity.", when: [{ property: "contentPlacement", equals: "overlay" }, { property: "overlayOpacity", in: [0, 10, 20, 30, 40, 50] }] },
  ],
};



export const CHECKBOX: ComponentDefinition = {
  id: "checkbox",
  name: "Checkbox",
  level: "primitive",
  family: "forms",
  reactExport: "Checkbox",
  composes: ["validation-message"],
  status: "beta",
  description: "Native checkbox with a visible label, helper text, validation status and a mixed state.",
  element: "input",
  interactive: true,
  capabilities: ["status", "indeterminate", "direction-aware", "full-width"],
  slots: [
    { name: "label", description: "Visible label", accepts: ["text"], min: 1, max: 1 },
    { name: "description", description: "Helper text", accepts: ["text"], min: 0, max: 1 },
    { name: "message", description: "Status message", accepts: ["text"], min: 0, max: 1 },
  ],
  states: ["default", "hover", "focus-visible", "disabled", "selected", "error"],
  variants: ["size", "tone"],
  properties: [
    { property: "size", default: "md" },
    { property: "tone", default: "tone.accent", binds: TONE_BINDS },
    { property: "selected", default: false },
    { property: "indeterminate", default: false },
    { property: "disabled", default: false },
    { property: "fullWidth", default: false },
    { property: "status", default: "default" },
    { property: "label", default: "Email me product updates" },
    { property: "description", default: "" },
    { property: "message", default: "" },
  ],
  rules: [
    LABEL_REQUIRED("Checkboxes"),
    ERROR_NEEDS_MESSAGE,
    { id: "indeterminate-selected", severity: "warning", message: "Indeterminate replaces the checked appearance; set one or the other.", when: [{ property: "indeterminate", truthy: true }, { property: "selected", truthy: true }] },
  ],
};

export const SELECT: ComponentDefinition = {
  id: "select",
  name: "Select",
  level: "primitive",
  family: "forms",
  reactExport: "Select",
  status: "beta",
  description: "Labelled native select with helper text and validation status.",
  element: "select",
  interactive: true,
  capabilities: ["status", "native-picker", "direction-aware", "full-width"],
  slots: [
    { name: "label", description: "Persistent visible label", accepts: ["text"], min: 1, max: 1 },
    { name: "description", description: "Helper text", accepts: ["text"], min: 0, max: 1 },
    { name: "message", description: "Status message", accepts: ["text"], min: 0, max: 1 },
  ],
  states: ["default", "hover", "focus-visible", "disabled", "error", "warning", "success"],
  variants: ["size", "status"],
  properties: [
    { property: "size", default: "md" },
    { property: "status", default: "default" },
    { property: "shape", default: "inherit", binds: SHAPE_BINDS, inheritable: true },
    { property: "disabled", default: false },
    { property: "fullWidth", default: false },
    { property: "label", default: "Country" },
    { property: "description", default: "" },
    { property: "message", default: "" },
  ],
  rules: [
    LABEL_REQUIRED("Selects"),
    ERROR_NEEDS_MESSAGE,
    { id: "disabled-status", severity: "warning", message: "Disabled fields should not display a validation status.", when: [{ property: "disabled", truthy: true }, { property: "status", in: ["error", "warning", "success"] }] },
  ],
};

export const DIALOG: ComponentDefinition = {
  id: "dialog",
  name: "Dialog",
  level: "complex",
  family: "overlays",
  reactExport: "Dialog",
  composes: ["button"],
  status: "beta",
  description: "Modal native <dialog> with a labelled title, focus containment, Escape handling and focus return.",
  element: "dialog",
  interactive: false,
  capabilities: ["modal", "focus-trap", "focus-return", "dismissible"],
  slots: [
    { name: "title", description: "Dialog title (accessible name)", accepts: ["text"], min: 1, max: 1 },
    { name: "body", description: "Supporting content", accepts: ["text", "input", "select", "checkbox"], min: 0, max: 6 },
    { name: "actions", description: "Footer actions", accepts: ["button"], min: 0, max: 3 },
  ],
  states: ["default", "focus-visible", "expanded"],
  variants: ["size"],
  properties: [
    { property: "size", default: "md" },
    { property: "shape", default: "inherit", binds: SHAPE_BINDS, inheritable: true },
    { property: "elevation", default: "inherit", binds: { shadow: "shadow" } },
    { property: "open", default: false },
    { property: "dismissible", default: true },
    { property: "motion", default: "motion.scale", binds: { duration: "duration", easing: "easing" } },
    { property: "label", default: "Publish changes?" },
    { property: "description", default: "" },
  ],
  rules: [
    LABEL_REQUIRED("Dialogs"),
    { id: "flat-dialog", severity: "warning", message: "Dialogs without elevation blend into the page behind the backdrop.", when: [{ property: "elevation", equals: "elevation.none" }] },
  ],
};

export const TABS: ComponentDefinition = {
  id: "tabs",
  name: "Tabs",
  level: "composite",
  family: "navigation",
  reactExport: "Tabs",
  status: "beta",
  description: "WAI-ARIA tabs with roving focus, automatic activation and an adaptive select at narrow widths.",
  element: "div",
  interactive: true,
  capabilities: ["keyboard", "adaptive", "direction-aware", "full-width"],
  slots: [{ name: "tabs", description: "Tab labels", accepts: ["text"], min: 2, max: 12 }],
  states: ["default", "hover", "focus-visible", "selected", "disabled"],
  variants: ["tabsVariant", "size"],
  properties: [
    { property: "tabsVariant", default: "line" },
    { property: "size", default: "md" },
    { property: "tone", default: "tone.accent", binds: TONE_BINDS },
    { property: "shape", default: "inherit", binds: SHAPE_BINDS, inheritable: true },
    { property: "fullWidth", default: false },
    { property: "adaptive", default: false },
    { property: "tabIcons", default: true },
    { property: "label", default: "Sections" },
  ],
  rules: [LABEL_REQUIRED("Tab lists")],
};

export const TABLE: ComponentDefinition = {
  id: "table",
  name: "Data table",
  level: "complex",
  family: "data",
  reactExport: "DataTable",
  composes: ["checkbox", "dropdown-menu", "empty-table-state", "pagination"],
  status: "beta",
  description: "Captioned data table in a focusable scroll region: sortable columns, sticky headers, striping, row selection with a mixed \"Select all\" checkbox, pagination with a \"Showing 1–10 of 42\" summary, per-row action menus, skeleton loading (aria-busy) and a custom empty state.",
  element: "table",
  interactive: false,
  capabilities: ["sorting", "sticky-header", "responsive-scroll", "selection", "pagination", "row-actions", "loading", "direction-aware", "forced-colors"],
  slots: [
    { name: "caption", description: "Table caption (accessible name)", accepts: ["text"], min: 1, max: 1 },
    { name: "emptyState", description: "Full-width content shown when there are no rows", accepts: ["empty-table-state", "text"], min: 0, max: 1 },
  ],
  states: ["default", "focus-visible", "selected", "loading"],
  variants: ["striped", "tableDensity"],
  properties: [
    { property: "shape", default: "inherit", binds: SHAPE_BINDS, inheritable: true },
    { property: "striped", default: false },
    { property: "stickyHeader", default: true },
    { property: "sortable", default: true },
    { property: "selectable", default: false },
    { property: "pageSize", default: 0 },
    { property: "tableDensity", default: "comfortable" },
    { property: "loading", default: false },
    { property: "label", default: "Quarterly results" },
  ],
  rules: [
    LABEL_REQUIRED("Tables"),
    { id: "striped-selection", severity: "warning", message: "Striped rows make the selected-row highlight harder to spot; prefer plain rows when rows are selectable.", when: [{ property: "selectable", truthy: true }, { property: "striped", truthy: true }] },
  ],
};

export const CALENDAR: ComponentDefinition = {
  id: "calendar",
  name: "Calendar",
  level: "complex",
  family: "data",
  reactExport: "Calendar",
  status: "beta",
  description: "Month grid with keyboard navigation, min/max limits, locale-aware labels and week start; single dates (aria-pressed) or ranges (aria-selected grid cells, hover preview), one or more months side by side.",
  element: "div",
  interactive: true,
  capabilities: ["keyboard", "locale", "direction-aware", "range-limits", "range-selection", "multi-month"],
  slots: [{ name: "label", description: "Group label", accepts: ["text"], min: 1, max: 1 }],
  states: ["default", "hover", "focus-visible", "selected", "disabled"],
  variants: ["firstDayOfWeek"],
  properties: [
    { property: "tone", default: "tone.accent", binds: TONE_BINDS },
    { property: "shape", default: "inherit", binds: SHAPE_BINDS, inheritable: true },
    { property: "firstDayOfWeek", default: "monday" },
    { property: "disabled", default: false },
    { property: "label", default: "Choose a date" },
  ],
  rules: [LABEL_REQUIRED("Calendars")],
};

export const CORE_COMPONENTS: readonly ComponentDefinition[] = [BUTTON, INPUT, CARD, CHECKBOX, SELECT, DIALOG, TABS, TABLE, CALENDAR];

/** Every registered component, core first, then each level's families. */
export const DEFAULT_COMPONENTS: readonly ComponentDefinition[] = [...CORE_COMPONENTS, ...LEVEL_COMPONENTS];

export const COMPONENT_LEVELS: ReadonlyArray<{ id: ComponentLevel; label: string }> = [
  { id: "primitive", label: "Primitives" },
  { id: "composite", label: "Composites" },
  { id: "complex", label: "Complex components" },
  { id: "template", label: "Templates" },
];

export function createDefaultComponentRegistry(properties: PropertyRegistry): ComponentRegistry {
  return new ComponentRegistry(properties, DEFAULT_COMPONENTS);
}
