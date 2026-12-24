import { useEffect, useId, useMemo, useRef, useState, type HTMLAttributes, type MouseEvent, type ReactNode } from "react";
import { Button } from "../Button.js";
import { Icon } from "../Icon.js";
import { Logo } from "../Logo.js";
import { NavigationItem } from "../primitives-navigation/NavigationItem.js";
import { Tooltip } from "../primitives-navigation/Tooltip.js";
import { definedProps, useComponentProps } from "../runtime.js";
import { cx, mergeStyle, useControllableState, useOpenState } from "./internal.js";

export interface SideNavigationItem {
  id: string;
  label: string;
  /** Icon alias; top-level items need one so the collapsed rail stays recognisable. */
  icon?: string;
  /** Destination. Items with `items` are disclosure buttons and ignore it. */
  href?: string;
  /** Count badge (0 hides it), read with `countLabel`, e.g. "Inbox 12 unread". */
  count?: number;
  countLabel?: string;
  disabled?: boolean;
  /** Nested items, shown by a disclosure button that expands automatically around the current page. */
  items?: SideNavigationItem[];
}

export interface SideNavigationSection {
  id?: string;
  /** Visible group title; it also names the list. */
  title?: string;
  items: SideNavigationItem[];
}

export interface SideNavigationProps extends Omit<HTMLAttributes<HTMLElement>, "title"> {
  /** Accessible name of the navigation landmark, e.g. "Main". */
  label?: string;
  /** Product name shown in the default header. */
  title?: string;
  /** Replaces the default header (product mark and name). */
  header?: ReactNode;
  /** Content above the collapse toggle, e.g. help and account links. */
  footer?: ReactNode;
  sections?: SideNavigationSection[];
  /** Id of the current page (aria-current="page"); controlled when given. */
  currentId?: string;
  defaultCurrentId?: string;
  /** Called when a destination is chosen. */
  onNavigate?: (id: string, item: SideNavigationItem, event: MouseEvent<HTMLElement>) => void;
  /** Icon rail (schema); controlled when used with onCollapsedChange. */
  collapsed?: boolean;
  defaultCollapsed?: boolean;
  onCollapsedChange?: (collapsed: boolean) => void;
  /** Show the collapse toggle (default true). */
  collapsible?: boolean;
  collapseLabel?: string;
  expandLabel?: string;
  shape?: string;
  elevation?: string;
  /** Tone of the current item (passed to NavigationItem). */
  tone?: string;
  recipe?: string;
}

export const DEFAULT_SIDE_NAVIGATION_SECTIONS: SideNavigationSection[] = [
  {
    id: "workspace",
    items: [
      { id: "dashboard", label: "Dashboard", icon: "object.dashboard", href: "#dashboard" },
      { id: "inbox", label: "Inbox", icon: "object.inbox", href: "#inbox", count: 12, countLabel: "unread" },
      {
        id: "projects",
        label: "Projects",
        icon: "object.folder",
        items: [
          { id: "website", label: "Website redesign", href: "#website" },
          { id: "mobile", label: "Mobile app", href: "#mobile", count: 3, countLabel: "open tasks" },
          { id: "brand", label: "Brand refresh", href: "#brand" },
        ],
      },
      { id: "calendar", label: "Calendar", icon: "object.calendar", href: "#calendar" },
    ],
  },
  {
    id: "insights",
    title: "Insights",
    items: [
      { id: "reports", label: "Reports", icon: "object.chart", href: "#reports" },
      { id: "team", label: "Team", icon: "object.team", href: "#team" },
    ],
  },
];

function containsId(item: SideNavigationItem, id: string | undefined): boolean {
  if (!id) return false;
  return item.id === id || (item.items ?? []).some((child) => containsId(child, id));
}

function groupsAround(sections: SideNavigationSection[], id: string | undefined): string[] {
  const out: string[] = [];
  const visit = (items: SideNavigationItem[]) => {
    for (const item of items) {
      if (item.items?.length && containsId(item, id) && item.id !== id) {
        out.push(item.id);
        visit(item.items);
      }
    }
  };
  for (const section of sections) visit(section.items);
  return out;
}

/**
 * Side navigation landmark. Destinations are links (aria-current="page" on the current one); nested groups
 * are disclosure buttons (aria-expanded) that open automatically around the current page. The collapse
 * toggle turns the panel into an icon rail whose items show their names as tooltips. Keyboard: plain Tab
 * order, as recommended for site navigation (no arrow-key model).
 */
