import type { CSSProperties, HTMLAttributes, ReactNode } from "react";
import type { IconPack, IconWeight } from "@uxms/icon-engine";
import { Icon } from "../Icon.js";
import type { FieldStatus } from "../Checkbox.js";
import { definedProps, useComponentProps } from "../runtime.js";
import { classNames } from "./field.js";

export interface ValidationMessageProps extends HTMLAttributes<HTMLParagraphElement> {
  /** "default" renders nothing. */
  status?: FieldStatus;
  /** Message text (children take precedence). */
  message?: string;
  size?: "sm" | "md" | "lg";
  iconPack?: IconPack;
  iconWeight?: IconWeight;
  /** Lead the message with its status icon (default true). */
  icon?: boolean;
  /** Stretch to the container width. */
  fullWidth?: boolean;
  recipe?: string;
  children?: ReactNode;
}

/**
 * Status icon + message. Errors use role="alert" (announced immediately), warnings and successes
 * role="status" (announced politely). Reference its `id` from the field's aria-describedby.
 */
export function ValidationMessage({ status, message, size, iconPack, iconWeight, icon = true, fullWidth, recipe, className, style, children, ...rest }: ValidationMessageProps) {
  const { values, style: tokens } = useComponentProps("validation-message", definedProps({ status, message, size, iconPack, iconWeight, fullWidth }), recipe);
  const effectiveStatus = values["status"] as FieldStatus;
  const content = children ?? (values["message"] as string);
  if (effectiveStatus === "default" || !content) return null;
  return (
    <p
      {...rest}
      className={classNames("uxms-validation-message", className)}
      style={{ ...(tokens as CSSProperties), ...style }}
      role={effectiveStatus === "error" ? "alert" : "status"}
      data-status={effectiveStatus}
      data-size={values["size"] as string}
      data-full-width={values["fullWidth"] === true || undefined}
    >
      {icon && <Icon name={`status.${effectiveStatus}`} pack={values["iconPack"] as IconPack} weight={values["iconWeight"] as IconWeight} className="uxms-validation-message__icon" />}
      <span className="uxms-validation-message__text">{content}</span>
    </p>
  );
}
