import type { CSSProperties } from "react";

export type CardTokenOwner = "news-card" | "feature-card" | "user-card" | "product-card" | "package-card";

const CARD_TOKEN_NAMES = [
  "radius", "corners", "clip", "focus-offset", "padding", "bg", "fg", "muted", "accent",
  "border-color", "border-width", "border-style", "shadow", "media-fill",
] as const;

export function cardTokenOverrides(owner: CardTokenOwner): CSSProperties {
  return Object.fromEntries(
    CARD_TOKEN_NAMES.map(name => [
      `--uxms-component-card-${name}`,
      `var(--uxms-component-${owner}-${name})`,
    ]),
  ) as CSSProperties;
}
