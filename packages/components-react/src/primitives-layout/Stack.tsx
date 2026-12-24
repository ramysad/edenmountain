import type { HTMLAttributes, ReactNode } from "react";
import { definedProps, useComponentProps } from "../runtime.js";
import { cx, listRole, mergeStyle, type LayoutAlign, type LayoutElement } from "./internal.js";

export interface StackProps extends HTMLAttributes<HTMLElement> {
  /** Element to render; use ul/ol for lists (list semantics are kept) or a landmark element where appropriate. */
  as?: LayoutElement;
  /** Approved spacing choice id, e.g. "spacing.sm". */
  gap?: string;
  /** Cross-axis (inline) alignment of the items. */
  align?: LayoutAlign;
  recipe?: string;
  children?: ReactNode;
}

/** Vertical flex layout; the gap comes from the spacing scale. */
export function Stack({ as: Element = "div", gap, align, recipe, className, style, role, children, ...rest }: StackProps) {
  const { values, style: tokens } = useComponentProps("stack", definedProps({ gap, align }), recipe);
  return (
    <Element {...rest} role={listRole(Element, role)} className={cx("uxms-stack", className)} style={mergeStyle(tokens, style)} data-align={values["align"] as string}>
      {children}
    </Element>
  );
}
