import { useEffect, useId, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Checkbox } from "./Checkbox.js";
import { Icon } from "./Icon.js";
import { definedProps, useComponentProps } from "./runtime.js";
import { EmptyTableState } from "./composites-feedback/EmptyTableState.js";
import { DropdownMenu } from "./primitives-navigation/DropdownMenu.js";
import type { MenuItem, MenuSelectableItem } from "./primitives-navigation/Menu.js";
import { Pagination } from "./primitives-navigation/Pagination.js";

export interface TableColumn<Row> {
  key: keyof Row & string;
  header: string;
  align?: "start" | "center" | "end";
  /** Per-column opt out when the table is sortable. */
  sortable?: boolean;
  /** Formats the cell; sorting still uses the raw value. */
  format?: (value: Row[keyof Row], row: Row) => ReactNode;
  /** Row header column (scope="row"), usually the identifying column. */
  rowHeader?: boolean;
}

export type SortDirection = "ascending" | "descending";
export type TableDensity = "comfortable" | "compact";

export interface DataTableSort<Row> {
  key: keyof Row & string;
  direction: SortDirection;
}

/** Translatable text used by the table's controls and summaries. */
export interface DataTableLabels {
  /** Name of the header checkbox. */
  selectAll: string;
  /** Name of a row checkbox, from the row name. */
  selectRow: (name: string) => string;
  /** Name of a row's actions menu button. */
  rowActions: (name: string) => string;
  /** Visually hidden header of the actions column. */
  actionsHeader: string;
  /** Page summary below the table, e.g. "Showing 1–10 of 42". */
  range: (from: number, to: number, total: number) => string;
  /** Accessible name of the pagination landmark, from the caption. */
  pagination: (caption: string) => string;
  /** Hidden text while skeleton rows are shown. */
  loading: string;
}

const DEFAULT_LABELS: DataTableLabels = {
  selectAll: "Select all",
  selectRow: (name) => `Select ${name}`,
  rowActions: (name) => `Actions for ${name}`,
  actionsHeader: "Actions",
  range: (from, to, total) => (total === 0 ? "No rows" : `Showing ${from}–${to} of ${total}`),
  pagination: (caption) => (caption ? `${caption}, pages` : "Pages"),
  loading: "Loading rows…",
};

export interface DataTableProps<Row extends Record<string, unknown>> {
  columns: TableColumn<Row>[];
  rows: Row[];
  /** Caption; also the accessible name of the scrollable region. */
  caption?: string;
  /** Schema name for the caption. */
  label?: string;
  /** Stable row id, used for React keys and selection (default: the row's index in `rows`). */
  rowKey?: (row: Row, index: number) => string;
  /** Row name used in "Select <name>" and "Actions for <name>" (default: the row header column, else the first column). */
  rowLabel?: (row: Row) => string;
  striped?: boolean;
  stickyHeader?: boolean;
  sortable?: boolean;
  shape?: string;
  defaultSort?: DataTableSort<Row>;
  onSortChange?: (sort: DataTableSort<Row>) => void;
  /** Default empty-state text; `emptyState` replaces it with richer content. */
  emptyMessage?: string;
  /** Content of the full-width cell shown when there are no rows (e.g. an EmptyTableState panel). */
  emptyState?: ReactNode;
  /** Shows skeleton rows and marks the table region aria-busy. */
  loading?: boolean;
  /** Adds a checkbox column with a "Select all" header checkbox. */
  selectable?: boolean;
  /** Controlled selection (row keys); use with onSelectionChange. */
  selectedKeys?: string[];
  defaultSelectedKeys?: string[];
  onSelectionChange?: (keys: string[]) => void;
  /** Rows per page; 0 shows every row without pagination. */
  pageSize?: number;
  /** Controlled current page, 1-based (use with onPageChange). */
  page?: number;
  defaultPage?: number;
  onPageChange?: (page: number) => void;
  /** Menu items for a per-row "Actions for <row>" menu button. */
  rowActions?: (row: Row) => MenuItem[];
  onRowAction?: (actionId: string, row: Row, item: MenuSelectableItem) => void;
  /** Cell padding. */
  tableDensity?: TableDensity;
  labels?: Partial<DataTableLabels>;
  /** Locale for sorting text; defaults to the document language. */
  locale?: string;
  recipe?: string;
  className?: string;
  style?: CSSProperties;
}

