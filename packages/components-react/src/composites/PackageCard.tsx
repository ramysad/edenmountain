import { useId, type ButtonHTMLAttributes, type CSSProperties, type HTMLAttributes } from "react";
import { Button, type ButtonProps } from "../Button.js";
import { Card, type CardProps } from "../Card.js";
import { Badge } from "../primitives-display/Badge.js";
import { List } from "../primitives-display/List.js";
import { ListItem } from "../primitives-display/ListItem.js";
import { Price } from "../primitives-display/Price.js";
import type { MediaAspect, MediaFit } from "../primitives-display/Media.js";
import { Divider } from "../primitives-layout/Divider.js";
import { definedProps, useComponentProps } from "../runtime.js";
import { cardTokenOverrides } from "./card-token-overrides.js";
import { readCardTextItems } from "./card-list-items.js";

export interface PackageCardProps extends Omit<HTMLAttributes<HTMLElement>, "title"> {
  title: string;
  packageDescription?: string;
  packageMode?: "paid" | "free" | "contact-sales";
  packageFreeLabel?: string;
  packageContactLabel?: string;
  amount?: number;
  currency?: string;
  locale?: string;
  billingPeriod?: string;
  packagePeriodPlacement?: "inline" | "below";
  showPackageOriginal?: boolean;
  packageOriginalAmount?: number;
  packageClarification?: string;
  featuredPlan?: boolean;
  showBadge?: boolean;
  featuredLabel?: string;
  packageBadgeVariant?: "solid" | "subtle" | "outline";
  packageFeaturedGlow?: boolean;
  showPackageHighlights?: boolean;
  /** JSON rows `{ id, label, icon? }`; `icon` is a semantic icon alias. */
  packageHighlights?: string;
  showPackageFeatures?: boolean;
  packageFeaturesHeading?: string;
  packageFeatures?: string;
  packageActionLabel?: string;
  packageActionVariant?: ButtonProps["variant"];
  packageActionIntent?: ButtonProps["intent"];
  packageActionHref?: string;
  packageActionPlacement?: "after-price" | "bottom";
  packageDensity?: "compact" | "default" | "relaxed";
  packageCurrent?: boolean;
  packageCurrentLabel?: string;
  packageActionLoading?: boolean;
  onAction?: ButtonHTMLAttributes<HTMLButtonElement>["onClick"];
  surface?: string;
  shape?: string;
  elevation?: string;
  border?: string;
  padding?: string;
  media?: boolean;
  mediaSrc?: string;
  mediaAlt?: string;
  videoSrc?: string;
  tone?: string;
  mediaAspect?: MediaAspect;
  mediaFit?: MediaFit;
  mediaReverse?: boolean;
  mediaFill?: string;
  titleLevel?: CardProps["titleLevel"];
}

/** The featured package swaps Card's border and shadow for its own accent tokens, leaving other appearance choices intact. */
const FEATURED_TOKENS = {
  "--uxms-component-card-border-color": "var(--uxms-component-package-card-featured-border-color)",
  "--uxms-component-card-border-width": "var(--uxms-component-package-card-featured-border-width)",
  "--uxms-component-card-border-style": "var(--uxms-component-package-card-featured-border-style)",
} as CSSProperties;
const FEATURED_GLOW = { "--uxms-component-card-shadow": "var(--uxms-component-package-card-featured-shadow)" } as CSSProperties;
const BADGE_VARIANTS = ["solid", "subtle", "outline"] as const;
const DENSITIES = ["compact", "default", "relaxed"] as const;

