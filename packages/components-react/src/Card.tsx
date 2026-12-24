import { useEffect, useId, useState, type AnchorHTMLAttributes, type CSSProperties, type HTMLAttributes, type ReactNode } from "react";
import { Button } from "./Button.js";
import { Icon } from "./Icon.js";
import { Media, type MediaAspect, type MediaFit } from "./primitives-display/Media.js";
import { definedProps, useComponentProps, useStudioRuntime } from "./runtime.js";

export interface CardProps extends Omit<HTMLAttributes<HTMLElement>, "title"> {
  surface?: string;
  shape?: string;
  elevation?: string;
  border?: string;
  padding?: string;
  /** Shows the media region. */
  media?: boolean;
  /** Approved semantic intent; the media placeholder follows it. Unset uses the System colors. */
  tone?: string;
  /** Media overlay: none, a solid `overlay` color or a `gradientOverlay`. Unset keeps the scrim (or the gradient when one is set). */
  overlayType?: "none" | "solid" | "gradient";
  /** Approved gradient choice used when no image is supplied. */
  mediaFill?: string;
  /** Approved gradient over the card surface; unset or "none" keeps the plain surface. */
  gradientFill?: string;
  gradientOverlay?: string;
  /** Intent of the Foundations gradients: "gradient" (their own), "component" (this card's Intent) or an intent name. */
  gradientIntent?: string;
  /** Edge the overlay gradient starts from; unset keeps the gradient's own direction. */
  gradientDirection?: string;
  /** Optional image. Without `mediaAlt` the image is treated as decorative. */
  mediaSrc?: string;
  mediaAlt?: string;
  /** Optional MP4 or WebM video in the media region: a muted ambient loop with a pause button; the image is its poster. */
  videoSrc?: string;
  overlay?: string;
  /** Approved media aspect ratio, e.g. "4:3". */
  mediaAspect?: MediaAspect;
  mediaFit?: MediaFit;
  /** Swaps the media placeholder's background and shape colors. */
  mediaReverse?: boolean;
  /** 0–100 in steps of 10. */
  overlayOpacity?: number;
  orientation?: "vertical" | "horizontal";
  /** "overlay" places the content over the media with light on-media text; it needs the media slot. */
  contentPlacement?: "flow" | "overlay";
  /** Makes the whole card a link target via the title link (requires `href`). */
  interactive?: boolean;
  href?: string;
  /** Browsing context of the stretched title link; defaults to the current context. */
  target?: AnchorHTMLAttributes<HTMLAnchorElement>["target"];
  /** Call-to-action cue of a linked card: a button variant, a Link, or "none". */
  ctaVariant?: "none" | "primary" | "secondary" | "tertiary" | "link";
  ctaLabel?: string;
  /** Semantic icon aliases around the call-to-action text ("none" hides one). */
  ctaIconStart?: string;
  ctaIconEnd?: string;
  /** Heading element of the title; its size follows the level (H2 → H4 style, H3 → H5, H4 → H6). */
  titleLevel?: "h2" | "h3" | "h4";
  eyebrow?: ReactNode;
  /** Leading icon/avatar aligned with the title and supporting content. */
  leading?: ReactNode;
  /** Independent controls over the media, at its top trailing corner. Hidden without media or on a linked card. */
  mediaActions?: ReactNode;
  /** Non-interactive labels (for example a status Badge) over the media, at its bottom trailing corner. Hidden without media. */
  mediaBadges?: ReactNode;
  /** Independent controls at the card's top trailing corner, with or without media. Hidden on a linked card. Placed after the content in reading order. */
  cornerActions?: ReactNode;
  title: ReactNode;
  children?: ReactNode;
  /** Footer actions (up to two). Not rendered on interactive cards to avoid nested interactive content. */
  actions?: ReactNode;
  recipe?: string;
  /** Approved motion choice id, e.g. "motion.slide". Removed under reduced motion. */
  motion?: string;
  /** Selected state, announced after the title with `selectedLabel`. */
  selected?: boolean;
  selectedLabel?: string;
  /** Collapses the body behind a disclosure button. */
  expandable?: boolean;
  /** Expanded state. Controlled when `onExpandedChange` is supplied, otherwise the initial state. */
  expanded?: boolean;
  onExpandedChange?: (expanded: boolean) => void;
  expandLabel?: string;
  collapseLabel?: string;
  /** Lifted appearance while the card is being moved. */
  dragging?: boolean;
}

type CtaVariant = Exclude<CardProps["ctaVariant"], undefined>;

