import type { ComponentDefinition, ComponentRule } from "../types.js";
import { LABEL_REQUIRED, SHAPE_BINDS, TONE_BINDS } from "../shared.js";

const ICON_LIBRARY = [
  { property: "iconPack", default: "lucide", inheritable: true },
  { property: "iconWeight", default: "regular", inheritable: true },
] as const;

const TITLE_REQUIRED = (what: string, example: string): ComponentRule => ({
  id: "title-required",
  severity: "error",
  message: `${what} need a title that says what happened, e.g. "${example}".`,
  when: [{ property: "title", equals: "" }],
});

const LIVE_NON_ERROR: ComponentRule = {
  id: "live-non-error",
  severity: "warning",
  message: "Only errors should interrupt. Live info, success and warning messages are announced politely (role=\"status\"); make sure the announcement is needed.",
  when: [{ property: "live", truthy: true }, { property: "alertStatus", in: ["info", "success", "warning"] }],
};

const END_ALIGNED: ComponentRule = {
  id: "end-aligned",
  severity: "warning",
  message: "End-aligned states are hard to scan; centre them, or align them to the start in narrow panels.",
  when: [{ property: "align", equals: "end" }],
};

export const ALERT: ComponentDefinition = {
  id: "alert",
  name: "Alert",
  level: "composite",
  family: "feedback",
  reactExport: "Alert",
  composes: ["icon-button"],
  status: "beta",
  description: "Inline status message with an icon, a visually hidden status word, optional actions and a \"Dismiss\" button; role=\"alert\" only for live errors, role=\"status\" for other live messages.",
  element: "div",
  interactive: true,
  capabilities: ["status", "live-region", "dismissible", "actions", "direction-aware", "forced-colors"],
  slots: [
    { name: "title", description: "Short summary (optional when the description says it all)", accepts: ["text"], min: 0, max: 1 },
    { name: "description", description: "What happened and what to do next", accepts: ["text"], min: 0, max: 1 },
    { name: "actions", description: "Up to two related actions", accepts: ["button", "link"], min: 0, max: 2 },
  ],
  states: ["default", "focus-visible", "error", "warning", "success"],
  variants: ["alertStatus", "alertVariant"],
  properties: [
    { property: "alertStatus", default: "info" },
    { property: "alertVariant", default: "subtle" },
    { property: "shape", default: "inherit", binds: SHAPE_BINDS, inheritable: true },
    ...ICON_LIBRARY,
    { property: "title", default: "Scheduled maintenance" },
    { property: "description", default: "" },
    { property: "dismissible", default: false },
    { property: "live", default: false },
  ],
  rules: [
    { id: "alert-needs-content", severity: "error", message: "Alerts need a title or a description.", when: [{ property: "title", equals: "" }, { property: "description", equals: "" }] },
    LIVE_NON_ERROR,
  ],
};

export const BANNER: ComponentDefinition = {
  id: "banner",
  name: "Banner",
  level: "composite",
  family: "feedback",
  reactExport: "Banner",
  composes: ["button", "icon-button", "link"],
  status: "beta",
  description: "Full-width page-level announcement: a role=\"region\" named by its title, with a status icon, an optional link or button and an optional \"Dismiss\" button (the callback decides what to remember).",
  element: "div",
  interactive: true,
  capabilities: ["status", "landmark", "dismissible", "sticky", "direction-aware", "forced-colors"],
  slots: [
    { name: "title", description: "Announcement (names the region)", accepts: ["text"], min: 1, max: 1 },
    { name: "description", description: "Supporting sentence", accepts: ["text"], min: 0, max: 1 },
    { name: "action", description: "One link or button", accepts: ["link", "button"], min: 0, max: 1 },
  ],
  states: ["default", "focus-visible", "error", "warning", "success"],
  variants: ["alertStatus", "alertVariant"],
  properties: [
    { property: "alertStatus", default: "info" },
    { property: "alertVariant", default: "subtle" },
    ...ICON_LIBRARY,
    { property: "title", default: "New reporting dashboard" },
    { property: "description", default: "" },
    { property: "dismissible", default: false },
    { property: "sticky", default: false },
  ],
  rules: [
    { id: "banner-needs-title", severity: "error", message: "Banners are labelled regions; give them a title that names the announcement.", when: [{ property: "title", equals: "" }] },
    { id: "sticky-dismissible", severity: "warning", message: "A sticky banner covers content while scrolling; let people dismiss it.", when: [{ property: "sticky", truthy: true }, { property: "dismissible", truthy: false }] },
  ],
};

