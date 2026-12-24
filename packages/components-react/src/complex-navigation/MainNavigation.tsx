import { useEffect, useId, useRef, useState, type CSSProperties, type FocusEvent, type HTMLAttributes, type KeyboardEvent, type MouseEvent, type ReactNode } from "react";
import { Button } from "../Button.js";
import { Card } from "../Card.js";
import { Icon } from "../Icon.js";
import { Logo } from "../Logo.js";
import type { LogoSize } from "../Logo.js";
import { SearchInput } from "../composites/SearchInput.js";
import { DarkSurface, definedProps, useComponentProps, useStudioRuntime } from "../runtime.js";
import { useDocumentEscape } from "../primitives-navigation/internal.js";
import { cx, mergeStyle, remInPx, useControllableState, useElementWidth, useIsomorphicLayoutEffect, useOutsidePointerDown, useOverlayPlacement } from "./internal.js";

export interface MainNavigationLink {
  id: string;
  label: string;
  href: string;
  /** One short line under the label in a dropdown or mega menu. */
  description?: string;
}

/** A titled column of links in a mega menu. */
export interface MainNavigationSection {
  id: string;
  title: string;
  links: MainNavigationLink[];
}

/** A highlighted destination shown as a linked Card at the end of a mega menu. */
export interface MainNavigationFeatured {
  id: string;
  title: string;
  href: string;
  eyebrow?: string;
  description?: string;
  mediaSrc?: string;
  mediaAlt?: string;
}

/**
 * A top-level entry: a link (`href`), a group whose `children` open in a dropdown, or a group whose `sections`
 * (and optional `featured` card) open in a full-width mega menu.
 */
export interface MainNavigationItem {
  id: string;
  label: string;
  href?: string;
  children?: MainNavigationLink[];
  sections?: MainNavigationSection[];
  featured?: MainNavigationFeatured;
}

export type MainNavigationLayout = "single" | "stacked";
export type MainNavigationLinkAlign = "start" | "center" | "end";
export type MainNavigationSearchStyle = "none" | "field" | "button";

/** A utility action: an icon button named by `label` (its accessible name and tooltip), or a text button without `icon`. */
export interface MainNavigationUtilityAction {
  id: string;
  label: string;
  /** Icon alias or `pack:name`; empty or "none" makes a text button. */
  icon?: string;
}

export const DEFAULT_MAIN_NAVIGATION_UTILITY_ACTIONS: MainNavigationUtilityAction[] = [
  { id: "cart", label: "Cart", icon: "object.cart" },
  { id: "language", label: "Language", icon: "object.globe" },
  { id: "account", label: "Account", icon: "object.user" },
];

/** Utility actions from the stored JSON list; a malformed list or entry is skipped rather than breaking the header. */
export function readMainNavigationUtilityActions(value: unknown): MainNavigationUtilityAction[] {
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
    const { id, label, icon } = entry as Record<string, unknown>;
    if (typeof label !== "string") return [];
    return [{ id: typeof id === "string" && id ? id : `action-${index + 1}`, label, ...(typeof icon === "string" ? { icon } : {}) }];
  });
}

export interface MainNavigationProps extends Omit<HTMLAttributes<HTMLElement>, "title"> {
  logoSize?: LogoSize;
  navigationDensity?: "compact" | "default" | "relaxed";
  showSectionIndicator?: boolean;
  hideOnScroll?: boolean;
  transparent?: boolean;
  /** Accessible name of the navigation landmark. */
  label?: string;
  /** Brand name: the accessible name of the logo link. */
  title?: string;
  /** Replaces the default brand (the Foundations logo linking home). */
  brand?: ReactNode;
  /** Link of the default brand, usually the home page. */
  brandHref?: string;
  items?: MainNavigationItem[];
  /** Id of the current page (aria-current="page"); controlled when given. */
  currentId?: string;
  defaultCurrentId?: string;
  onNavigate?: (id: string, link: MainNavigationLink, event: MouseEvent<HTMLAnchorElement>) => void;
  /** One row, or links on their own row below the logo and actions (schema `barLayout`). */
  barLayout?: MainNavigationLayout;
  /** Position of the links in their row (schema `linkAlign`). */
  linkAlign?: MainNavigationLinkAlign;
  /** None, a field in the bar, or a button that opens the field below the bar (schema `searchStyle`). */
  searchStyle?: MainNavigationSearchStyle;
  /** Custom search content; replaces the default SearchInput. */
  search?: ReactNode;
  searchLabel?: string;
  searchPlaceholder?: string;
  onSearch?: (value: string) => void;
  /** Secondary links such as Help and Contact sales (schema `showUtilityLinks`). */
  showUtilityLinks?: boolean;
  /** Secondary links in a utility bar above the main row, aligned to the start (schema `utilityLinksInBar`); otherwise on the main row before the actions. */
  utilityLinksInBar?: boolean;
  utilityLinks?: MainNavigationLink[];
  /** Accessible name of the utility links' navigation landmark. */
  utilityLabel?: string;
  /** Named icon buttons before the secondary action and call to action (schema `showUtilityActions`). */
  showUtilityActions?: boolean;
  /** The utility actions in order, or their JSON form as stored by the Studio (schema `utilityActionItems`). */
  utilityActionItems?: MainNavigationUtilityAction[] | string;
  /** Utility actions at the end of the utility bar (schema `utilityActionsInBar`); otherwise on the main row. */
  utilityActionsInBar?: boolean;
  /** Called with the id of the utility action that was pressed. */
  onUtilityAction?: (id: string, action: MainNavigationUtilityAction) => void;
  /** Extra utility content, such as a locale menu, placed after the utility action buttons. */
  utilityActions?: ReactNode;
  /** The utility bar in the dark color mode (schema `utilityBarDark`). */
  utilityBarDark?: boolean;
  /** Secondary button before the call to action; empty hides it (schema `secondaryActionLabel`). */
  secondaryActionLabel?: string;
  onSecondaryAction?: () => void;
  /** Call-to-action button text; empty hides it (schema `actionLabel`). */
  actionLabel?: string;
  onAction?: () => void;
  /** Extra buttons placed before the utility actions on the main row. */
  actions?: ReactNode;
  /** Top-level links in capitals (schema `uppercase`). */
  uppercase?: boolean;
  /** Name of the button that holds the utility links that do not fit their row. */
  moreLabel?: string;
  /** Stays pinned to the top of the scroll container (schema `sticky`). */
  sticky?: boolean;
  elevation?: string;
  /** Name of the button that reveals the navigation on narrow widths. */
  menuLabel?: string;
  /** Width (rem) below which the navigation collapses behind the menu button; a one-row bar also collapses whenever its links would otherwise wrap. */
  compactBelow?: number;
  recipe?: string;
}

