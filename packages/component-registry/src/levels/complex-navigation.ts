import type { ComponentDefinition, ComponentRule } from "../types.js";
import { LABEL_REQUIRED, SHAPE_BINDS, TONE_BINDS } from "../shared.js";

const TITLE_REQUIRED = (what: string): ComponentRule => ({
  id: "title-required",
  severity: "error",
  message: `${what} need a title: it is the accessible name.`,
  when: [{ property: "title", equals: "" }],
});

const ELEVATION = { property: "elevation", default: "inherit", binds: { shadow: "shadow" } } as const;
const SHAPE = { property: "shape", default: "inherit", binds: SHAPE_BINDS, inheritable: true } as const;

export const SIDE_NAVIGATION: ComponentDefinition = {
  id: "side-navigation",
  name: "Side navigation",
  level: "complex",
  family: "navigation",
  reactExport: "SideNavigation",
  composes: ["button", "navigation-item", "tooltip"],
  status: "beta",
  description:
    "Labelled <nav> landmark with a header, titled sections of navigation items, nested groups as disclosure buttons (auto-expanded around the current page, aria-current=\"page\") and a collapse toggle to an icon rail with tooltips. Plain Tab order, as recommended for site navigation.",
  element: "nav",
  interactive: true,
  capabilities: ["landmark", "aria-current", "disclosure", "collapsible", "scroll-area", "direction-aware", "reduced-motion", "forced-colors"],
  slots: [
    { name: "header", description: "Product name or logo", accepts: ["text", "media"], min: 0, max: 1 },
    { name: "sections", description: "Titled groups of navigation items (items may nest one level)", accepts: ["navigation-item"], min: 1, max: 60 },
    { name: "footer", description: "Account or help links above the collapse toggle", accepts: ["navigation-item", "button", "avatar"], min: 0, max: 3 },
  ],
  states: ["default", "hover", "focus-visible", "selected", "expanded"],
  variants: ["collapsed"],
  properties: [
    { property: "label", default: "Main" },
    { property: "title", default: "Acme Cloud" },
    { property: "collapsed", default: false },
    SHAPE,
    ELEVATION,
  ],
  rules: [LABEL_REQUIRED("Navigation landmarks")],
};

export const TOP_BAR: ComponentDefinition = {
  id: "top-bar",
  name: "Top bar",
  level: "complex",
  family: "navigation",
  reactExport: "TopBar",
  composes: ["avatar", "badge", "button", "icon-button", "menu", "search-input"],
  status: "beta",
  description:
    "Application header (banner) with a brand, primary links (aria-current=\"page\") that collapse behind a \"Menu\" disclosure button below 48rem of width, an optional search landmark, action buttons such as notifications with an unread count, and an avatar menu button (Profile, Settings, Sign out).",
  element: "header",
  interactive: true,
  capabilities: ["landmark", "aria-current", "disclosure", "menu-button", "responsive", "sticky", "direction-aware", "forced-colors"],
  slots: [
    { name: "brand", description: "Product name or logo", accepts: ["text", "media", "link"], min: 0, max: 1 },
    { name: "links", description: "Primary destinations", accepts: ["link"], min: 0, max: 8 },
    { name: "search", description: "Search field", accepts: ["search-input"], min: 0, max: 1 },
    { name: "actions", description: "Icon buttons such as notifications or help", accepts: ["icon-button", "button"], min: 0, max: 4 },
    { name: "user", description: "Avatar menu button", accepts: ["avatar"], min: 0, max: 1 },
  ],
  states: ["default", "hover", "focus-visible", "selected", "expanded"],
  variants: [],
  properties: [
    { property: "label", default: "Primary" },
    { property: "title", default: "Acme Cloud" },
    { property: "showSearch", default: true },
    { property: "count", default: 3 },
    { property: "sticky", default: false },
    ELEVATION,
  ],
  rules: [LABEL_REQUIRED("Primary navigation landmarks")],
};

