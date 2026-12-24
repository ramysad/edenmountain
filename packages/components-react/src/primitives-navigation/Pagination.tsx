import { useEffect, useState, type HTMLAttributes, type MouseEvent, type ReactNode } from "react";
import { Icon } from "../Icon.js";
import { definedProps, useComponentProps } from "../runtime.js";
import { cx, mergeStyle } from "./internal.js";

export type PaginationRangeItem = number | "ellipsis-start" | "ellipsis-end";

function numberRange(from: number, to: number): number[] {
  return Array.from({ length: Math.max(0, to - from + 1) }, (_, i) => from + i);
}

/**
 * Page numbers to show: the first and last page, `siblingCount` pages on each side of the current page,
 * and ellipses for the gaps. The number of slots stays constant while paging (no layout jumps).
 */
export function getPaginationRange(page: number, pageCount: number, siblingCount = 1): PaginationRangeItem[] {
  const count = Math.max(1, Math.floor(pageCount));
  const current = Math.min(Math.max(1, Math.floor(page)), count);
  const siblings = Math.max(0, Math.floor(siblingCount));
  const slots = siblings * 2 + 5;
  if (count <= slots) return numberRange(1, count);
  const left = Math.max(current - siblings, 1);
  const right = Math.min(current + siblings, count);
  const showStart = left > 3;
  const showEnd = right < count - 2;
  const edgeRun = 3 + 2 * siblings;
  if (!showStart && showEnd) return [...numberRange(1, edgeRun), "ellipsis-end", count];
  if (showStart && !showEnd) return [1, "ellipsis-start", ...numberRange(count - edgeRun + 1, count)];
  return [1, "ellipsis-start", ...numberRange(left, right), "ellipsis-end", count];
}

export interface PaginationLabels {
  previous: string;
  previousPage: string;
  next: string;
  nextPage: string;
  firstPage: string;
  lastPage: string;
  page: (page: number) => string;
  summary: (page: number, pageCount: number) => string;
}

const DEFAULT_LABELS: PaginationLabels = {
  previous: "Previous",
  previousPage: "Previous page",
  next: "Next",
  nextPage: "Next page",
  firstPage: "First page",
  lastPage: "Last page",
  page: (page) => `Page ${page}`,
  summary: (page, count) => `Page ${page} of ${count}`,
};

export interface PaginationProps extends Omit<HTMLAttributes<HTMLElement>, "onChange"> {
  /** Accessible name of the navigation landmark. */
  label?: string;
  size?: "sm" | "md" | "lg";
  /** Stretch to the container width. */
  fullWidth?: boolean;
  tone?: string;
  shape?: string;
  /** Pages shown on each side of the current page (0–3). */
  siblingCount?: number;
  /** Add "First page" and "Last page" buttons. */
  showEdges?: boolean;
  /** Controlled current page, 1-based (use with onPageChange). */
  page?: number;
  defaultPage?: number;
  onPageChange?: (page: number) => void;
  pageCount?: number;
  /** Render links instead of buttons (server-rendered lists). */
  getHref?: (page: number) => string;
  labels?: Partial<PaginationLabels>;
  recipe?: string;
}

/** Pagination landmark; below 24rem of available width it shows "Page 3 of 10" with previous/next only. */
export function Pagination({
  label,
  size,
  fullWidth,
  tone,
  shape,
  siblingCount,
  showEdges,
  page,
  defaultPage = 1,
  onPageChange,
  pageCount = 10,
  getHref,
  labels: labelOverrides,
  recipe,
  className,
  style,
  ...rest
}: PaginationProps) {
  const { values, style: tokens } = useComponentProps("pagination", definedProps({ label, size, tone, shape, siblingCount, showEdges, fullWidth }), recipe);
  const labels = { ...DEFAULT_LABELS, ...labelOverrides };
  const count = Math.max(1, Math.floor(pageCount));
  const [internal, setInternal] = useState(defaultPage);
  useEffect(() => setInternal(defaultPage), [defaultPage]);
  const current = Math.min(Math.max(1, page ?? internal), count);
  const range = getPaginationRange(current, count, Number(values["siblingCount"] ?? 1));
  const edges = values["showEdges"] === true;

  const go = (target: number) => {
    const next = Math.min(Math.max(1, target), count);
    if (next === current) return;
    if (page === undefined) setInternal(next);
    onPageChange?.(next);
  };

  const control = (target: number, options: { name: string; content: ReactNode; className: string; current?: boolean; disabled?: boolean }) => {
    const common = {
      className: cx("uxms-pagination__control", options.className),
      "aria-label": options.name,
      "aria-current": options.current ? ("page" as const) : undefined,
      "aria-disabled": options.disabled || undefined,
      "data-current": options.current || undefined,
    };
    const onClick = (event: MouseEvent) => {
      // Disabled ends stay focusable (aria-disabled) so focus is not lost on the first or last page.
      if (options.disabled) {
        event.preventDefault();
        return;
      }
      if (getHref && (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0)) return;
      if (!getHref) event.preventDefault();
      go(target);
    };
    if (getHref) {
      return options.disabled ? (
        <a {...common} role="link">
          {options.content}
        </a>
      ) : (
        <a {...common} href={getHref(target)} onClick={onClick}>
          {options.content}
        </a>
      );
    }
    return (
      <button {...common} type="button" onClick={onClick}>
        {options.content}
      </button>
    );
  };

  return (
    <nav
      {...rest}
      aria-label={(values["label"] as string) || undefined}
      className={cx("uxms-pagination", className)}
      style={mergeStyle(tokens, style)}
      data-size={values["size"] as string}
      data-full-width={values["fullWidth"] === true || undefined}
    >
      <ul className="uxms-pagination__list">
        {edges && (
          <li className="uxms-pagination__edge">
            {control(1, { name: labels.firstPage, className: "uxms-pagination__icon-only", disabled: current === 1, content: <Icon name="nav.first" size="1.125em" /> })}
          </li>
        )}
        <li className="uxms-pagination__step">
          {control(current - 1, {
            name: labels.previousPage,
            className: "uxms-pagination__previous",
            disabled: current === 1,
            content: (
              <>
                <Icon name="nav.chevron-back" size="1.125em" />
                <span className="uxms-pagination__step-text">{labels.previous}</span>
              </>
            ),
          })}
        </li>
        {range.map((entry) =>
          typeof entry === "number" ? (
            <li key={entry} className="uxms-pagination__page">
              {control(entry, { name: labels.page(entry), className: "uxms-pagination__number", current: entry === current, content: entry })}
            </li>
          ) : (
            <li key={entry} className="uxms-pagination__ellipsis" aria-hidden="true">
              …
            </li>
          ),
        )}
        <li className="uxms-pagination__summary">{labels.summary(current, count)}</li>
        <li className="uxms-pagination__step">
          {control(current + 1, {
            name: labels.nextPage,
            className: "uxms-pagination__next",
            disabled: current === count,
            content: (
              <>
                <span className="uxms-pagination__step-text">{labels.next}</span>
                <Icon name="nav.chevron-forward" size="1.125em" />
              </>
            ),
          })}
        </li>
        {edges && (
          <li className="uxms-pagination__edge">
            {control(count, { name: labels.lastPage, className: "uxms-pagination__icon-only", disabled: current === count, content: <Icon name="nav.last" size="1.125em" /> })}
          </li>
        )}
      </ul>
    </nav>
  );
}
