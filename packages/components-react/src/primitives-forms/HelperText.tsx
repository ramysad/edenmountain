import type { CSSProperties, HTMLAttributes, ReactNode } from "react";
import type { IconPack, IconWeight } from "@uxms/icon-engine";
import { Icon } from "../Icon.js";
import { definedProps, useComponentProps } from "../runtime.js";
import { classNames } from "./field.js";

export interface HelperTextProps extends HTMLAttributes<HTMLParagraphElement> {
  /** Hint text (children take precedence). */
  description?: string;
  /** Small or medium; large renders as medium. */
  size?: "sm" | "md" | "lg";
  iconStart?: string;
  iconPack?: IconPack;
  iconWeight?: IconWeight;
  /** Stretch to the container width. */
  fullWidth?: boolean;
  recipe?: string;
  children?: ReactNode;
}

/** Muted hint. Give it an `id` and list that id in the field's aria-describedby. */
export function HelperText({ description, size, iconStart, iconPack, iconWeight, fullWidth, recipe, className, style, children, ...rest }: HelperTextProps) {
  const { values, style: tokens } = useComponentProps("helper-text", definedProps({ description, size, iconStart, iconPack, iconWeight, fullWidth }), recipe);
  const icon = values["iconStart"] as string;
  return (
    <p {...rest} className={classNames("uxms-helper-text", className)} style={{ ...(tokens as CSSProperties), ...style }} data-size={values["size"] as string} data-full-width={values["fullWidth"] === true || undefined}>
      {icon !== "none" && <Icon name={icon} pack={values["iconPack"] as IconPack} weight={values["iconWeight"] as IconWeight} className="uxms-helper-text__icon" />}
      <span className="uxms-helper-text__text">{children ?? (values["description"] as string)}</span>
    </p>
  );
}
