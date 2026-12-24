import type { HTMLAttributes, ReactNode } from "react";
import { definedProps, useComponentProps } from "../runtime.js";
import { cx, mergeStyle } from "./internal.js";

export interface SpinnerProps extends HTMLAttributes<HTMLSpanElement> {
  /** Visually hidden status text (default "Loading"). */
  label?: string;
  size?: "sm" | "md" | "lg";
  tone?: string;
  recipe?: string;
  children?: ReactNode;
}

/** Busy indicator announced through role="status"; the ring stops rotating under reduced motion. */
export function Spinner({ label, size, tone, recipe, className, style, children, ...rest }: SpinnerProps) {
  const { values, style: tokens } = useComponentProps("spinner", definedProps({ label, size, tone }), recipe);
  return (
    <span {...rest} role="status" className={cx("uxms-spinner", className)} style={mergeStyle(tokens, style)} data-size={values["size"] as string}>
      <span className="uxms-spinner__ring" aria-hidden="true" />
      <span className="uxms-visually-hidden">{children ?? (values["label"] as string)}</span>
    </span>
  );
}
