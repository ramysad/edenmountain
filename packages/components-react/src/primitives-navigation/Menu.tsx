import { Fragment, useEffect, useId, useMemo, useRef, useState, type HTMLAttributes, type KeyboardEvent } from "react";
import { Icon } from "../Icon.js";
import { DarkSurface, definedProps, useComponentProps } from "../runtime.js";
import { cx, mergeStyle } from "./internal.js";

export interface MenuActionItem {
  type?: "item";
  id: string;
  label: string;
  icon?: string;
  disabled?: boolean;
  /** Destructive action, shown in the danger tone. */
  danger?: boolean;
  /** Visible shortcut hint, e.g. "⌘D" (hidden from assistive technology). */
  shortcut?: string;
  /** Machine-readable shortcut for aria-keyshortcuts, e.g. "Meta+D". */
  keyshortcuts?: string;
}

export interface MenuCheckboxItem extends Omit<MenuActionItem, "type" | "danger"> {
  type: "checkbox";
  checked?: boolean;
}

/** Radio items in the same group (or at the top level) form one single-choice set. */
export interface MenuRadioItem extends Omit<MenuActionItem, "type" | "danger"> {
  type: "radio";
  checked?: boolean;
}

export interface MenuSeparatorItem {
  type: "separator";
  id?: string;
}

export type MenuEntry = MenuActionItem | MenuCheckboxItem | MenuRadioItem | MenuSeparatorItem;

export interface MenuGroupItem {
  type: "group";
  id?: string;
  label: string;
  items: MenuEntry[];
}

export type MenuItem = MenuEntry | MenuGroupItem;
export type MenuSelectableItem = MenuActionItem | MenuCheckboxItem | MenuRadioItem;
export type MenuCloseReason = "escape" | "tab" | "select";

export const DEFAULT_MENU_ITEMS: MenuItem[] = [
  { id: "edit", label: "Edit", icon: "action.edit", shortcut: "⌘E", keyshortcuts: "Meta+E" },
  { id: "duplicate", label: "Duplicate", icon: "action.copy", shortcut: "⌘D", keyshortcuts: "Meta+D" },
  { id: "share", label: "Copy link", icon: "object.link" },
  { id: "archive", label: "Move to archive", icon: "object.folder", disabled: true },
  { type: "separator" },
  { id: "delete", label: "Delete", icon: "action.delete", danger: true },
];

function isSelectable(entry: MenuItem): entry is MenuSelectableItem {
  return entry.type === undefined || entry.type === "item" || entry.type === "checkbox" || entry.type === "radio";
}

/** Selectable items in visual order, each with the key of the radio set it belongs to. */
export function flattenMenuItems(items: MenuItem[]): Array<{ item: MenuSelectableItem; set: string }> {
  const out: Array<{ item: MenuSelectableItem; set: string }> = [];
  items.forEach((entry, index) => {
    if (entry.type === "group") entry.items.forEach((child) => isSelectable(child) && out.push({ item: child, set: `group-${entry.id ?? index}` }));
    else if (isSelectable(entry)) out.push({ item: entry, set: "root" });
  });
  return out;
}

/** Initial checked state of every checkbox and radio item. */
export function initialMenuChecked(items: MenuItem[]): Record<string, boolean> {
  const out: Record<string, boolean> = {};
  for (const { item } of flattenMenuItems(items)) if (item.type === "checkbox" || item.type === "radio") out[item.id] = item.checked === true;
  return out;
}

export interface MenuProps extends Omit<HTMLAttributes<HTMLDivElement>, "onKeyDown"> {
  items?: MenuItem[];
  /** Accessible name (ignored when aria-labelledby is given, e.g. by a menu button). */
  label?: string;
  size?: "sm" | "md" | "lg";
  shape?: string;
  elevation?: string;
  /** Called when an item is activated (click, Enter or Space); disabled items never activate. */
  onAction?: (id: string, item: MenuSelectableItem) => void;
  /** Controlled checked state of checkbox/radio items, keyed by item id. */
  checked?: Record<string, boolean>;
  /** Receives the toggled item and the complete next checked map (radio siblings are cleared). */
  onCheckedChange?: (id: string, checked: boolean, next: Record<string, boolean>) => void;
  /** Move focus to the first or last item when the menu mounts (menu buttons, context menus). */
  initialFocus?: "first" | "last" | false;
  /**
   * Disabled items are skipped by Arrow keys, Home/End and typeahead by default. Set true to keep them
   * focusable (the APG recommendation for discoverability); they are still never activated.
   */
  disabledFocusable?: boolean;
  /** Escape, Tab, or an activation that should close a popup menu. Standalone menus can ignore it. */
  onClose?: (reason: MenuCloseReason, event?: KeyboardEvent<HTMLDivElement>) => void;
  recipe?: string;
}

