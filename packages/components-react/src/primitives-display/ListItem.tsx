import type { LiHTMLAttributes, ReactNode } from "react";
import type { IconPack, IconWeight } from "@uxms/icon-engine";
import { Icon } from "../Icon.js";
import { Link } from "./Link.js";
import { definedProps, useComponentProps } from "../runtime.js";
import { cx, mergeStyle } from "./internal.js";

export interface ListItemProps extends LiHTMLAttributes<HTMLLIElement> {
  /** Primary text. */
  label?: string;
  /** Secondary text under the label. */
  description?: string;
  /** Trailing meta (text or a non-interactive node such as a Badge). */
  meta?: ReactNode;
  /** Leading node such as an Avatar; takes precedence over `iconStart`. */
  leading?: ReactNode;
  iconStart?: string;
  iconPack?: IconPack;
  iconWeight?: IconWeight;
  /** Makes the whole row one link (via the label anchor). Do not put other interactive elements in the row. */
  href?: string;
  selected?: boolean;
  /** Announced after the label of a selected, unlinked row. */
  selectedLabel?: string;
  /** Unavailable row: the link is removed, text is muted and `disabledLabel` is announced. */
  disabled?: boolean;
  disabledLabel?: string;
  recipe?: string;
  /** Extra content under the description. */
  children?: ReactNode;
}

/** List row with leading media, two lines of text and trailing meta. */
export function ListItem({ label, description, meta, leading, iconStart, iconPack, iconWeight, href, selected, selectedLabel = "selected", disabled, disabledLabel = "unavailable", recipe, className, style, children, ...rest }: ListItemProps) {
  const { values, style: tokens } = useComponentProps("list-item", definedProps({ label, description, iconStart, iconPack, iconWeight, selected, disabled }), recipe);
  const isDisabled = values["disabled"] === true;
  const isSelected = values["selected"] === true;
  const linked = Boolean(href) && !isDisabled;
  const icon = values["iconStart"] as string;
  const text = values["label"] as string;
  const helper = values["description"] as string;
  return (
    <li
      {...rest}
      className={cx("uxms-list-item", className)}
      style={mergeStyle(tokens, style)}
      data-linked={linked || undefined}
      data-selected={isSelected || undefined}
      data-disabled={isDisabled || undefined}
    >
      <div className="uxms-list-item__row">
        {leading ? (
          <span className="uxms-list-item__leading">{leading}</span>
        ) : icon && icon !== "none" ? (
          <span className="uxms-list-item__leading uxms-list-item__icon">
            <Icon name={icon} pack={values["iconPack"] as IconPack} weight={values["iconWeight"] as IconWeight} />
          </span>
        ) : null}
        <span className="uxms-list-item__content">
          <span className="uxms-list-item__label">
            {linked ? (
              <Link
                className="uxms-list-item__link"
                href={href}
                label={text}
                underline="hover"
                aria-current={isSelected ? "true" : undefined}
              />
            ) : (
              text
            )}
            {isSelected && !linked && <span className="uxms-visually-hidden">, {selectedLabel}</span>}
            {isDisabled && <span className="uxms-visually-hidden">, {disabledLabel}</span>}
          </span>
          {helper && <span className="uxms-list-item__description">{helper}</span>}
          {children}
        </span>
        {meta !== undefined && meta !== null && meta !== "" && <span className="uxms-list-item__meta">{meta}</span>}
      </div>
    </li>
  );
}
