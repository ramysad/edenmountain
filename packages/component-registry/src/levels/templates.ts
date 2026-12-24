import type { ComponentDefinition, ComponentRule } from "../types.js";
import { SHAPE_BINDS } from "../shared.js";

const GAP = (fallback: string) => ({ property: "gap", default: fallback, binds: { space: "gap" } });
const TEMPLATE_CAPABILITIES = ["landmarks", "responsive", "container-queries", "direction-aware", "reduced-motion", "forced-colors"];
const TITLE_REQUIRED = (what: string, severity: ComponentRule["severity"] = "error"): ComponentRule => ({
  id: "title-required",
  severity,
  message: `${what} need a title: it is the heading and the accessible name.`,
  when: [{ property: "title", equals: "" }],
});

/** Content a page region typically holds (other templates nest inside the app shell's main region). */
const PAGE_CONTENT = [
  "page-header", "form-layout", "detail-layout", "dashboard-layout",
  "card", "table", "table-with-filters", "stat", "grid", "stack", "cluster", "empty-state", "alert", "banner", "text",
];

export const APP_SHELL: ComponentDefinition = {
  id: "app-shell",
  name: "App shell",
  level: "template",
  family: "layouts",
  reactExport: "AppShell",
  composes: ["button", "drawer", "visually-hidden"],
  status: "beta",
  description:
    "Application frame: a \"Skip to main content\" link, a header region, a sticky side navigation with its own scroll (optionally an icon rail), one main landmark (the skip-link target), an optional labelled complementary aside and a contentinfo footer. Below 64rem of width the navigation moves into a modal start-side drawer opened by an \"Open navigation\" button that gets focus back on close.",
  element: "div",
  interactive: false,
  capabilities: [...TEMPLATE_CAPABILITIES, "skip-link", "sticky", "drawer", "focus-return", "collapsible"],
  slots: [
    { name: "header", description: "Application header; a TopBar provides the banner landmark", accepts: ["top-bar", "text", "media", "link", "button"], min: 0, max: 1 },
    { name: "navigation", description: "Primary navigation landmark", accepts: ["side-navigation"], min: 0, max: 1 },
    { name: "children", description: "Main content: a page header and the page body, or another template", accepts: PAGE_CONTENT, min: 0, max: 24 },
    { name: "aside", description: "Complementary content beside the main region on wide screens", accepts: ["action-panel", "activity-feed", "description-list", "card", "text"], min: 0, max: 4 },
    { name: "footer", description: "Site information (contentinfo landmark)", accepts: ["text", "link", "cluster"], min: 0, max: 6 },
  ],
  states: ["default", "focus-visible", "expanded"],
  variants: ["navCollapsed"],
  properties: [
    { property: "navCollapsed", default: false },
    { property: "sticky", default: true },
    { property: "padding", default: "spacing.md", binds: { space: "padding" } },
  ],
  rules: [],
};

export const FORM_LAYOUT: ComponentDefinition = {
  id: "form-layout",
  name: "Form layout",
  level: "template",
  family: "layouts",
  reactExport: "FormLayout",
  status: "beta",
  description:
    "Page for one form: a page header, an optional introduction, the fields in a readable column, optional help or a summary in a labelled complementary region (beside the form when wide, below it when narrow) and a sticky action footer for Save and Cancel; renders the main landmark.",
  element: "div",
  interactive: false,
  capabilities: [...TEMPLATE_CAPABILITIES, "sticky", "readable-width"],
  slots: [
    { name: "header", description: "Page header with the form title (h1)", accepts: ["page-header", "breadcrumb", "text"], min: 0, max: 1 },
    { name: "intro", description: "What the form is for and what is needed", accepts: ["text", "alert", "banner", "link"], min: 0, max: 2 },
    {
      name: "children",
      description: "Fields, fieldsets and form sections",
      accepts: ["form-field", "input", "textarea", "select", "checkbox", "radio-group", "switch", "date-picker", "file-upload", "settings-section", "create-edit-form", "stack", "divider", "text"],
      min: 0,
      max: 40,
    },
    { name: "aside", description: "Help, tips or a live summary", accepts: ["card", "alert", "description-list", "list", "link", "text"], min: 0, max: 4 },
    { name: "actions", description: "Save and Cancel in the sticky footer", accepts: ["button", "button-group", "link"], min: 0, max: 3 },
  ],
  states: ["default"],
  variants: ["formWidth"],
  properties: [
    { property: "formWidth", default: "medium" },
    GAP("spacing.lg"),
  ],
  rules: [
    { id: "wide-form", severity: "warning", message: "Long lines of fields are harder to scan; keep the wide form column for forms with side-by-side fields.", when: [{ property: "formWidth", equals: "wide" }] },
  ],
};

