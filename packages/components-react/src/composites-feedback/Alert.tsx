import type { HTMLAttributes, ReactNode } from "react";
import type { IconPack, IconWeight } from "@uxms/icon-engine";
import { Icon } from "../Icon.js";
import { IconButton } from "../primitives-forms/IconButton.js";
import { definedProps, useComponentProps } from "../runtime.js";
import { STATUS_ICON, STATUS_TONE, STATUS_WORD, asStatus, cx, mergeStyle, useDismissal, type FeedbackStatus } from "./internal.js";

export type AlertStatus = FeedbackStatus;
export type AlertVariant = "subtle" | "outline" | "solid";

export interface AlertProps extends Omit<HTMLAttributes<HTMLDivElement>, "title"> {
  alertStatus?: AlertStatus;
  alertVariant?: AlertVariant;
  shape?: string;
  iconPack?: IconPack;
  iconWeight?: IconWeight;
  /** Short summary in bold. */
  title?: string;
  /** What happened and what to do next. Rich content can go in `children`. */
  description?: string;
  /** Adds a "Dismiss" button. The alert hides itself and calls `onDismiss`; nothing is remembered. */
  dismissible?: boolean;
  /**
   * Announce the alert when it appears. Errors use role="alert" (assertive); other statuses use
   * role="status" (polite). Without `live` the alert is plain content, right for messages present on load.
   */
  live?: boolean;
  /** Related actions, usually one or two small Buttons or Links. */
  actions?: ReactNode;
  onDismiss?: () => void;
  /** Controlled visibility; omit to let the alert hide itself when dismissed. */
  open?: boolean;
  dismissLabel?: string;
  /** Visually hidden status words, e.g. { error: "خطأ" }. */
  statusLabels?: Partial<Record<AlertStatus, string>>;
  recipe?: string;
  children?: ReactNode;
}

/** Inline status message. The status is conveyed by icon, colour and a visually hidden status word. */
export function Alert({
  alertStatus,
  alertVariant,
  shape,
  iconPack,
  iconWeight,
  title,
  description,
  dismissible,
  live,
  actions,
  onDismiss,
  open,
  dismissLabel = "Dismiss",
  statusLabels,
  recipe,
  className,
  style,
  children,
  ...rest
}: AlertProps) {
  const { values, style: tokens } = useComponentProps("alert", definedProps({ alertStatus, alertVariant, shape, iconPack, iconWeight, title, description, dismissible, live }), recipe);
  const { isOpen, dismiss, rootRef } = useDismissal<HTMLDivElement>(open, onDismiss);
  if (!isOpen) return null;
  const status = asStatus(values["alertStatus"]);
  const pack = values["iconPack"] as IconPack;
  const weight = values["iconWeight"] as IconWeight;
  const heading = ((values["title"] as string) ?? "").trim();
  const text = ((values["description"] as string) ?? "").trim();
  const word = <span className="uxms-visually-hidden">{`${statusLabels?.[status] ?? STATUS_WORD[status]}: `}</span>;
  const liveRole = values["live"] === true ? (status === "error" ? "alert" : "status") : undefined;
  return (
    <div
      {...rest}
      ref={rootRef}
      role={liveRole ?? rest.role}
      className={cx("uxms-alert", className)}
      style={mergeStyle(tokens, style)}
      data-status={status}
      data-variant={values["alertVariant"] as string}
    >
      <span className="uxms-alert__icon">
        <Icon name={STATUS_ICON[status]} pack={pack} weight={weight} size="1em" />
      </span>
      <div className="uxms-alert__content">
        {heading ? (
          <p className="uxms-alert__title">
            {word}
            {heading}
          </p>
        ) : (
          word
        )}
        {text && <p className="uxms-alert__description">{text}</p>}
        {children !== undefined && children !== null && <div className="uxms-alert__body">{children}</div>}
        {actions && <div className="uxms-alert__actions">{actions}</div>}
      </div>
      {values["dismissible"] === true && (
        <IconButton className="uxms-alert__dismiss" iconStart="action.close" iconPack={pack} iconWeight={weight} label={dismissLabel} appearance="ghost" size="sm" tone={STATUS_TONE[status]} onClick={dismiss} />
      )}
    </div>
  );
}