function compare(a: unknown, b: unknown, collator: Intl.Collator): number {
  if (typeof a === "number" && typeof b === "number") return a - b;
  if (a instanceof Date && b instanceof Date) return a.getTime() - b.getTime();
  return collator.compare(String(a ?? ""), String(b ?? ""));
}

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

/**
 * Captioned table in a focusable scroll region so keyboard users can scroll wide data. Optional row selection
 * (checkbox column, "Select all" is mixed when some rows on the page are selected, selected rows expose
 * aria-selected), pagination with a "Showing 1–10 of 42" summary, per-row action menus, skeleton loading
 * (aria-busy) and a custom empty state.
 */
export function DataTable<Row extends Record<string, unknown>>({
  columns,
  rows,
  caption,
  label,
  rowKey,
  rowLabel,
  striped,
  stickyHeader,
  sortable,
  shape,
  defaultSort,
  onSortChange,
  emptyMessage = "No rows to show.",
  emptyState,
  loading,
  selectable,
  selectedKeys,
  defaultSelectedKeys,
  onSelectionChange,
  pageSize,
  page,
  defaultPage = 1,
  onPageChange,
  rowActions,
  onRowAction,
  tableDensity,
  labels: labelOverrides,
  locale,
  recipe,
  className,
  style,
}: DataTableProps<Row>) {
  const { values, style: tokens } = useComponentProps(
    "table",
    definedProps({ label: caption ?? label, striped, stickyHeader, sortable, shape, selectable, pageSize, tableDensity, loading }),
    recipe,
  );
  const labels = { ...DEFAULT_LABELS, ...labelOverrides };
  const captionId = useId();
  const rangeId = `${captionId}-range`;
  const regionRef = useRef<HTMLDivElement>(null);
  const [sort, setSort] = useState(defaultSort);
  const canSort = values["sortable"] === true;
  const canSelect = values["selectable"] === true;
  const isLoading = values["loading"] === true;
  const size = Math.max(0, Math.floor(Number(values["pageSize"]) || 0));
  const captionText = (values["label"] as string) ?? "";
  const collator = useMemo(() => new Intl.Collator(locale ?? (typeof document !== "undefined" ? document.documentElement.lang || undefined : undefined), { numeric: true, sensitivity: "base" }), [locale]);

  const keyed = useMemo(() => rows.map((row, index) => ({ row, key: rowKey ? rowKey(row, index) : String(index) })), [rows, rowKey]);
  const sorted = useMemo(() => {
    if (!sort || !canSort) return keyed;
    const factor = sort.direction === "ascending" ? 1 : -1;
    return [...keyed].sort((a, b) => factor * compare(a.row[sort.key], b.row[sort.key], collator));
  }, [keyed, sort, canSort, collator]);

  const pageCount = size > 0 ? Math.max(1, Math.ceil(sorted.length / size)) : 1;
  const [internalPage, setInternalPage] = useState(defaultPage);
  const currentPage = clamp(Math.floor(page ?? internalPage), 1, pageCount);
  const visible = size > 0 ? sorted.slice((currentPage - 1) * size, currentPage * size) : sorted;
  const from = sorted.length === 0 ? 0 : (currentPage - 1) * size + 1;
  const to = Math.min(sorted.length, currentPage * size);
  const rangeText = labels.range(from, to, sorted.length);
  const [announcement, setAnnouncement] = useState("");

  const goToPage = (next: number) => {
    const target = clamp(next, 1, pageCount);
    if (target === currentPage) return;
    if (page === undefined) setInternalPage(target);
    onPageChange?.(target);
    setAnnouncement(labels.range((target - 1) * size + 1, Math.min(sorted.length, target * size), sorted.length));
  };

  const [internalSelected, setInternalSelected] = useState<string[]>(defaultSelectedKeys ?? []);
  const selected = selectedKeys ?? internalSelected;
  const selectedSet = useMemo(() => new Set(selected), [selected]);
  const setSelected = (next: string[]) => {
    if (selectedKeys === undefined) setInternalSelected(next);
    onSelectionChange?.(next);
  };
  const pageKeys = visible.map((entry) => entry.key);
  const selectedOnPage = pageKeys.filter((key) => selectedSet.has(key)).length;
  const allOnPage = pageKeys.length > 0 && selectedOnPage === pageKeys.length;
  const someOnPage = selectedOnPage > 0 && !allOnPage;
  const toggleAll = (checked: boolean) =>
    setSelected(checked ? [...selected, ...pageKeys.filter((key) => !selectedSet.has(key))] : selected.filter((key) => !pageKeys.includes(key)));
  const toggleRow = (key: string, checked: boolean) => setSelected(checked ? [...selected.filter((k) => k !== key), key] : selected.filter((k) => k !== key));

  const nameColumn = columns.find((column) => column.rowHeader) ?? columns[0];
  const nameOf = (row: Row) => (rowLabel ? rowLabel(row) : nameColumn ? String(row[nameColumn.key] ?? "") : "");
  const hasActions = typeof rowActions === "function";
  const columnCount = columns.length + (canSelect ? 1 : 0) + (hasActions ? 1 : 0);

  const toggleSort = (key: keyof Row & string) => {
    const next: DataTableSort<Row> = sort?.key === key && sort.direction === "ascending" ? { key, direction: "descending" } : { key, direction: "ascending" };
    setSort(next);
    onSortChange?.(next);
    if (size > 0 && currentPage !== 1) {
      if (page === undefined) setInternalPage(1);
      onPageChange?.(1);
    }
  };

  // Row menus open downwards inside the scroll region: reserve room below the table for an open menu so it is
  // never clipped (even in a one-row table), then scroll just enough to reveal it.
  const onRowMenuOpenChange = (key: string, open: boolean) => {
    const region = regionRef.current;
    if (!region || typeof window === "undefined") return;
    if (!open) {
      region.style.removeProperty("--_menu-room");
      return;
    }
    window.requestAnimationFrame(() => {
      const row = Array.from(region.querySelectorAll<HTMLElement>("tr[data-row-key]")).find((el) => el.dataset["rowKey"] === key);
      const panel = row?.querySelector<HTMLElement>(".uxms-dropdown-menu__panel");
      const table = region.querySelector("table");
      if (!panel || !table) return;
      const room = Math.ceil(panel.getBoundingClientRect().bottom - table.getBoundingClientRect().bottom);
      if (room > 0) region.style.setProperty("--_menu-room", `${room}px`);
      panel.scrollIntoView?.({ block: "nearest", inline: "nearest" });
    });
  };

  useEffect(() => {
    if (page === undefined && internalPage > pageCount) setInternalPage(pageCount);
  }, [page, internalPage, pageCount]);

  const region = (
    <div
      ref={regionRef}
      className={["uxms-table", size > 0 ? undefined : className].filter(Boolean).join(" ")}
      style={size > 0 ? undefined : { ...(tokens as CSSProperties), ...style }}
      role="region"
      aria-labelledby={captionId}
      aria-busy={isLoading || undefined}
      tabIndex={0}
      data-striped={values["striped"] === true || undefined}
      data-sticky={values["stickyHeader"] === true || undefined}
      data-density={(values["tableDensity"] as string) ?? undefined}
      data-selectable={canSelect || undefined}
    >
      <table className="uxms-table__table">
        <caption id={captionId} className="uxms-table__caption">{captionText}</caption>
        <thead>
          <tr>
            {canSelect && (
              <th scope="col" className="uxms-table__select">
                <Checkbox
                  className="uxms-table__checkbox"
                  label={labels.selectAll}
                  checked={allOnPage}
                  indeterminate={someOnPage}
                  disabled={isLoading || pageKeys.length === 0}
                  aria-describedby={size > 0 ? rangeId : undefined}
                  onChange={(event) => toggleAll(event.target.checked)}
                />
              </th>
            )}
            {columns.map((column) => {
              const columnSortable = canSort && column.sortable !== false;
              const direction = sort?.key === column.key ? sort.direction : undefined;
              return (
                <th key={column.key} scope="col" data-align={column.align} aria-sort={columnSortable ? (direction ?? "none") : undefined}>
                  {columnSortable ? (
                    <button type="button" className="uxms-table__sort" onClick={() => toggleSort(column.key)}>
                      {column.header}
                      <Icon name="nav.chevron-down" className="uxms-table__sort-icon" />
                    </button>
                  ) : (
                    column.header
                  )}
                </th>
              );
            })}
            {hasActions && (
              <th scope="col" className="uxms-table__actions" data-align="end">
                <span className="uxms-visually-hidden">{labels.actionsHeader}</span>
              </th>
            )}
          </tr>
        </thead>
        <tbody>
          {isLoading ? (
            <EmptyTableState emptyReason="loading" colSpan={columnCount} skeletonRows={Math.min(size || 3, 5)} title={labels.loading} />
          ) : visible.length === 0 ? (
            <tr>
              <td colSpan={columnCount} className="uxms-table__empty" data-custom={emptyState !== undefined || undefined}>
                {emptyState ?? emptyMessage}
              </td>
            </tr>
          ) : (
            visible.map(({ row, key }) => {
              const isSelected = canSelect && selectedSet.has(key);
              const name = nameOf(row);
              return (
                <tr key={key} data-row-key={key} aria-selected={canSelect ? isSelected : undefined} data-selected={isSelected || undefined}>
                  {canSelect && (
                    <td className="uxms-table__select">
                      <Checkbox className="uxms-table__checkbox" label={labels.selectRow(name)} checked={isSelected} onChange={(event) => toggleRow(key, event.target.checked)} />
                    </td>
                  )}
                  {columns.map((column) => {
                    const content = column.format ? column.format(row[column.key], row) : String(row[column.key] ?? "");
                    return column.rowHeader ? (
                      <th key={column.key} scope="row" data-align={column.align}>{content}</th>
                    ) : (
                      <td key={column.key} data-align={column.align}>{content}</td>
                    );
                  })}
                  {hasActions && (
                    <td className="uxms-table__actions" data-align="end">
                      <DropdownMenu
                        className="uxms-table__menu"
                        label={labels.rowActions(name)}
                        appearance="ghost"
                        size="sm"
                        iconStart="nav.more"
                        menuAlign="end"
                        items={rowActions(row)}
                        onAction={(id, item) => onRowAction?.(id, row, item)}
                        onOpenChange={(open) => onRowMenuOpenChange(key, open)}
                      />
                    </td>
                  )}
                </tr>
              );
            })
          )}
        </tbody>
      </table>
    </div>
  );

  if (size === 0) return region;
  return (
    <div className={["uxms-table-frame", className].filter(Boolean).join(" ")} style={{ ...(tokens as CSSProperties), ...style }}>
      {region}
      <div className="uxms-table__footer">
        <p className="uxms-table__range" id={rangeId}>
          {isLoading ? labels.loading : rangeText}
        </p>
        {pageCount > 1 && (
          <Pagination className="uxms-table__pagination" label={labels.pagination(captionText)} size="sm" page={currentPage} pageCount={pageCount} onPageChange={goToPage} />
        )}
        <span className="uxms-visually-hidden" role="status" aria-live="polite" aria-atomic="true">
          {announcement}
        </span>
      </div>
    </div>
  );
}
