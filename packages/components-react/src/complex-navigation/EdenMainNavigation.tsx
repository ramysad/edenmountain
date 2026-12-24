import { useEffect, useId, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import { Icon } from "../Icon.js";
import { MainNavigation, type MainNavigationItem } from "./MainNavigation.js";

export const DEFAULT_EDEN_MAIN_NAVIGATION_ITEMS: MainNavigationItem[] = [
  { id: "enors", label: "ENORs", href: "#enors" },
  { id: "how-it-works", label: "How it works", href: "#how-it-works" },
  { id: "about", label: "About us", href: "#about" },
  { id: "press", label: "Press", href: "#press" },
];

export interface EdenMainNavigationProps {
  logoSrc: string;
  logoMarkSrc: string;
  items?: MainNavigationItem[];
  homeHref?: string;
  loginHref?: string;
  registerHref?: string;
  languageContent?: ReactNode;
  searchContent?: ReactNode;
}

function closeUtilityOnEscape(event: KeyboardEvent<HTMLDetailsElement>) {
  if (event.key !== "Escape" || !event.currentTarget.open) return;
  event.preventDefault();
  event.stopPropagation();
  event.currentTarget.open = false;
  event.currentTarget.querySelector("summary")?.focus();
}

function closeOpenMenu(header: HTMLElement) {
  const button = header.querySelector<HTMLButtonElement>('.uxms-main-navigation__menu-button[aria-expanded="true"]');
  button?.click();
  button?.focus();
}

export function EdenMainNavigation({
  logoSrc,
  logoMarkSrc,
  items = DEFAULT_EDEN_MAIN_NAVIGATION_ITEMS,
  homeHref = "#top",
  loginHref = "#login",
  registerHref = "#register",
  languageContent,
  searchContent,
}: EdenMainNavigationProps) {
  const instanceId = useId().replaceAll(":", "");
  const searchId = `eden-home-search-${instanceId}`;
  const utilityGroup = `eden-home-utility-${instanceId}`;
  const brandRef = useRef<HTMLAnchorElement>(null);
  const [scrolled, setScrolled] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [scrollProgress, setScrollProgress] = useState(0);

  useEffect(() => {
    const header = brandRef.current?.closest("header");
    if (!header) return;
    let parent = header.parentElement;
    while (parent && !/(auto|scroll|overlay)/.test(getComputedStyle(parent).overflowY)) parent = parent.parentElement;
    if (parent === document.body || parent === document.documentElement) parent = null;
    const target = parent ?? window;
    const position = () => Math.max(0, parent ? parent.scrollTop : window.scrollY);
    let previous = position();
    setScrolled(previous > 0);
    setScrollProgress(Math.min(previous / 80, 1));

    const onScroll = () => {
      const current = position();
      if (current === previous) return;
      setScrollProgress(Math.min(current / 80, 1));
      const keepVisible = header.matches(":focus-within") ||
        Boolean(header.querySelector('.uxms-main-navigation__menu:not([hidden]), details[open]'));
      if (current === 0) setScrolled(false);
      else if (current < previous || keepVisible) setScrolled(true);
      setHidden(current > 0 && current > previous && !keepVisible);
      previous = current;
    };
    target.addEventListener("scroll", onScroll, { passive: true });
    return () => target.removeEventListener("scroll", onScroll);
  }, []);

  const scrollStyle: CSSProperties & { "--eden-nav-scroll-progress": number } = {
    "--eden-nav-scroll-progress": scrolled ? scrollProgress : 0,
  };

  return (
    <MainNavigation
      className="eden-home-nav"
      label="Primary navigation"
      transparent
      sticky
      style={scrollStyle}
      data-eden-scrolled={scrolled || undefined}
      data-eden-hidden={hidden || undefined}
      linkAlign="center"
      compactBelow={65}
      items={items}
      actionLabel=""
      secondaryActionLabel="Register"
      onSecondaryAction={() => { window.location.assign(registerHref); }}
      onKeyDown={(event) => {
        if (event.key !== "Escape" || event.defaultPrevented) return;
        closeOpenMenu(event.currentTarget);
      }}
      onClick={(event) => {
        if (event.target instanceof Element && event.target.closest(".uxms-main-navigation__menu .uxms-main-navigation__secondary")) {
          closeOpenMenu(event.currentTarget);
        }
      }}
      brand={
        <a ref={brandRef} className="eden-home-nav__brand" href={homeHref} aria-label="Eden Mountain home">
          <img className="eden-home-nav__logo" src={logoSrc} alt="" />
          <img className="eden-home-nav__mark" src={logoMarkSrc} alt="" />
        </a>
      }
      actions={
        <>
          <details className="eden-home-nav__utility" name={utilityGroup} onKeyDown={closeUtilityOnEscape}>
            <summary aria-label="Language">
              <span>EN</span>
              <Icon name="nav.chevron-down" size="sm" />
            </summary>
            <div className="eden-home-nav__popover">
              {languageContent ?? (
                <>
                  <strong>English</strong>
                  <p>More languages are not available yet.</p>
                </>
              )}
            </div>
          </details>
          <details className="eden-home-nav__utility" name={utilityGroup} onKeyDown={closeUtilityOnEscape}>
            <summary aria-label="Search">
              <Icon name="action.search" size="lg" />
            </summary>
            <div className="eden-home-nav__popover eden-home-nav__search">
              {searchContent ?? (
                <>
                  <label htmlFor={searchId}>Search</label>
                  <input id={searchId} type="search" placeholder="Search the marketplace" disabled />
                  <p>Search will be available when connected.</p>
                </>
              )}
            </div>
          </details>
          <a className="eden-home-nav__login" href={loginHref}>Login</a>
          <a className="eden-home-nav__register" href={registerHref}>Register</a>
        </>
      }
    />
  );
}
