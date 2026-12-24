import { useId, useRef, useState, type CSSProperties, type HTMLAttributes, type KeyboardEvent, type MouseEvent, type ReactNode } from "react";
import { Button } from "../Button.js";
import { Icon } from "../Icon.js";
import { Logo } from "../Logo.js";
import { SearchInput } from "../composites/SearchInput.js";
import { Avatar } from "../primitives-display/Avatar.js";
import { Badge } from "../primitives-display/Badge.js";
import { IconButton } from "../primitives-forms/IconButton.js";
import { Menu, type MenuCloseReason, type MenuItem, type MenuSelectableItem } from "../primitives-navigation/Menu.js";
import { definedProps, useComponentProps } from "../runtime.js";
import { cx, mergeStyle, remInPx, useControllableState, useElementWidth, useOutsidePointerDown, useOverlayPlacement } from "./internal.js";

export interface TopBarLink {
  id: string;
  label: string;
  href: string;
}

export interface TopBarUser {
  name: string;
  email?: string;
  /** Photo URL; initials are shown without it. */
  src?: string;
}

export interface TopBarProps extends Omit<HTMLAttributes<HTMLElement>, "title"> {
  /** Accessible name of the primary navigation landmark. */
  label?: string;
  /** Product name shown by the default brand. */
  title?: string;
  /** Replaces the default brand (mark and product name). */
  brand?: ReactNode;
  /** Makes the default brand a link, usually to the home page. */
  brandHref?: string;
  links?: TopBarLink[];
  /** Id of the current page link (aria-current="page"); controlled when given. */
  currentId?: string;
  defaultCurrentId?: string;
  onNavigate?: (id: string, link: TopBarLink, event: MouseEvent<HTMLAnchorElement>) => void;
  /** Render the default SearchInput (schema `showSearch`). */
  showSearch?: boolean;
  /** Custom search content; replaces the default SearchInput. */
  search?: ReactNode;
  searchLabel?: string;
  searchPlaceholder?: string;
  onSearch?: (value: string) => void;
  /** Replaces the default notifications button. */
  actions?: ReactNode;
  /** Unread notifications shown on the notifications button (0 hides the badge). */
  count?: number;
  notificationsLabel?: string;
  /** Word read after the count, e.g. "Notifications, 3 unread". */
  unreadLabel?: string;
  onNotificationsClick?: () => void;
  /** Signed-in person; `null` hides the account menu. */
  user?: TopBarUser | null;
  userMenuItems?: MenuItem[];
  onUserAction?: (id: string, item: MenuSelectableItem) => void;
  /** Accessible name of the avatar button (default "Account menu, <name>"). */
  userMenuLabel?: string;
  /** Stays pinned to the top of the scroll container (schema `sticky`). */
  sticky?: boolean;
  elevation?: string;
  /** Name of the button that reveals the links on narrow widths. */
  menuLabel?: string;
  /** Width (rem) below which the links collapse behind the menu button. */
  compactBelow?: number;
  recipe?: string;
}

export const DEFAULT_TOP_BAR_LINKS: TopBarLink[] = [
  { id: "overview", label: "Overview", href: "#overview" },
  { id: "projects", label: "Projects", href: "#projects" },
  { id: "reports", label: "Reports", href: "#reports" },
  { id: "team", label: "Team", href: "#team" },
];

export const DEFAULT_TOP_BAR_USER: TopBarUser = { name: "Dana Kim", email: "dana.kim@acme.example" };

export const DEFAULT_USER_MENU_ITEMS: MenuItem[] = [
  { id: "profile", label: "Profile", icon: "object.user" },
  { id: "settings", label: "Settings", icon: "action.settings" },
  { type: "separator" },
  { id: "sign-out", label: "Sign out", icon: "action.sign-out" },
];

/**
 * Application header (banner landmark). Primary links mark the current page with aria-current="page" and,
 * below `compactBelow` rem of available width, collapse behind a "Menu" disclosure button. The avatar is
 * a WAI-ARIA menu button: Enter, Space or ArrowDown open the menu, Escape returns focus to the avatar.
 */
