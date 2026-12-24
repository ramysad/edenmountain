import { useEffect, useMemo, useRef, useState, type HTMLAttributes, type RefObject } from "react";
import { DataTable, type DataTableLabels, type DataTableSort, type TableColumn, type TableDensity } from "../DataTable.js";
import { BulkActionBar, SAMPLE_BULK_ACTIONS, type BulkAction } from "../composites/BulkActionBar.js";
import { SavedViewSelector } from "../composites/SavedViewSelector.js";
import { EmptyTableState } from "../composites-feedback/EmptyTableState.js";
import type { MenuItem, MenuSelectableItem } from "../primitives-navigation/Menu.js";
import { definedProps, useComponentProps } from "../runtime.js";
import { EMPTY_FILTER_VALUE, FilterBar, SAMPLE_PROJECT_FILTERS, type FilterBarLabels, type FilterBarValue, type FilterDefinition } from "./FilterBar.js";
import { cx, mergeStyle, normalizeText, useControllableState } from "./internal.js";
import { SAMPLE_PROJECT_COLUMNS, SAMPLE_PROJECT_VIEWS, SAMPLE_PROJECTS, sampleProjectRowActions, type TableWithFiltersView } from "./samples.js";

export interface FilterTableRowsOptions<Row> {
  columns: readonly TableColumn<Row>[];
  filters?: readonly FilterDefinition[];
  value: FilterBarValue;
  locale?: string;
}

const asList = (value: unknown): unknown[] => (Array.isArray(value) ? value : value === undefined || value === null ? [] : [value]);

/**
 * Rows matching a filter bar value. The text query is split into words that must all appear in the row's
 * column values (or their option labels), ignoring case and accents; a select filter keeps rows whose field
 * equals the chosen value; a multi-select filter keeps rows whose field includes any chosen value.
 */
export function filterTableRows<Row extends Record<string, unknown>>(rows: readonly Row[], { columns, filters = [], value, locale }: FilterTableRowsOptions<Row>): Row[] {
  const words = normalizeText(value.query.trim(), locale).split(/\s+/).filter(Boolean);
  const active = filters
    .map((filter) => ({ filter, chosen: asList(value.filters[filter.id]).map(String) }))
    .filter((entry) => entry.chosen.length > 0);
  return rows.filter((row) => {
    for (const { filter, chosen } of active) {
      const field = asList(row[filter.id]).map(String);
      if (filter.type === "select" ? !chosen.some((v) => field.length === 1 && field[0] === v) : !chosen.some((v) => field.includes(v))) return false;
    }
    if (words.length === 0) return true;
    const text = normalizeText(
      columns
        .flatMap((column) => {
          const filter = filters.find((f) => f.id === column.key);
          return asList(row[column.key]).flatMap((v) => [String(v ?? ""), filter?.options.find((o) => o.value === String(v))?.label ?? ""]);
        })
        .join(" "),
      locale,
    );
    return words.every((word) => text.includes(word));
  });
}

export interface TableWithFiltersLabels {
  /** Label of the saved-view selector. */
  views: string;
  /** Name of the bulk action toolbar. */
  bulkActions: string;
}

export interface TableWithFiltersProps<Row extends Record<string, unknown> = Record<string, unknown>>
  extends Omit<HTMLAttributes<HTMLDivElement>, "defaultValue" | "onChange"> {
  /** Table caption; also names the filter region ("Filter <label>"). */
  label?: string;
  /** Example search shown in the empty search field. */
  placeholder?: string;
  showSavedViews?: boolean;
  selectable?: boolean;
  pageSize?: number;
  sortable?: boolean;
  striped?: boolean;
  stickyHeader?: boolean;
  tableDensity?: TableDensity;
  collapseFilters?: boolean;
  loading?: boolean;
  /** Defaults to a sample projects data set when `rows` is not given. */
  rows?: Row[];
  columns?: TableColumn<Row>[];
  filters?: readonly FilterDefinition[];
  rowKey?: (row: Row, index: number) => string;
  rowLabel?: (row: Row) => string;
  defaultSort?: DataTableSort<Row>;
  views?: readonly TableWithFiltersView[];
  view?: string;
  defaultView?: string;
  onViewChange?: (id: string, view: TableWithFiltersView) => void;
  value?: FilterBarValue;
  defaultValue?: FilterBarValue;
  onValueChange?: (value: FilterBarValue) => void;
  selectedKeys?: string[];
  defaultSelectedKeys?: string[];
  onSelectionChange?: (keys: string[]) => void;
  /** Toolbar actions for the selected rows (default: Assign, Export, Archive, Delete). */
  bulkActions?: BulkAction[];
  onBulkAction?: (actionId: string, keys: string[], rows: Row[]) => void;
  rowActions?: (row: Row) => MenuItem[];
  onRowAction?: (actionId: string, row: Row, item: MenuSelectableItem) => void;
  /** Name of the filter region (default "Filter <label>"). */
  filterLabel?: string;
  locale?: string;
  labels?: Partial<TableWithFiltersLabels>;
  filterLabels?: Partial<FilterBarLabels>;
  tableLabels?: Partial<DataTableLabels>;
  recipe?: string;
}