export const MAIN_NAVIGATION: ComponentDefinition = {
  id: "main-navigation",
  name: "Main navigation",
  level: "complex",
  family: "navigation",
  reactExport: "MainNavigation",
  composes: ["button", "card", "search-input"],
  status: "beta",
  description:
    "Site header (banner) with the main navigation landmark: the Foundations logo linking home, top-level links (aria-current=\"page\") and groups that open appearance-matched dropdowns or mega menus on desktop rollover or disclosure-button activation (one open at a time, Escape returns focus). An optional bottom-aligned section indicator slides between desktop sections. Optional utility links sit on the main row, where extra links collapse into a More dropdown, or in a utility bar above it; utility actions are named icon buttons on the main row or at the end of the utility bar, which can be dark. Includes a search field or search button, and secondary and primary actions. Layout is one row or two rows with start, centered or end-aligned links. Below 60rem of width the links, search field, utility links and secondary action move behind a \"Menu\" disclosure button; the mark replaces the full logo and submenus remain click/tap disclosures.",
  element: "header",
  interactive: true,
  capabilities: ["landmark", "aria-current", "disclosure", "responsive", "sticky", "direction-aware", "reduced-motion", "forced-colors"],
  slots: [
    { name: "brand", description: "Foundations logo linking home; replaceable", accepts: ["text", "media", "link"], min: 0, max: 1 },
    { name: "utility", description: "Secondary links and actions above the bar", accepts: ["link", "button", "icon-button"], min: 0, max: 6 },
    { name: "items", description: "Top-level links, dropdown groups and mega menus (sections of links and a featured card)", accepts: ["link", "card"], min: 1, max: 7 },
    { name: "search", description: "Search field", accepts: ["search-input"], min: 0, max: 1 },
    { name: "actions", description: "Call to action and other buttons", accepts: ["button", "icon-button"], min: 0, max: 3 },
  ],
  states: ["default", "hover", "focus-visible", "selected", "expanded"],
  variants: [],
  properties: [
    { property: "logoSize", default: "md" },
    { property: "navigationDensity", default: "default" },
    { property: "showSectionIndicator", default: true },
    { property: "hideOnScroll", default: false },
    { property: "transparent", default: false },
    { property: "label", default: "Main" },
    { property: "title", default: "Logoipsum" },
    { property: "barLayout", default: "single" },
    { property: "linkAlign", default: "start" },
    { property: "searchStyle", default: "none" },
    { property: "showUtilityLinks", default: false },
    { property: "utilityLinksInBar", default: false },
    { property: "showUtilityActions", default: false },
    { property: "utilityActionItems", default: JSON.stringify([
      { id: "cart", label: "Cart", icon: "object.cart" },
      { id: "language", label: "Language", icon: "object.globe" },
      { id: "account", label: "Account", icon: "object.user" },
    ]) },
    { property: "utilityActionsInBar", default: false },
    { property: "utilityBarDark", default: false },
    { property: "uppercase", default: false },
    { property: "secondaryActionLabel", default: "Sign in" },
    { property: "actionLabel", default: "Get started" },
    { property: "sticky", default: true },
    ELEVATION,
  ],
  rules: [LABEL_REQUIRED("Main navigation landmarks")],
};