export const EMPTY_STATE: ComponentDefinition = {
  id: "empty-state",
  name: "Empty state",
  level: "composite",
  family: "feedback",
  reactExport: "EmptyState",
  composes: ["button"],
  status: "beta",
  description: "Explains why a view is empty and what to do next: an icon or illustration, a real heading (level chosen to fit the page), a description and up to two actions.",
  element: "div",
  interactive: true,
  capabilities: ["icons", "media", "actions", "heading-level", "direction-aware", "forced-colors"],
  slots: [
    { name: "media", description: "Decorative illustration (replaces the icon)", accepts: ["media", "icon"], min: 0, max: 1 },
    { name: "title", description: "Heading: what is empty", accepts: ["text"], min: 1, max: 1 },
    { name: "description", description: "Why it is empty and what happens next", accepts: ["text"], min: 0, max: 1 },
    { name: "actions", description: "Primary and secondary action", accepts: ["button", "link"], min: 0, max: 2 },
  ],
  states: ["default"],
  variants: ["size", "align"],
  properties: [
    { property: "iconStart", default: "status.empty" },
    ...ICON_LIBRARY,
    { property: "media", default: false },
    { property: "size", default: "md" },
    { property: "align", default: "center" },
    { property: "title", default: "No projects yet" },
    { property: "headingLevel", default: "h2" },
    { property: "description", default: "" },
  ],
  rules: [TITLE_REQUIRED("Empty states", "No projects yet"), END_ALIGNED],
};

export const ERROR_STATE: ComponentDefinition = {
  id: "error-state",
  name: "Error state",
  level: "composite",
  family: "feedback",
  reactExport: "ErrorState",
  composes: ["button", "code-block", "disclosure", "link"],
  status: "beta",
  description: "Explains a failure in place of content: heading, description, collapsed technical details, a \"Try again\" button with a busy state and a support link; role=\"alert\" only when live.",
  element: "div",
  interactive: true,
  capabilities: ["icons", "live-region", "actions", "disclosure", "copy", "heading-level", "direction-aware", "forced-colors"],
  slots: [
    { name: "title", description: "Heading: what failed", accepts: ["text"], min: 1, max: 1 },
    { name: "description", description: "What it means and how to recover", accepts: ["text"], min: 0, max: 1 },
    { name: "details", description: "Technical details (collapsed)", accepts: ["text"], min: 0, max: 1 },
  ],
  states: ["default", "loading", "error", "focus-visible", "expanded"],
  variants: ["size", "align"],
  properties: [
    { property: "iconStart", default: "status.error" },
    ...ICON_LIBRARY,
    { property: "size", default: "md" },
    { property: "align", default: "center" },
    { property: "title", default: "We couldn't load your projects" },
    { property: "headingLevel", default: "h2" },
    { property: "description", default: "" },
    { property: "details", default: "" },
    { property: "loading", default: false },
    { property: "live", default: false },
  ],
  rules: [TITLE_REQUIRED("Error states", "We couldn't load your projects"), END_ALIGNED],
};

export const SUCCESS_CONFIRMATION: ComponentDefinition = {
  id: "success-confirmation",
  name: "Success confirmation",
  level: "composite",
  family: "feedback",
  reactExport: "SuccessConfirmation",
  composes: ["button", "description-list"],
  status: "beta",
  description: "Confirms a completed task with a success icon, a focusable heading (focus moves to it when autoFocus is on), a summary list of what was submitted and next actions.",
  element: "div",
  interactive: true,
  capabilities: ["icons", "focus-management", "summary", "actions", "heading-level", "direction-aware", "forced-colors"],
  slots: [
    { name: "title", description: "Heading: what succeeded", accepts: ["text"], min: 1, max: 1 },
    { name: "description", description: "What happens next", accepts: ["text"], min: 0, max: 1 },
    { name: "actions", description: "Next actions", accepts: ["button", "link"], min: 0, max: 2 },
  ],
  states: ["default", "success", "focus-visible"],
  variants: ["size", "align"],
  properties: [
    { property: "iconStart", default: "status.success" },
    ...ICON_LIBRARY,
    { property: "size", default: "md" },
    { property: "align", default: "center" },
    { property: "title", default: "Application submitted" },
    { property: "headingLevel", default: "h2" },
    { property: "description", default: "" },
    { property: "autoFocus", default: false },
  ],
  rules: [TITLE_REQUIRED("Success confirmations", "Application submitted"), END_ALIGNED],
};