export const DETAIL_LAYOUT: ComponentDefinition = {
  id: "detail-layout",
  name: "Detail layout",
  level: "template",
  family: "layouts",
  reactExport: "DetailLayout",
  status: "beta",
  description:
    "Detail page for one record: a page header (breadcrumb, status, actions), optional tabs at the top of the content column, the primary content and a labelled complementary sidebar for metadata and actions on the end side; the sidebar stacks below (or, optionally, above) the content on narrow screens. Renders the main landmark.",
  element: "div",
  interactive: false,
  capabilities: [...TEMPLATE_CAPABILITIES],
  slots: [
    { name: "header", description: "Page header with breadcrumb, status and actions", accepts: ["page-header"], min: 0, max: 1 },
    { name: "tabs", description: "Views of the record (tabs and their panels) or sub-navigation", accepts: ["tabs", "text"], min: 0, max: 1 },
    { name: "children", description: "Primary content", accepts: ["card", "description-list", "timeline", "activity-feed", "table", "simple-table", "code-block", "stack", "text"], min: 0, max: 24 },
    { name: "sidebar", description: "Metadata and actions", accepts: ["description-list", "action-panel", "card", "key-value-row", "avatar-group", "list", "text"], min: 0, max: 6 },
  ],
  states: ["default"],
  variants: ["sidebarWidth"],
  properties: [
    { property: "sidebarWidth", default: "md" },
    { property: "sidebarFirst", default: false },
    GAP("spacing.lg"),
  ],
  rules: [
    { id: "sidebar-first-order", severity: "warning", message: "Sidebar first changes the reading order on every screen; use it only when the metadata is needed before the content.", when: [{ property: "sidebarFirst", equals: true }] },
  ],
};

export const DASHBOARD_LAYOUT: ComponentDefinition = {
  id: "dashboard-layout",
  name: "Dashboard layout",
  level: "template",
  family: "layouts",
  reactExport: "DashboardLayout",
  status: "beta",
  description:
    "Dashboard page: a page header, an optional toolbar (filters, date range), a wrapping row of key metrics and widgets rendered as titled regions (section + heading) in a responsive grid: one column below 40rem of width, two below 64rem, then the chosen column count; widget spans never exceed the available columns. Renders the main landmark.",
  element: "div",
  interactive: false,
  capabilities: [...TEMPLATE_CAPABILITIES, "regions"],
  slots: [
    { name: "header", description: "Page header with the dashboard title (h1)", accepts: ["page-header"], min: 0, max: 1 },
    { name: "toolbar", description: "Filters and the date range", accepts: ["filter-bar", "toolbar", "date-range-picker", "segmented-control", "saved-view-selector", "button"], min: 0, max: 4 },
    { name: "kpis", description: "Key metrics in a wrapping row", accepts: ["stat"], min: 0, max: 8 },
    { name: "widgets", description: "Titled widgets, each spanning 1–4 columns", accepts: ["card", "table", "simple-table", "activity-feed", "timeline", "list", "progress-bar", "empty-state", "text", "media"], min: 0, max: 24 },
    { name: "children", description: "Custom content below the widgets", accepts: ["grid", "card", "stack", "text"], min: 0, max: 12 },
  ],
  states: ["default"],
  variants: ["columns"],
  properties: [
    { property: "columns", default: 4 },
    { property: "headingLevel", default: "h2" },
    GAP("spacing.md"),
  ],
  rules: [
    { id: "many-dashboard-columns", severity: "warning", message: "More than 4 columns leaves widgets too narrow to read and spans stop at 4; prefer 2–4 columns.", when: [{ property: "columns", in: [5, 6, 7, 8, 9, 10, 11, 12] }] },
    { id: "one-h1", severity: "warning", message: "Widget titles sit under the page heading; keep them at h2 or lower so the page keeps a single h1.", when: [{ property: "headingLevel", equals: "h1" }] },
  ],
};

export const AUTH_LAYOUT: ComponentDefinition = {
  id: "auth-layout",
  name: "Auth layout",
  level: "template",
  family: "layouts",
  reactExport: "AuthLayout",
  status: "beta",
  description:
    "Sign-in and sign-up page: a full-height page with the brand, a centred card holding the page heading (h1), a description and the form, and footer links; the split layout adds a brand panel beside the card on wide screens (decorative and hidden from assistive technology unless it holds text). Renders the main landmark.",
  element: "div",
  interactive: false,
  capabilities: [...TEMPLATE_CAPABILITIES, "heading"],
  slots: [
    { name: "brand", description: "Logo or product name", accepts: ["text", "media", "link"], min: 0, max: 1 },
    { name: "title", description: "Page heading (h1)", accepts: ["text"], min: 1, max: 1 },
    { name: "description", description: "One sentence under the heading", accepts: ["text"], min: 0, max: 1 },
    { name: "children", description: "The form", accepts: ["form-field", "input", "checkbox", "button", "alert", "divider", "link", "text"], min: 0, max: 12 },
    { name: "footer", description: "Links such as \"Create an account\"", accepts: ["link", "text"], min: 0, max: 3 },
    { name: "aside", description: "Brand or marketing panel for the split layout", accepts: ["text", "media"], min: 0, max: 3 },
  ],
  states: ["default"],
  variants: ["authVariant", "elevation"],
  properties: [
    { property: "title", default: "Sign in to Acme Cloud" },
    { property: "description", default: "Welcome back. Enter your details to continue." },
    { property: "authVariant", default: "centered" },
    { property: "shape", default: "inherit", binds: SHAPE_BINDS, inheritable: true },
    { property: "elevation", default: "inherit", binds: { shadow: "shadow" } },
  ],
  rules: [TITLE_REQUIRED("Auth pages")],
};

