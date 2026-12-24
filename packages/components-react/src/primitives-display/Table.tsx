import { useId, type HTMLAttributes, type ReactNode } from "react";
import { definedProps, useComponentProps } from "../runtime.js";
import { cx, mergeStyle } from "./internal.js";

export interface SimpleTableColumn {
  key: string;
  label: ReactNode;
  /** "end" for numbers so digits line up. */
  align?: "start" | "end";
  /** Cells in this column are row headers (scope="row"), usually the identifying column. */
  rowHeader?: boolean;
}

export type SimpleTableRow = Record<string, ReactNode>;

export interface SimpleTableProps extends HTMLAttributes<HTMLDivElement> {
  /** Caption: the table's and the scroll region's accessible name. */
  caption?: string;
  /** Schema name for the caption. */
  label?: string;
  columns?: SimpleTableColumn[];
  rows?: SimpleTableRow[];
  rowKey?: (row: SimpleTableRow, index: number) => string;
  striped?: boolean;
  dense?: boolean;
  stickyHeader?: boolean;
  /** Stretch to the container width. */
  fullWidth?: boolean;
  /** Keep the caption for assistive technology only (when a visible heading already names the table). */
  captionHidden?: boolean;
  shape?: string;
  emptyMessage?: string;
  recipe?: string;
}

/** Static, captioned table inside a focusable scroll region named by the caption. */
export function Table({ caption, label, columns = [], rows = [], rowKey, striped, dense, stickyHeader, captionHidden, shape, fullWidth, emptyMessage = "No rows to show.", recipe, className, style, ...rest }: SimpleTableProps) {
  const { values, style: tokens } = useComponentProps("simple-table", definedProps({ label: caption ?? label, striped, dense, stickyHeader, captionHidden, shape, fullWidth }), recipe);
  const captionId = `uxms-simple-table${useId()}`;
  const hidden = values["captionHidden"] === true;
  return (
    <div
      {...rest}
      className={cx("uxms-simple-table", className)}
      style={mergeStyle(tokens, style)}
      role="region"
      aria-labelledby={captionId}
      tabIndex={0}
      data-striped={values["striped"] === true || undefined}
      data-dense={values["dense"] === true || undefined}
      data-sticky={values["stickyHeader"] === true || undefined}
      data-full-width={values["fullWidth"] === true || undefined}
    >
      <table className="uxms-simple-table__table">
        <caption id={captionId} className={hidden ? "uxms-visually-hidden" : "uxms-simple-table__caption"}>{values["label"] as string}</caption>
        {columns.length > 0 && (
          <thead>
            <tr>
              {columns.map((column) => (
                <th key={column.key} scope="col" data-align={column.align}>{column.label}</th>
              ))}
            </tr>
          </thead>
        )}
        {columns.length > 0 && (
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={columns.length} className="uxms-simple-table__empty">{emptyMessage}</td>
              </tr>
            ) : (
              rows.map((row, index) => (
                <tr key={rowKey?.(row, index) ?? index}>
                  {columns.map((column) =>
                    column.rowHeader ? (
                      <th key={column.key} scope="row" data-align={column.align}>{row[column.key]}</th>
                    ) : (
                      <td key={column.key} data-align={column.align}>{row[column.key]}</td>
                    ),
                  )}
                </tr>
              ))
            )}
          </tbody>
        )}
      </table>
    </div>
  );
}
