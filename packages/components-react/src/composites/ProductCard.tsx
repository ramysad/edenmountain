import type { ButtonHTMLAttributes, CSSProperties, HTMLAttributes } from "react";
import { Button, type ButtonProps } from "../Button.js";
import { Card, type CardProps } from "../Card.js";
import { Badge } from "../primitives-display/Badge.js";
import { Link } from "../primitives-display/Link.js";
import { List } from "../primitives-display/List.js";
import { ListItem } from "../primitives-display/ListItem.js";
import type { MediaAspect, MediaFit } from "../primitives-display/Media.js";
import { Price } from "../primitives-display/Price.js";
import { Rating } from "../primitives-display/Rating.js";
import { IconButton } from "../primitives-forms/IconButton.js";
import { Tooltip } from "../primitives-navigation/Tooltip.js";
import { definedProps, useComponentProps } from "../runtime.js";
import { CardChips } from "./CardChips.js";
import { cardTokenOverrides } from "./card-token-overrides.js";
import { readCardTextItems } from "./card-list-items.js";

const RATING_INTENTS = new Set(["accent", "neutral", "success", "warning", "danger"]);

export interface ProductCardProps extends Omit<HTMLAttributes<HTMLElement>, "title"> {
  name: string;
  productHref: string;
  brand?: string;
  productDescription?: string;
  /** Product image region; on by default because shoppers rely on it. */
  media?: boolean;
  mediaSrc?: string;
  mediaAlt?: string;
  /** MP4 or WebM loop shown in the media region (muted, with a pause button); the image is its poster. */
  videoSrc?: string;
  mediaAspect?: MediaAspect;
  mediaFit?: MediaFit;
  tone?: string;
  amount?: number;
  currency?: string;
  locale?: string;
  /** Optional overline above the formatted price; empty hides it. */
  productPriceLabel?: string;
  showOriginal?: boolean;
  originalAmount?: number;
  showUnit?: boolean;
  unitAmount?: number;
  unitLabel?: string;
  showBadge?: boolean;
  badgeLabel?: string;
  badgeIntent?: "accent" | "neutral" | "success" | "warning" | "danger";
  showRating?: boolean;
  /** Intent family colouring the rating stars; Warning by default. */
  ratingIntent?: "accent" | "neutral" | "success" | "warning" | "danger";
  ratingValue?: number;
  reviewCount?: number;
  reviewLabel?: string;
  showProductAttributes?: boolean;
  productAttributes?: string;
  showChips?: boolean;
  /** Serialized `{ id, label }` rows shown as display-only Tag chips. */
  chips?: string;
  showProductFavorite?: boolean;
  /** Initial saved state, or controlled when paired with onFavoriteChange. */
  productFavorite?: boolean;
  productFavoriteLabel?: string;
  onFavoriteChange?: (favorite: boolean) => void;
  showAction?: boolean;
  productActionLabel?: string;
  actionLabel?: string;
  actionVariant?: ButtonProps["variant"];
  /** Fill the footer space beside the price (default) or hug the action label. */
  productActionFullWidth?: boolean;
  productAvailable?: boolean;
  actionLoading?: boolean;
  onAction?: ButtonHTMLAttributes<HTMLButtonElement>["onClick"];
  surface?: string;
  shape?: string;
  elevation?: string;
  border?: string;
  padding?: string;
  titleLevel?: CardProps["titleLevel"];
}

