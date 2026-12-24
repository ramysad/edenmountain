import type { HTMLAttributes, ReactNode } from "react";
import { definedProps, useComponentProps } from "../runtime.js";
import { cx, mergeStyle } from "./internal.js";

export interface ListProps extends HTMLAttributes<HTMLUListElement | HTMLOListElement> {
  /** Numbered <ol> when the order matters; <ul> otherwise. */
  ordered?: boolean;
  /** Rule between items. */
  divided?: boolean;
  /** Approved spacing choice id between items. */
  gap?: string;
  /** Number of the first item of an ordered list. */
  start?: number;
  recipe?: string;
  /** ListItem elements. */
  children?: ReactNode;
}

/** Semantic list; role="list" keeps list semantics in browsers that drop them for unstyled lists. */
export function List({ ordered, divided, gap, start, recipe, className, style, role = "list", children, ...rest }: ListProps) {
  const { values, style: tokens } = useComponentProps("list", definedProps({ ordered, divided, gap }), recipe);
  const isOrdered = values["ordered"] === true;
  const shared = {
    ...rest,
    role,
    className: cx("uxms-list", className),
    style: mergeStyle(tokens, style),
    "data-divided": values["divided"] === true || undefined,
    "data-ordered": isOrdered || undefined,
  };
  return isOrdered ? <ol {...shared} start={start}>{children}</ol> : <ul {...shared}>{children}</ul>;
}