export const DEFAULT_MAIN_NAVIGATION_ITEMS: MainNavigationItem[] = [
  {
    id: "products",
    label: "Products",
    sections: [
      {
        id: "platform",
        title: "Platform",
        links: [
          { id: "analytics", label: "Analytics", href: "#analytics", description: "Dashboards and reports" },
          { id: "automation", label: "Automation", href: "#automation", description: "Workflows that run themselves" },
          { id: "integrations", label: "Integrations", href: "#integrations", description: "Connect the tools you use" },
        ],
      },
      {
        id: "use-cases",
        title: "Use cases",
        links: [
          { id: "marketing", label: "Marketing teams", href: "#marketing" },
          { id: "operations", label: "Operations", href: "#operations" },
          { id: "finance", label: "Finance", href: "#finance" },
        ],
      },
    ],
    featured: { id: "whats-new", eyebrow: "What's new", title: "Automation 2.0", description: "Build workflows in minutes with templates.", href: "#whats-new" },
  },
  {
    id: "solutions",
    label: "Solutions",
    children: [
      { id: "startups", label: "Startups", href: "#startups" },
      { id: "enterprise", label: "Enterprise", href: "#enterprise" },
      { id: "public-sector", label: "Public sector", href: "#public-sector" },
    ],
  },
  { id: "pricing", label: "Pricing", href: "#pricing" },
  {
    id: "resources",
    label: "Resources",
    children: [
      { id: "docs", label: "Documentation", href: "#docs" },
      { id: "blog", label: "Blog", href: "#blog" },
      { id: "customers", label: "Customer stories", href: "#customers" },
    ],
  },
  { id: "company", label: "Company", href: "#company" },
];

export const DEFAULT_MAIN_NAVIGATION_UTILITY_LINKS: MainNavigationLink[] = [
  { id: "help", label: "Help center", href: "#help" },
  { id: "careers", label: "Careers", href: "#careers" },
  { id: "contact", label: "Contact sales", href: "#contact" },
];

/** Every link reachable from an item, including mega menu sections and the featured card. */
function itemLinks(item: MainNavigationItem): MainNavigationLink[] {
  return [
    ...(item.children ?? []),
    ...(item.sections ?? []).flatMap((section) => section.links),
    ...(item.featured ? [{ id: item.featured.id, label: item.featured.title, href: item.featured.href, description: item.featured.description }] : []),
  ];
}
const isGroup = (item: MainNavigationItem) => Boolean(item.children?.length || item.sections?.length);
const isIconAction = (action: MainNavigationUtilityAction) => Boolean(action.icon && action.icon !== "none");

/**
 * Site header (banner landmark) holding the main navigation. The brand is the Foundations logo linking home.
 * Top-level links mark the current page with aria-current="page"; groups are disclosure buttons (WAI-ARIA
 * disclosure navigation menu) opening a dropdown or a full-width mega menu on desktop rollover or activation, which closes on Escape (focus returns
 * to the button), on an outside click and when focus leaves the navigation. Utility links sit on the main row before
 * the actions, or in a utility bar above it; links that do not fit their row move into a "More" dropdown. Utility
 * actions are named icon buttons on the main row or at the end of the utility bar. Below `compactBelow` rem of width,
 * or when a one-row bar's links would wrap even with the utility links in More, the links, search field, utility
 * links and secondary action move behind a "Menu" button.
 */