/** One package or plan: price and billing period, a separate selection action, key highlights and included features. */
export function PackageCard({
  title,
  packageDescription,
  packageMode,
  packageFreeLabel,
  packageContactLabel,
  amount,
  currency,
  locale,
  billingPeriod,
  packagePeriodPlacement,
  showPackageOriginal,
  packageOriginalAmount,
  packageClarification,
  featuredPlan,
  showBadge,
  featuredLabel,
  packageBadgeVariant,
  packageFeaturedGlow,
  showPackageHighlights,
  packageHighlights,
  showPackageFeatures,
  packageFeaturesHeading,
  packageFeatures,
  packageActionLabel,
  packageActionVariant,
  packageActionIntent,
  packageActionHref,
  packageActionPlacement,
  packageDensity,
  packageCurrent,
  packageCurrentLabel,
  packageActionLoading,
  onAction,
  surface,
  shape,
  elevation,
  border,
  padding,
  media,
  mediaSrc,
  mediaAlt,
  videoSrc,
  tone,
  mediaAspect,
  mediaFit,
  mediaReverse,
  mediaFill,
  titleLevel,
  className,
  style,
  ...rest
}: PackageCardProps) {
  const { values, style: tokens } = useComponentProps(
    "package-card",
    definedProps({
      title,
      packageDescription,
      packageMode,
      packageFreeLabel,
      packageContactLabel,
      amount,
      currency,
      locale,
      billingPeriod,
      packagePeriodPlacement,
      showPackageOriginal,
      packageOriginalAmount,
      packageClarification,
      featuredPlan,
      showBadge,
      featuredLabel,
      packageBadgeVariant,
      packageFeaturedGlow,
      showPackageHighlights,
      packageHighlights,
      showPackageFeatures,
      packageFeaturesHeading,
      packageFeatures,
      packageActionLabel,
      packageActionVariant,
      packageActionIntent,
      packageActionHref,
      packageActionPlacement,
      packageDensity,
      packageCurrent,
      packageCurrentLabel,
      packageActionLoading,
      surface,
      shape,
      elevation,
      border,
      padding,
      media,
      mediaSrc,
      mediaAlt,
      videoSrc,
      tone,
      mediaAspect,
      mediaFit,
      mediaReverse,
      mediaFill,
      titleLevel,
    }),
  );
  const featuresHeadingId = useId();
  const text = (key: string) => String(values[key] ?? "").trim();
  const highlights = values["showPackageHighlights"] === true
    ? readCardTextItems(String(values["packageHighlights"] ?? ""), "Highlights")
    : { items: [] };
  const features = values["showPackageFeatures"] === true
    ? readCardTextItems(String(values["packageFeatures"] ?? ""), "Plan features")
    : { items: [] };
  const featuresHeading = features.items.length > 0 ? text("packageFeaturesHeading") : "";
  const modeValue = String(values["packageMode"] ?? "paid");
  const mode = (["paid", "free", "contact-sales"] as const).find((value) => value === modeValue);
  const featured = values["featuredPlan"] === true;
  const glow = featured && values["packageFeaturedGlow"] !== false;
  const badgeVariant = BADGE_VARIANTS.find((value) => value === values["packageBadgeVariant"]) ?? "solid";
  const density = DENSITIES.find((value) => value === values["packageDensity"]) ?? "default";
  const actionAtBottom = values["packageActionPlacement"] === "bottom";
  const badge = values["showBadge"] === true ? text("featuredLabel") : "";
  const current = values["packageCurrent"] === true;
  const actionText = current ? text("packageCurrentLabel") : text("packageActionLabel");
  // The current plan cannot be chosen again, so it never becomes a link.
  const actionHref = current ? "" : text("packageActionHref");
  const linked = Boolean(actionHref);
  const period = mode === "paid" ? text("billingPeriod") : "";
  const periodBelow = values["packagePeriodPlacement"] === "below";

  const action = !linked && actionText ? (
    <Button
      className="uxms-package-card__action"
      variant={values["packageActionVariant"] as ButtonProps["variant"]}
      intent={values["packageActionIntent"] as ButtonProps["intent"]}
      label={actionText}
      fullWidth
      disabled={current}
      loading={!current && values["packageActionLoading"] === true}
      onClick={onAction}
    />
  ) : null;

  return (
    <Card
      {...rest}
      className={["uxms-package-card", className].filter(Boolean).join(" ")}
      style={{ ...tokens, ...cardTokenOverrides("package-card"), ...(featured ? FEATURED_TOKENS : {}), ...(glow ? FEATURED_GLOW : {}), ...style }}
      data-featured={featured || undefined}
      data-density={density}
      data-action-placement={actionAtBottom ? "bottom" : "after-price"}
      data-current={current || undefined}
      data-badge={badge ? true : undefined}
      surface={values["surface"] as string}
      shape={values["shape"] as string}
      elevation={values["elevation"] as string}
      border={values["border"] as string}
      padding={values["padding"] as string}
      media={values["media"] === true}
      mediaSrc={String(values["mediaSrc"] ?? "")}
      mediaAlt={String(values["mediaAlt"] ?? "")}
      videoSrc={String(values["videoSrc"] ?? "")}
      tone={values["tone"] as string}
      mediaAspect={values["mediaAspect"] as MediaAspect}
      mediaFit={values["mediaFit"] as MediaFit}
      mediaReverse={values["mediaReverse"] === true}
      mediaFill={values["mediaFill"] as string}
      orientation="vertical"
      contentPlacement="flow"
      interactive={linked}
      href={actionHref}
      ctaVariant={linked ? values["packageActionVariant"] as CardProps["ctaVariant"] : "none"}
      ctaLabel={actionText}
      ctaIconStart="none"
      ctaIconEnd="none"
      titleLevel={values["titleLevel"] as CardProps["titleLevel"]}
      title={String(values["title"] ?? "")}
      leading={badge ? <Badge label={badge} tone={featured ? "tone.accent" : "tone.neutral"} badgeVariant={featured ? badgeVariant : "subtle"} /> : undefined}
    >
      <div className="uxms-package-card__details">
        {text("packageDescription") && <p className="uxms-package-card__description">{text("packageDescription")}</p>}
        <div className="uxms-package-card__price" data-period-placement={periodBelow ? "below" : "inline"}>
          {mode === "paid" ? (
            <Price
              amount={values["amount"] as number}
              currency={String(values["currency"] ?? "")}
              locale={String(values["locale"] ?? "")}
              showOriginal={values["showPackageOriginal"] === true}
              originalAmount={values["packageOriginalAmount"] as number}
            />
          ) : mode ? (
            <span className="uxms-package-card__amount-label">
              {text(mode === "free" ? "packageFreeLabel" : "packageContactLabel")}
            </span>
          ) : <p className="uxms-package-card__error" role="alert">Choose a supported price type.</p>}
          {period && <span className="uxms-package-card__period">{periodBelow ? period : `/ ${period}`}</span>}
        </div>
        {mode === "paid" && text("packageClarification") && (
          <p className="uxms-package-card__billing-note">{text("packageClarification")}</p>
        )}
        {!actionAtBottom && action}
        {highlights.items.length > 0 && (
          <List className="uxms-package-card__highlights">
            {highlights.items.map((item) => <ListItem key={item.id} label={item.label} iconStart={item.icon} />)}
          </List>
        )}
        {"error" in highlights && <p className="uxms-package-card__error" role="alert">{highlights.error}</p>}
        {highlights.items.length > 0 && features.items.length > 0 && <Divider className="uxms-package-card__divider" />}
        {features.items.length > 0 && (
          <div className="uxms-package-card__feature-group">
            {featuresHeading && <p className="uxms-package-card__features-heading" id={featuresHeadingId}>{featuresHeading}</p>}
            <List className="uxms-package-card__features" aria-labelledby={featuresHeading ? featuresHeadingId : undefined}>
              {features.items.map((item) => <ListItem key={item.id} label={item.label} iconStart="action.check" />)}
            </List>
          </div>
        )}
        {"error" in features && <p className="uxms-package-card__error" role="alert">{features.error}</p>}
        {actionAtBottom && action}
      </div>
    </Card>
  );
}
