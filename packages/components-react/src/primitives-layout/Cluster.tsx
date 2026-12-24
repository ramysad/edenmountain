import type { HTMLAttributes, ReactNode } from "react";
import { definedProps, useComponentProps } from "../runtime.js";
import { cx, listRole, mergeStyle, type LayoutAlign, type LayoutElement, type LayoutJustify } from "./internal.js";

export interface ClusterProps extends HTMLAttributes<HTMLElement> {
  /** Render as ul (with li children) when the items form a list, e.g. tags. */
  as?: LayoutElement;
  gap?: string;
  justify?: LayoutJustify;
  align?: LayoutAlign;
  recipe?: string;
  children?: ReactNode;
}

/** Always-wrapping group (tags, badges, toolbars) with equal row and column gaps. */
export function Cluster({ as: Element = "div", gap, justify, align, recipe, className, style, role, children, ...rest }: ClusterProps) {
  const { values, style: tokens } = useComponentProps("cluster", definedProps({ gap, justify, align }), recipe);
  return (
    <Element
      {...rest}
      role={listRole(Element, role)}
      className={cx("uxms-cluster", className)}
      style={mergeStyle(tokens, style)}
      data-justify={values["justify"] as string}
      data-align={values["align"] as string}
    >
      {children}
    </Element>
  );
}