export function MainNavigation({
  logoSize,
  navigationDensity,
  showSectionIndicator,
  hideOnScroll,
  transparent,
  label,
  title,
  brand,
  brandHref = "#home",
  items = DEFAULT_MAIN_NAVIGATION_ITEMS,
  currentId,
  defaultCurrentId,
  onNavigate,
  barLayout,
  linkAlign,
  searchStyle,
  search,
  searchLabel = "Search",
  searchPlaceholder = "Search…",
  onSearch,
  showUtilityLinks,
  utilityLinksInBar,
  utilityLinks = DEFAULT_MAIN_NAVIGATION_UTILITY_LINKS,
  utilityLabel = "Utility",
  showUtilityActions,
  utilityActionItems,
  utilityActionsInBar,
  onUtilityAction,
  utilityActions,
  utilityBarDark,
  secondaryActionLabel,
  onSecondaryAction,
  actionLabel,
  onAction,
  actions,
  uppercase,
  moreLabel = "More",
  sticky,
  elevation,
  menuLabel = "Menu",
  compactBelow = 60,
  recipe,
  className,
  style,
  ...rest
}: MainNavigationProps) {
  const { values, style: tokens } = useComponentProps(
    "main-navigation",
    definedProps({
      logoSize, navigationDensity, showSectionIndicator, hideOnScroll, transparent, label, title, barLayout, linkAlign, searchStyle, showUtilityLinks, utilityLinksInBar, showUtilityActions, utilityActionsInBar, utilityBarDark, uppercase, secondaryActionLabel, actionLabel, sticky, elevation,
      utilityActionItems: typeof utilityActionItems === "string" ? utilityActionItems : undefined,
    }),
    recipe,
  );
  const baseId = `uxms-main-navigation${useId().replace(/:/g, "")}`;
  const rootRef = useRef<HTMLElement>(null);
  const navRef = useRef<HTMLElement>(null);
  const anchorRef = useRef<HTMLLIElement | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const searchRowRef = useRef<HTMLDivElement>(null);
  const utilityNavRef = useRef<HTMLElement>(null);
  const measureRef = useRef<HTMLUListElement>(null);
  const moreAnchorRef = useRef<HTMLLIElement>(null);
  const morePanelRef = useRef<HTMLDivElement>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const hoverTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const hoverOpened = useRef<"group" | "more" | undefined>(undefined);
  const [hoveredItem, setHoveredItem] = useState<string>();
  const [indicator, setIndicator] = useState<{ x: number; width: number }>();
  const [panelInsets, setPanelInsets] = useState({ top: 0, bottom: 0 });
  const { dir } = useStudioRuntime();
  const width = useElementWidth(rootRef);
  // The narrowest width at which the one-row bar fits without wrapping (utility links collapsed to More), measured
  // from the expanded bar for its current content. Below it the bar switches to Menu instead of wrapping links.
  const [rowFit, setRowFit] = useState<{ key: string; px: number }>();
  const rowKey = JSON.stringify([
    items.map((item) => item.label),
    ["logoSize", "navigationDensity", "barLayout", "uppercase", "searchStyle", "actionLabel", "secondaryActionLabel", "showUtilityLinks", "utilityLinksInBar", "showUtilityActions", "utilityActionsInBar", "utilityActionItems", "title"].map((key) => values[key] ?? null),
    Array.isArray(utilityActionItems) ? utilityActionItems.map((action) => action.label) : null,
    Boolean(search),
    Boolean(actions),
    Boolean(utilityActions),
  ]);
  const compact = width !== undefined && (width < compactBelow * remInPx() || (rowFit?.key === rowKey && width < rowFit.px));
  const iconsInMenu = compact && width !== undefined && width < 30 * remInPx();
  const fallbackCurrent = items === DEFAULT_MAIN_NAVIGATION_ITEMS ? "pricing" : undefined;
  const [current, setCurrent] = useControllableState<string | undefined>(currentId, defaultCurrentId ?? fallbackCurrent);
  const [openGroup, setOpenGroup] = useState<string>();
  const [moreOpen, setMoreOpen] = useState(false);
  const [fit, setFit] = useState<number>();
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const menuButtonId = `${baseId}-menu-button`;
  const menuId = `${baseId}-menu`;
  const searchButtonId = `${baseId}-search-button`;
  const searchRowId = `${baseId}-search`;
  const moreButtonId = `${baseId}-more`;
  const morePanelId = `${baseId}-more-panel`;
  const groupButtonId = (id: string) => `${baseId}-group-${id}`;
  const navName = (values["label"] as string) || undefined;
  const siteName = ((values["title"] as string) ?? "").trim();
  const layout = values["barLayout"] === "stacked" && !compact ? "stacked" : "single";
  const align = (values["linkAlign"] as MainNavigationLinkAlign | undefined) ?? "start";
  const searchMode = search ? "field" : ((values["searchStyle"] as MainNavigationSearchStyle | undefined) ?? "none");
  const caps = values["uppercase"] === true;
  const cta = ((values["actionLabel"] as string) ?? "").trim();
  const secondary = ((values["secondaryActionLabel"] as string) ?? "").trim();

  const linksShown = values["showUtilityLinks"] === true && utilityLinks.length > 0;
  const actionList = (
    Array.isArray(utilityActionItems)
      ? utilityActionItems
      : values["utilityActionItems"] === undefined
        ? DEFAULT_MAIN_NAVIGATION_UTILITY_ACTIONS
        : readMainNavigationUtilityActions(values["utilityActionItems"])
  ).filter((action) => action.label.trim());
  const actionsShown = values["showUtilityActions"] === true && (actionList.length > 0 || Boolean(utilityActions));
  const linksInBar = linksShown && values["utilityLinksInBar"] === true && !compact;
  const actionsInBar = actionsShown && values["utilityActionsInBar"] === true && !compact;
  const showBar = linksInBar || actionsInBar;
  const linksOnRow = linksShown && !compact && !linksInBar;
  const linksPlacement = linksInBar ? "bar" : linksOnRow ? "row" : undefined;
  const actionsOnRow = actionsShown && !actionsInBar && !iconsInMenu;
  const darkBar = values["utilityBarDark"] === true;

  const openItem = items.find((item) => item.id === openGroup);
  const megaOpen = Boolean(openItem?.sections?.length) && !compact;
  const dropdownOpen = openGroup !== undefined && !compact;
  const { side, shift } = useOverlayPlacement(dropdownOpen && !megaOpen, rootRef, panelRef, "bottom", 4, false, JSON.stringify([openGroup, align, layout, rowKey, width, current, dir]));
  const morePlacement = useOverlayPlacement(moreOpen, moreAnchorRef, morePanelRef, "bottom", 4);
  const hasMenu = compact && (items.length > 0 || linksShown || Boolean(secondary) || searchMode === "field" || (iconsInMenu && actionsShown));
  const visibleLinks = linksPlacement && fit !== undefined && fit < utilityLinks.length ? fit : utilityLinks.length;
  const overflowLinks = linksPlacement ? utilityLinks.slice(visibleLinks) : [];
  const [scrollHidden, setScrollHidden] = useState(false);
  const isSticky = values["sticky"] === true;
  const autoHide = isSticky && values["hideOnScroll"] === true;
  const isTransparent = values["transparent"] === true;
  const logoScale = values["logoSize"] as LogoSize;
  const interacting = menuOpen || searchOpen || moreOpen || openGroup !== undefined;
  const indicatorShown = values["showSectionIndicator"] === true;
  const indicatorItem = hoveredItem ?? openGroup ?? items.find((item) => item.id === current || itemLinks(item).some((link) => link.id === current))?.id;

  useIsomorphicLayoutEffect(() => {
    const root = rootRef.current;
    const anchor = anchorRef.current;
    if (!dropdownOpen || megaOpen || !root || !anchor) return;
    const measure = () => {
      const bounds = root.getBoundingClientRect();
      const item = anchor.getBoundingClientRect();
      const next = { top: item.top - bounds.top, bottom: bounds.bottom - item.bottom };
      setPanelInsets((previous) => previous.top === next.top && previous.bottom === next.bottom ? previous : next);
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(root);
    observer.observe(anchor);
    return () => observer.disconnect();
  }, [dropdownOpen, megaOpen, openGroup, width]);

  useIsomorphicLayoutEffect(() => {
    const root = rootRef.current;
    const nav = navRef.current;
    const target = Array.from(nav?.querySelectorAll<HTMLElement>(".uxms-main-navigation__item") ?? []).find((item) => item.dataset["itemId"] === indicatorItem)?.firstElementChild;
    if (!root || !nav || !target || compact || !indicatorShown) {
      setIndicator(undefined);
      return;
    }
    const measure = () => {
      const rect = target.getBoundingClientRect();
      const next = { x: rect.left - root.getBoundingClientRect().left - root.clientLeft, width: rect.width };
      setIndicator((previous) => previous?.x === next.x && previous.width === next.width ? previous : next);
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(root);
    observer.observe(nav);
    observer.observe(target);
    return () => observer.disconnect();
  }, [indicatorItem, indicatorShown, compact, rowKey, width, dir, align, layout, items]);

  useEffect(() => () => clearTimeout(hoverTimer.current), []);

  useEffect(() => {
    setScrollHidden(false);
    if (!autoHide) return;
    let parent = rootRef.current?.parentElement;
    while (parent && !/(auto|scroll|overlay)/.test(getComputedStyle(parent).overflowY)) parent = parent.parentElement;
    if (parent === document.body || parent === document.documentElement) parent = null;
    const target = parent ?? window;
    const position = () => Math.max(0, parent ? parent.scrollTop : window.scrollY);
    let previous = position();
    const onScroll = () => {
      const current = position();
      if (current !== previous) setScrollHidden(!interacting && !rootRef.current?.contains(document.activeElement) && current > 400 && current > previous);
      previous = current;
    };
    target.addEventListener("scroll", onScroll, { passive: true });
    return () => target.removeEventListener("scroll", onScroll);
  }, [autoHide, interacting]);

  useIsomorphicLayoutEffect(() => {
    const root = rootRef.current;
    const bar = barRef.current;
    if (compact || layout !== "single" || !root || !bar) return;
    const measure = () => {
      const style = getComputedStyle(bar);
      const children = Array.from(bar.children) as HTMLElement[];
      const gapOf = (element: Element) => parseFloat(getComputedStyle(element).columnGap) || 0;
      // Minimum sizes compute to "min(100%, 96px)": take the pixel part.
      const minOf = (element: Element) => parseFloat(/([\d.]+)px/.exec(getComputedStyle(element).minInlineSize)?.[1] ?? "") || 0;
      const needed = children.reduce((sum, child) => {
        if (child.classList.contains("uxms-main-navigation__nav")) {
          const list = child.firstElementChild;
          const entries = list ? Array.from(list.children) : [];
          return sum + entries.reduce((total, entry) => total + entry.getBoundingClientRect().width, 0) + (list ? gapOf(list) : 0) * Math.max(0, entries.length - 1);
        }
        if (child.classList.contains("uxms-main-navigation__utility-nav"))
          return sum + Math.max(measureRef.current?.lastElementChild?.getBoundingClientRect().width ?? 0, minOf(child));
        if (child.classList.contains("uxms-main-navigation__search")) return sum + minOf(child);
        return sum + child.getBoundingClientRect().width;
      }, 0);
      const frame = root.getBoundingClientRect().width - bar.getBoundingClientRect().width + (parseFloat(style.paddingInlineStart) || 0) + (parseFloat(style.paddingInlineEnd) || 0);
      const px = Math.ceil(needed + gapOf(bar) * Math.max(0, children.length - 1) + frame);
      setRowFit((previous) => (previous?.key === rowKey && Math.abs(previous.px - px) < 1 ? previous : { key: rowKey, px }));
    };
    measure();
    // Web fonts change the link widths after first paint.
    let live = true;
    if (typeof document !== "undefined" && document.fonts && document.fonts.status !== "loaded") void document.fonts.ready.then(() => live && measure());
    return () => {
      live = false;
    };
  }, [compact, layout, rowKey, width]);

  // Utility links that do not fit their row move into More: measure every link off-screen, then keep as many as fit
  // beside the More button. The utility navigation takes the row's free space, so its width never depends on the result.
  useIsomorphicLayoutEffect(() => {
    const nav = utilityNavRef.current;
    const list = measureRef.current;
    if (!linksPlacement || !nav || !list) {
      setFit(undefined);
      return;
    }
    const update = () => {
      const available = nav.clientWidth;
      const entries = Array.from(list.children) as HTMLElement[];
      const more = entries.pop();
      const widths = entries.map((entry) => entry.getBoundingClientRect().width);
      const gap = parseFloat(getComputedStyle(list).columnGap) || 0;
      const total = widths.reduce((sum, value) => sum + value, 0) + gap * Math.max(0, widths.length - 1);
      if (available <= 0 || total <= available + 0.5) {
        setFit(undefined);
        return;
      }
      let used = more?.getBoundingClientRect().width ?? 0;
      let count = 0;
      while (count < widths.length && used + gap + widths[count]! <= available + 0.5) {
        used += gap + widths[count]!;
        count += 1;
      }
      setFit(count);
    };
    update();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(update);
    observer.observe(nav);
    observer.observe(list);
    return () => observer.disconnect();
  }, [linksPlacement, darkBar, utilityLinks, current]);

  useEffect(() => {
    if (!overflowLinks.length) setMoreOpen(false);
  }, [overflowLinks.length]);

  useEffect(() => {
    if (searchOpen) searchRowRef.current?.querySelector<HTMLInputElement>("input")?.focus();
  }, [searchOpen]);

  const cancelHoverClose = () => clearTimeout(hoverTimer.current);
  const leaveItem = () => {
    cancelHoverClose();
    hoverTimer.current = setTimeout(() => {
      if (panelRef.current?.contains(document.activeElement) || morePanelRef.current?.contains(document.activeElement)) return;
      setOpenGroup(undefined);
      setMoreOpen(false);
      setHoveredItem(undefined);
      hoverOpened.current = undefined;
    }, 150);
  };
  const enterItem = (item: MainNavigationItem, pointerType: string) => {
    if (compact || pointerType === "touch") return;
    cancelHoverClose();
    setHoveredItem(item.id);
    setMoreOpen(false);
    const group = isGroup(item);
    if (group && openGroup !== item.id) hoverOpened.current = "group";
    setOpenGroup(group ? item.id : undefined);
  };
  const closeGroup = (returnFocus: boolean) => {
    cancelHoverClose();
    if (returnFocus && openGroup) document.getElementById(groupButtonId(openGroup))?.focus();
    setOpenGroup(undefined);
    setHoveredItem(undefined);
    hoverOpened.current = undefined;
  };
  const closeMore = (returnFocus: boolean) => {
    cancelHoverClose();
    setMoreOpen(false);
    hoverOpened.current = undefined;
    if (returnFocus) document.getElementById(moreButtonId)?.focus();
  };
  const closeMenu = (returnFocus: boolean) => {
    setMenuOpen(false);
    setOpenGroup(undefined);
    if (returnFocus) document.getElementById(menuButtonId)?.focus();
  };
  const closeSearch = (returnFocus: boolean) => {
    setSearchOpen(false);
    if (returnFocus) document.getElementById(searchButtonId)?.focus();
  };
  useOutsidePointerDown(dropdownOpen, [navRef], () => closeGroup(false));
  useOutsidePointerDown(moreOpen, [utilityNavRef], () => closeMore(false));
  useOutsidePointerDown(hasMenu && menuOpen, [rootRef], () => closeMenu(false));
  useDocumentEscape(dropdownOpen || moreOpen, () => {
    if (openGroup) closeGroup(true);
    if (moreOpen) closeMore(true);
  });

  const navigate = (link: MainNavigationLink, event: MouseEvent<HTMLAnchorElement>) => {
    cancelHoverClose();
    setHoveredItem(undefined);
    setCurrent(link.id);
    onNavigate?.(link.id, link, event);
    setOpenGroup(undefined);
    setMoreOpen(false);
    if (compact) setMenuOpen(false);
  };

  const onNavKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key !== "Escape") return;
    if (openGroup) {
      event.preventDefault();
      event.stopPropagation();
      closeGroup(true);
    } else if (compact && menuOpen) {
      event.preventDefault();
      closeMenu(true);
    }
  };
  const onNavBlur = (event: FocusEvent<HTMLElement>) => {
    if (compact || !openGroup) return;
    const next = event.relatedTarget as Node | null;
    if (next && !navRef.current?.contains(next)) closeGroup(false);
  };

  const renderLink = (link: MainNavigationLink, className: string) => (
    <a className={className} href={link.href} aria-current={link.id === current ? "page" : undefined} onClick={(event) => navigate(link, event)}>
      <span className="uxms-main-navigation__link-label">{link.label}</span>
      {link.description && <span className="uxms-main-navigation__link-description">{link.description}</span>}
    </a>
  );
  const renderList = (links: MainNavigationLink[], props: { id?: string; hidden?: boolean; labelledBy?: string }) => (
    <ul role="list" id={props.id} className="uxms-main-navigation__sublist" hidden={props.hidden} aria-labelledby={props.labelledBy}>
      {links.map((link) => (
        <li key={link.id}>{renderLink(link, "uxms-main-navigation__sublink")}</li>
      ))}
    </ul>
  );
  const renderSections = (item: MainNavigationItem) =>
    (item.sections ?? []).map((section) => {
      const titleId = `${baseId}-section-${item.id}-${section.id}`;
      return (
        <div key={section.id} className="uxms-main-navigation__section">
          <span id={titleId} className="uxms-main-navigation__section-title">
            {section.title}
          </span>
          {renderList(section.links, { labelledBy: titleId })}
        </div>
      );
    });

  const renderGroup = (item: MainNavigationItem) => {
    const open = openGroup === item.id;
    const mega = Boolean(item.sections?.length);
    const panelId = `${baseId}-panel-${item.id}`;
    const currentInside = itemLinks(item).some((link) => link.id === current);
    let content: ReactNode = null;
    if (compact) {
      content = (
        <div id={panelId} className="uxms-main-navigation__expanded" hidden={!open}>
          {item.children?.length ? renderList(item.children, {}) : null}
          {renderSections(item)}
          {item.featured && renderList([{ id: item.featured.id, label: item.featured.title, href: item.featured.href, description: item.featured.description }], {})}
        </div>
      );
    } else if (open && mega) {
      content = (
        <div ref={panelRef} id={panelId} className="uxms-main-navigation__panel uxms-main-navigation__panel--mega">
          <div className="uxms-main-navigation__mega">
            <div className="uxms-main-navigation__mega-sections">{renderSections(item)}</div>
            {item.featured && (
              <div className="uxms-main-navigation__featured">
                <Card
                  interactive
                  href={item.featured.href}
                  titleLevel="h2"
                  eyebrow={item.featured.eyebrow}
                  title={item.featured.title}
                  media
                  mediaSrc={item.featured.mediaSrc}
                  mediaAlt={item.featured.mediaAlt}
                  mediaAspect="16:9"
                  onClick={(event) => {
                    if ((event.target as HTMLElement).closest("a")) navigate({ id: item.featured!.id, label: item.featured!.title, href: item.featured!.href }, event as unknown as MouseEvent<HTMLAnchorElement>);
                  }}
                >
                  {item.featured.description}
                </Card>
              </div>
            )}
          </div>
        </div>
      );
    } else if (open) {
      content = (
        <div ref={panelRef} id={panelId} className="uxms-main-navigation__panel" data-side={side}
          style={{ "--_shift": `${shift}px`, "--_panel-top": `${panelInsets.top}px`, "--_panel-bottom": `${panelInsets.bottom}px` } as CSSProperties}>
          {renderList(item.children ?? [], {})}
        </div>
      );
    }
    return (
      <li key={item.id} ref={open && !mega ? anchorRef : undefined} className={cx("uxms-main-navigation__item", mega && "uxms-main-navigation__item--mega")} data-item-id={item.id} data-current-inside={currentInside || undefined}
        onPointerEnter={(event) => enterItem(item, event.pointerType)} onPointerLeave={(event) => { if (!compact && event.pointerType !== "touch") leaveItem(); }}>
        <button
          id={groupButtonId(item.id)}
          type="button"
          className="uxms-main-navigation__link uxms-main-navigation__group-button"
          aria-expanded={open}
          aria-controls={compact || open ? panelId : undefined}
          onClick={() => {
            cancelHoverClose();
            if (open && hoverOpened.current !== "group") closeGroup(false);
            else setOpenGroup(item.id);
            hoverOpened.current = undefined;
          }}
        >
          <span className="uxms-main-navigation__link-label">{item.label}</span>
          <Icon name="nav.chevron-down" className="uxms-main-navigation__chevron" size="1em" />
        </button>
        {content}
      </li>
    );
  };

  const nav = (vertical: boolean) => (
    <nav ref={navRef} className="uxms-main-navigation__nav" aria-label={navName} onKeyDown={onNavKeyDown} onBlur={onNavBlur}>
      <ul role="list" className={cx("uxms-main-navigation__items", vertical && "uxms-main-navigation__items--vertical")}>
        {items.map((item) =>
          isGroup(item) ? (
            renderGroup(item)
          ) : (
            <li key={item.id} className="uxms-main-navigation__item" data-item-id={item.id}
              onPointerEnter={(event) => enterItem(item, event.pointerType)} onPointerLeave={(event) => { if (!compact && event.pointerType !== "touch") leaveItem(); }}>
              {renderLink({ id: item.id, label: item.label, href: item.href ?? "#" }, "uxms-main-navigation__link")}
            </li>
          ),
        )}
      </ul>
    </nav>
  );

  const searchInput = (id?: string) =>
    search ?? <SearchInput id={id} className="uxms-main-navigation__search-input" label={searchLabel} labelHidden placeholder={searchPlaceholder} size="sm" onSearch={onSearch} />;

  // More: the utility links that do not fit their row, in a dropdown that closes on Escape (focus returns to More).
  const renderMore = () => (
    <li ref={moreAnchorRef} className="uxms-main-navigation__utility-item" data-current-inside={overflowLinks.some((link) => link.id === current) || undefined}
      onPointerEnter={(event) => {
        if (event.pointerType === "touch") return;
        cancelHoverClose();
        closeGroup(false);
        if (!moreOpen) hoverOpened.current = "more";
        setMoreOpen(true);
      }} onPointerLeave={(event) => { if (event.pointerType !== "touch") leaveItem(); }}>
      <button
        id={moreButtonId}
        type="button"
        className="uxms-main-navigation__utility-link uxms-main-navigation__utility-more"
        aria-expanded={moreOpen}
        aria-controls={moreOpen ? morePanelId : undefined}
        onClick={() => {
          cancelHoverClose();
          if (moreOpen && hoverOpened.current !== "more") closeMore(false);
          else setMoreOpen(true);
          hoverOpened.current = undefined;
        }}
      >
        <span className="uxms-main-navigation__link-label">{moreLabel}</span>
        <Icon name="nav.chevron-down" className="uxms-main-navigation__chevron" size="1em" />
      </button>
      {moreOpen && (
        <div ref={morePanelRef} id={morePanelId} className="uxms-main-navigation__panel" data-side={morePlacement.side} style={{ "--_shift": `${morePlacement.shift}px` } as CSSProperties}>
          {renderList(overflowLinks, {})}
        </div>
      )}
    </li>
  );

  const utilityNav = (vertical: boolean) => (
    <nav
      ref={vertical ? undefined : utilityNavRef}
      className="uxms-main-navigation__utility-nav"
      aria-label={utilityLabel}
      onKeyDown={(event) => {
        if (event.key === "Escape" && moreOpen) {
          event.preventDefault();
          event.stopPropagation();
          closeMore(true);
        }
      }}
      onBlur={(event) => {
        const next = event.relatedTarget as Node | null;
        if (moreOpen && next && !utilityNavRef.current?.contains(next)) setMoreOpen(false);
      }}
    >
      <ul role="list" className={cx("uxms-main-navigation__utility-links", vertical && "uxms-main-navigation__utility-links--vertical")}>
        {(vertical ? utilityLinks : utilityLinks.slice(0, visibleLinks)).map((link) => (
          <li key={link.id} className="uxms-main-navigation__utility-item">
            {renderLink(link, "uxms-main-navigation__utility-link")}
          </li>
        ))}
        {!vertical && overflowLinks.length > 0 && renderMore()}
      </ul>
      {!vertical && (
        <div className="uxms-main-navigation__measure" aria-hidden="true">
          <ul ref={measureRef} className="uxms-main-navigation__utility-links">
            {utilityLinks.map((link) => (
              <li key={link.id} className="uxms-main-navigation__utility-item">
                <span className="uxms-main-navigation__utility-link" aria-current={link.id === current ? "page" : undefined}>
                  {link.label}
                </span>
              </li>
            ))}
            <li className="uxms-main-navigation__utility-item">
              <span className="uxms-main-navigation__utility-link uxms-main-navigation__utility-more">
                {moreLabel}
                <Icon name="nav.chevron-down" className="uxms-main-navigation__chevron" size="1em" />
              </span>
            </li>
          </ul>
        </div>
      )}
    </nav>
  );

  const brandContent = brand ?? (
    <a className="uxms-main-navigation__brand-link" href={brandHref}>
      <Logo className="uxms-main-navigation__logo" size={logoScale} tone={isTransparent ? "mono" : "brand"} />
      <Logo className="uxms-main-navigation__logo-mark" variant="mark" size={logoScale} tone={isTransparent ? "mono" : "brand"} />
      <span className="uxms-visually-hidden">{siteName || "Home"}</span>
    </a>
  );

  const utilityActionButtons = (
    <>
      {actionList.map((action, index) =>
        isIconAction(action) ? (
          <Button key={`${action.id}-${index}`} variant="tertiary" size="sm" iconOnly iconStart={action.icon} ariaLabel={action.label} title={action.label} onClick={() => onUtilityAction?.(action.id, action)} />
        ) : (
          <Button key={`${action.id}-${index}`} variant="tertiary" size="sm" label={action.label} onClick={() => onUtilityAction?.(action.id, action)} />
        ),
      )}
      {utilityActions}
    </>
  );

  // Order: utility links (main row), search, extra actions, utility actions, secondary action, call to action, Menu.
  const actionButtons = (
    <>
      {searchMode === "button" && (
        <Button
          id={searchButtonId}
          className="uxms-main-navigation__search-button"
          variant="tertiary"
          size="sm"
          iconOnly
          iconStart={searchOpen ? "action.close" : "action.search"}
          ariaLabel={searchLabel}
          aria-expanded={searchOpen}
          aria-controls={searchRowId}
          onClick={() => (searchOpen ? closeSearch(false) : setSearchOpen(true))}
        />
      )}
      {actions}
      {actionsOnRow && utilityActionButtons}
      {!compact && secondary && <Button className="uxms-main-navigation__secondary" variant="tertiary" size="sm" label={secondary} onClick={onSecondaryAction} />}
      {cta && <Button className="uxms-main-navigation__cta" variant="primary" size="sm" label={cta} onClick={onAction} />}
      {hasMenu && (
        <Button
          id={menuButtonId}
          className="uxms-main-navigation__menu-button"
          variant="tertiary"
          size="sm"
          iconOnly
          iconStart={menuOpen ? "action.close" : "nav.menu"}
          ariaLabel={menuLabel}
          aria-expanded={menuOpen}
          aria-controls={menuId}
          onClick={() => (menuOpen ? closeMenu(false) : setMenuOpen(true))}
          onKeyDown={(event: KeyboardEvent<HTMLButtonElement>) => {
            if (event.key === "Escape" && menuOpen) {
              event.preventDefault();
              closeMenu(true);
            }
          }}
        />
      )}
    </>
  );
  const actionsContent = (
    <div className="uxms-main-navigation__actions">
      {isTransparent ? <DarkSurface>{actionButtons}</DarkSurface> : actionButtons}
    </div>
  );

  const utilityBar = showBar && (
    <div className="uxms-main-navigation__utility" data-dark={darkBar || undefined}>
      {linksInBar && utilityNav(false)}
      {actionsInBar && <div className="uxms-main-navigation__utility-actions">{utilityActionButtons}</div>}
    </div>
  );

  const header = (
    <header
      {...rest}
      ref={rootRef}
      className={cx("uxms-main-navigation", className)}
      style={mergeStyle(tokens, style)}
      data-sticky={isSticky || undefined}
      data-scroll-hidden={autoHide && scrollHidden && !interacting || undefined}
      data-transparent={isTransparent || undefined}
      data-density={values["navigationDensity"] as string}
      data-indicator={indicatorShown || undefined}
      onFocusCapture={event => { setScrollHidden(false); rest.onFocusCapture?.(event); }}
      data-compact={compact || undefined}
      data-layout={layout}
      data-align={align}
      data-utility-links={linksPlacement}
      data-uppercase={caps || undefined}
    >
      {utilityBar && (darkBar ? <DarkSurface>{utilityBar}</DarkSurface> : utilityBar)}
      <div ref={barRef} className="uxms-main-navigation__bar">
        <div className="uxms-main-navigation__brand">{brandContent}</div>
        {!compact && layout === "single" && items.length > 0 && nav(false)}
        {!compact && searchMode === "field" && <div className="uxms-main-navigation__search">{searchInput()}</div>}
        {linksOnRow && utilityNav(false)}
        {actionsContent}
      </div>
      {!compact && layout === "stacked" && items.length > 0 && <div className="uxms-main-navigation__row">{nav(false)}</div>}
      {searchMode === "button" && (
        <div ref={searchRowRef} id={searchRowId} className="uxms-main-navigation__search-row" hidden={!searchOpen}
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              event.preventDefault();
              closeSearch(true);
            }
          }}
        >
          {searchOpen && searchInput()}
        </div>
      )}
      {hasMenu && (
        <div id={menuId} className="uxms-main-navigation__menu" hidden={!menuOpen}>
          {searchMode === "field" && <div className="uxms-main-navigation__search">{searchInput()}</div>}
          {items.length > 0 && nav(true)}
          {iconsInMenu && actionsShown && <div className="uxms-main-navigation__menu-icon-actions">{utilityActionButtons}</div>}
          {secondary && <Button className="uxms-main-navigation__secondary" variant="secondary" size="md" fullWidth label={secondary} onClick={onSecondaryAction} />}
          {linksShown && <div className="uxms-main-navigation__menu-utility">{utilityNav(true)}</div>}
        </div>
      )}
      {!compact && indicatorShown && <span className="uxms-main-navigation__indicator" aria-hidden="true" hidden={!indicator?.width}
        style={{ width: indicator?.width, transform: `translateX(${indicator?.x ?? 0}px)` }} />}
    </header>
  );
  return header;
}