export const FOOTER: ComponentDefinition = {
  id: "footer",
  name: "Footer",
  level: "complex",
  family: "navigation",
  reactExport: "Footer",
  composes: ["contact-details", "icon-button", "input", "link", "link-group", "social-links"],
  status: "beta",
  description:
    "Site footer (contentinfo landmark): the Foundations logo linking home with a tagline, contact details and social links; titled link groups in a labelled navigation; a newsletter sign-up whose submit button sits inside the email field and reports invalid addresses inline; and a bottom bar with the copyright and legal links in their own navigation. Columns reflow by container width, from one column to brand, links and newsletter side by side. Background is Light, Dark or Brand; Dark and Brand render their content in the dark color mode.",
  element: "footer",
  interactive: true,
  capabilities: ["landmark", "aria-current", "form", "live-region", "responsive", "direction-aware", "forced-colors"],
  slots: [
    { name: "brand", description: "Foundations logo linking home, tagline, contact details and social links", accepts: ["text", "media", "link", "contact-details", "social-links"], min: 0, max: 4 },
    { name: "groups", description: "Titled columns of links", accepts: ["link-group"], min: 0, max: 5 },
    { name: "newsletter", description: "Email sign-up", accepts: ["input", "icon-button"], min: 0, max: 1 },
    { name: "bottom", description: "Copyright and legal links", accepts: ["text", "link"], min: 0, max: 6 },
  ],
  states: ["default", "hover", "focus-visible", "selected", "error", "success"],
  variants: ["footerAppearance"],
  properties: [
    { property: "footerAppearance", default: "accent" },
    { property: "logoSize", default: "md" },
    { property: "navigationDensity", default: "default" },
    { property: "uppercase", default: true },
    { property: "showHeadingRule", default: true },
    { property: "showContact", default: true },
    { property: "divided", default: true },
    { property: "showSocialLinks", default: true },
    { property: "socialLinkItems", default: JSON.stringify([
      { id: "facebook", platform: "facebook", href: "https://www.facebook.com/" },
      { id: "x", platform: "x", href: "https://x.com/" },
      { id: "instagram", platform: "instagram", href: "https://www.instagram.com/" },
      { id: "linkedin", platform: "linkedin", href: "https://www.linkedin.com/" },
    ]) },
    { property: "showNewsletter", default: true },
    { property: "showLegalLinks", default: true },
    { property: "headingLevel", default: "h2" },
    { property: "label", default: "Footer" },
    { property: "title", default: "Logoipsum" },
    { property: "tagline", default: "Building digital experiences that inspire, connect and create lasting value." },
    { property: "email", default: "hello@logoipsum.com" },
    { property: "phone", default: "+1 555 010 0000" },
    { property: "location", default: "New York, USA" },
    { property: "copyright", default: "© 2026 Logoipsum. All rights reserved." },
  ],
  rules: [
    LABEL_REQUIRED("Footer navigation landmarks"),
    { id: "footer-h1", severity: "warning", message: "Footer headings sit under the page heading; use H2 or lower.", when: [{ property: "headingLevel", equals: "h1" }] },
  ],
};

export const PAGE_HEADER: ComponentDefinition = {
  id: "page-header",
  name: "Page header",
  level: "complex",
  family: "navigation",
  reactExport: "PageHeader",
  composes: ["badge", "breadcrumb", "button", "dropdown-menu"],
  status: "beta",
  description:
    "Top of a page: breadcrumb trail, the page heading (h1 by default) with a status badge, description, a meta row (description list), primary and secondary actions plus a \"More actions\" menu button, and a tabs slot. Actions wrap below the title on narrow screens.",
  element: "div",
  interactive: true,
  capabilities: ["heading", "breadcrumb", "status", "actions", "menu-button", "responsive", "direction-aware"],
  slots: [
    { name: "breadcrumb", description: "Trail to the current page", accepts: ["breadcrumb"], min: 0, max: 1 },
    { name: "title", description: "Page heading", accepts: ["text"], min: 1, max: 1 },
    { name: "meta", description: "Label/value facts (owner, due date…)", accepts: ["text"], min: 0, max: 6 },
    { name: "actions", description: "Primary, secondary and overflow actions", accepts: ["button", "dropdown-menu"], min: 0, max: 4 },
    { name: "tabs", description: "Sub-navigation for the page", accepts: ["tabs"], min: 0, max: 1 },
  ],
  states: ["default", "focus-visible"],
  variants: ["tone"],
  properties: [
    { property: "title", default: "Website redesign" },
    { property: "headingLevel", default: "h1" },
    { property: "description", default: "" },
    { property: "statusLabel", default: "In progress" },
    { property: "tone", default: "tone.accent", binds: TONE_BINDS },
  ],
  rules: [
    TITLE_REQUIRED("Page headers"),
    { id: "one-h1", severity: "warning", message: "Use a lower heading level only when the page header sits inside another titled region; each page needs one h1.", when: [{ property: "headingLevel", notEquals: "h1" }] },
  ],
};