/**
 * A linked card's call to action. The stretched title link already makes the whole card one link, so the cue is
 * drawn with the Button or Link styling but is not itself interactive (no nested or duplicate link stop).
 */
function CardCta({ variant, label, iconStart, iconEnd }: { variant: Exclude<CtaVariant, "none">; label: string; iconStart: string; iconEnd: string }) {
  const isLink = variant === "link";
  const { values, style: tokens } = useComponentProps(isLink ? "link" : "button", isLink ? {} : definedProps({ variant, size: "sm", iconStart, iconEnd, label }));
  const start = iconStart !== "none" ? <Icon name={iconStart} {...(isLink ? { size: "1.125em", className: "uxms-link__icon" } : {})} /> : null;
  const end = iconEnd !== "none" ? <Icon name={iconEnd} {...(isLink ? { size: "1.125em", className: "uxms-card__cta-end" } : {})} /> : null;
  if (isLink) {
    return (
      <span className="uxms-link uxms-card__cta" data-underline="always" style={tokens as CSSProperties} aria-hidden="true">
        {start}<span className="uxms-link__label">{label}</span>{end}
      </span>
    );
  }
  return (
    <span
      className="uxms-button uxms-card__cta"
      style={tokens as CSSProperties}
      data-appearance={values["appearance"] as string}
      data-size="sm"
      data-icon-start={start ? true : undefined}
      data-icon-end={end ? true : undefined}
      aria-hidden="true"
    >
      {start}<span className="uxms-button__label">{label}</span>{end}
    </span>
  );
}

/** Card keeps owning its media tokens (themes and Studio edits target component.card.*); Media draws them. */
const CARD_MEDIA_TOKENS = {
  "--uxms-component-media-fill": "var(--uxms-component-card-media-fill)",
  "--uxms-component-media-overlay-color": "var(--uxms-component-card-overlay-color)",
  "--uxms-component-media-overlay-gradient": "var(--uxms-component-card-overlay-gradient)",
  "--uxms-component-media-overlay-opacity": "var(--uxms-component-card-overlay-opacity)",
} as CSSProperties;

