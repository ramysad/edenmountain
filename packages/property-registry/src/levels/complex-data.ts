import type { PropertyDefinition } from "../index.js";
import { seg } from "../options.js";

/** Properties first introduced by this family. Reuse existing properties wherever possible. */
export const COMPLEX_DATA_PROPERTIES: readonly PropertyDefinition[] = [
  { id: "selectable", kind: "boolean", control: "toggle", group: "behavior", affects: "structure", label: "Row selection", description: "Adds a checkbox column: a \"Select all\" header checkbox (mixed when some rows are selected) and one \"Select <row>\" checkbox per row; selected rows expose aria-selected." },
  { id: "pageSize", kind: "step", control: "slider", min: 0, max: 100, step: 5, unit: "", zeroLabel: "All rows", group: "behavior", affects: "structure", label: "Rows per page", description: "Rows shown per page with a pagination landmark and a \"Showing 1–10 of 42\" summary below the table. 0 means no pagination: every matching row is shown." },
  { id: "tableDensity", kind: "enum", control: "segmented", group: "layout", affects: "token", label: "Row density", description: "Cell padding: compact for data-heavy views, comfortable for reading.", options: seg("comfortable", "compact") },
  { id: "collapseFilters", kind: "boolean", control: "toggle", group: "layout", affects: "structure", label: "Collapse when narrow", description: "Below 40rem of available width the filter controls move behind a \"Filters (N)\" button that shows and hides them (aria-expanded)." },
  { id: "showSavedViews", kind: "boolean", control: "toggle", group: "content", affects: "structure", label: "Saved views", description: "Adds a saved-view selector whose views apply preset filters." },
  { id: "compact", kind: "boolean", control: "toggle", group: "layout", affects: "token", label: "Compact", description: "Smaller markers and tighter spacing, with the time beside the title." },
];