export function TopBar({
  label,
  title,
  brand,
  brandHref,
  links = DEFAULT_TOP_BAR_LINKS,
  currentId,
  defaultCurrentId,
  onNavigate,
  showSearch,
  search,
  searchLabel = "Search",
  searchPlaceholder = "Search projects, people, files…",
  onSearch,
  actions,
  count,
  notificationsLabel = "Notifications",
  unreadLabel = "unread",
  onNotificationsClick,
  user = DEFAULT_TOP_BAR_USER,
  userMenuItems = DEFAULT_USER_MENU_ITEMS,
  onUserAction,
  userMenuLabel,
  sticky,
  elevation,
  menuLabel = "Menu",
  compactBelow = 48,
  recipe,
  className,
  style,
  ...rest
}: TopBarProps) {
  const { values, style: tokens } = useComponentProps("top-bar", definedProps({ label, title, showSearch, count, sticky, elevation }), recipe);
  const baseId = `uxms-top-bar${useId().replace(/:/g, "")}`;
  const rootRef = useRef<HTMLElement>(null);
  const width = useElementWidth(rootRef);
  const compact = width !== undefined && width < compactBelow * remInPx();
  const fallbackCurrent = links === DEFAULT_TOP_BAR_LINKS ? "projects" : undefined;
  const [current, setCurrent] = useControllableState<string | undefined>(currentId, defaultCurrentId ?? fallbackCurrent);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuButtonId = `${baseId}-menu-button`;
  const menuId = `${baseId}-links`;
  const menuRef = useRef<HTMLDivElement>(null);
  const navName = (values["label"] as string) || undefined;
  const productName = (values["title"] as string) ?? "";
  const unread = Math.max(0, Math.floor(Number(values["count"]) || 0));

  const closeMenu = (returnFocus: boolean) => {
    setMenuOpen(false);
    if (returnFocus) document.getElementById(menuButtonId)?.focus();
  };
  useOutsidePointerDown(compact && menuOpen, [menuRef], () => closeMenu(false));

  const renderLinks = (vertical: boolean) => (
    <ul role="list" className={cx("uxms-top-bar__links", vertical && "uxms-top-bar__links--vertical")}>
      {links.map((link) => (
        <li key={link.id}>
          <a
            className="uxms-top-bar__link"
            href={link.href}
            aria-current={link.id === current ? "page" : undefined}
            onClick={(event) => {
              setCurrent(link.id);
              onNavigate?.(link.id, link, event);
              if (vertical) closeMenu(false);
            }}
          >
            {link.label}
          </a>
        </li>
      ))}
    </ul>
  );

  const brandContent = (
    <>
      <Logo variant="mark" className="uxms-top-bar__mark" size="var(--uxms-component-top-bar-brand-mark-size)" />
      <span className="uxms-top-bar__product">{productName}</span>
    </>
  );

  const searchContent =
    search ??
    (values["showSearch"] === true ? (
      <SearchInput className="uxms-top-bar__search-input" label={searchLabel} labelHidden placeholder={searchPlaceholder} size="sm" onSearch={onSearch} />
    ) : null);

  return (
    <header
      {...rest}
      ref={rootRef}
      className={cx("uxms-top-bar", className)}
      style={mergeStyle(tokens, style)}
      data-sticky={values["sticky"] === true || undefined}
      data-compact={compact || undefined}
    >
      <div className="uxms-top-bar__bar">
        {compact && links.length > 0 && (
          <Button
            id={menuButtonId}
            className="uxms-top-bar__menu-button"
            appearance="ghost"
            size="sm"
            iconStart={menuOpen ? "action.close" : "nav.menu"}
            label={menuLabel}
            aria-expanded={menuOpen}
            aria-controls={menuId}
            onClick={() => setMenuOpen((open) => !open)}
            onKeyDown={(event: KeyboardEvent<HTMLButtonElement>) => {
              if (event.key === "Escape" && menuOpen) {
                event.preventDefault();
                closeMenu(true);
              }
            }}
          />
        )}
        <div className="uxms-top-bar__brand">
          {brand ??
            (brandHref ? (
              <a className="uxms-top-bar__brand-link" href={brandHref}>
                {brandContent}
              </a>
            ) : (
              <span className="uxms-top-bar__brand-link">{brandContent}</span>
            ))}
        </div>
        {!compact && links.length > 0 && (
          <nav className="uxms-top-bar__nav" aria-label={navName}>
            {renderLinks(false)}
          </nav>
        )}
        {searchContent && <div className="uxms-top-bar__search">{searchContent}</div>}
        <div className="uxms-top-bar__actions">
          {actions ?? (
            <span className="uxms-top-bar__notifications">
              <IconButton
                iconStart="object.bell"
                appearance="ghost"
                size="md"
                label={unread > 0 ? `${notificationsLabel}, ${unread} ${unreadLabel}` : notificationsLabel}
                onClick={onNotificationsClick}
              />
              {unread > 0 && <Badge className="uxms-top-bar__count" count={unread} size="sm" badgeVariant="solid" tone="tone.danger" aria-hidden="true" />}
            </span>
          )}
          {user && <TopBarUserMenu user={user} items={userMenuItems} onAction={onUserAction} label={userMenuLabel ?? `Account menu, ${user.name}`} baseId={baseId} />}
        </div>
      </div>
      {compact && links.length > 0 && (
        <div ref={menuRef} className="uxms-top-bar__menu" hidden={!menuOpen}>
          <nav
            id={menuId}
            className="uxms-top-bar__menu-nav"
            aria-label={navName}
            onKeyDown={(event) => {
              if (event.key === "Escape") {
                event.preventDefault();
                closeMenu(true);
              }
            }}
          >
            {renderLinks(true)}
          </nav>
        </div>
      )}
    </header>
  );
}