export function Card({
  surface,
  shape,
  elevation,
  border,
  padding,
  media,
  tone,
  overlayType,
  mediaFill,
  gradientFill,
  gradientOverlay,
  gradientIntent,
  gradientDirection,
  mediaSrc,
  mediaAlt,
  videoSrc,
  overlay,
  overlayOpacity,
  mediaAspect,
  mediaFit,
  mediaReverse,
  orientation,
  contentPlacement,
  interactive,
  href,
  target,
  ctaVariant,
  ctaLabel,
  ctaIconStart,
  ctaIconEnd,
  titleLevel,
  eyebrow,
  leading,
  mediaActions,
  mediaBadges,
  cornerActions,
  title,
  children,
  actions,
  recipe,
  motion,
  selected,
  selectedLabel = "Selected",
  expandable,
  expanded,
  onExpandedChange,
  expandLabel = "Show more",
  collapseLabel = "Show less",
  dragging,
  className,
  style,
  ...rest
}: CardProps) {
  const { onIssues } = useStudioRuntime();
  const { values, style: tokens } = useComponentProps(
    "card",
    definedProps({ surface, shape, elevation, border, padding, media, tone, overlayType, mediaFill, gradientFill, gradientOverlay, gradientIntent, gradientDirection, overlay, overlayOpacity, mediaAspect, mediaFit, mediaReverse, orientation, contentPlacement, interactive, ctaVariant, ctaLabel, ctaIconStart, ctaIconEnd, titleLevel, motion, selected, expandable, expanded, dragging }),
    recipe,
  );
  const showMedia = values["media"] === true;
  const gradientSet = Boolean(values["gradientOverlay"] && values["gradientOverlay"] !== "inherit");
  const chosenOverlay = values["overlayType"] as CardProps["overlayType"] | "inherit" | undefined;
  const overlayKind = chosenOverlay && chosenOverlay !== "inherit" ? chosenOverlay : gradientSet ? "gradient" : "solid";
  const linked = values["interactive"] === true && Boolean(href);
  const cta = linked ? (values["ctaVariant"] as CtaVariant | undefined) ?? "none" : "none";
  const ctaText = String(values["ctaLabel"] ?? "").trim();
  const Heading = (values["titleLevel"] as "h2" | "h3" | "h4") ?? "h3";
  const horizontal = showMedia && values["orientation"] === "horizontal";
  // Content sits over the media (with light on-media text) only while the media region is shown.
  const placement = showMedia && values["contentPlacement"] === "overlay" ? "overlay" : "flow";
  // The overlay only exists to keep overlaid text legible; media in flow shows unobscured.
  const mediaOverlay = placement === "overlay" ? overlayKind : "none";
  const gradientFillValue = values["gradientFill"];
  const droppedActions = linked && Boolean(actions || showMedia && mediaActions || cornerActions);
  const bodyId = useId();
  const resolvedExpanded = values["expanded"] === true;
  const [openState, setOpenState] = useState(resolvedExpanded);
  useEffect(() => setOpenState(resolvedExpanded), [resolvedExpanded]);
  const controlled = onExpandedChange !== undefined && expanded !== undefined;
  const open = controlled ? expanded : openState;
  const disclosure = values["expandable"] === true && !linked && Boolean(children);
  const toggleOpen = () => {
    if (!controlled) setOpenState(!open);
    onExpandedChange?.(!open);
  };
  const motionId = String(values["motion"] ?? "motion.none").replace(/^motion\./, "");
  useEffect(() => {
    if (droppedActions) {
      onIssues?.("card", [{ severity: "error", code: "nested-interactive", path: "card.actions", message: "Interactive cards cannot contain actions; the actions were not rendered." }]);
    }
  }, [droppedActions, onIssues]);
  return (
    <article
      {...rest}
      className={["uxms-card", className].filter(Boolean).join(" ")}
      style={{ ...(tokens as CSSProperties), ...style }}
      data-orientation={horizontal ? "horizontal" : "vertical"}
      data-content-placement={placement}
      data-interactive={linked || undefined}
      data-surface={values["surface"] as string}
      data-gradient-fill={Boolean(gradientFillValue && gradientFillValue !== "inherit" && gradientFillValue !== "none") || undefined}
      data-gradient-overlay={mediaOverlay === "gradient" || undefined}
      data-motion={motionId === "none" ? undefined : motionId}
      data-selected={values["selected"] === true || undefined}
      data-dragging={values["dragging"] === true || undefined}
      data-expanded={disclosure ? open : undefined}
      data-corner-actions={cornerActions && !linked ? true : undefined}
    >
      {showMedia && (
        <Media
          className="uxms-card__media"
          data-overlay-opacity={String(values["overlayOpacity"])}
          mediaSrc={mediaSrc ?? ""}
          mediaAlt={mediaAlt ?? ""}
          videoSrc={videoSrc ?? ""}
          videoPlayback="ambient"
          mediaAspect={values["mediaAspect"] as CardProps["mediaAspect"]}
          mediaFit={values["mediaFit"] as CardProps["mediaFit"]}
          mediaFill={values["mediaFill"] as string}
          mediaReverse={values["mediaReverse"] === true}
          tone={values["tone"] as string}
          overlayType={mediaOverlay}
          gradientOverlay={values["gradientOverlay"] as string}
          gradientIntent={values["gradientIntent"] as string}
          gradientDirection={values["gradientDirection"] as string}
          style={CARD_MEDIA_TOKENS}
          overlayContent={mediaBadges ? <div className="uxms-card__media-badges">{mediaBadges}</div> : undefined}
        />
      )}
      {showMedia && mediaActions && !linked && <div className="uxms-card__media-actions">{mediaActions}</div>}
      <div className="uxms-card__content">
        {eyebrow && <p className="uxms-card__eyebrow">{eyebrow}</p>}
        {leading && <div className="uxms-card__leading">{leading}</div>}
        <Heading className="uxms-card__title">
          {linked ? <a href={href} target={target} rel={target === "_blank" ? "noopener noreferrer" : undefined} className="uxms-card__link">{title}</a> : title}
          {values["selected"] === true && <span className="uxms-visually-hidden">, {selectedLabel}</span>}
        </Heading>
        {children && <div className="uxms-card__body" id={bodyId} hidden={disclosure && !open}>{children}</div>}
        {disclosure && (
          <Button
            className="uxms-card__disclosure"
            appearance="ghost"
            size="sm"
            iconEnd="nav.chevron-down"
            label={open ? collapseLabel : expandLabel}
            aria-expanded={open}
            aria-controls={bodyId}
            onClick={toggleOpen}
          />
        )}
        {actions && !linked && <div className="uxms-card__actions">{actions}</div>}
        {cta !== "none" && ctaText && (
          <div className="uxms-card__actions">
            <CardCta variant={cta} label={ctaText} iconStart={String(values["ctaIconStart"] ?? "none")} iconEnd={String(values["ctaIconEnd"] ?? "none")} />
          </div>
        )}
      </div>
      {cornerActions && !linked && <div className="uxms-card__corner-actions">{cornerActions}</div>}
    </article>
  );
}