/** Product summary with separate title navigation and an independently operable action. */
export function ProductCard({
  name,
  productHref,
  brand,
  productDescription,
  media,
  mediaSrc,
  mediaAlt,
  videoSrc,
  mediaAspect,
  mediaFit,
  tone,
  amount,
  currency,
  locale,
  productPriceLabel,
  showOriginal,
  originalAmount,
  showUnit,
  unitAmount,
  unitLabel,
  showBadge,
  badgeLabel,
  badgeIntent,
  showRating,
  ratingIntent,
  ratingValue,
  reviewCount,
  reviewLabel,
  showProductAttributes,
  productAttributes,
  showChips,
  chips,
  showProductFavorite,
  productFavorite,
  productFavoriteLabel,
  onFavoriteChange,
  showAction,
  productActionLabel,
  actionLabel,
  actionVariant,
  productActionFullWidth,
  productAvailable,
  actionLoading,
  onAction,
  surface,
  shape,
  elevation,
  border,
  padding,
  titleLevel,
  className,
  style,
  ...rest
}: ProductCardProps) {
  const { values, style: tokens } = useComponentProps(
    "product-card",
    definedProps({
      name, productHref, brand, productDescription, media, mediaSrc, mediaAlt, videoSrc, mediaAspect, mediaFit, tone,
      amount, currency, locale, productPriceLabel, showOriginal, originalAmount, showUnit, unitAmount, unitLabel,
      showBadge, badgeLabel, badgeIntent, showRating, ratingIntent, ratingValue, reviewCount, reviewLabel,
      showProductAttributes, productAttributes, showChips, chips, showProductFavorite, productFavorite, productFavoriteLabel,
      showAction, actionVariant, productActionFullWidth, productAvailable,
      productActionLabel: productActionLabel ?? actionLabel, actionLoading, surface, shape, elevation, border, padding, titleLevel,
    }),
  );
  const title = String(values["name"] ?? "").trim();
  const href = String(values["productHref"] ?? "").trim();
  const badgeText = String(values["badgeLabel"] ?? "").trim();
  const description = String(values["productDescription"] ?? "").trim();
  const priceLabel = String(values["productPriceLabel"] ?? "").trim();
  const favoriteLabel = String(values["productFavoriteLabel"] ?? "").trim();
  const attributes = values["showProductAttributes"] === true
    ? readCardTextItems(String(values["productAttributes"] ?? ""), "Product attributes")
    : { items: [] };
  const actionText = String(values["productActionLabel"] ?? "").trim();
  const action = values["showAction"] === true && actionText ? (
    <Button
      className="uxms-product-card__action"
      variant={values["actionVariant"] as ButtonProps["variant"]}
      label={actionText}
      fullWidth={values["productActionFullWidth"] !== false}
      disabled={values["productAvailable"] === false}
      loading={values["actionLoading"] === true}
      iconStart="object.cart"
      onClick={onAction}
    />
  ) : undefined;
  const favorite = values["showProductFavorite"] === true && favoriteLabel ? (
    <Tooltip label={favoriteLabel}>
      <IconButton
        iconStart="object.heart"
        label={favoriteLabel}
        appearance="solid"
        tone="tone.neutral"
        shape="shape.circle"
        toggle
        selected={values["productFavorite"] === true}
        pressed={onFavoriteChange && productFavorite !== undefined ? productFavorite : undefined}
        onPressedChange={onFavoriteChange}
      />
    </Tooltip>
  ) : undefined;
  const showMedia = values["media"] !== false;
  const badge = values["showBadge"] === true && badgeText ? (
    <Badge label={badgeText} tone={`tone.${values["badgeIntent"] ?? "accent"}`} badgeVariant="subtle" />
  ) : undefined;
  const starIntent = RATING_INTENTS.has(String(values["ratingIntent"])) ? String(values["ratingIntent"]) : "warning";

  return (
    <Card
      {...rest}
      className={["uxms-product-card", className].filter(Boolean).join(" ")}
      style={{ ...tokens, ...cardTokenOverrides("product-card"), ...style }}
      surface={values["surface"] as string}
      shape={values["shape"] as string}
      elevation={values["elevation"] as string}
      border={values["border"] as string}
      padding={values["padding"] as string}
      media={showMedia}
      mediaSrc={String(values["mediaSrc"] ?? "")}
      mediaAlt={String(values["mediaAlt"] ?? "")}
      videoSrc={String(values["videoSrc"] ?? "")}
      mediaAspect={values["mediaAspect"] as MediaAspect}
      mediaFit={(values["mediaFit"] as MediaFit | undefined) ?? "contain"}
      tone={values["tone"] as string}
      titleLevel={values["titleLevel"] as CardProps["titleLevel"]}
      eyebrow={String(values["brand"] ?? "").trim() || undefined}
      title={href ? <Link href={href} label={title} tone="tone.neutral" underline="hover" /> : title}
      mediaActions={favorite}
      mediaBadges={showMedia ? badge : undefined}
    >
      <div className="uxms-product-card__details">
        <CardChips show={values["showChips"] === true} value={String(values["chips"] ?? "")} />
        {!showMedia && badge}
        {description && <p className="uxms-product-card__description">{description}</p>}
        {values["showRating"] === true && (
          <Rating
            className="uxms-product-card__rating"
            style={{
              "--_rating-fill": `var(--uxms-semantic-color-${starIntent}-border)`,
              "--_rating-empty": `var(--uxms-semantic-color-${starIntent}-graphic)`,
            } as CSSProperties}
            ratingValue={values["ratingValue"] as number}
            reviewCount={values["reviewCount"] as number}
            reviewLabel={String(values["reviewLabel"] ?? "")}
            locale={String(values["locale"] ?? "")}
          />
        )}
        {attributes.items.length > 0 && (
          <List className="uxms-product-card__attributes">
            {attributes.items.map((item) => <ListItem key={item.id} label={item.label} />)}
          </List>
        )}
        {"error" in attributes && <p className="uxms-product-card__error" role="alert">{attributes.error}</p>}
        <div className="uxms-product-card__footer">
          <div className="uxms-product-card__price">
            {priceLabel && <span className="uxms-product-card__price-label">{priceLabel}</span>}
            <Price
              amount={values["amount"] as number}
              currency={String(values["currency"] ?? "")}
              locale={String(values["locale"] ?? "")}
              showOriginal={values["showOriginal"] === true}
              originalAmount={values["originalAmount"] as number}
              showUnit={values["showUnit"] === true}
              unitAmount={values["unitAmount"] as number}
              unitLabel={String(values["unitLabel"] ?? "")}
            />
          </div>
          {action}
        </div>
      </div>
    </Card>
  );
}
