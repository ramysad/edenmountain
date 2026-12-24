import type { HTMLAttributes } from "react";
import { definedProps, useComponentProps } from "../runtime.js";
import { cx, mergeStyle } from "./internal.js";

export interface SkeletonProps extends Omit<HTMLAttributes<HTMLDivElement>, "children"> {
  skeletonShape?: "text" | "rect" | "circle";
  /** Number of text lines (1–6). */
  lines?: number;
  recipe?: string;
}

/**
 * Loading placeholder, hidden from assistive technology. Mark the loading region aria-busy="true"
 * and announce the loading state in a role="status" element instead.
 */
export function Skeleton({ skeletonShape, lines, recipe, className, style, ...rest }: SkeletonProps) {
  const { values, style: tokens } = useComponentProps("skeleton", definedProps({ skeletonShape, lines }), recipe);
  const shape = values["skeletonShape"] as "text" | "rect" | "circle";
  const count = Math.min(6, Math.max(1, Math.round(Number(values["lines"]) || 1)));
  return (
    <div {...rest} aria-hidden="true" className={cx("uxms-skeleton", className)} style={mergeStyle(tokens, style)} data-shape={shape}>
      {shape === "text" ? Array.from({ length: count }, (_, index) => <span key={index} className="uxms-skeleton__line" />) : <span className="uxms-skeleton__block" />}
    </div>
  );
}
