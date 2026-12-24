import { type HTMLAttributes, type ReactNode } from "react";
import type { IconPack, IconWeight } from "@uxms/icon-engine";
import { Button } from "../Button.js";
import { CodeBlock } from "../primitives-display/CodeBlock.js";
import { Link } from "../primitives-display/Link.js";
import { Disclosure } from "../primitives-navigation/Disclosure.js";
import { definedProps, useComponentProps } from "../runtime.js";
import { FeedbackActionButton, StateMedia, cx, headingTag, mergeStyle, type FeedbackAction, type FeedbackAlign, type FeedbackHeadingLevel, type FeedbackSize } from "./internal.js";

export interface ErrorStateProps extends Omit<HTMLAttributes<HTMLDivElement>, "title"> {
  /** Icon alias (default "status.error"); "none" hides it. */
  iconStart?: string;
  iconPack?: IconPack;
  iconWeight?: IconWeight;
  /** An illustration element (replaces the icon), or `true` to show the icon in a larger frame. */
  media?: ReactNode;
  size?: FeedbackSize;
  align?: FeedbackAlign;
  /** Heading text: what failed. */
  title?: string;
  headingLevel?: FeedbackHeadingLevel;
  description?: string;
  /** Error code, request id or log excerpt; collapsed in a Disclosure with a copyable code block. */
  details?: string;
  detailsLabel?: string;
  /** Busy state of the retry button (announced politely as `retryingLabel`). */
  loading?: boolean;
  /** Renders role="alert" so the failure is announced when it appears (use for failures caused by an action). */
  live?: boolean;
  /** Shows the "Try again" button. */
  onRetry?: () => void;
  retryLabel?: string;
  retryingLabel?: string;
  /** Shows a support link. */
  supportHref?: string;
  supportLabel?: string;
  /** Another way forward, e.g. "Go to dashboard". */
  secondaryAction?: FeedbackAction;
  recipe?: string;
  children?: ReactNode;
}

/** Explains a failure in place of content and offers recovery. */
export function ErrorState({
  iconStart,
  iconPack,
  iconWeight,
  media,
  size,
  align,
  title,
  headingLevel,
  description,
  details,
  detailsLabel = "Technical details",
  loading,
  live,
  onRetry,
  retryLabel = "Try again",
  retryingLabel = "Trying again…",
  supportHref,
  supportLabel = "Contact support",
  secondaryAction,
  recipe,
  className,
  style,
  children,
  ...rest
}: ErrorStateProps) {
  const { values, style: tokens } = useComponentProps(
    "error-state",
    definedProps({ iconStart, iconPack, iconWeight, size, align, title, headingLevel, description, details, loading, live }),
    recipe,
  );
  const Heading = headingTag(values["headingLevel"]);
  const pack = values["iconPack"] as IconPack;
  const weight = values["iconWeight"] as IconWeight;
  const sizeValue = values["size"] as FeedbackSize;
  const buttonSize = sizeValue === "sm" ? "sm" : "md";
  const busy = values["loading"] === true;
  const text = ((values["description"] as string) ?? "").trim();
  const technical = ((values["details"] as string) ?? "").trim();
  return (
    <div
      {...rest}
      role={values["live"] === true ? "alert" : rest.role}
      className={cx("uxms-error-state", className)}
      style={mergeStyle(tokens, style)}
      data-size={sizeValue}
      data-align={values["align"] as string}
    >
      <StateMedia id="error-state" media={media} icon={values["iconStart"] as string} pack={pack} weight={weight} />
      <div className="uxms-error-state__body">
        <Heading className="uxms-error-state__title">{values["title"] as string}</Heading>
        {text && <p className="uxms-error-state__description">{text}</p>}
        {children}
      </div>
      {(onRetry || secondaryAction || supportHref) && (
        <div className="uxms-error-state__actions">
          {onRetry && <Button appearance="solid" size={buttonSize} iconStart="action.refresh" iconPack={pack} iconWeight={weight} loading={busy} onClick={() => onRetry()} label={retryLabel} />}
          {secondaryAction && <FeedbackActionButton action={secondaryAction} appearance="outline" size={buttonSize} pack={pack} weight={weight} />}
          {supportHref && (
            <Link href={supportHref} className="uxms-error-state__support" iconPack={pack} iconWeight={weight}>
              {supportLabel}
            </Link>
          )}
        </div>
      )}
      {technical && (
        <Disclosure className="uxms-error-state__details" tone="tone.neutral" label={detailsLabel}>
          <CodeBlock className="uxms-error-state__code" code={technical} language="Log" wrap />
        </Disclosure>
      )}
      {/* Inside a live (role="alert") error state the text change is announced by the alert itself. */}
      <span className="uxms-visually-hidden" role={values["live"] === true ? undefined : "status"}>
        {busy ? retryingLabel : ""}
      </span>
    </div>
  );
}