const DEFAULT_LABELS: TableWithFiltersLabels = { views: "Saved view", bulkActions: "Bulk actions" };

function defaultRowKey(row: Record<string, unknown>, index: number): string {
  const id = row["id"];
  return typeof id === "string" || typeof id === "number" ? String(id) : String(index);
}

function columnsFromRows<Row extends Record<string, unknown>>(rows: readonly Row[]): TableColumn<Row>[] {
  const first = rows[0];
  return first ? Object.keys(first).map((key, index) => ({ key: key as keyof Row & string, header: key, rowHeader: index === 0 })) : [];
}

/**
 * The complete table pattern: optional saved views, a filter bar, a selectable, sortable, paginated table,
 * a bulk action bar while rows are selected, and a "No results" state with "Clear filters". Filtering is
 * built in (see filterTableRows); changing the filters returns to page 1 and drops hidden rows from the
 * selection so bulk actions never touch rows the user cannot see.
 */
export function TableWithFilters<Row extends Record<string, unknown> = Record<string, unknown>>({
  label,
  placeholder,
  showSavedViews,
  selectable,
  pageSize,
  sortable,
  striped,
  stickyHeader,
  tableDensity,
  collapseFilters,
  loading,
  rows,
  columns,
  filters,
  rowKey,
  rowLabel,
  defaultSort,
  views,
  view,
  defaultView,
  onViewChange,
  value,
  defaultValue,
  onValueChange,
  selectedKeys,
  defaultSelectedKeys,
  onSelectionChange,
  bulkActions,
  onBulkAction,
  rowActions,
  onRowAction,
  filterLabel,
  locale,
  labels: labelOverrides,
  filterLabels,
  tableLabels,
  recipe,
  className,
  style,
  ...rest
}: TableWithFiltersProps<Row>) {
  const { values, style: tokens } = useComponentProps(
    "table-with-filters",
    definedProps({ label, placeholder, showSavedViews, selectable, pageSize, sortable, striped, stickyHeader, tableDensity, collapseFilters, loading }),
    recipe,
  );
  const labels = { ...DEFAULT_LABELS, ...labelOverrides };
  const sample = rows === undefined;
  const data = (sample ? SAMPLE_PROJECTS : rows) as readonly Row[];
  const tableColumns = useMemo(
    () => columns ?? (sample ? (SAMPLE_PROJECT_COLUMNS as unknown as TableColumn<Row>[]) : columnsFromRows(data)),
    [columns, sample, data],
  );
  const filterList = filters ?? (sample ? SAMPLE_PROJECT_FILTERS : []);
  const viewList = views ?? SAMPLE_PROJECT_VIEWS;
  const keyOf = rowKey ?? (defaultRowKey as (row: Row, index: number) => string);
  const caption = (values["label"] as string) ?? "";
  const rootRef = useRef<HTMLDivElement>(null);

  const [current, setCurrent] = useControllableState(value, defaultValue ?? EMPTY_FILTER_VALUE, onValueChange);
  const initialView = defaultView ?? viewList.find((v) => v.default)?.id ?? viewList[0]?.id ?? "";
  const [activeView, setActiveView] = useControllableState(view, initialView);
  const [selected, setSelected] = useControllableState(selectedKeys, defaultSelectedKeys ?? [], onSelectionChange);
  const [page, setPage] = useState(1);

  const keyed = useMemo(() => data.map((row, index) => ({ row, key: keyOf(row, index) })), [data, keyOf]);
  const keyByRow = useMemo(() => new Map(keyed.map((entry) => [entry.row, entry.key])), [keyed]);
  const filtered = useMemo(() => filterTableRows(data, { columns: tableColumns, filters: filterList, value: current, locale }), [data, tableColumns, filterList, current, locale]);
  const visibleKeys = useMemo(() => new Set(filtered.map((row) => keyByRow.get(row) ?? "")), [filtered, keyByRow]);
  const hasFilters = current.query.trim() !== "" || Object.values(current.filters).some((v) => (Array.isArray(v) ? v.length > 0 : Boolean(v)));
  const isLoading = values["loading"] === true;
  const canSelect = values["selectable"] === true;

  // Rows hidden by the filters leave the selection, so bulk actions only act on rows the user can see.
  const visibleSignature = [...visibleKeys].join("\u0000");
  useEffect(() => {
    const kept = selected.filter((key) => visibleKeys.has(key));
    if (kept.length !== selected.length) setSelected(kept);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visibleSignature]);

  const changeFilters = (next: FilterBarValue) => {
    setCurrent(next);
    setPage(1);
  };
  const clearFilters = () => {
    changeFilters(EMPTY_FILTER_VALUE);
    rootRef.current?.querySelector<HTMLInputElement>(".uxms-filter-bar input[type='search']")?.focus();
  };
  const chooseView = (id: string) => {
    const chosen = viewList.find((v) => v.id === id);
    setActiveView(id);
    if (chosen) {
      changeFilters({ query: chosen.query ?? "", filters: { ...(chosen.filters ?? {}) } });
      onViewChange?.(id, chosen);
    }
  };

  const selectedRows = keyed.filter((entry) => selected.includes(entry.key)).map((entry) => entry.row);
  const actions = (bulkActions ?? [...SAMPLE_BULK_ACTIONS]).map((action) => ({
    ...action,
    onSelect: () => {
      action.onSelect?.();
      onBulkAction?.(action.id, selected, selectedRows);
    },
  }));
  // Clearing the selection hides the bar, so focus returns to the select-all checkbox.
  const selectAllRef = useMemo<RefObject<HTMLElement | null>>(
    () => ({
      get current() {
        return rootRef.current?.querySelector<HTMLElement>("thead .uxms-table__select input") ?? null;
      },
    }),
    [],
  );

  const emptyState = hasFilters ? (
    <EmptyTableState emptyReason="no-results" onClearFilters={clearFilters} />
  ) : (
    <EmptyTableState emptyReason="no-data" />
  );

  return (
    <div {...rest} ref={rootRef} className={cx("uxms-table-with-filters", className)} style={mergeStyle(tokens, style)}>
      {values["showSavedViews"] === true && viewList.length > 0 ? (
        <div className="uxms-table-with-filters__toolbar">
          <SavedViewSelector className="uxms-table-with-filters__views" label={labels.views} views={[...viewList]} value={activeView} onValueChange={(id) => chooseView(id)} />
        </div>
      ) : null}
      <FilterBar
        label={filterLabel ?? `Filter ${caption}`}
        placeholder={(values["placeholder"] as string) || undefined}
        collapseFilters={values["collapseFilters"] === true}
        filters={filterList}
        value={current}
        onValueChange={changeFilters}
        resultCount={isLoading ? undefined : filtered.length}
        labels={filterLabels}
      />
      <DataTable<Row>
        caption={caption}
        columns={tableColumns}
        rows={filtered}
        rowKey={(row, index) => keyByRow.get(row) ?? String(index)}
        rowLabel={rowLabel}
        defaultSort={defaultSort}
        striped={values["striped"] === true}
        stickyHeader={values["stickyHeader"] === true}
        sortable={values["sortable"] === true}
        selectable={canSelect}
        selectedKeys={selected}
        onSelectionChange={setSelected}
        pageSize={Number(values["pageSize"]) || 0}
        page={page}
        onPageChange={setPage}
        tableDensity={values["tableDensity"] as TableDensity}
        loading={isLoading}
        emptyState={emptyState}
        rowActions={rowActions ?? (sample ? sampleProjectRowActions : undefined)}
        onRowAction={onRowAction}
        labels={tableLabels}
        locale={locale}
      />
      {canSelect ? (
        <BulkActionBar label={labels.bulkActions} selectedCount={selected.length} actions={actions} onClearSelection={() => setSelected([])} returnFocusRef={selectAllRef} />
      ) : null}
    </div>
  );
}