export const MARKETING_LAYOUT: ComponentDefinition = {
  id: "marketing-layout",
  name: "Marketing layout",
  level: "template",
  family: "layouts",
  reactExport: "MarketingLayout",
  composes: ["container", "visually-hidden"],
  status: "beta",
  description:
    "Public site page: a \"Skip to main content\" link, a site header (banner) with the brand, a labelled navigation and a call to action, a main landmark holding a sequence of marketing sections with consistent rhythm, and a contentinfo footer with link columns; header and footer content align to the same container width as the sections.",
  element: "div",
  interactive: false,
  capabilities: [...TEMPLATE_CAPABILITIES, "skip-link", "sticky"],
  slots: [
    { name: "header", description: "Brand, a labelled <nav> of links and a call to action", accepts: ["link", "button", "cluster", "inline", "text", "media"], min: 0, max: 12 },
    { name: "children", description: "Hero, features, pricing, FAQ and call-to-action sections", accepts: ["marketing-section"], min: 0, max: 20 },
    { name: "footer", description: "Link columns, legal text and social links", accepts: ["link", "list", "grid", "cluster", "text"], min: 0, max: 12 },
  ],
  states: ["default", "focus-visible"],
  variants: ["containerWidth"],
  properties: [
    { property: "containerWidth", default: "lg" },
    { property: "sticky", default: false },
  ],
  rules: [],
};

export const MARKETING_SECTION: ComponentDefinition = {
  id: "marketing-section",
  name: "Marketing section",
  level: "template",
  family: "layouts",
  reactExport: "MarketingSection",
  composes: ["container"],
  status: "beta",
  description:
    "One band of a marketing page (hero, features, pricing, FAQ, call to action): a region named by its heading, with an optional eyebrow and description, a surface tone whose text colours keep contrast in every mode, aligned content and vertical rhythm from tokens inside a token-width container.",
  element: "section",
  interactive: false,
  capabilities: ["landmark", "heading", "background-media", "direction-aware", "forced-colors"],
  slots: [
    { name: "eyebrow", description: "Short category line", accepts: ["text"], min: 0, max: 1 },
    { name: "title", description: "Section heading; it names the region", accepts: ["text"], min: 1, max: 1 },
    { name: "description", description: "Supporting sentence", accepts: ["text"], min: 0, max: 1 },
    { name: "children", description: "Section content", accepts: ["grid", "card", "button", "cluster", "stat", "accordion", "list", "media", "text"], min: 0, max: 24 },
  ],
  states: ["default"],
  variants: ["sectionTone", "size", "align"],
  properties: [
    { property: "title", default: "Everything your team needs" },
    { property: "eyebrow", default: "" },
    { property: "description", default: "" },
    { property: "headingLevel", default: "h2" },
    { property: "sectionTone", default: "default" },
    { property: "align", default: "start" },
    { property: "size", default: "md" },
    { property: "containerWidth", default: "lg" },
    { property: "backgroundMedia", default: "none" },
    { property: "backgroundSrc", default: "" },
    { property: "backgroundVideoSrc", default: "" },
    { property: "backgroundScrim", default: 60 },
  ],
  rules: [
    TITLE_REQUIRED("Marketing sections", "warning"),
    { id: "background-needs-image", severity: "warning", message: "Choose a background image, or set Background to None.", when: [{ property: "backgroundMedia", equals: "image" }, { property: "backgroundSrc", equals: "" }] },
    { id: "background-needs-video", severity: "warning", message: "Choose a background video, or set Background to Image or None.", when: [{ property: "backgroundMedia", equals: "video" }, { property: "backgroundVideoSrc", equals: "" }] },
    { id: "background-video-poster", severity: "warning", message: "Add a background image as the video's poster: it shows while the video loads and whenever motion is reduced.", when: [{ property: "backgroundMedia", equals: "video" }, { property: "backgroundVideoSrc", truthy: true }, { property: "backgroundSrc", equals: "" }] },
    { id: "background-scrim-legibility", severity: "warning", message: "Light text over background media needs a scrim of at least 60%; raise the scrim.", when: [{ property: "backgroundMedia", in: ["image", "video"] }, { property: "backgroundScrim", in: [40, 50] }] },
  ],
};

export const TEMPLATES: readonly ComponentDefinition[] = [APP_SHELL, FORM_LAYOUT, DETAIL_LAYOUT, DASHBOARD_LAYOUT, AUTH_LAYOUT, MARKETING_LAYOUT, MARKETING_SECTION];