export const TOOLBAR: ComponentDefinition = {
  id: "toolbar",
  name: "Toolbar",
  level: "complex",
  family: "navigation",
  reactExport: "Toolbar",
  composes: ["button", "divider", "dropdown-menu", "tooltip"],
  status: "beta",
  description:
    "WAI-ARIA toolbar: one tab stop with a roving tabindex across buttons, toggle buttons (aria-pressed) and menu buttons; Arrow keys along its orientation (following the reading direction), Home/End; groups separated by role=\"separator\"; items that do not fit move into a \"More\" menu.",
  element: "div",
  interactive: true,
  capabilities: ["roving-tabindex", "toggle-buttons", "menu-button", "overflow-menu", "direction-aware", "forced-colors"],
  slots: [{ name: "items", description: "Buttons, toggle buttons, menus and separators", accepts: ["button", "icon-button", "dropdown-menu", "divider"], min: 1, max: 30 }],
  states: ["default", "hover", "focus-visible", "selected", "disabled", "expanded"],
  variants: ["size", "axis"],
  properties: [
    { property: "label", default: "Text formatting" },
    { property: "axis", default: "horizontal" },
    { property: "size", default: "sm" },
    SHAPE,
  ],
  rules: [LABEL_REQUIRED("Toolbars")],
};

export const DRAWER: ComponentDefinition = {
  id: "drawer",
  name: "Drawer",
  level: "complex",
  family: "overlays",
  reactExport: "Drawer",
  composes: ["button", "icon-button"],
  status: "beta",
  description:
    "Modal side sheet on the native <dialog> (showModal): titled and described, a \"Close\" button, a scrolling body and a footer for actions; slides in from the start, end (following the reading direction) or bottom, closes on Escape and the scrim when dismissible, and returns focus to its opener.",
  element: "dialog",
  interactive: false,
  capabilities: ["modal", "focus-trap", "focus-return", "dismissible", "scroll-area", "direction-aware", "reduced-motion", "forced-colors"],
  slots: [
    { name: "title", description: "Sheet title (accessible name)", accepts: ["text"], min: 1, max: 1 },
    { name: "body", description: "Filters, details or a form", accepts: ["text", "input", "checkbox", "radio-group", "description-list"], min: 0, max: 20 },
    { name: "footer", description: "Actions such as Apply and Reset", accepts: ["button"], min: 0, max: 3 },
  ],
  states: ["default", "focus-visible", "expanded"],
  variants: ["side", "size"],
  properties: [
    { property: "title", default: "Filters" },
    { property: "description", default: "" },
    { property: "side", default: "end" },
    { property: "size", default: "md" },
    { property: "open", default: false },
    { property: "dismissible", default: true },
    { property: "triggerLabel", default: "Open filters" },
    ELEVATION,
  ],
  rules: [
    TITLE_REQUIRED("Drawers"),
    { id: "non-dismissible-drawer", severity: "warning", message: "A drawer that Escape and the scrim cannot close must offer an explicit Close or Cancel action in its footer.", when: [{ property: "dismissible", equals: false }] },
  ],
};

export const COMMAND_PALETTE: ComponentDefinition = {
  id: "command-palette",
  name: "Command palette",
  level: "complex",
  family: "overlays",
  reactExport: "CommandPalette",
  composes: ["button"],
  status: "beta",
  description:
    "Modal search for commands: a combobox (aria-activedescendant) over a grouped listbox, ranked filtering by label and keywords ignoring case and accents, wrapping Arrow keys, Enter to run, Escape to clear then close, a politely announced result count and a Ctrl/⌘ K shortcut.",
  element: "dialog",
  interactive: false,
  capabilities: ["modal", "combobox", "listbox", "live-region", "keyboard-shortcut", "focus-return", "direction-aware", "forced-colors"],
  slots: [
    { name: "commands", description: "Commands with group, icon, shortcut and keywords", accepts: ["text", "icon"], min: 1, max: 200 },
    { name: "trigger", description: "Button with a visible shortcut hint", accepts: ["button"], min: 0, max: 1 },
  ],
  states: ["default", "focus-visible", "selected", "expanded"],
  variants: [],
  properties: [
    { property: "label", default: "Command palette" },
    { property: "placeholder", default: "Type a command or search…" },
    { property: "hotkey", default: true },
    { property: "open", default: false },
    { property: "triggerLabel", default: "Search commands" },
    SHAPE,
    ELEVATION,
  ],
  rules: [LABEL_REQUIRED("Command palettes")],
};

