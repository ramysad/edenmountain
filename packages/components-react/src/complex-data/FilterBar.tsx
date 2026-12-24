import { useEffect, useId, useMemo, useRef, useState, type HTMLAttributes, type ReactNode } from "react";
import { Button } from "../Button.js";
import { Select } from "../Select.js";
import { MultiSelect } from "../composites/MultiSelect.js";
import { SearchInput } from "../composites/SearchInput.js";
import { Tag } from "../primitives-display/Tag.js";
import { definedProps, useComponentProps } from "../runtime.js";
import { cx, mergeStyle, useControllableState, useIsomorphicLayoutEffect } from "./internal.js";

export interface FilterBarOption {
  value: string;
  label: string;
}

/** One filter control: a single-choice select or a multi-select. Its id is the row field it filters. */
export interface FilterDefinition {
  id: string;
  label: string;
  type: "select" | "multi";
  options: FilterBarOption[];
  /** Text of the "no filter" choice (selects) or the empty field (multi-selects); default "Any". */
  placeholder?: string;
}

/** Selected filter values, keyed by filter id: a string for selects, a string array for multi-selects. */
export type FilterBarFilters = Record<string, string | string[] | undefined>;

export interface FilterBarValue {
  query: string;
  filters: FilterBarFilters;
}

export interface FilterBarLabels {
  /** Label of the search field. */
  search: string;
  /** Text of the button that removes every filter and the search text. */
  clearAll: string;
  /** Name of the group of active filter tags. */
  activeFilters: string;
  /** Narrow-width button that shows and hides the controls. */
  toggle: (activeCount: number) => string;
  /** Name of an active filter's remove button. */
  removeFilter: (filter: string, value: string) => string;
  /** Result count, announced politely. */
  results: (count: number) => string;
  /** Default "no filter" choice. */
  any: string;
}

const DEFAULT_LABELS: FilterBarLabels = {
  search: "Search",
  clearAll: "Clear all",
  activeFilters: "Active filters",
  toggle: (count) => `Filters (${count})`,
  removeFilter: (filter, value) => `Remove filter ${filter}: ${value}`,
  results: (count) => `${count} ${count === 1 ? "result" : "results"}`,
  any: "Any",
};

export const SAMPLE_PROJECT_FILTERS: readonly FilterDefinition[] = [
  {
    id: "status",
    label: "Status",
    type: "select",
    options: [
      { value: "active", label: "Active" },
      { value: "at-risk", label: "At risk" },
      { value: "paused", label: "Paused" },
      { value: "completed", label: "Completed" },
    ],
  },
  {
    id: "owner",
    label: "Owner",
    type: "select",
    options: ["Maya Haddad", "Omar Khalil", "Lina Saab", "Daniel Park", "Sofia Rossi"].map((name) => ({ value: name, label: name })),
  },
  {
    id: "tags",
    label: "Tags",
    type: "multi",
    options: [
      { value: "design", label: "Design" },
      { value: "engineering", label: "Engineering" },
      { value: "research", label: "Research" },
      { value: "launch", label: "Launch" },
      { value: "accessibility", label: "Accessibility" },
    ],
  },
];

export const EMPTY_FILTER_VALUE: FilterBarValue = { query: "", filters: {} };

export interface ActiveFilterChip {
  filterId: string;
  filterLabel: string;
  value: string;
  valueLabel: string;
}

/** Active filter values in filter order, one entry per selected value. */
export function activeFilterChips(filters: readonly FilterDefinition[], value: FilterBarFilters): ActiveFilterChip[] {
  const out: ActiveFilterChip[] = [];
  for (const filter of filters) {
    const raw = value[filter.id];
    const selected = Array.isArray(raw) ? raw : raw ? [raw] : [];
    for (const v of selected) out.push({ filterId: filter.id, filterLabel: filter.label, value: v, valueLabel: filter.options.find((o) => o.value === v)?.label ?? v });
  }
  return out;
}

export interface FilterBarProps extends Omit<HTMLAttributes<HTMLDivElement>, "defaultValue" | "onChange"> {
  /** Accessible name of the search region, e.g. "Filter projects". */
  label?: string;
  /** Example search shown in the empty search field. */
  placeholder?: string;
  size?: "sm" | "md" | "lg";
  shape?: string;
  /** Below 40rem of available width, move the controls behind a "Filters (N)" button. */
  collapseFilters?: boolean;
  filters?: readonly FilterDefinition[];
  value?: FilterBarValue;
  defaultValue?: FilterBarValue;
  onValueChange?: (value: FilterBarValue) => void;
  /** Number of matching results; shown and announced politely when given. */
  resultCount?: number;
  labels?: Partial<FilterBarLabels>;
  recipe?: string;
  /** Extra controls placed after the filters (always visible). */
  children?: ReactNode;
}

/**
 * Labelled search region: a search field, select and multi-select filters, removable active-filter tags with
 * "Clear all", and a politely announced result count. Below 40rem of available width the controls collapse
 * behind a "Filters (N)" disclosure button (aria-expanded). Removing a tag moves focus to the next one, or to
 * the search field when none are left.
 */
