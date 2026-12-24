import type { HTMLAttributes, ReactNode } from "react";
import { definedProps, useComponentProps } from "../runtime.js";
import { cx, mergeStyle, type LayoutElement } from "./internal.js";

export interface ContainerProps extends HTMLAttributes<HTMLElement> {
  /** Use "main", "header" or "footer" when the container is also a page landmark. */
  as?: LayoutElement;
  /** Maximum inline size (tokens max-width.sm|md|lg|xl), or "full" for no limit. */
  containerWidth?: "sm" | "md" | "lg" | "xl" | "full";
  /** Approved spacing choice id for the inline padding. */
  padding?: string;
  recipe?: string;
  children?: ReactNode;
}

/** Centred max-width wrapper with inline padding. */
export function Container({ as: Element = "div", containerWidth, padding, recipe, className, style, children, ...rest }: ContainerProps) {
  const { values, style: tokens } = useComponentProps("container", definedProps({ containerWidth, padding }), recipe);
  return (
    <Element {...rest} className={cx("uxms-container", className)} style={mergeStyle(tokens, style)} data-width={values["containerWidth"] as string}>
      {children}
    </Element>
  );
}
