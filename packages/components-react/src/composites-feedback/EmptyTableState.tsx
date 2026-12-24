import type { CSSProperties, HTMLAttributes, ReactNode } from "react";
import type { IconPack, IconWeight } from "@uxms/icon-engine";
import { Button } from "../Button.js";
import { Icon } from "../Icon.js";
import { Skeleton } from "../primitives-display/Skeleton.js";
import { definedProps, useComponentProps } from "../runtime.js";
import { FeedbackActionButton, cx, mergeStyle, type FeedbackAction } from "./internal.js";

export type EmptyTableReason = "no-data" | "no-results" | "error" | "loading";

export interface EmptyTableStateProps extends Omit<HTMLAttributes<HTMLElement>, "title"> {
  emptyReason?: EmptyTableReason;
  /** Message; defaults to a sentence for the reason (pass translated text for other languages). */
  title?: string;
  description?: string;
  /** Announce the message when it appears: role="alert" for errors, role="status" otherwise (e.g. after filtering). */
  live?: boolean;
  iconPack?: IconPack;
  iconWeight?: IconWeight;
  /** Number of table columns. When set, renders table rows (<tr><td colSpan>) to place inside a <tbody>. */
  colSpan?: number;
  /** Skeleton rows shown while loading (default 3). Mark the table aria-busy="true" meanwhile. */
  skeletonRows?: number;
  /** "no-data": an action such as "Add record". */
  action?: FeedbackAction;
  /** "no-results": shows the "Clear filters" button. */
  onClearFilters?: () => void;
  clearFiltersLabel?: string;
  /** "error": shows the "Try again" button. */
  onRetry?: () => void;
  retryLabel?: string;
  /** Busy state of the retry button. */
  retrying?: boolean;
  recipe?: string;
  children?: ReactNode;
}

const DEFAULT_TITLES: Record<EmptyTableReason, string> = {
  "no-data": "No records yet",
  "no-results": "No results match your filters",
  error: "We couldn't load the data",
  loading: "Loading rows…",
};
const DEFAULT_DESCRIPTIONS: Record<EmptyTableReason, string> = {
  "no-data": "Records you add will appear here.",
  "no-results": "Try different keywords, or clear the filters to see everything.",
  error: "Check your connection and try again.",
  loading: "",
};
const ICONS: Record<Exclude<EmptyTableReason, "loading">, string> = { "no-data": "status.empty", "no-results": "action.search", error: "status.error" };

function asReason(value: unknown): EmptyTableReason {
  return value === "no-results" || value === "error" || value === "loading" ? value : "no-data";
}

/** Table-shaped empty, no-results, error and loading states. */
export function EmptyTableState({
  emptyReason,
  title,
  description,
  live,
  iconPack,
  iconWeight,
  colSpan,
  skeletonRows = 3,
  action,
  onClearFilters,
  clearFiltersLabel = "Clear filters",
  onRetry,
  retryLabel = "Try again",
  retrying,
  recipe,
  className,
  style,
  children,
  ...rest
}: EmptyTableStateProps) {
  const { values, style: tokens } = useComponentProps("empty-table-state", definedProps({ emptyReason, title, description, live, iconPack, iconWeight }), recipe);
  const reason = asReason(values["emptyReason"]);
  const pack = values["iconPack"] as IconPack;
  const weight = values["iconWeight"] as IconWeight;
  const heading = ((values["title"] as string) ?? "").trim() || DEFAULT_TITLES[reason];
  const text = description !== undefined || (values["description"] as string) ? ((values["description"] as string) ?? "").trim() : DEFAULT_DESCRIPTIONS[reason];
  const rowCount = Math.min(10, Math.max(1, Math.round(Number(skeletonRows) || 3)));
  const columns = colSpan === undefined ? 0 : Math.max(1, Math.round(Number(colSpan) || 1));
  const shared = {
    className: cx("uxms-empty-table-state", className),
    style: mergeStyle(tokens, style as CSSProperties | undefined),
    "data-reason": reason,
    "data-layout": columns ? "row" : "panel",
  };

  if (reason === "loading") {
    if (columns) {
      return (
        <>
          {Array.from({ length: rowCount }, (_, row) => (
            <tr key={row} {...(row === 0 ? rest : {})} {...shared} data-skeleton="">
              {Array.from({ length: columns }, (_, column) => (
                <td key={column} className="uxms-empty-table-state__skeleton-cell">
                  {row === 0 && column === 0 && <span className="uxms-visually-hidden">{heading}</span>}
                  <Skeleton skeletonShape="text" lines={1} />
                </td>
              ))}
            </tr>
          ))}
        </>
      );
    }
    return (
      <div {...rest} {...shared}>
        <span className="uxms-visually-hidden" role="status">
          {heading}
        </span>
        <div className="uxms-empty-table-state__skeleton-rows">
          {Array.from({ length: rowCount }, (_, row) => (
            <Skeleton key={row} className="uxms-empty-table-state__skeleton-row" skeletonShape="text" lines={1} />
          ))}
        </div>
      </div>
    );
  }

  const liveRole = values["live"] === true ? (reason === "error" ? "alert" : "status") : undefined;
  const actionNode =
    reason === "no-results" && onClearFilters ? (
      <Button appearance="outline" size="sm" iconStart="action.filter" iconPack={pack} iconWeight={weight} onClick={() => onClearFilters()} label={clearFiltersLabel} />
    ) : reason === "error" && onRetry ? (
      <Button appearance="solid" size="sm" iconStart="action.refresh" iconPack={pack} iconWeight={weight} loading={retrying} onClick={() => onRetry()} label={retryLabel} />
    ) : reason === "no-data" && action ? (
      <FeedbackActionButton action={action} appearance="solid" size="sm" pack={pack} weight={weight} />
    ) : null;
  const content = (
    <div className="uxms-empty-table-state__content">
      <Icon name={ICONS[reason]} pack={pack} weight={weight} size="1em" className="uxms-empty-table-state__icon" />
      <div className="uxms-empty-table-state__message" role={liveRole}>
        <p className="uxms-empty-table-state__title">{heading}</p>
        {text && <p className="uxms-empty-table-state__description">{text}</p>}
      </div>
      {children}
      {actionNode && <div className="uxms-empty-table-state__actions">{actionNode}</div>}
    </div>
  );
  if (columns) {
    return (
      <tr {...rest} {...shared}>
        <td colSpan={columns} className="uxms-empty-table-state__cell">
          {content}
        </td>
      </tr>
    );
  }
  return (
    <div {...rest} {...shared}>
      {content}
    </div>
  );
}