export function FilterBar({
  label,
  placeholder,
  size,
  shape,
  collapseFilters,
  filters = SAMPLE_PROJECT_FILTERS,
  value,
  defaultValue = EMPTY_FILTER_VALUE,
  onValueChange,
  resultCount,
  labels: labelOverrides,
  recipe,
  className,
  style,
  children,
  ...rest
}: FilterBarProps) {
  const { values, style: tokens } = useComponentProps("filter-bar", definedProps({ label, placeholder, size, shape, collapseFilters }), recipe);
  const labels = { ...DEFAULT_LABELS, ...labelOverrides };
  const baseId = useId().replace(/:/g, "");
  const controlsId = `uxms-filter-bar${baseId}-controls`;
  const rootRef = useRef<HTMLDivElement>(null);
  const [current, setCurrent] = useControllableState(value, defaultValue, onValueChange);
  const [narrow, setNarrow] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const collapse = values["collapseFilters"] === true;
  const fieldSize = values["size"] as "sm" | "md" | "lg";
  const fieldShape = values["shape"] as string;
  const chips = useMemo(() => activeFilterChips(filters, current.filters), [filters, current.filters]);
  const focusAfterRemove = useRef<number | null>(null);

  useIsomorphicLayoutEffect(() => {
    const el = rootRef.current;
    if (!el || !collapse || typeof ResizeObserver === "undefined") {
      setNarrow(false);
      return;
    }
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
    const check = (width: number) => setNarrow(width > 0 && width < 40 * rem);
    check(el.getBoundingClientRect().width);
    const observer = new ResizeObserver((entries) => check(entries[0]?.contentRect.width ?? el.getBoundingClientRect().width));
    observer.observe(el);
    return () => observer.disconnect();
  }, [collapse]);

  const searchField = () => rootRef.current?.querySelector<HTMLInputElement>("input[type='search']") ?? null;
  useEffect(() => {
    const index = focusAfterRemove.current;
    if (index === null) return;
    focusAfterRemove.current = null;
    const buttons = Array.from(rootRef.current?.querySelectorAll<HTMLButtonElement>(".uxms-filter-bar__active .uxms-tag__remove") ?? []);
    (buttons[Math.min(index, buttons.length - 1)] ?? searchField())?.focus();
  }, [chips]);

  const update = (next: Partial<FilterBarValue>) => setCurrent({ query: next.query ?? current.query, filters: next.filters ?? current.filters });
  const setFilter = (id: string, next: string | string[] | undefined) => {
    const filtersNext = { ...current.filters };
    if (next === undefined || next === "" || (Array.isArray(next) && next.length === 0)) delete filtersNext[id];
    else filtersNext[id] = next;
    update({ filters: filtersNext });
  };
  const removeChip = (chip: ActiveFilterChip, index: number) => {
    const raw = current.filters[chip.filterId];
    focusAfterRemove.current = index;
    setFilter(chip.filterId, Array.isArray(raw) ? raw.filter((v) => v !== chip.value) : undefined);
  };
  const clearAll = () => {
    setCurrent({ query: "", filters: {} });
    searchField()?.focus();
  };

  const collapsed = narrow && !expanded;
  return (
    <div
      {...rest}
      ref={rootRef}
      role="group"
      aria-label={(values["label"] as string) || undefined}
      className={cx("uxms-filter-bar", className)}
      style={mergeStyle(tokens, style)}
      data-size={fieldSize}
      data-narrow={narrow || undefined}
    >
      <div className="uxms-filter-bar__row">
        <SearchInput
          className="uxms-filter-bar__search"
          label={labels.search}
          placeholder={(values["placeholder"] as string) || undefined}
          size={fieldSize}
          shape={fieldShape}
          value={current.query}
          onValueChange={(query) => update({ query })}
        />
        {narrow && (
          <Button
            className="uxms-filter-bar__toggle"
            appearance="outline"
            size={fieldSize}
            iconStart="action.filter"
            label={labels.toggle(chips.length)}
            aria-expanded={expanded}
            aria-controls={controlsId}
            onClick={() => setExpanded((open) => !open)}
          />
        )}
        <div id={controlsId} className="uxms-filter-bar__controls" hidden={collapsed}>
          {filters.map((filter) =>
            filter.type === "multi" ? (
              <MultiSelect
                key={filter.id}
                className="uxms-filter-bar__control"
                label={filter.label}
                placeholder={filter.placeholder ?? labels.any}
                size={fieldSize}
                shape={fieldShape}
                options={filter.options}
                value={(() => {
                  const raw = current.filters[filter.id];
                  return Array.isArray(raw) ? raw : raw ? [raw] : [];
                })()}
                onValueChange={(next) => setFilter(filter.id, next)}
              />
            ) : (
              <Select
                key={filter.id}
                className="uxms-filter-bar__control"
                label={filter.label}
                placeholder={filter.placeholder ?? labels.any}
                size={fieldSize}
                shape={fieldShape}
                options={filter.options}
                value={typeof current.filters[filter.id] === "string" ? (current.filters[filter.id] as string) : ""}
                onChange={(event) => setFilter(filter.id, event.target.value)}
              />
            ),
          )}
        </div>
        {children ? <div className="uxms-filter-bar__extra">{children}</div> : null}
      </div>
      {/* Always mounted so count changes are announced; visually hidden until a count is given. */}
      <p className={resultCount === undefined ? "uxms-visually-hidden" : "uxms-filter-bar__count"} role="status" aria-live="polite" aria-atomic="true">
        {resultCount === undefined ? "" : labels.results(resultCount)}
      </p>
      {chips.length > 0 || current.query ? (
        <div className="uxms-filter-bar__active" role="group" aria-label={labels.activeFilters}>
          {chips.length > 0 && (
            <ul className="uxms-filter-bar__tags">
              {chips.map((chip, index) => (
                <li key={`${chip.filterId}:${chip.value}`}>
                  <Tag
                    size="sm"
                    label={`${chip.filterLabel}: ${chip.valueLabel}`}
                    removable
                    removeLabel={labels.removeFilter(chip.filterLabel, chip.valueLabel)}
                    onRemove={() => removeChip(chip, index)}
                  />
                </li>
              ))}
            </ul>
          )}
          <Button className="uxms-filter-bar__clear" appearance="ghost" size="sm" iconStart="action.close" label={labels.clearAll} onClick={clearAll} />
        </div>
      ) : null}
    </div>
  );
}
