import { useEffect, useRef, useState, type HTMLAttributes } from "react";
import { Icon } from "../Icon.js";
import { Link } from "../primitives-display/Link.js";
import { definedProps, useComponentProps } from "../runtime.js";
import { cx, mergeStyle } from "./internal.js";

export interface BreadcrumbItem {
  label: string;
  /** Omit for the current page (always the last item) or for a level without its own page. */
  href?: string;
}

export interface BreadcrumbProps extends HTMLAttributes<HTMLElement> {
  /** Trail from the top level to the current page; the last item is the current page. */
  items?: BreadcrumbItem[];
  /** Accessible name of the navigation landmark. */
  label?: string;
  tone?: string;
  /** Underline of ancestor links; the current page is never underlined. */
  underline?: "always" | "hover" | "none";
  /** With more than four items, collapse the middle ones behind a "Show N more" button. */
  collapse?: boolean;
  /** Accessible name of the collapse button. */
  showMoreLabel?: (hiddenCount: number) => string;
  /** Stretch to the container width; by default the component is as wide as its content. */
  fullWidth?: boolean;
  recipe?: string;
}

export const DEFAULT_BREADCRUMB_ITEMS: BreadcrumbItem[] = [
  { label: "Home", href: "#home" },
  { label: "Products", href: "#products" },
  { label: "Lighting", href: "#lighting" },
  { label: "Desk lamps", href: "#desk-lamps" },
  { label: "Arc LED desk lamp" },
];

/** WAI-ARIA breadcrumb: <nav aria-label> + ordered list; the current page is aria-current="page" and not a link. */
export function Breadcrumb({ items = DEFAULT_BREADCRUMB_ITEMS, label, tone, underline, collapse, fullWidth, showMoreLabel = (n) => `Show ${n} more`, recipe, className, style, ...rest }: BreadcrumbProps) {
  const { values, style: tokens } = useComponentProps("breadcrumb", definedProps({ label, tone, underline, collapse, fullWidth }), recipe);
  const [expanded, setExpanded] = useState(false);
  const navRef = useRef<HTMLElement | null>(null);
  const [focusRevealed, setFocusRevealed] = useState(false);
  const canCollapse = values["collapse"] === true && items.length > 4 && !expanded;
  const hiddenCount = items.length - 3;

  useEffect(() => {
    if (!focusRevealed) return;
    // Focus would be lost with the removed button, so it moves to the first revealed item.
    const target = navRef.current?.querySelectorAll<HTMLElement>(".uxms-breadcrumb__item")[1]?.querySelector<HTMLElement>("a, span:not(.uxms-visually-hidden)");
    if (target) {
      if (target.tagName !== "A") target.tabIndex = -1;
      target.focus();
    }
    setFocusRevealed(false);
  }, [focusRevealed]);

  const lastIndex = items.length - 1;
  const visible: Array<{ item: BreadcrumbItem; index: number } | "more"> = canCollapse
    ? [{ item: items[0]!, index: 0 }, "more", { item: items[lastIndex - 1]!, index: lastIndex - 1 }, { item: items[lastIndex]!, index: lastIndex }]
    : items.map((item, index) => ({ item, index }));

  return (
    <nav
      {...rest}
      ref={navRef}
      aria-label={(values["label"] as string) || undefined}
      className={cx("uxms-breadcrumb", className)}
      style={mergeStyle(tokens, style)}
      data-collapsed={canCollapse || undefined}
      data-full-width={values["fullWidth"] === true || undefined}
    >
      <ol className="uxms-breadcrumb__list">
        {visible.map((entry, position) => {
          const separator = position > 0 && <Icon name="nav.chevron-forward" size="sm" className="uxms-breadcrumb__separator" />;
          if (entry === "more") {
            return (
              <li key="more" className="uxms-breadcrumb__item">
                {separator}
                <button
                  type="button"
                  className="uxms-breadcrumb__more"
                  onClick={() => {
                    setExpanded(true);
                    setFocusRevealed(true);
                  }}
                >
                  <Icon name="nav.more" size="1.25em" />
                  <span className="uxms-visually-hidden">{showMoreLabel(hiddenCount)}</span>
                </button>
              </li>
            );
          }
          const { item, index } = entry;
          const isCurrent = index === lastIndex;
          return (
            <li key={`${index}-${item.label}`} className="uxms-breadcrumb__item">
              {separator}
              {isCurrent ? (
                <span className="uxms-breadcrumb__current" aria-current="page">
                  {item.label}
                </span>
              ) : item.href !== undefined ? (
                <Link
                  className="uxms-breadcrumb__link"
                  href={item.href}
                  tone={values["tone"] as string}
                  underline={values["underline"] as BreadcrumbProps["underline"]}
                >
                  {item.label}
                </Link>
              ) : (
                <span className="uxms-breadcrumb__text">{item.label}</span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
