import type { HTMLAttributes, ReactNode } from "react";
import { definedProps, useComponentProps } from "../runtime.js";
import { cx, mergeStyle } from "./internal.js";

export interface VisuallyHiddenProps extends HTMLAttributes<HTMLElement> {
  /** Inline "span" (default) or block "div". */
  as?: "span" | "div";
  /** Reveal the content while it, or a link inside it, has focus — the skip-link pattern. */
  focusable?: boolean;
  recipe?: string;
  children?: ReactNode;
}

/** Hides content visually while keeping it available to screen readers. */
export function VisuallyHidden({ as: Element = "span", focusable, recipe, className, style, children, ...rest }: VisuallyHiddenProps) {
  const { values, style: tokens } = useComponentProps("visually-hidden", definedProps({ focusable }), recipe);
  return (
    <Element {...rest} className={cx("uxms-visually-hidden", className)} style={mergeStyle(tokens, style)} data-focusable={values["focusable"] === true || undefined}>
      {children}
    </Element>
  );
}