export function SideNavigation({
  label,
  title,
  header,
  footer,
  sections = DEFAULT_SIDE_NAVIGATION_SECTIONS,
  currentId,
  defaultCurrentId,
  onNavigate,
  collapsed,
  defaultCollapsed,
  onCollapsedChange,
  collapsible = true,
  collapseLabel = "Collapse navigation",
  expandLabel = "Expand navigation",
  shape,
  elevation,
  tone,
  recipe,
  className,
  style,
  ...rest
}: SideNavigationProps) {
  const { values, style: tokens } = useComponentProps("side-navigation", definedProps({ label, title, collapsed, shape, elevation }), recipe);
  const [isCollapsed, setCollapsed] = useOpenState(collapsed, defaultCollapsed ?? values["collapsed"] === true, onCollapsedChange);
  const fallbackCurrent = sections === DEFAULT_SIDE_NAVIGATION_SECTIONS ? "dashboard" : undefined;
  const [current, setCurrent] = useControllableState<string | undefined>(currentId, defaultCurrentId ?? fallbackCurrent);
  const baseId = `uxms-side-navigation${useId().replace(/:/g, "")}`;
  const bodyId = `${baseId}-body`;
  const toggleId = `${baseId}-toggle`;
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set(groupsAround(sections, current)));
  const refocus = useRef<string | null>(null);
  const productName = (values["title"] as string) ?? "";

  // Groups open around the current page whenever it changes (others keep their state).
  const around = useMemo(() => groupsAround(sections, current).join("|"), [sections, current]);
  useEffect(() => {
    if (!around) return;
    setExpanded((open) => {
      const missing = around.split("|").filter((id) => !open.has(id));
      return missing.length ? new Set([...open, ...missing]) : open;
    });
  }, [around]);

  // Switching between the rail and the full panel re-creates rows (tooltips wrap them), so focus is put back.
  useEffect(() => {
    if (!refocus.current) return;
    document.getElementById(refocus.current)?.focus();
    refocus.current = null;
  });

  const toggleGroup = (id: string, buttonId: string) => {
    if (isCollapsed) {
      // In the rail a group cannot show its children, so it opens the full panel with the group expanded.
      setExpanded((open) => new Set([...open, id]));
      refocus.current = buttonId;
      setCollapsed(false);
      return;
    }
    setExpanded((open) => {
      const next = new Set(open);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const withTooltip = (node: ReactNode, text: string, key: string) =>
    isCollapsed ? (
      <Tooltip key={key} label={text} placement="end" className="uxms-side-navigation__tooltip">
        {node}
      </Tooltip>
    ) : (
      node
    );

  const renderItem = (item: SideNavigationItem, depth: number): ReactNode => {
    const icon = item.icon ?? "none";
    const children = item.items ?? [];
    if (children.length > 0) {
      const buttonId = `${baseId}-${item.id}`;
      const listId = `${buttonId}-items`;
      const isOpen = expanded.has(item.id) && !isCollapsed;
      const holdsCurrent = containsId(item, current);
      return (
        <li key={item.id} className="uxms-side-navigation__group" data-current-inside={holdsCurrent || undefined}>
          {withTooltip(
            <NavigationItem
              id={buttonId}
              className="uxms-side-navigation__group-button"
              label={item.label}
              iconStart={icon}
              collapsed={isCollapsed}
              depth={depth}
              tone={tone}
              shape={values["shape"] as string}
              disabled={item.disabled}
              title=""
              aria-expanded={isOpen}
              aria-controls={isCollapsed ? undefined : listId}
              onClick={() => toggleGroup(item.id, buttonId)}
            >
              <Icon name="nav.chevron-down" className="uxms-side-navigation__chevron" size="1em" />
            </NavigationItem>,
            item.label,
            `${item.id}-tip`,
          )}
          {!isCollapsed && (
            <ul id={listId} role="list" className="uxms-side-navigation__list uxms-side-navigation__list--nested" hidden={!isOpen}>
              {children.map((child) => renderItem(child, depth + 1))}
            </ul>
          )}
        </li>
      );
    }
    const isCurrent = item.id === current;
    return (
      <li key={item.id}>
        {withTooltip(
          <NavigationItem
            id={`${baseId}-${item.id}`}
            href={item.href ?? `#${item.id}`}
            label={item.label}
            iconStart={icon}
            count={item.count}
            countLabel={item.countLabel}
            selected={isCurrent}
            disabled={item.disabled}
            collapsed={isCollapsed}
            depth={depth}
            tone={tone}
            shape={values["shape"] as string}
            title=""
            onClick={(event) => {
              setCurrent(item.id);
              onNavigate?.(item.id, item, event);
            }}
          />,
          item.label,
          `${item.id}-tip`,
        )}
      </li>
    );
  };

  const toggleText = isCollapsed ? expandLabel : collapseLabel;

  return (
    <nav
      {...rest}
      aria-label={(values["label"] as string) || undefined}
      className={cx("uxms-side-navigation", className)}
      style={mergeStyle(tokens, style)}
      data-collapsed={isCollapsed || undefined}
    >
      <div className="uxms-side-navigation__header">
        {header ?? (
          <span className="uxms-side-navigation__brand">
            <Logo variant="mark" className="uxms-side-navigation__mark" size="var(--uxms-component-side-navigation-brand-mark-size)" />
            <span className={isCollapsed ? "uxms-visually-hidden" : "uxms-side-navigation__product"}>{productName}</span>
          </span>
        )}
      </div>
      <div id={bodyId} className="uxms-side-navigation__body">
        {sections.map((section, index) => {
          const titleId = `${baseId}-section-${section.id ?? index}`;
          return (
            <div key={section.id ?? index} className="uxms-side-navigation__section">
              {section.title && (
                <p id={titleId} className={isCollapsed ? "uxms-visually-hidden" : "uxms-side-navigation__section-title"}>
                  {section.title}
                </p>
              )}
              <ul role="list" className="uxms-side-navigation__list" aria-labelledby={section.title ? titleId : undefined}>
                {section.items.map((item) => renderItem(item, 0))}
              </ul>
            </div>
          );
        })}
      </div>
      {(footer || collapsible) && (
        <div className="uxms-side-navigation__footer">
          {footer && <div className="uxms-side-navigation__footer-content">{footer}</div>}
          {collapsible &&
            withTooltip(
            <Button
              id={toggleId}
              className="uxms-side-navigation__toggle"
              appearance="ghost"
              size="sm"
              iconStart="nav.sidebar"
              iconOnly={isCollapsed}
              ariaLabel={toggleText}
              label={toggleText}
              aria-expanded={!isCollapsed}
              aria-controls={bodyId}
              onClick={() => {
                refocus.current = toggleId;
                setCollapsed(!isCollapsed);
              }}
            />,
              toggleText,
              "toggle-tip",
            )}
        </div>
      )}
    </nav>
  );
}
