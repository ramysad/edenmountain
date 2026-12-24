import { useId, type HTMLAttributes, type MouseEvent } from "react";
import { Link } from "../primitives-display/Link.js";
import { definedProps, useComponentProps } from "../runtime.js";
import { cx, mergeStyle } from "./internal.js";

export interface LinkGroupLink {
  id: string;
  label: string;
  href: string;
  /** Opens in a new tab with an external icon and an announced hint. */
  external?: boolean;
}

export type LinkGroupHeadingLevel = "h2" | "h3" | "h4";

export interface LinkGroupProps extends Omit<HTMLAttributes<HTMLDivElement>, "title"> {
  /** Visible heading; it also names the list. */
  title?: string;
  headingLevel?: LinkGroupHeadingLevel;
  /** Heading in capitals with wider letter spacing (schema `uppercase`). */
  uppercase?: boolean;
  /** A short rule under the heading (schema `showHeadingRule`). */
  showHeadingRule?: boolean;
  links?: LinkGroupLink[];
  /** Id of the current page's link (aria-current="page"). */
  currentId?: string;
  onNavigate?: (id: string, link: LinkGroupLink, event: MouseEvent<HTMLAnchorElement>) => void;
  recipe?: string;
}

export const DEFAULT_LINK_GROUP_LINKS: LinkGroupLink[] = [
  { id: "all", label: "All collections", href: "#collections" },
  { id: "vases", label: "Vases", href: "#vases" },
  { id: "tableware", label: "Tableware", href: "#tableware" },
  { id: "decor", label: "Decor", href: "#decor" },
  { id: "limited", label: "Limited editions", href: "#limited-editions" },
  { id: "gifts", label: "Gift sets", href: "#gift-sets" },
];

/**
 * A titled column of links, as in a site footer or sitemap: a heading (optionally in capitals over a short rule)
 * and a list of Link primitives named by that heading.
 */
export function LinkGroup({ title, headingLevel, uppercase, showHeadingRule, links = DEFAULT_LINK_GROUP_LINKS, currentId, onNavigate, recipe, className, style, ...rest }: LinkGroupProps) {
  const { values, style: tokens } = useComponentProps("link-group", definedProps({ title, headingLevel, uppercase, showHeadingRule }), recipe);
  const headingId = `uxms-link-group${useId().replace(/:/g, "")}`;
  const Heading = ((values["headingLevel"] as string) || "h2") as LinkGroupHeadingLevel;
  const heading = (values["title"] as string) || "";
  return (
    <div
      {...rest}
      className={cx("uxms-link-group", className)}
      style={mergeStyle(tokens, style)}
      data-uppercase={values["uppercase"] === true || undefined}
      data-rule={values["showHeadingRule"] === true || undefined}
    >
      {heading ? <Heading id={headingId} className="uxms-link-group__title">{heading}</Heading> : null}
      <ul className="uxms-link-group__list" aria-labelledby={heading ? headingId : undefined}>
        {links.map((link) => (
          <li key={link.id} className="uxms-link-group__item">
            <Link
              className="uxms-link-group__link"
              href={link.href}
              label={link.label}
              underline="hover"
              external={link.external}
              aria-current={link.id === currentId ? "page" : undefined}
              onClick={onNavigate ? (event) => onNavigate(link.id, link, event) : undefined}
            />
          </li>
        ))}
      </ul>
    </div>
  );
}
