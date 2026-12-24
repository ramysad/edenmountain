import { useEffect, useRef, type HTMLAttributes, type ReactNode } from "react";
import type { IconPack, IconWeight } from "@uxms/icon-engine";
import { DescriptionList } from "../primitives-display/DescriptionList.js";
import { definedProps, useComponentProps } from "../runtime.js";
import { FeedbackActions, StateMedia, cx, headingTag, mergeStyle, type FeedbackAction, type FeedbackAlign, type FeedbackHeadingLevel, type FeedbackSize } from "./internal.js";

export interface SuccessConfirmationItem {
  label: ReactNode;
  value: ReactNode;
  /** Stable key (defaults to the index). */
  id?: string;
}

export interface SuccessConfirmationProps extends Omit<HTMLAttributes<HTMLDivElement>, "title"> {
  /** Icon alias (default "status.success"); "none" hides it. */
  iconStart?: string;
  iconPack?: IconPack;
  iconWeight?: IconWeight;
  /** An illustration element (replaces the icon), or `true` to show the icon in a larger frame. */
  media?: ReactNode;
  size?: FeedbackSize;
  align?: FeedbackAlign;
  /** Heading text: what succeeded. */
  title?: string;
  headingLevel?: FeedbackHeadingLevel;
  description?: string;
  /** Summary of what was submitted, rendered as a description list. */
  items?: SuccessConfirmationItem[];
  /**
   * Move focus to the heading (tabIndex=-1) when the confirmation mounts, so screen readers read
   * the outcome and Tab continues from here. Use after a form submission replaces the form.
   */
  autoFocus?: boolean;
  primaryAction?: FeedbackAction;
  secondaryAction?: FeedbackAction;
  recipe?: string;
  children?: ReactNode;
}

/** Confirms a completed task, summarises it and offers next steps. */
export function SuccessConfirmation({
  iconStart,
  iconPack,
  iconWeight,
  media,
  size,
  align,
  title,
  headingLevel,
  description,
  items,
  autoFocus,
  primaryAction,
  secondaryAction,
  recipe,
  className,
  style,
  children,
  ...rest
}: SuccessConfirmationProps) {
  const { values, style: tokens } = useComponentProps(
    "success-confirmation",
    definedProps({ iconStart, iconPack, iconWeight, size, align, title, headingLevel, description, autoFocus }),
    recipe,
  );
  const headingRef = useRef<HTMLHeadingElement>(null);
  const focusOnShow = values["autoFocus"] === true;
  useEffect(() => {
    if (focusOnShow) headingRef.current?.focus();
  }, [focusOnShow]);
  const Heading = headingTag(values["headingLevel"]);
  const pack = values["iconPack"] as IconPack;
  const weight = values["iconWeight"] as IconWeight;
  const sizeValue = values["size"] as FeedbackSize;
  const text = ((values["description"] as string) ?? "").trim();
  const summary = Array.isArray(items) ? items : [];
  return (
    <div {...rest} className={cx("uxms-success-confirmation", className)} style={mergeStyle(tokens, style)} data-size={sizeValue} data-align={values["align"] as string}>
      <StateMedia id="success-confirmation" media={media} icon={values["iconStart"] as string} pack={pack} weight={weight} />
      <div className="uxms-success-confirmation__body">
        <Heading ref={headingRef} tabIndex={-1} className="uxms-success-confirmation__title">
          {values["title"] as string}
        </Heading>
        {text && <p className="uxms-success-confirmation__description">{text}</p>}
        {children}
      </div>
      {summary.length > 0 && (
        <DescriptionList
          className="uxms-success-confirmation__summary"
          kvLayout="inline"
          dlColumns={1}
          items={summary.map((item, index) => ({ id: item.id ?? String(index), term: item.label, details: item.value }))}
        />
      )}
      <FeedbackActions className="uxms-success-confirmation__actions" primary={primaryAction} secondary={secondaryAction} size={sizeValue === "sm" ? "sm" : "md"} pack={pack} weight={weight} />
    </div>
  );
}
