import type { HTMLAttributes, ReactNode } from "react";
import type { IconPack, IconWeight } from "@uxms/icon-engine";
import { definedProps, useComponentProps } from "../runtime.js";
import { FeedbackActions, StateMedia, cx, headingTag, mergeStyle, type FeedbackAction, type FeedbackAlign, type FeedbackHeadingLevel, type FeedbackSize } from "./internal.js";

export interface EmptyStateProps extends Omit<HTMLAttributes<HTMLDivElement>, "title"> {
  /** Icon alias (default "status.empty"); "none" hides it. */
  iconStart?: string;
  iconPack?: IconPack;
  iconWeight?: IconWeight;
  /** An illustration element (replaces the icon), or `true` to show the icon in a larger frame. */
  media?: ReactNode;
  size?: FeedbackSize;
  /** "center" (default), "start" for narrow panels, "stretch" for full-width actions. */
  align?: FeedbackAlign;
  /** Heading text: what is empty. */
  title?: string;
  headingLevel?: FeedbackHeadingLevel;
  description?: string;
  /** Main next step (solid Button, or a button-styled link with `href`). */
  primaryAction?: FeedbackAction;
  secondaryAction?: FeedbackAction;
  recipe?: string;
  /** Extra content below the description, e.g. a list of tips. */
  children?: ReactNode;
}

/** Explains an empty view and offers the next step. */
export function EmptyState({ iconStart, iconPack, iconWeight, media, size, align, title, headingLevel, description, primaryAction, secondaryAction, recipe, className, style, children, ...rest }: EmptyStateProps) {
  const { values, style: tokens } = useComponentProps(
    "empty-state",
    definedProps({ iconStart, iconPack, iconWeight, media: media === undefined || media === null ? undefined : media !== false, size, align, title, headingLevel, description }),
    recipe,
  );
  const Heading = headingTag(values["headingLevel"]);
  const pack = values["iconPack"] as IconPack;
  const weight = values["iconWeight"] as IconWeight;
  const sizeValue = values["size"] as FeedbackSize;
  const text = ((values["description"] as string) ?? "").trim();
  return (
    <div {...rest} className={cx("uxms-empty-state", className)} style={mergeStyle(tokens, style)} data-size={sizeValue} data-align={values["align"] as string}>
      <StateMedia id="empty-state" media={media ?? values["media"]} icon={values["iconStart"] as string} pack={pack} weight={weight} />
      <div className="uxms-empty-state__body">
        <Heading className="uxms-empty-state__title">{values["title"] as string}</Heading>
        {text && <p className="uxms-empty-state__description">{text}</p>}
        {children}
      </div>
      <FeedbackActions className="uxms-empty-state__actions" primary={primaryAction} secondary={secondaryAction} size={sizeValue === "sm" ? "sm" : "md"} pack={pack} weight={weight} />
    </div>
  );
}
