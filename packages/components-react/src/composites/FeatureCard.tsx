import type { HTMLAttributes } from "react";
import { Card, type CardProps } from "../Card.js";
import { Icon, type IconSize } from "../Icon.js";
import type { MediaAspect, MediaFit } from "../primitives-display/Media.js";
import { definedProps, useComponentProps } from "../runtime.js";
import { CardChips } from "./CardChips.js";
import { cardTokenOverrides } from "./card-token-overrides.js";

export interface FeatureCardProps extends Omit<HTMLAttributes<HTMLElement>, "title"> {
  title: string;
  featureDescription: string;
  category?: string;
  showFeatureIcon?: boolean;
  featureIcon?: string;
  featureIconSize?: Extract<IconSize, "sm" | "md" | "lg" | "xl" | "2xl">;
  /** Places the icon on a soft accent tile. */
  featureIconTile?: boolean;
  /** Inline puts the icon beside the title; Stacked puts it above. */
  featureLayout?: "inline" | "stacked";
  /** Stacked alignment of the icon, text, chips and action. */
  featureAlign?: "start" | "center";
  /** The linked card's action fills the card width instead of hugging its label. */
  featureActionFullWidth?: boolean;
  /** Optional illustration or screenshot; off by default because the icon usually carries the visual. */
  media?: boolean;
  mediaSrc?: string;
  mediaAlt?: string;
  mediaAspect?: MediaAspect;
  mediaFit?: MediaFit;
  showChips?: boolean;
  /** Serialized `{ id, label }` rows shown as display-only Tag chips. */
  chips?: string;
  interactive?: boolean;
  featureHref?: string;
  ctaVariant?: CardProps["ctaVariant"];
  ctaLabel?: string;
  ctaIconStart?: string;
  ctaIconEnd?: string;
  surface?: string;
  shape?: string;
  elevation?: string;
  border?: string;
  padding?: string;
  titleLevel?: "h2" | "h3" | "h4";
}

/** Service or feature summary, with an optional semantic icon and one title destination. */
export function FeatureCard({
  title,
  featureDescription,
  category,
  showFeatureIcon,
  featureIcon,
  featureIconSize,
  featureIconTile,
  featureLayout,
  featureAlign,
  featureActionFullWidth,
  media,
  mediaSrc,
  mediaAlt,
  mediaAspect,
  mediaFit,
  showChips,
  chips,
  interactive,
  featureHref,
  ctaVariant,
  ctaLabel,
  ctaIconStart,
  ctaIconEnd,
  surface,
  shape,
  elevation,
  border,
  padding,
  titleLevel,
  className,
  style,
  ...rest
}: FeatureCardProps) {
  const { values, style: tokens } = useComponentProps(
    "feature-card",
    definedProps({
      title,
      featureDescription,
      category,
      showFeatureIcon,
      featureIcon,
      featureIconSize,
      featureIconTile,
      featureLayout,
      featureAlign,
      featureActionFullWidth,
      media,
      mediaSrc,
      mediaAlt,
      mediaAspect,
      mediaFit,
      showChips,
      chips,
      interactive,
      featureHref,
      ctaVariant,
      ctaLabel,
      ctaIconStart,
      ctaIconEnd,
      surface,
      shape,
      elevation,
      border,
      padding,
      titleLevel,
    }),
  );
  const iconVisible = values["showFeatureIcon"] === true;
  const topic = String(values["category"] ?? "").trim();
  const stacked = values["featureLayout"] === "stacked";
  const iconSize = values["featureIconSize"] as IconSize;

  return (
    <Card
      {...rest}
      className={["uxms-feature-card", className].filter(Boolean).join(" ")}
      style={{ ...tokens, ...cardTokenOverrides("feature-card"), ...style }}
      data-feature-icon={iconVisible && !stacked || undefined}
      data-feature-layout={stacked ? "stacked" : undefined}
      data-feature-align={stacked && values["featureAlign"] === "center" ? "center" : undefined}
      data-feature-tile={iconVisible && values["featureIconTile"] === true ? (iconSize === "xl" || iconSize === "2xl" ? "lg" : "") : undefined}
      data-feature-action-fill={values["featureActionFullWidth"] === true || undefined}
      data-category={topic ? "" : undefined}
      surface={values["surface"] as string}
      shape={values["shape"] as string}
      elevation={values["elevation"] as string}
      border={values["border"] as string}
      padding={values["padding"] as string}
      media={values["media"] === true}
      mediaSrc={String(values["mediaSrc"] ?? "")}
      mediaAlt={String(values["mediaAlt"] ?? "")}
      mediaAspect={values["mediaAspect"] as MediaAspect}
      mediaFit={values["mediaFit"] as MediaFit}
      interactive={values["interactive"] === true}
      href={String(values["featureHref"] ?? "")}
      ctaVariant={values["ctaVariant"] as CardProps["ctaVariant"]}
      ctaLabel={String(values["ctaLabel"] ?? "")}
      ctaIconStart={String(values["ctaIconStart"] ?? "none")}
      ctaIconEnd={String(values["ctaIconEnd"] ?? "none")}
      titleLevel={values["titleLevel"] as FeatureCardProps["titleLevel"]}
      eyebrow={topic || undefined}
      leading={iconVisible ? (
        <Icon
          className="uxms-feature-card__icon"
          name={String(values["featureIcon"] ?? "")}
          size={iconSize}
        />
      ) : undefined}
      title={String(values["title"] ?? "")}
    >
      <p className="uxms-feature-card__description">{String(values["featureDescription"] ?? "")}</p>
      <CardChips show={values["showChips"] === true} value={String(values["chips"] ?? "")} />
    </Card>
  );
}
