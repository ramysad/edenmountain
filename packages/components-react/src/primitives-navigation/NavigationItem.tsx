import type { AnchorHTMLAttributes, ButtonHTMLAttributes, CSSProperties, MouseEvent, ReactNode } from "react";
import type { IconPack, IconWeight } from "@uxms/icon-engine";
import { Icon } from "../Icon.js";
import { Badge } from "../primitives-display/Badge.js";
import { definedProps, useComponentProps } from "../runtime.js";
import { cx, mergeStyle } from "./internal.js";

export interface NavigationItemProps extends Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "children"> {
  /** Destination name (the accessible name, also when collapsed). */
  label?: string;
  iconStart?: string;
  iconPack?: IconPack;
  iconWeight?: IconWeight;
  tone?: string;
  shape?: string;
  /** Current page: exposed as aria-current="page". */
  selected?: boolean;
  disabled?: boolean;
  /** Count shown as a badge (0 hides it); read as e.g. "Inbox 12 unread". */
  count?: number;
  /** Word read after the count. */
  countLabel?: string;
  /** Icon-only row; the label remains as visually hidden text and a title. */
  collapsed?: boolean;
  /** Nesting level for indented sub-items (0 = top level). */
  depth?: number;
  /** Without an href the row renders as a button (e.g. to open a section). */
  href?: string;
  /** Extra content at the end of the row, e.g. a status dot. */
  children?: ReactNode;
  recipe?: string;
}

/** Side-navigation row: a link (or button) with icon, label and count; the selected row has aria-current="page". */
export function NavigationItem({
  label,
  iconStart,
  iconPack,
  iconWeight,
  tone,
  shape,
  selected,
  disabled,
  count,
  countLabel = "new",
  collapsed,
  depth = 0,
  href,
  children,
  recipe,
  className,
  style,
  onClick,
  title,
  ...rest
}: NavigationItemProps) {
  const { values, style: tokens } = useComponentProps(
    "navigation-item",
    definedProps({ label, iconStart, iconPack, iconWeight, tone, shape, selected, disabled, count, collapsed }),
    recipe,
  );
  const text = values["label"] as string;
  const icon = values["iconStart"] as string;
  const isSelected = values["selected"] === true;
  const isDisabled = values["disabled"] === true;
  const isCollapsed = values["collapsed"] === true;
  const n = Math.max(0, Math.floor(Number(values["count"]) || 0));
  const level = Math.max(0, Math.floor(depth));

  const shared = {
    className: cx("uxms-navigation-item", className),
    style: mergeStyle(tokens, style, { "--_depth": level }) as CSSProperties,
    "data-selected": isSelected || undefined,
    "data-disabled": isDisabled || undefined,
    "data-collapsed": isCollapsed || undefined,
    "data-depth": level || undefined,
    "aria-current": isSelected ? ("page" as const) : undefined,
    title: title ?? (isCollapsed ? text : undefined),
  };

  const content = (
    <>
      {icon && icon !== "none" && (
        <Icon name={icon} pack={values["iconPack"] as IconPack} weight={values["iconWeight"] as IconWeight} className="uxms-navigation-item__icon" size="1.25em" />
      )}
      <span className={isCollapsed ? "uxms-visually-hidden" : "uxms-navigation-item__label"}>{text}</span>
      {n > 0 && <Badge className="uxms-navigation-item__count" count={n} label={countLabel} size="sm" badgeVariant={isSelected ? "solid" : "subtle"} tone="tone.accent" />}
      {children && !isCollapsed && <span className="uxms-navigation-item__end">{children}</span>}
    </>
  );

  const handleClick = (event: MouseEvent<HTMLAnchorElement>) => {
    if (isDisabled) {
      event.preventDefault();
      return;
    }
    onClick?.(event);
  };

  if (href === undefined) {
    return (
      <button
        {...(rest as ButtonHTMLAttributes<HTMLButtonElement>)}
        {...shared}
        type="button"
        disabled={isDisabled}
        onClick={onClick as unknown as ButtonHTMLAttributes<HTMLButtonElement>["onClick"]}
      >
        {content}
      </button>
    );
  }
  if (isDisabled) {
    // A link without href is not focusable; role="link" keeps it announced as an unavailable link.
    return (
      <a {...rest} {...shared} role="link" aria-disabled="true">
        {content}
      </a>
    );
  }
  return (
    <a {...rest} {...shared} href={href} onClick={handleClick}>
      {content}
    </a>
  );
}
