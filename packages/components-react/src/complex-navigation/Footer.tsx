import { useId, useRef, useState, type ChangeEvent, type FormEvent, type HTMLAttributes, type MouseEvent, type ReactNode } from "react";
import { Input } from "../Input.js";
import { Logo } from "../Logo.js";
import type { LogoSize } from "../Logo.js";
import { ContactDetails } from "../composites/ContactDetails.js";
import { LinkGroup, type LinkGroupHeadingLevel, type LinkGroupLink } from "../composites/LinkGroup.js";
import { DEFAULT_SOCIAL_LINKS, SocialLinks, readSocialLinks, type SocialLink } from "../composites/SocialLinks.js";
import { Link } from "../primitives-display/Link.js";
import { IconButton } from "../primitives-forms/IconButton.js";
import { DarkSurface, definedProps, useComponentProps } from "../runtime.js";
import { cx, mergeStyle } from "./internal.js";

/** A titled column of footer links. */
export interface FooterGroup {
  id: string;
  title: string;
  links: LinkGroupLink[];
}

/** No fill, Light, Dark, or an intent ("accent" is Brand) painted in its deep shade. */
export type FooterAppearance = "none" | "light" | "dark" | "accent";

export const DEFAULT_FOOTER_GROUPS: FooterGroup[] = [
  {
    id: "shop",
    title: "Shop",
    links: [
      { id: "collections", label: "All collections", href: "#collections" },
      { id: "vases", label: "Vases", href: "#vases" },
      { id: "tableware", label: "Tableware", href: "#tableware" },
      { id: "decor", label: "Decor", href: "#decor" },
      { id: "limited-editions", label: "Limited editions", href: "#limited-editions" },
      { id: "gift-sets", label: "Gift sets", href: "#gift-sets" },
    ],
  },
  {
    id: "about",
    title: "About us",
    links: [
      { id: "story", label: "Our story", href: "#story" },
      { id: "craftsmanship", label: "Craftsmanship", href: "#craftsmanship" },
      { id: "sustainability", label: "Sustainability", href: "#sustainability" },
      { id: "careers", label: "Careers", href: "#careers" },
      { id: "press", label: "Press and media", href: "#press" },
    ],
  },
  {
    id: "help",
    title: "Help and support",
    links: [
      { id: "faqs", label: "FAQs", href: "#faqs" },
      { id: "shipping", label: "Shipping and delivery", href: "#shipping" },
      { id: "track-order", label: "Track your order", href: "#track-order" },
      { id: "contact", label: "Contact us", href: "#contact" },
    ],
  },
];

export const DEFAULT_FOOTER_LEGAL_LINKS: LinkGroupLink[] = [
  { id: "privacy", label: "Privacy policy", href: "#privacy" },
  { id: "terms", label: "Terms of service", href: "#terms" },
  { id: "cookies", label: "Cookie policy", href: "#cookies" },
];

export interface FooterProps extends Omit<HTMLAttributes<HTMLElement>, "title" | "onSubmit"> {
  logoSize?: LogoSize;
  /** Compact, Default or Relaxed padding and gaps (schema `navigationDensity`). */
  navigationDensity?: "compact" | "default" | "relaxed";
  /** No fill, light surface, dark surface or an intent's deep shade (schema `footerAppearance`). */
  footerAppearance?: FooterAppearance;
  /** Column headings in capitals with wider letter spacing. */
  uppercase?: boolean;
  /** A short rule under each column heading. */
  showHeadingRule?: boolean;
  showContact?: boolean;
  /** A subtle rule under each contact row. */
  divided?: boolean;
  showSocialLinks?: boolean;
  showNewsletter?: boolean;
  showLegalLinks?: boolean;
  /** Accessible name of the footer's link navigation. */
  label?: string;
  /** Brand name: the accessible name of the logo link. */
  title?: string;
  /** Replaces the default brand (the Foundations logo linking home). */
  brand?: ReactNode;
  brandHref?: string;
  /** One or two lines under the logo (empty hides it). */
  tagline?: string;
  /** Copyright line in the bottom bar (empty hides it). */
  copyright?: string;
  /** Heading level of the column and newsletter headings. */
  headingLevel?: LinkGroupHeadingLevel;
  email?: string;
  phone?: string;
  location?: string;
  groups?: FooterGroup[];
  /** Overrides `socialLinkItems`. */
  socialLinks?: SocialLink[];
  /** The social links, or their JSON form as stored by the Studio: `{ id, platform, href }` rows. */
  socialLinkItems?: SocialLink[] | string;
  /** Accessible name of the social links list. */
  socialLabel?: string;
  legalLinks?: LinkGroupLink[];
  /** Accessible name of the legal links navigation. */
  legalLabel?: string;
  /** Id of the current page's link (aria-current="page"). */
  currentId?: string;
  onNavigate?: (id: string, link: LinkGroupLink, event: MouseEvent<HTMLAnchorElement>) => void;
  newsletterTitle?: string;
  newsletterDescription?: string;
  newsletterPlaceholder?: string;
  subscribeLabel?: string;
  /** Called with a valid email address; the field then clears and confirms. */
  onSubscribe?: (email: string) => void;
  recipe?: string;
}

