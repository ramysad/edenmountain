import type { HTMLAttributes, ReactNode } from "react";
import { definedProps, useComponentProps } from "../runtime.js";
import { cx, mergeStyle } from "./internal.js";

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  /** Status text; with a count it names what is counted (read as e.g. "120 unread messages"). */
  label?: string;
  tone?: string;
  badgeVariant?: "solid" | "subtle" | "outline";
  /** Edge emphasis from the Intent's border ladder; unset follows the style (None for Subtle, Default for Outline, Strong for Solid). */
  badgeBorder?: "none" | "subtle" | "default" | "strong";
  size?: "sm" | "md" | "lg";
  shape?: string;
  /** 0 shows the label; larger values show the number, capped at `max`. */
  count?: number;
  /** Highest number shown before switching to "max+" (default 99). */
  max?: number;
  recipe?: string;
  children?: ReactNode;
}

/** Non-interactive status label or count. */
export function Badge({ label, tone, badgeVariant, badgeBorder, size, shape, count, max = 99, recipe, className, style, children, ...rest }: BadgeProps) {
  const { values, style: tokens } = useComponentProps("badge", definedProps({ label, tone, badgeVariant, badgeBorder, size, shape, count, max }), recipe);
  const n = Math.max(0, Math.floor(Number(values["count"]) || 0));
  const cap = Math.max(1, Math.floor(Number(values["max"]) || max));
  const text = children ?? (values["label"] as string);
  return (
    <span
      {...rest}
      className={cx("uxms-badge", className)}
      style={mergeStyle(tokens, style)}
      data-variant={values["badgeVariant"] as string}
      data-border={values["badgeBorder"] !== "inherit" ? (values["badgeBorder"] as string | undefined) : undefined}
      data-size={values["size"] as string}
      data-count={n > 0 || undefined}
    >
      {n > 0 ? (
        <>
          <span aria-hidden="true">{n > cap ? `${cap}+` : n}</span>
          <span className="uxms-visually-hidden">
            {n}
            {text ? <> {text}</> : null}
          </span>
        </>
      ) : (
        text
      )}
    </span>
  );
}