export const ACTION_PANEL: ComponentDefinition = {
  id: "action-panel",
  name: "Action panel",
  level: "complex",
  family: "navigation",
  reactExport: "ActionPanel",
  composes: ["icon-button"],
  status: "beta",
  description:
    "Inspector for the selected object: a region named by its heading, with a description, optional details and titled sections of action buttons (destructive ones in the danger tone); optional \"Close\" button and sticky placement; full width on narrow screens.",
  element: "section",
  interactive: true,
  capabilities: ["landmark", "actions", "dismissible", "sticky", "responsive", "direction-aware", "forced-colors"],
  slots: [
    { name: "title", description: "Name of the selected object", accepts: ["text"], min: 1, max: 1 },
    { name: "details", description: "Facts about the object", accepts: ["description-list", "key-value-row", "text"], min: 0, max: 1 },
    { name: "sections", description: "Titled groups of actions", accepts: ["button"], min: 0, max: 6 },
  ],
  states: ["default", "hover", "focus-visible", "disabled"],
  variants: ["sticky"],
  properties: [
    { property: "title", default: "Invoice INV-2041" },
    { property: "description", default: "" },
    { property: "headingLevel", default: "h2" },
    { property: "dismissible", default: true },
    { property: "sticky", default: false },
    SHAPE,
    ELEVATION,
  ],
  rules: [TITLE_REQUIRED("Action panels")],
};

export const CONFIRM_DIALOG: ComponentDefinition = {
  id: "confirm-dialog",
  name: "Confirm dialog",
  level: "complex",
  family: "overlays",
  reactExport: "ConfirmDialog",
  composes: ["alert", "button", "dialog", "input"],
  status: "beta",
  description:
    "Confirmation flow on the core Dialog: states the consequence, focuses Cancel first for destructive actions (Confirm otherwise), can require typing a word before Confirm is enabled, shows a loading Confirm while an async action runs, keeps the dialog open with an error message if it fails and returns focus when it succeeds.",
  element: "dialog",
  interactive: false,
  capabilities: ["modal", "focus-trap", "focus-return", "type-to-confirm", "async", "live-region", "direction-aware"],
  slots: [
    { name: "title", description: "Question naming the action (accessible name)", accepts: ["text"], min: 1, max: 1 },
    { name: "description", description: "Consequence of confirming", accepts: ["text"], min: 0, max: 1 },
    { name: "actions", description: "Cancel and Confirm", accepts: ["button"], min: 2, max: 2 },
  ],
  states: ["default", "focus-visible", "disabled", "loading", "error", "expanded"],
  variants: ["tone"],
  properties: [
    { property: "title", default: "Delete project?" },
    { property: "description", default: "This permanently deletes the project, its files and comments. This cannot be undone." },
    { property: "tone", default: "tone.danger", binds: TONE_BINDS },
    { property: "confirmLabel", default: "Delete project" },
    { property: "confirmText", default: "" },
    { property: "open", default: false },
    { property: "triggerLabel", default: "Delete project" },
  ],
  rules: [
    TITLE_REQUIRED("Confirm dialogs"),
    { id: "danger-needs-consequence", severity: "warning", message: "Destructive confirmations should describe the consequence (what is lost, whether it can be undone).", when: [{ property: "tone", equals: "tone.danger" }, { property: "description", equals: "" }] },
    { id: "confirm-label-required", severity: "error", message: "The Confirm button needs a label that names the action.", when: [{ property: "confirmLabel", equals: "" }] },
  ],
};

export const COMPLEX_NAVIGATION: readonly ComponentDefinition[] = [SIDE_NAVIGATION, TOP_BAR, MAIN_NAVIGATION, FOOTER, PAGE_HEADER, TOOLBAR, DRAWER, COMMAND_PALETTE, ACTION_PANEL, CONFIRM_DIALOG];
