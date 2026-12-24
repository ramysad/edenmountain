import type { ComponentDefinition } from "../types.js";
import { CLIPPED_SHAPES, LABEL_REQUIRED, SHAPE_BINDS } from "../shared.js";

export const FILTER_BAR: ComponentDefinition = {
  id: "filter-bar",
  name: "Filter bar",
  level: "complex",
  family: "data",
  reactExport: "FilterBar",
  composes: ["button", "multi-select", "search-input", "select", "tag"],
  status: "beta",
  description: "Labelled filter group that combines a search landmark, select and multi-select filters, removable \"Remove filter Status: Active\" tags with \"Clear all\", and a politely announced result count; below 40rem the controls collapse behind a \"Filters (N)\" button (aria-expanded).",
  element: "div",
  interactive: true,
  capabilities: ["search", "filters", "adaptive", "live-region", "direction-aware", "forced-colors"],
  slots: [
    { name: "label", description: "Accessible name of the filter group", accepts: ["text"], min: 1, max: 1 },
    { name: "filters", description: "Filter controls", accepts: ["select", "multi-select"], min: 0, max: 6 },
    { name: "actions", description: "Extra controls after the filters (e.g. saved views)", accepts: ["saved-view-selector", "button"], min: 0, max: 2 },
  ],
  states: ["default", "focus-visible", "expanded"],
  variants: ["size"],
  properties: [
    { property: "size", default: "md" },
    { property: "shape", default: "inherit", binds: SHAPE_BINDS, inheritable: true },
    { property: "collapseFilters", default: true },
    { property: "label", default: "Filter projects" },
    { property: "placeholder", default: "Search by name, owner or tag" },
  ],
  rules: [
    LABEL_REQUIRED("Filter bars"),
    { id: "clipped-shape", severity: "warning", message: "Clipped shapes would cut off the open filter menus, so the filter bar keeps rounded corners only.", when: [{ property: "shape", in: CLIPPED_SHAPES }] },
  ],
};

export const TABLE_WITH_FILTERS: ComponentDefinition = {
  id: "table-with-filters",
  name: "Table with filters",
  level: "complex",
  family: "data",
  reactExport: "TableWithFilters",
  composes: ["bulk-action-bar", "empty-table-state", "filter-bar", "saved-view-selector"],
  status: "beta",
  description: "Complete data-table pattern: saved views, a filter bar, a selectable, sortable, paginated table, a bulk action bar while rows are selected and a \"No results\" state with \"Clear filters\" when the filters exclude every row.",
  element: "div",
  interactive: false,
  capabilities: ["search", "filters", "saved-views", "selection", "bulk-actions", "sorting", "pagination", "row-actions", "loading", "direction-aware"],
  slots: [
    { name: "label", description: "Table caption and region name", accepts: ["text"], min: 1, max: 1 },
    { name: "views", description: "Saved views", accepts: ["saved-view-selector"], min: 0, max: 1 },
    { name: "filters", description: "Filter bar", accepts: ["filter-bar"], min: 1, max: 1 },
    { name: "table", description: "Data table", accepts: ["table"], min: 1, max: 1 },
    { name: "bulkActions", description: "Actions for the selected rows", accepts: ["bulk-action-bar"], min: 0, max: 1 },
  ],
  states: ["default", "selected", "loading"],
  variants: ["tableDensity"],
  properties: [
    { property: "label", default: "Projects" },
    { property: "placeholder", default: "Search by name, owner or tag" },
    { property: "showSavedViews", default: true },
    { property: "selectable", default: true },
    { property: "pageSize", default: 5 },
    { property: "sortable", default: true },
    { property: "striped", default: false },
    { property: "stickyHeader", default: true },
    { property: "tableDensity", default: "comfortable" },
    { property: "collapseFilters", default: true },
    { property: "loading", default: false },
  ],
  rules: [
    LABEL_REQUIRED("Filtered tables"),
    { id: "unpaged", severity: "warning", message: "Without pagination every matching row renders at once; set rows per page for data sets larger than about 50 rows.", when: [{ property: "pageSize", equals: 0 }] },
    { id: "striped-selection", severity: "warning", message: "Striped rows make the selected-row highlight harder to spot; prefer plain rows when rows are selectable.", when: [{ property: "selectable", truthy: true }, { property: "striped", truthy: true }] },
  ],
};

export const TIMELINE: ComponentDefinition = {
  id: "timeline",
  name: "Timeline",
  level: "complex",
  family: "data",
  reactExport: "Timeline",
  status: "beta",
  description: "Ordered list of dated events grouped under day headings; each marker pairs a status icon with visually hidden status text, and times use <time datetime> with locale formatting.",
  element: "ol",
  interactive: false,
  capabilities: ["locale", "status", "direction-aware", "forced-colors"],
  slots: [
    { name: "label", description: "Accessible name of the list", accepts: ["text"], min: 1, max: 1 },
    { name: "events", description: "Dated events", accepts: ["text", "icon"], min: 1, max: 100 },
  ],
  states: ["default", "success", "warning", "error"],
  variants: ["compact"],
  properties: [
    { property: "compact", default: false },
    { property: "headingLevel", default: "h3" },
    { property: "label", default: "Incident timeline" },
  ],
  rules: [LABEL_REQUIRED("Timelines")],
};

export const ACTIVITY_FEED: ComponentDefinition = {
  id: "activity-feed",
  name: "Activity feed",
  level: "complex",
  family: "data",
  reactExport: "ActivityFeed",
  composes: ["avatar", "button", "link", "skeleton"],
  status: "beta",
  description: "WAI-ARIA feed of activity articles (aria-posinset/aria-setsize, aria-busy while loading): avatar, actor, action, linked object, relative time with the absolute time in <time>, comments, attachments and unread markers; Page Up/Page Down move between articles and \"Load more\" announces how many arrived.",
  element: "div",
  interactive: true,
  capabilities: ["keyboard", "feed", "load-more", "live-region", "locale", "direction-aware", "forced-colors"],
  slots: [
    { name: "label", description: "Accessible name of the feed", accepts: ["text"], min: 1, max: 1 },
    { name: "items", description: "Activity articles", accepts: ["avatar", "link", "text"], min: 0, max: 200 },
  ],
  states: ["default", "focus-visible", "loading"],
  variants: [],
  properties: [
    { property: "shape", default: "inherit", binds: SHAPE_BINDS, inheritable: true },
    { property: "loading", default: false },
    { property: "label", default: "Team activity" },
  ],
  rules: [LABEL_REQUIRED("Activity feeds")],
};

export const COMPLEX_DATA: readonly ComponentDefinition[] = [FILTER_BAR, TABLE_WITH_FILTERS, TIMELINE, ACTIVITY_FEED];
