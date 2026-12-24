import type { HTMLAttributes, ReactNode } from "react";
import { definedProps, useComponentProps } from "../runtime.js";
import { cx, listRole, mergeStyle, type LayoutElement } from "./internal.js";

export interface GridProps extends HTMLAttributes<HTMLElement> {
  as?: LayoutElement;
  /** Narrowest an item gets before wrapping (tokens min-item-width.sm|md|lg). */
  minItemWidth?: "sm" | "md" | "lg";
  /** Fixed column count from the md breakpoint up; 0 (default) auto-fits. */
  columns?: number;
  gap?: string;
  recipe?: string;
  children?: ReactNode;
}

/** Responsive grid: auto-fit columns with a token minimum width, never wider than the container. */
export function Grid({ as: Element = "div", minItemWidth, columns, gap, recipe, className, style, role, children, ...rest }: GridProps) {
  const { values, style: tokens } = useComponentProps("grid", definedProps({ minItemWidth, columns, gap }), recipe);
  const count = Math.max(0, Math.min(12, Math.round(Number(values["columns"]) || 0)));
  return (
    <Element
      {...rest}
      role={listRole(Element, role)}
      className={cx("uxms-grid", className)}
      style={mergeStyle(tokens, style, count ? { "--_columns": count } : undefined)}
      data-min-item-width={values["minItemWidth"] as string}
      data-columns={count || undefined}
    >
      {children}
    </Element>
  );
}
