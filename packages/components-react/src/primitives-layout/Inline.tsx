import type { HTMLAttributes, ReactNode } from "react";
import { definedProps, useComponentProps } from "../runtime.js";
import { cx, listRole, mergeStyle, type LayoutAlign, type LayoutElement, type LayoutJustify } from "./internal.js";

export interface InlineProps extends HTMLAttributes<HTMLElement> {
  as?: LayoutElement;
  gap?: string;
  /** Block-axis alignment of the items. */
  align?: LayoutAlign;
  /** Inline-axis distribution; "start" follows the reading direction (right in RTL). */
  justify?: LayoutJustify;
  /** Wrap onto new lines instead of overflowing (default true). */
  wrap?: boolean;
  recipe?: string;
  children?: ReactNode;
}

/** Horizontal row in the inline direction, so it mirrors automatically in RTL. */
export function Inline({ as: Element = "div", gap, align, justify, wrap, recipe, className, style, role, children, ...rest }: InlineProps) {
  const { values, style: tokens } = useComponentProps("inline", definedProps({ gap, align, justify, wrap }), recipe);
  return (
    <Element
      {...rest}
      role={listRole(Element, role)}
      className={cx("uxms-inline", className)}
      style={mergeStyle(tokens, style)}
      data-align={values["align"] as string}
      data-justify={values["justify"] as string}
      data-wrap={values["wrap"] === true || undefined}
    >
      {children}
    </Element>
  );
}