/**
 * Site footer (contentinfo): the brand with a tagline, contact details and social links; titled link groups in a
 * labelled navigation; a newsletter sign-up; and a bottom bar with the copyright and legal links. Dark and Brand
 * render their content in the dark color mode over a background that stays dark in both modes.
 */
export function Footer({
  logoSize,
  navigationDensity,
  footerAppearance,
  uppercase,
  showHeadingRule,
  showContact,
  divided,
  showSocialLinks,
  showNewsletter,
  showLegalLinks,
  label,
  title,
  brand,
  brandHref = "#home",
  tagline,
  copyright,
  headingLevel,
  email,
  phone,
  location,
  groups = DEFAULT_FOOTER_GROUPS,
  socialLinks,
  socialLinkItems,
  socialLabel = "Social media",
  legalLinks = DEFAULT_FOOTER_LEGAL_LINKS,
  legalLabel = "Legal",
  currentId,
  onNavigate,
  newsletterTitle = "Newsletter",
  newsletterDescription = "Subscribe to get updates on new collections, stories and exclusive offers.",
  newsletterPlaceholder = "Enter your email",
  subscribeLabel = "Subscribe",
  onSubscribe,
  recipe,
  className,
  style,
  ...rest
}: FooterProps) {
  const { values, style: tokens } = useComponentProps(
    "footer",
    definedProps({ logoSize, navigationDensity, footerAppearance, uppercase, showHeadingRule, showContact, divided, showSocialLinks, socialLinkItems: typeof socialLinkItems === "string" ? socialLinkItems : undefined, showNewsletter, showLegalLinks, label, title, tagline, copyright, headingLevel, email, phone, location }),
    recipe,
  );
  const baseId = `uxms-footer${useId().replace(/:/g, "")}`;
  // "brand" is the earlier name of the Brand intent.
  const requested = (values["footerAppearance"] as string) || "light";
  const appearance = (requested === "brand" ? "accent" : requested) as FooterAppearance;
  const onDark = appearance !== "light" && appearance !== "none";
  const Heading = ((values["headingLevel"] as string) || "h2") as LinkGroupHeadingLevel;
  const caps = values["uppercase"] === true;
  const rule = values["showHeadingRule"] === true;
  const siteName = (values["title"] as string) || "";
  const taglineText = (values["tagline"] as string) || "";
  const copyrightText = (values["copyright"] as string) || "";
  const visibleLegal = values["showLegalLinks"] === true && legalLinks.length > 0;
  const socialList =
    socialLinks ?? (Array.isArray(socialLinkItems) ? socialLinkItems : values["socialLinkItems"] === undefined ? DEFAULT_SOCIAL_LINKS : readSocialLinks(values["socialLinkItems"]));
  const showNav = groups.length > 0;
  const newsletterShown = values["showNewsletter"] === true;

  const [address, setAddress] = useState("");
  const [status, setStatus] = useState<"default" | "error" | "success">("default");
  const fieldRef = useRef<HTMLInputElement>(null);
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const field = fieldRef.current;
    const value = address.trim();
    if (!value || (field && !field.checkValidity())) {
      setStatus("error");
      field?.focus();
      return;
    }
    onSubscribe?.(value);
    setAddress("");
    setStatus("success");
  };
  const change = (event: ChangeEvent<HTMLInputElement>) => {
    setAddress(event.target.value);
    if (status === "success") setStatus("default");
    else if (status === "error" && event.target.value.trim() && event.target.checkValidity()) setStatus("default");
  };

  const brandNode = brand ?? (
    <a className="uxms-footer__brand-link" href={brandHref}>
      <Logo className="uxms-footer__logo" size={values["logoSize"] as LogoSize} tone={onDark ? "mono" : "brand"} />
      <span className="uxms-visually-hidden">{siteName || "Home"}</span>
    </a>
  );

  const content = (
    <div className="uxms-footer__inner">
      {/* The columns that remain take the space of hidden ones. */}
      <div className="uxms-footer__main" data-nav={showNav || undefined} data-newsletter={newsletterShown || undefined}>
        <div className="uxms-footer__brand">
          {brandNode}
          {taglineText ? <p className="uxms-footer__tagline">{taglineText}</p> : null}
          {values["showContact"] === true ? (
            <ContactDetails
              className="uxms-footer__contact"
              email={values["email"] as string}
              phone={values["phone"] as string}
              location={values["location"] as string}
              divided={values["divided"] === true}
            />
          ) : null}
          {values["showSocialLinks"] === true && socialList.length > 0 ? <SocialLinks className="uxms-footer__social" label={socialLabel} links={socialList} size="md" /> : null}
        </div>
        {showNav ? (
          <nav className="uxms-footer__nav" aria-label={(values["label"] as string) || "Footer"}>
            {groups.map((group) => (
              <LinkGroup
                key={group.id}
                className="uxms-footer__group"
                title={group.title}
                headingLevel={Heading}
                uppercase={caps}
                showHeadingRule={rule}
                links={group.links}
                currentId={currentId}
                onNavigate={onNavigate}
              />
            ))}
          </nav>
        ) : null}
        {newsletterShown ? (
          <div className="uxms-footer__newsletter" data-uppercase={caps || undefined} data-rule={rule || undefined}>
            <Heading id={`${baseId}-newsletter`} className="uxms-footer__heading">{newsletterTitle}</Heading>
            {newsletterDescription ? <p id={`${baseId}-newsletter-description`} className="uxms-footer__newsletter-description">{newsletterDescription}</p> : null}
            <form className="uxms-footer__form" aria-labelledby={`${baseId}-newsletter`} noValidate onSubmit={submit}>
              <Input
                ref={fieldRef}
                className="uxms-footer__field"
                inputType="email"
                label="Email address"
                labelHidden
                leadingIcon={false}
                description=""
                fullWidth
                required
                value={address}
                onChange={change}
                placeholder={newsletterPlaceholder}
                status={status}
                message={status === "error" ? "Enter an email address, like name@example.com." : status === "success" ? "Thanks for subscribing." : ""}
                aria-describedby={newsletterDescription ? `${baseId}-newsletter-description` : undefined}
                endAdornment={<IconButton type="submit" className="uxms-footer__submit" iconStart="action.arrow-forward" label={subscribeLabel} appearance="ghost" size="sm" />}
              />
            </form>
          </div>
        ) : null}
      </div>
      {copyrightText || visibleLegal ? (
        <div className="uxms-footer__bottom">
          {copyrightText ? <p className="uxms-footer__copyright">{copyrightText}</p> : null}
          {visibleLegal ? (
            <nav className="uxms-footer__legal" aria-label={legalLabel}>
              <ul className="uxms-footer__legal-list">
                {legalLinks.map((link) => (
                  <li key={link.id} className="uxms-footer__legal-item">
                    <Link
                      className="uxms-footer__legal-link"
                      href={link.href}
                      label={link.label}
                      underline="hover"
                      aria-current={link.id === currentId ? "page" : undefined}
                      onClick={onNavigate ? (event) => onNavigate(link.id, link, event) : undefined}
                    />
                  </li>
                ))}
              </ul>
            </nav>
          ) : null}
        </div>
      ) : null}
    </div>
  );

  return (
    <footer
      {...rest}
      className={cx("uxms-footer", className)}
      style={mergeStyle(tokens, style)}
      data-appearance={appearance}
      data-density={values["navigationDensity"] as string}
    >
      {onDark ? <DarkSurface>{content}</DarkSurface> : content}
    </footer>
  );
}
