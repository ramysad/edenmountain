import type { ComponentType } from "react";
import { ActivityFeed } from "./ActivityFeed.js";
import { FilterBar } from "./FilterBar.js";
import { TableWithFilters } from "./TableWithFilters.js";
import { Timeline } from "./Timeline.js";

export {
  FilterBar,
  EMPTY_FILTER_VALUE,
  SAMPLE_PROJECT_FILTERS,
  activeFilterChips,
  type ActiveFilterChip,
  type FilterBarFilters,
  type FilterBarLabels,
  type FilterBarOption,
  type FilterBarProps,
  type FilterBarValue,
  type FilterDefinition,
} from "./FilterBar.js";
export {
  TableWithFilters,
  filterTableRows,
  type FilterTableRowsOptions,
  type TableWithFiltersLabels,
  type TableWithFiltersProps,
} from "./TableWithFilters.js";
export {
  SAMPLE_PROJECTS,
  SAMPLE_PROJECT_COLUMNS,
  SAMPLE_PROJECT_VIEWS,
  sampleProjectRowActions,
  type ProjectRecord,
  type ProjectStatus,
  type TableWithFiltersView,
} from "./samples.js";
export { Timeline, SAMPLE_INCIDENT_EVENTS, type TimelineEvent, type TimelineLabels, type TimelineProps, type TimelineStatus } from "./Timeline.js";
export {
  ActivityFeed,
  SAMPLE_ACTIVITY,
  SAMPLE_ACTIVITY_NOW,
  formatRelativeTime,
  type ActivityActor,
  type ActivityAttachment,
  type ActivityFeedLabels,
  type ActivityFeedProps,
  type ActivityItem,
  type ActivityObject,
} from "./ActivityFeed.js";

/** Registry component id → React component, used by Layout Studio and generic renderers. */
export const COMPLEX_DATA_RENDERERS: Record<string, ComponentType<any>> = {
  "filter-bar": FilterBar,
  "table-with-filters": TableWithFilters,
  timeline: Timeline,
  "activity-feed": ActivityFeed,
};
