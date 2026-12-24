import { useId, type HTMLAttributes, type ReactNode } from "react";
import type { IconPack, IconWeight } from "@uxms/icon-engine";
import { Button } from "../Button.js";
import { Icon } from "../Icon.js";
import { Link } from "../primitives-display/Link.js";
import { IconButton } from "../primitives-forms/IconButton.js";
import { definedProps, useComponentProps } from "../runtime.js";
import { STATUS_ICON, STATUS_TONE, STATUS_WORD, asStatus, cx, mergeStyle, useDismissal, type FeedbackAction } from "./internal.js";
import type { AlertStatus, AlertVariant } from "./Alert.js";

export interface BannerProps extends Omit<HTMLAttributes<HTMLDivElement>, "title"> {
  alertStatus?: AlertStatus;
  alertVariant?: AlertVariant;
  iconPack?: IconPack;
  iconWeight?: IconWeight;
  /** Announcement; also the accessible name of the banner region. */
  title?: string;
  description?: string;
  /** One follow-up: rendered as a Link with `href`, otherwise as a Button. */
  action?: FeedbackAction;
  /** Adds a "Dismiss" button. The banner hides itself and calls `onDismiss` — persisting the choice is up to the app. */
  dismissible?: boolean;
  /** Pin to the top of the scroll container. */
  sticky?: boolean;
  onDismiss?: () => void;
  /** Controlled visibility; omit to let the banner hide itself when dismissed. */
  open?: boolean;
  dismissLabel?: string;
  statusLabels?: Partial<Record<AlertStatus, string>>;
  recipe?: string;
  children?: ReactNode;
}

/** Full-width, page-level announcement in a region named by its title. Place it before the page header. */
export function Banner({
  alertStatus,
  alertVariant,
  iconPack,
  iconWeight,
  title,
  description,
  action,
  dismissible,
  sticky,
  onDismiss,
  open,
  dismissLabel = "Dismiss",
  statusLabels,
  recipe,
  className,
  style,
  children,
  ...rest
}: BannerProps) {
  const { values, style: tokens } = useComponentProps("banner", definedProps({ alertStatus, alertVariant, iconPack, iconWeight, title, description, dismissible, sticky }), recipe);
  const { isOpen, dismiss, rootRef } = useDismissal<HTMLDivElement>(open, onDismiss);
  const titleId = `uxms-banner${useId()}`;
  if (!isOpen) return null;
  const status = asStatus(values["alertStatus"]);
  const variant = values["alertVariant"] as AlertVariant;
  const pack = values["iconPack"] as IconPack;
  const weight = values["iconWeight"] as IconWeight;
  const heading = ((values["title"] as string) ?? "").trim();
  const text = ((values["description"] as string) ?? "").trim();
  const word = statusLabels?.[status] ?? STATUS_WORD[status];
  return (
    <div
      {...rest}
      ref={rootRef}
      role="region"
      aria-labelledby={heading ? titleId : undefined}
      aria-label={heading ? undefined : word}
      className={cx("uxms-banner", className)}
      style={mergeStyle(tokens, style)}
      data-status={status}
      data-variant={variant}
      data-sticky={values["sticky"] === true || undefined}
    >
      <div className="uxms-banner__inner">
        <span className="uxms-banner__icon">
          <Icon name={STATUS_ICON[status]} pack={pack} weight={weight} size="1em" />
        </span>
        <div className="uxms-banner__main">
          <div className="uxms-banner__content">
            <span className="uxms-visually-hidden">{`${word}: `}</span>
            {heading && (
              <p className="uxms-banner__title" id={titleId}>
                {heading}
              </p>
            )}
            {text && <p className="uxms-banner__description">{text}</p>}
            {children}
          </div>
          {action && (
            <div className="uxms-banner__action">
              {action.href ? (
                <Link href={action.href} onClick={action.onClick} iconStart={action.iconStart} iconPack={pack} iconWeight={weight} className="uxms-banner__link">
                  {action.label}
                </Link>
              ) : (
                <Button
                  appearance="outline"
                  size="sm"
                  tone={STATUS_TONE[status]}
                  iconStart={action.iconStart}
                  iconEnd={action.iconEnd}
                  iconPack={pack}
                  iconWeight={weight}
                  loading={action.loading}
                  disabled={action.disabled}
                  onClick={action.onClick}
                  label={action.label}
                />
              )}
            </div>
          )}
        </div>
        {values["dismissible"] === true && (
          <IconButton
            className="uxms-banner__dismiss"
            iconStart="action.close"
            iconPack={pack}
            iconWeight={weight}
            label={dismissLabel}
            appearance="ghost"
            size="sm"
            tone={STATUS_TONE[status]}
            onClick={dismiss}
          />
        )}
      </div>
    </div>
  );
}
