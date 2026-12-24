import type { HTMLAttributes } from "react";
import { definedProps, useComponentProps } from "../runtime.js";
import { cx, mergeStyle } from "./internal.js";

export interface SpacerProps extends Omit<HTMLAttributes<HTMLDivElement>, "children"> {
  /** Approved spacing choice id, e.g. "spacing.lg". */
  space?: string;
  /** "vertical" adds block space (between stacked content); "horizontal" adds inline space (inside a row). */
  axis?: "vertical" | "horizontal";
  recipe?: string;
}

/** Fixed empty space from the spacing scale; hidden from assistive technology. */
export function Spacer({ space, axis, recipe, className, style, ...rest }: SpacerProps) {
  const { values, style: tokens } = useComponentProps("spacer", definedProps({ space, axis }), recipe);
  return <div {...rest} aria-hidden="true" className={cx("uxms-spacer", className)} style={mergeStyle(tokens, style)} data-axis={values["axis"] as string} />;
}