function TopBarUserMenu({ user, items, onAction, label, baseId }: { user: TopBarUser; items: MenuItem[]; onAction: TopBarProps["onUserAction"]; label: string; baseId: string }) {
  const [open, setOpen] = useState(false);
  const [focusTarget, setFocusTarget] = useState<"first" | "last" | false>(false);
  const rootRef = useRef<HTMLSpanElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const triggerId = `${baseId}-user`;
  const menuId = `${baseId}-user-menu`;
  const { side, shift } = useOverlayPlacement(open, rootRef, panelRef, "bottom", 4);

  const openMenu = (focus: "first" | "last") => {
    setFocusTarget(focus);
    setOpen(true);
  };
  const close = (returnFocus: boolean) => {
    setOpen(false);
    setFocusTarget(false);
    if (returnFocus) document.getElementById(triggerId)?.focus();
  };
  useOutsidePointerDown(open, [rootRef], () => close(false));

  const onMenuClose = (reason: MenuCloseReason, event?: KeyboardEvent<HTMLDivElement>) => {
    if (reason === "tab" && event?.shiftKey) event.preventDefault();
    close(true);
  };

  return (
    <span ref={rootRef} className="uxms-top-bar__user" data-state={open ? "open" : "closed"}>
      <button
        id={triggerId}
        type="button"
        className="uxms-top-bar__user-trigger"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        aria-label={label}
        onClick={() => (open ? close(false) : openMenu("first"))}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault();
            openMenu(event.key === "ArrowDown" ? "first" : "last");
          } else if (event.key === "Escape" && open) {
            event.preventDefault();
            event.stopPropagation();
            close(true);
          }
        }}
      >
        <Avatar label={user.name} src={user.src} size="sm" aria-hidden="true" />
        <Icon name="nav.chevron-down" className="uxms-top-bar__user-chevron" size="1em" />
      </button>
      {open && (
        <div ref={panelRef} className="uxms-top-bar__user-panel" data-side={side} style={{ "--_shift": `${shift}px` } as CSSProperties}>
          <div className="uxms-top-bar__user-summary">
            <span className="uxms-top-bar__user-name">{user.name}</span>
            {user.email && <span className="uxms-top-bar__user-email">{user.email}</span>}
          </div>
          <Menu id={menuId} aria-labelledby={triggerId} items={items} size="md" onAction={onAction} onClose={onMenuClose} initialFocus={focusTarget} />
        </div>
      )}
    </span>
  );
}
