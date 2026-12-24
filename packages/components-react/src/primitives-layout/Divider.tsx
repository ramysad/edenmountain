import { useId, type HTMLAttributes } from "react";
import { definedProps, useComponentProps } from "../runtime.js";
import { cx, mergeStyle } from "./internal.js";

export interface DividerProps extends Omit<HTMLAttributes<HTMLElement>, "children"> {
  /** "horizontal" renders a native <hr>; "vertical" a separator with aria-orientation="vertical". */
  axis?: "horizontal" | "vertical";
  /** Optional text centred in the line (e.g. "or"); it becomes the separator's accessible name. */
  label?: string;
  recipe?: string;
}

/** Thematic break between groups of content. */
export function Divider({ axis, label, recipe, className, style, ...rest }: DividerProps) {
  const { values, style: tokens } = useComponentProps("divider", definedProps({ axis, label }), recipe);
  const labelId = `uxms-divider${useId()}`;
  const vertical = values["axis"] === "vertical";
  const text = (values["label"] as string) ?? "";
  const shared = {
    ...rest,
    className: cx("uxms-divider", className),
    style: mergeStyle(tokens, style),
    "data-axis": vertical ? "vertical" : "horizontal",
  };
  if (!text) {
    return vertical ? <div {...shared} role="separator" aria-orientation="vertical" /> : <hr {...shared} />;
  }
  return (
    <div {...shared} role="separator" aria-orientation={vertical ? "vertical" : "horizontal"} aria-labelledby={labelId} data-labelled="">
      <span className="uxms-divider__label" id={labelId}>{text}</span>
    </div>
  );
}