/**
 * WAI-ARIA menu with a roving tab stop: Arrow Up/Down wrap, Home/End jump, a printable character moves to
 * the next item starting with it, Enter and Space activate (Space toggles checkbox/radio items in place).
 */
export function Menu(props: MenuProps) {
  return (
    <DarkSurface>
      <MenuSurface {...props} />
    </DarkSurface>
  );
}

function MenuSurface({
  items = DEFAULT_MENU_ITEMS,
  label,
  size,
  shape,
  elevation,
  onAction,
  checked,
  onCheckedChange,
  initialFocus = false,
  disabledFocusable = false,
  onClose,
  recipe,
  className,
  style,
  id,
  ...rest
}: MenuProps) {
  const { values, style: tokens } = useComponentProps("menu", definedProps({ label, size, shape, elevation }), recipe);
  const autoId = useId().replace(/:/g, "");
  const menuId = id ?? `uxms-menu${autoId}`;
  const flat = useMemo(() => flattenMenuItems(items), [items]);
  const navigable = flat.filter(({ item }) => disabledFocusable || !item.disabled).map(({ item }) => item);
  const [internalChecked, setInternalChecked] = useState(() => initialMenuChecked(items));
  const checkedMap = checked ?? internalChecked;
  const [activeId, setActiveId] = useState<string | undefined>(navigable[0]?.id);
  const itemRefs = useRef(new Map<string, HTMLDivElement>());

  const tabStop = navigable.some((item) => item.id === activeId) ? activeId : navigable[0]?.id;

  const focusItem = (itemId: string | undefined) => {
    if (!itemId) return;
    setActiveId(itemId);
    itemRefs.current.get(itemId)?.focus();
  };

  useEffect(() => {
    if (initialFocus === "first") focusItem(navigable[0]?.id);
    else if (initialFocus === "last") focusItem(navigable.at(-1)?.id);
    // Only on mount: popup menus are mounted when they open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const activate = (item: MenuSelectableItem, via: "pointer" | "enter" | "space", event?: KeyboardEvent<HTMLDivElement>) => {
    if (item.disabled) return;
    if (item.type === "checkbox" || item.type === "radio") {
      const next = { ...checkedMap };
      let value = true;
      if (item.type === "checkbox") {
        value = !checkedMap[item.id];
        next[item.id] = value;
      } else {
        const set = flat.find((entry) => entry.item.id === item.id)?.set;
        for (const entry of flat) if (entry.set === set && entry.item.type === "radio") next[entry.item.id] = entry.item.id === item.id;
      }
      if (checked === undefined) setInternalChecked(next);
      onCheckedChange?.(item.id, value, next);
      onAction?.(item.id, item);
      // Space changes a checkbox or radio without closing, so several options can be set in one visit.
      if (via !== "space") onClose?.("select", event);
      return;
    }
    onAction?.(item.id, item);
    onClose?.("select", event);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    // The focused item is the reference point; it can differ from the tab stop (e.g. a clicked disabled item).
    let focusedId = tabStop;
    for (const [itemId, element] of itemRefs.current) if (element === event.target || element.contains(event.target as Node)) focusedId = itemId;
    const current = flat.find(({ item }) => item.id === focusedId)?.item;
    const count = navigable.length;
    const at = (i: number) => (count ? navigable[((i % count) + count) % count] : undefined);
    let index = navigable.findIndex((item) => item.id === focusedId);
    // Positions of the next and previous navigable items (an item that is not navigable sits between two).
    let after = index + 1;
    let before = index - 1;
    if (index < 0) {
      const position = flat.findIndex(({ item }) => item.id === focusedId);
      const found = navigable.findIndex((item) => flat.findIndex((entry) => entry.item.id === item.id) > position);
      after = found < 0 ? count : found;
      before = after - 1;
      index = before;
    }
    const move = (target: MenuSelectableItem | undefined) => {
      event.preventDefault();
      focusItem(target?.id);
    };
    switch (event.key) {
      case "ArrowDown":
        return move(at(after));
      case "ArrowUp":
        return move(at(before));
      case "Home":
      case "PageUp":
        return move(navigable[0]);
      case "End":
      case "PageDown":
        return move(navigable.at(-1));
      case "Enter":
        event.preventDefault();
        if (current) activate(current, "enter", event);
        return;
      case " ":
        event.preventDefault();
        if (current) activate(current, "space", event);
        return;
      case "Escape":
        if (onClose) {
          event.preventDefault();
          event.stopPropagation();
          onClose("escape", event);
        }
        return;
      case "Tab":
        onClose?.("tab", event);
        return;
    }
    if (event.key.length === 1 && /\S/.test(event.key) && !event.ctrlKey && !event.metaKey && !event.altKey) {
      const char = event.key.toLocaleLowerCase();
      const ordered = [...navigable.slice(index + 1), ...navigable.slice(0, index + 1)];
      const match = ordered.find((item) => item.label.trim().toLocaleLowerCase().startsWith(char));
      if (match) move(match);
    }
  };

  const renderItem = (item: MenuSelectableItem) => {
    const kind = item.type ?? "item";
    const isChecked = checkedMap[item.id] === true;
    const role = kind === "checkbox" ? "menuitemcheckbox" : kind === "radio" ? "menuitemradio" : "menuitem";
    return (
      <div
        key={item.id}
        ref={(element) => {
          if (element) itemRefs.current.set(item.id, element);
          else itemRefs.current.delete(item.id);
        }}
        id={`${menuId}-${item.id}`}
        role={role}
        className="uxms-menu__item"
        tabIndex={item.id === tabStop ? 0 : -1}
        aria-disabled={item.disabled || undefined}
        aria-checked={kind === "item" ? undefined : isChecked}
        aria-keyshortcuts={item.keyshortcuts}
        data-kind={kind}
        data-danger={(kind === "item" && (item as MenuActionItem).danger) || undefined}
        data-checked={isChecked || undefined}
        onFocus={() => setActiveId(item.id)}
        onClick={() => activate(item, "pointer")}
      >
        {kind !== "item" && (
          <span className="uxms-menu__indicator" aria-hidden="true">
            {isChecked && (kind === "checkbox" ? <Icon name="action.check" size="100%" /> : <span className="uxms-menu__dot" />)}
          </span>
        )}
        {item.icon && <Icon name={item.icon} size="sm" className="uxms-menu__icon" />}
        <span className="uxms-menu__label">{item.label}</span>
        {item.shortcut && (
          <span className="uxms-menu__shortcut" aria-hidden="true">
            {item.shortcut}
          </span>
        )}
      </div>
    );
  };

  const named = rest["aria-labelledby"] === undefined;

  return (
    <div
      {...rest}
      id={menuId}
      role="menu"
      aria-label={named ? (values["label"] as string) || undefined : undefined}
      aria-orientation="vertical"
      className={cx("uxms-menu", className)}
      style={mergeStyle(tokens, style)}
      data-size={values["size"] as string}
      onKeyDown={onKeyDown}
    >
      {items.map((entry, index) => {
        if (entry.type === "separator") return <div key={entry.id ?? `separator-${index}`} role="separator" className="uxms-menu__separator" />;
        if (entry.type === "group") {
          const groupLabelId = `${menuId}-group-${index}`;
          return (
            <div key={entry.id ?? `group-${index}`} role="group" aria-labelledby={groupLabelId} className="uxms-menu__group">
              <div id={groupLabelId} className="uxms-menu__group-label" aria-hidden="true">
                {entry.label}
              </div>
              {entry.items.map((child, childIndex) =>
                child.type === "separator" ? <div key={child.id ?? `separator-${index}-${childIndex}`} role="separator" className="uxms-menu__separator" /> : <Fragment key={child.id}>{renderItem(child)}</Fragment>,
              )}
            </div>
          );
        }
        return renderItem(entry);
      })}
    </div>
  );
}
