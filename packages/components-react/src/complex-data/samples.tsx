import { Badge } from "../primitives-display/Badge.js";
import { Tag } from "../primitives-display/Tag.js";
import type { SavedView } from "../composites/SavedViewSelector.js";
import type { TableColumn } from "../DataTable.js";
import type { MenuItem } from "../primitives-navigation/Menu.js";
import { SAMPLE_PROJECT_FILTERS, type FilterBarFilters } from "./FilterBar.js";

export type ProjectStatus = "active" | "at-risk" | "paused" | "completed";

/** A row of the sample projects data set. */
export type ProjectRecord = {
  id: string;
  name: string;
  owner: string;
  status: ProjectStatus;
  tags: string[];
  /** ISO date (YYYY-MM-DD). */
  due: string;
  /** Percent complete. */
  progress: number;
};

/** A saved view that applies preset filters (and optionally a search) when chosen. */
export interface TableWithFiltersView extends SavedView {
  filters?: FilterBarFilters;
  query?: string;
}

export const SAMPLE_PROJECTS: readonly ProjectRecord[] = [
  { id: "PRJ-101", name: "Checkout redesign", owner: "Maya Haddad", status: "active", tags: ["design", "launch"], due: "2026-11-14", progress: 72 },
  { id: "PRJ-102", name: "Design tokens v3", owner: "Lina Saab", status: "active", tags: ["design", "engineering"], due: "2026-12-01", progress: 45 },
  { id: "PRJ-103", name: "Accessibility audit", owner: "Omar Khalil", status: "at-risk", tags: ["accessibility", "research"], due: "2026-11-03", progress: 30 },
  { id: "PRJ-104", name: "Mobile onboarding", owner: "Sofia Rossi", status: "active", tags: ["design", "research"], due: "2026-11-21", progress: 58 },
  { id: "PRJ-105", name: "Billing migration", owner: "Daniel Park", status: "at-risk", tags: ["engineering"], due: "2026-11-07", progress: 64 },
  { id: "PRJ-106", name: "Search relevance", owner: "Daniel Park", status: "paused", tags: ["engineering", "research"], due: "2027-01-15", progress: 20 },
  { id: "PRJ-107", name: "Partner portal", owner: "Maya Haddad", status: "completed", tags: ["launch", "engineering"], due: "2026-10-02", progress: 100 },
  { id: "PRJ-108", name: "Help centre refresh", owner: "Lina Saab", status: "completed", tags: ["design"], due: "2026-09-18", progress: 100 },
  { id: "PRJ-109", name: "Dark mode", owner: "Sofia Rossi", status: "active", tags: ["design", "accessibility"], due: "2026-11-28", progress: 81 },
  { id: "PRJ-110", name: "Data export API", owner: "Omar Khalil", status: "active", tags: ["engineering", "launch"], due: "2026-12-12", progress: 37 },
  { id: "PRJ-111", name: "Usability benchmark", owner: "Maya Haddad", status: "paused", tags: ["research"], due: "2027-02-01", progress: 10 },
  { id: "PRJ-112", name: "Arabic localisation", owner: "Lina Saab", status: "at-risk", tags: ["launch", "accessibility"], due: "2026-11-10", progress: 52 },
  { id: "PRJ-113", name: "Notification centre", owner: "Daniel Park", status: "active", tags: ["design", "engineering"], due: "2026-12-20", progress: 26 },
  { id: "PRJ-114", name: "Pricing experiment", owner: "Sofia Rossi", status: "completed", tags: ["research", "launch"], due: "2026-10-20", progress: 100 },
];

const STATUS_TONES: Record<ProjectStatus, string> = { active: "tone.success", "at-risk": "tone.warning", paused: "tone.neutral", completed: "tone.accent" };
const optionLabel = (filterId: string, value: string) => SAMPLE_PROJECT_FILTERS.find((f) => f.id === filterId)?.options.find((o) => o.value === value)?.label ?? value;
const dueFormat = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeZone: "UTC" });

export const SAMPLE_PROJECT_COLUMNS: TableColumn<ProjectRecord>[] = [
  { key: "name", header: "Project", rowHeader: true },
  { key: "owner", header: "Owner" },
  {
    key: "status",
    header: "Status",
    format: (value) => <Badge size="sm" tone={STATUS_TONES[value as ProjectStatus] ?? "tone.neutral"} label={optionLabel("status", String(value))} />,
  },
  {
    key: "tags",
    header: "Tags",
    sortable: false,
    format: (value) => (
      <span className="uxms-table-with-filters__tags">
        {(Array.isArray(value) ? value : []).map((tag) => (
          <Tag key={String(tag)} size="sm" label={optionLabel("tags", String(tag))} />
        ))}
      </span>
    ),
  },
  {
    key: "due",
    header: "Due",
    align: "end",
    format: (value) => {
      const time = Date.parse(String(value));
      return Number.isNaN(time) ? String(value ?? "") : <time dateTime={String(value)}>{dueFormat.format(time)}</time>;
    },
  },
  { key: "progress", header: "Progress", align: "end", format: (value) => `${Number(value)}%` },
];

export const SAMPLE_PROJECT_VIEWS: readonly TableWithFiltersView[] = [
  { id: "all", label: "All projects", default: true, filters: {} },
  { id: "mine", label: "Assigned to me", description: "Owned by Maya Haddad", filters: { owner: "Maya Haddad" } },
  { id: "at-risk", label: "At risk", description: "Needs attention this week", shared: true, filters: { status: "at-risk" } },
  { id: "launches", label: "Upcoming launches", description: "Tagged Launch", shared: true, filters: { tags: ["launch"] } },
];

export function sampleProjectRowActions(): MenuItem[] {
  return [
    { id: "open", label: "Open", icon: "action.arrow-forward" },
    { id: "edit", label: "Edit", icon: "action.edit" },
    { id: "duplicate", label: "Duplicate", icon: "action.copy" },
    { type: "separator" },
    { id: "archive", label: "Archive", icon: "object.folder" },
    { id: "delete", label: "Delete", icon: "action.delete", danger: true },
  ];
}
