import type { HTMLAttributes, ReactNode } from "react";
import { definedProps, useComponentProps } from "../runtime.js";
import { cx, mergeStyle } from "./internal.js";

export interface DescriptionListItem {
  term: ReactNode;
  /** One or more descriptions of the term. */
  details: ReactNode | ReactNode[];
  /** Stable key (defaults to the index). */
  id?: string;
}

export interface DescriptionListProps extends HTMLAttributes<HTMLDListElement> {
  items?: DescriptionListItem[];
  /** Maximum groups per row (1–3); fewer when the list is narrow. */
  dlColumns?: number;
  kvLayout?: "inline" | "stacked";
  recipe?: string;
  /** Extra pre-built <div><dt/><dd/></div> groups. */
  children?: ReactNode;
}

/** Native <dl> of term/details groups; renders nothing when there is nothing to describe. */
export function DescriptionList({ items, dlColumns, kvLayout, recipe, className, style, children, ...rest }: DescriptionListProps) {
  const { values, style: tokens } = useComponentProps("description-list", definedProps({ dlColumns, kvLayout }), recipe);
  const list = Array.isArray(items) ? items : [];
  if (!list.length && !children) return null;
  const columns = Math.min(3, Math.max(1, Math.round(Number(values["dlColumns"]) || 1)));
  return (
    <dl
      {...rest}
      className={cx("uxms-description-list", className)}
      style={mergeStyle(tokens, style, { "--_columns": columns })}
      data-layout={values["kvLayout"] as string}
      data-columns={columns}
    >
      {list.map((item, index) => (
        <div key={item.id ?? index} className="uxms-description-list__item">
          <dt className="uxms-description-list__term">{item.term}</dt>
          {(Array.isArray(item.details) ? item.details : [item.details]).map((detail, detailIndex) => (
            <dd key={detailIndex} className="uxms-description-list__details">{detail}</dd>
          ))}
        </div>
      ))}
      {children}
    </dl>
  );
}
