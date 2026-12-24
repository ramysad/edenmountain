import type { HTMLAttributes } from "react";
import { definedProps, useComponentProps } from "../runtime.js";
import { cx, mergeStyle } from "./internal.js";
import { SOCIAL_PLATFORMS, type SocialPlatform } from "./social-glyphs.js";

export type { SocialPlatform } from "./social-glyphs.js";

export interface SocialLink {
  /** Stable key; defaults to the platform and URL. */
  id?: string;
  platform: SocialPlatform;
  href: string;
  /** Accessible name; defaults to the platform name, e.g. "Instagram". */
  label?: string;
}

export interface SocialLinksProps extends HTMLAttributes<HTMLUListElement> {
  /** Accessible name of the list. */
  label?: string;
  /** Target size: S 32px, M 40px or L 48px. */
  size?: "sm" | "md" | "lg";
  /** Overrides `socialLinkItems`. */
  links?: SocialLink[];
  /** The links in order, or their JSON form as stored by the Studio: `{ id, platform, href }` rows. */
  socialLinkItems?: SocialLink[] | string;
  recipe?: string;
}

export const DEFAULT_SOCIAL_LINKS: SocialLink[] = [
  { platform: "facebook", href: "https://www.facebook.com/" },
  { platform: "x", href: "https://x.com/" },
  { platform: "instagram", href: "https://www.instagram.com/" },
  { platform: "linkedin", href: "https://www.linkedin.com/" },
];

/** Reads stored social link rows; rows with an unknown platform or no URL are dropped. */
export function readSocialLinks(value: unknown): SocialLink[] {
  let list: unknown = value;
  if (typeof value === "string") {
    try {
      list = JSON.parse(value);
    } catch {
      return [];
    }
  }
  if (!Array.isArray(list)) return [];
  return list.flatMap((entry, index) => {
    if (!entry || typeof entry !== "object") return [];
    const { id, platform, href, label } = entry as Record<string, unknown>;
    if (typeof platform !== "string" || !(platform in SOCIAL_PLATFORMS) || typeof href !== "string" || !href.trim()) return [];
    return [{ id: typeof id === "string" && id ? id : `social-${index + 1}`, platform: platform as SocialPlatform, href: href.trim(), ...(typeof label === "string" && label ? { label } : {}) }];
  });
}

/**
 * A labelled list of icon links to social profiles. Each link is named by its platform; brand marks use
 * currentColor so they follow the surrounding text color, and the hit area is a full control size.
 */
export function SocialLinks({ label, size, links, socialLinkItems, recipe, className, style, ...rest }: SocialLinksProps) {
  const { values, style: tokens } = useComponentProps(
    "social-links",
    definedProps({ label, size, socialLinkItems: typeof socialLinkItems === "string" ? socialLinkItems : undefined }),
    recipe,
  );
  const items = links ?? (Array.isArray(socialLinkItems) ? socialLinkItems : values["socialLinkItems"] === undefined ? DEFAULT_SOCIAL_LINKS : readSocialLinks(values["socialLinkItems"]));
  if (!items.length) return null;
  return (
    <ul
      aria-label={rest["aria-labelledby"] ? undefined : (values["label"] as string) || undefined}
      {...rest}
      className={cx("uxms-social-links", className)}
      style={mergeStyle(tokens, style)}
      data-size={values["size"] as string}
    >
      {items.map((link) => {
        const platform = SOCIAL_PLATFORMS[link.platform];
        if (!platform) return null;
        return (
          <li key={link.id ?? `${link.platform}-${link.href}`} className="uxms-social-links__item">
            <a className="uxms-social-links__link" href={link.href} data-platform={link.platform}>
              <svg className="uxms-social-links__glyph" viewBox="0 0 16 16" aria-hidden="true" focusable="false">
                <path fill="currentColor" d={platform.path} />
              </svg>
              <span className="uxms-visually-hidden">{link.label || platform.name}</span>
            </a>
          </li>
        );
      })}
    </ul>
  );
}
