import type { HTMLAttributes, ReactNode } from "react";
import { Button } from "../Button.js";
import { definedProps, useComponentProps } from "../runtime.js";
import { cx, mergeStyle } from "./internal.js";

export interface ButtonGroupProps extends HTMLAttributes<HTMLDivElement> {
  /** Accessible name of the group (aria-label). */
  label?: string;
  axis?: "horizontal" | "vertical";
  /** Join the buttons with shared borders. */
  attached?: boolean;
  /** Spacing choice between separate (not attached) buttons, e.g. "spacing.sm". */
  gap?: string;
  recipe?: string;
  /** Buttons or IconButtons. */
  children?: ReactNode;
}

/**
 * role="group" with an accessible name around related Buttons/IconButtons. Attached groups share borders;
 * horizontal groups wrap onto new lines instead of overflowing narrow screens.
 */
export function ButtonGroup({ label, axis, attached, gap, recipe, className, style, children, ...rest }: ButtonGroupProps) {
  const { values, style: tokens } = useComponentProps("button-group", definedProps({ label, axis, attached, gap }), recipe);
  const content = children ?? (
    <>
      <Button appearance="outline" size="sm" iconStart="nav.chevron-back" label="Previous" />
      <Button appearance="outline" size="sm" label="Today" />
      <Button appearance="outline" size="sm" iconEnd="nav.chevron-forward" label="Next" />
    </>
  );
  return (
    <div
      role="group"
      aria-label={rest["aria-labelledby"] ? undefined : (values["label"] as string) || undefined}
      {...rest}
      className={cx("uxms-button-group", className)}
      style={mergeStyle(tokens, style)}
      data-axis={values["axis"] as string}
      data-attached={values["attached"] === true || undefined}
    >
      {content}
    </div>
  );
}