export const STAT: ComponentDefinition = {
  id: "stat",
  name: "Stat",
  level: "composite",
  family: "display",
  reactExport: "Stat",
  composes: ["skeleton"],
  status: "beta",
  description: "Metric tile: label, value with unit, a change with an arrow and hidden \"increased by\" / \"decreased by\" text, a comparison period, an aria-hidden sparkline and a loading skeleton.",
  element: "div",
  interactive: false,
  capabilities: ["trend", "sparkline", "loading", "direction-aware", "forced-colors"],
  slots: [
    { name: "label", description: "Metric name", accepts: ["text"], min: 1, max: 1 },
    { name: "statValue", description: "Formatted value", accepts: ["text"], min: 1, max: 1 },
    { name: "comparison", description: "Comparison period", accepts: ["text"], min: 0, max: 1 },
  ],
  states: ["default", "loading"],
  variants: ["size", "tone", "trend"],
  properties: [
    { property: "label", default: "Monthly active users" },
    { property: "statValue", default: "12,480" },
    { property: "statUnit", default: "" },
    { property: "delta", default: "" },
    { property: "trend", default: "flat" },
    { property: "invertTrend", default: false },
    { property: "comparison", default: "" },
    { property: "tone", default: "tone.accent", binds: TONE_BINDS },
    { property: "shape", default: "inherit", binds: SHAPE_BINDS, inheritable: true },
    { property: "size", default: "md" },
    { property: "loading", default: false },
  ],
  rules: [
    LABEL_REQUIRED("Stats"),
    { id: "stat-needs-value", severity: "error", message: "Stats need a value, or the loading state while it is fetched.", when: [{ property: "statValue", equals: "" }, { property: "loading", truthy: false }] },
    { id: "trend-needs-change", severity: "warning", message: "An up or down trend without a change amount only says the direction; add the change.", when: [{ property: "delta", equals: "" }, { property: "trend", in: ["up", "down"] }] },
  ],
};

export const AVATAR_GROUP: ComponentDefinition = {
  id: "avatar-group",
  name: "Avatar group",
  level: "composite",
  family: "display",
  reactExport: "AvatarGroup",
  composes: ["avatar"],
  status: "beta",
  description: "Overlapping avatars in a labelled role=\"group\" list; extra people collapse into a \"+N\" button named \"and N more\" that reveals their names as a list (no tooltips).",
  element: "div",
  interactive: true,
  capabilities: ["overflow", "disclosure", "direction-aware", "forced-colors"],
  slots: [
    { name: "label", description: "Group name, e.g. Project members", accepts: ["text"], min: 1, max: 1 },
    { name: "avatars", description: "People", accepts: ["avatar"], min: 0, max: 50 },
  ],
  states: ["default", "hover", "focus-visible", "expanded"],
  variants: ["size", "shape"],
  properties: [
    { property: "label", default: "Project members" },
    { property: "maxAvatars", default: 4 },
    { property: "size", default: "md" },
    { property: "shape", default: "inherit", binds: SHAPE_BINDS, inheritable: true },
  ],
  rules: [LABEL_REQUIRED("Avatar groups")],
};

export const EMPTY_TABLE_STATE: ComponentDefinition = {
  id: "empty-table-state",
  name: "Empty table state",
  level: "composite",
  family: "feedback",
  reactExport: "EmptyTableState",
  composes: ["button", "skeleton"],
  status: "beta",
  description: "Empty, filtered-out, failed or loading table body: a full-width row (<tr><td colSpan>) or a standalone panel, with Clear filters / Try again actions and skeleton rows (mark the table aria-busy while loading).",
  element: "tr",
  interactive: true,
  capabilities: ["table-row", "loading", "live-region", "actions", "direction-aware", "forced-colors"],
  slots: [
    { name: "title", description: "Message (defaults per reason)", accepts: ["text"], min: 0, max: 1 },
    { name: "description", description: "Supporting sentence", accepts: ["text"], min: 0, max: 1 },
  ],
  states: ["default", "loading", "error"],
  variants: ["emptyReason"],
  properties: [
    { property: "emptyReason", default: "no-data" },
    { property: "title", default: "" },
    { property: "description", default: "" },
    { property: "live", default: false },
    ...ICON_LIBRARY,
  ],
  rules: [],
};

export const COMPOSITES_FEEDBACK: readonly ComponentDefinition[] = [ALERT, BANNER, EMPTY_STATE, ERROR_STATE, SUCCESS_CONFIRMATION, STAT, AVATAR_GROUP, EMPTY_TABLE_STATE];
