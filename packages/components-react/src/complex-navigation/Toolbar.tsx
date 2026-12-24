import { useCallback, useEffect, useMemo, useRef, useState, type FocusEvent, type HTMLAttributes, type KeyboardEvent, type ReactNode } from "react";
import { Button } from "../Button.js";
import { Divider } from "../primitives-layout/Divider.js";
import { DropdownMenu } from "../primitives-navigation/DropdownMenu.js";
import { initialMenuChecked, type MenuEntry, type MenuItem } from "../primitives-navigation/Menu.js";
import { Tooltip } from "../primitives-navigation/Tooltip.js";
import { definedProps, useComponentProps } from "../runtime.js";
import { cx, isRtl, mergeStyle, useControllableState, useIsomorphicLayoutEffect } from "./internal.js";

export interface ToolbarItem {
  /** "button" (default), "toggle" (aria-pressed), "menu" (menu button) or "separator". */
  type?: "button" | "toggle" | "menu" | "separator";
  id: string;
  /** Accessible name (and visible text when there is no icon or glyph, or with `showLabel`). */
  label?: string;
  icon?: string;
  /** Short visible text instead of an icon, e.g. "B" for Bold; the label stays the accessible name. */
  glyph?: ReactNode;
  /** Show the label next to the icon. */
  showLabel?: boolean;
  /** Initial pressed state of a toggle. */
  pressed?: boolean;
  disabled?: boolean;
  /** Menu entries of a "menu" item. */
  items?: MenuItem[];
  /** Visible shortcut hint added to the tooltip, e.g. "⌘B". */
  shortcut?: string;
}

export interface ToolbarProps extends HTMLAttributes<HTMLDivElement> {
  /** Accessible name of the toolbar. */
  label?: string;
  axis?: "horizontal" | "vertical";
  size?: "sm" | "md" | "lg";
  shape?: string;
  items?: ToolbarItem[];
  /** Pressed state of toggle items by id; controlled when given. */
  pressed?: Record<string, boolean>;
  onPressedChange?: (id: string, pressed: boolean, next: Record<string, boolean>) => void;
  /** Buttons and menu items (including those in the "More" menu). */
  onAction?: (id: string) => void;
  /** Move items that do not fit into a "More" menu (horizontal toolbars; default true). */
  overflow?: boolean;
  moreLabel?: string;
  recipe?: string;
}

export const DEFAULT_TOOLBAR_ITEMS: ToolbarItem[] = [
  { id: "undo", label: "Undo", icon: "action.undo", shortcut: "Ctrl+Z" },
  { type: "separator", id: "history" },
  { type: "toggle", id: "bold", label: "Bold", glyph: "B", pressed: true, shortcut: "Ctrl+B" },
  { type: "toggle", id: "italic", label: "Italic", glyph: <i>I</i>, shortcut: "Ctrl+I" },
  { type: "toggle", id: "underline", label: "Underline", glyph: <u>U</u>, shortcut: "Ctrl+U" },
  { type: "toggle", id: "code", label: "Inline code", icon: "object.code" },
  { type: "separator", id: "format" },
  {
    type: "menu",
    id: "align",
    label: "Align",
    items: [
      { type: "radio", id: "align-start", label: "Align start", checked: true },
      { type: "radio", id: "align-center", label: "Center" },
      { type: "radio", id: "align-end", label: "Align end" },
      { type: "radio", id: "align-justify", label: "Justify" },
    ],
  },
  { type: "separator", id: "insert" },
  { id: "link", label: "Insert link", icon: "object.link", shortcut: "Ctrl+K" },
  { id: "image", label: "Insert image", icon: "object.image" },
  { id: "attach", label: "Attach file", icon: "object.file", disabled: true },
];

const MORE = "__more";
const MORE_ESTIMATE = 96;

function initialPressed(items: ToolbarItem[]): Record<string, boolean> {
  const out: Record<string, boolean> = {};
  for (const item of items) if (item.type === "toggle") out[item.id] = item.pressed === true;
  return out;
}

function menuEntries(items: MenuItem[] | undefined): MenuEntry[] {
  const out: MenuEntry[] = [];
  for (const entry of items ?? []) {
    if (entry.type === "group") out.push(...entry.items);
    else out.push(entry);
  }
  return out;
}

/** Menu entries with their checked state taken from `checked`. */
function withChecked<T extends MenuItem>(items: T[], checked: Record<string, boolean>): T[] {
  return items.map((entry) => {
    if (entry.type === "group") return { ...entry, items: withChecked(entry.items, checked) };
    if ((entry.type === "checkbox" || entry.type === "radio") && entry.id in checked) return { ...entry, checked: checked[entry.id] };
    return entry;
  });
}

/**
 * WAI-ARIA toolbar. One tab stop: a roving tabindex across buttons, toggle buttons (aria-pressed) and menu
 * buttons. Arrow keys move along the orientation (Left/Right follow the reading direction; Up/Down for a
 * vertical toolbar), Home/End jump to the ends, and separators split the groups. On horizontal toolbars,
 * items that do not fit move into a "More" menu button.
 */
export function Toolbar({
  label,
  axis,
  size,
  shape,
  items = DEFAULT_TOOLBAR_ITEMS,
  pressed,
  onPressedChange,
  onAction,
  overflow = true,
  moreLabel = "More",
  recipe,
  className,
  style,
  onFocus,
  onBlur,
  onKeyDown,
  ...rest
}: ToolbarProps) {
  const { values, style: tokens } = useComponentProps("toolbar", definedProps({ label, axis, size, shape }), recipe);
  const vertical = values["axis"] === "vertical";
  const controlSize = (values["size"] as "sm" | "md" | "lg") ?? "sm";
  const controlShape = values["shape"] as string;
  const rootRef = useRef<HTMLDivElement>(null);
  const [pressedMap, setPressedMap] = useControllableState(pressed, initialPressed(items));
  const [menuChecked, setMenuChecked] = useState(() => initialMenuChecked(items.flatMap((item) => (item.type === "menu" ? item.items ?? [] : []))));
  const [activeKey, setActiveKey] = useState<string | undefined>(undefined);
  const [visibleCount, setVisibleCount] = useState(items.length);
  const [moreOpen, setMoreOpen] = useState(false);
  const widths = useRef(new Map<string, number>());
  const moreWidth = useRef(0);
  const focused = useRef<{ key: string; el: HTMLElement } | null>(null);
  const canOverflow = overflow && !vertical;

  const togglePressed = (id: string, next: boolean) => {
    const map = { ...pressedMap, [id]: next };
    setPressedMap(map);
    onPressedChange?.(id, next, map);
  };

  // Changing the items or their size invalidates every measurement: show everything, then measure again.
  const sizeKey = `${controlSize}|${controlShape}|${vertical}|${items.map((item) => item.id).join(",")}`;
  useIsomorphicLayoutEffect(() => {
    widths.current.clear();
    moreWidth.current = 0;
    setVisibleCount(items.length);
  }, [sizeKey]);

  const measure = useCallback(() => {
    const root = rootRef.current;
    if (!root || !canOverflow) return;
    for (const wrapper of Array.from(root.querySelectorAll<HTMLElement>(":scope > [data-toolbar-key]"))) {
      const width = wrapper.getBoundingClientRect().width;
      if (width <= 0) continue;
      if (wrapper.dataset["toolbarKey"] === MORE) moreWidth.current = width;
      else widths.current.set(wrapper.dataset["toolbarKey"] ?? "", width);
    }
    const computed = getComputedStyle(root);
    const available = root.clientWidth - (parseFloat(computed.paddingInlineStart) || 0) - (parseFloat(computed.paddingInlineEnd) || 0);
    if (!(available > 0)) return;
    const gap = parseFloat(computed.columnGap) || 0;
    const sizes = items.map((item) => widths.current.get(item.id));
    if (sizes.some((width) => width === undefined)) {
      setVisibleCount(items.length);
      return;
    }
    const all = sizes as number[];
    const total = all.reduce((sum, width) => sum + width, 0) + gap * Math.max(0, all.length - 1);
    if (total <= available + 0.5) {
      setVisibleCount(items.length);
      return;
    }
    let used = moreWidth.current || MORE_ESTIMATE;
    let count = 0;
    for (const width of all) {
      if (used + gap + width > available + 0.5) break;
      used += gap + width;
      count += 1;
    }
    setVisibleCount(count);
  }, [items, canOverflow]);

  useIsomorphicLayoutEffect(() => {
    measure();
  }, [measure, visibleCount, sizeKey]);

  useEffect(() => {
    const root = rootRef.current;
    if (!root || !canOverflow || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => measure());
    observer.observe(root);
    return () => observer.disconnect();
  }, [measure, canOverflow]);

  const shown = canOverflow ? items.slice(0, visibleCount) : items;
  const hidden = canOverflow ? items.slice(visibleCount) : [];
  // Separators never end the visible row or start the "More" menu.
  while (hidden.length > 0 && shown.at(-1)?.type === "separator") shown.pop();
  while (hidden[0]?.type === "separator") hidden.shift();

  const toggleIds = useMemo(() => new Set(items.filter((item) => item.type === "toggle").map((item) => item.id)), [items]);
  const overflowItems = useMemo<MenuItem[]>(() => {
    const out: MenuItem[] = [];
    for (const item of hidden) {
      if (item.type === "separator") {
        if (out.length && out.at(-1)?.type !== "separator") out.push({ type: "separator", id: `sep-${item.id}` });
      } else if (item.type === "toggle") out.push({ type: "checkbox", id: item.id, label: item.label ?? item.id, checked: pressedMap[item.id] === true, disabled: item.disabled, shortcut: item.shortcut });
      else if (item.type === "menu") out.push({ type: "group", id: item.id, label: item.label ?? item.id, items: withChecked(menuEntries(item.items), menuChecked) });
      else out.push({ id: item.id, label: item.label ?? item.id, icon: item.icon, disabled: item.disabled, shortcut: item.shortcut });
    }
    while (out.at(-1)?.type === "separator") out.pop();
    return out;
  }, [hidden.map((item) => item.id).join(","), pressedMap, menuChecked]);

  // The More menu keeps its own checked state while mounted, so it is re-created when the state it shows
  // changes elsewhere — but never while it is open.
  const signature = JSON.stringify(overflowItems);
  const frozenKey = useRef(signature);
  if (!moreOpen) frozenKey.current = signature;

  const entries = useCallback(() => {
    const root = rootRef.current;
    if (!root) return [];
    return Array.from(root.querySelectorAll<HTMLElement>(":scope > [data-toolbar-key]:not([data-kind='separator'])"))
      .map((wrapper) => ({ key: wrapper.dataset["toolbarKey"] ?? "", el: wrapper.querySelector<HTMLButtonElement>("button") }))
      .filter((entry): entry is { key: string; el: HTMLButtonElement } => entry.el !== null);
  }, []);

  // Roving tabindex, applied to the DOM so menu-button triggers rendered by DropdownMenu take part too.
  useIsomorphicLayoutEffect(() => {
    const list = entries();
    const enabled = list.filter((entry) => !entry.el.disabled);
    const active = enabled.find((entry) => entry.key === activeKey) ?? enabled[0];
    for (const entry of list) entry.el.tabIndex = entry === active ? 0 : -1;
    // A focused item that was re-created (the More button after its menu changed) or moved into the More
    // menu takes focus back from <body>.
    const last = focused.current;
    if (last && !last.el.isConnected && (document.activeElement === document.body || document.activeElement === null)) {
      const replacement = list.find((entry) => entry.key === last.key) ?? list.find((entry) => entry.key === MORE);
      replacement?.el.focus();
    }
  });

  const handleFocus = (event: FocusEvent<HTMLDivElement>) => {
    onFocus?.(event);
    const target = event.target as HTMLElement;
    const entry = entries().find((candidate) => candidate.el === target);
    if (entry) {
      focused.current = entry;
      if (entry.key !== activeKey) setActiveKey(entry.key);
    }
  };
  const handleBlur = (event: FocusEvent<HTMLDivElement>) => {
    onBlur?.(event);
    if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget as Node)) focused.current = null;
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const list = entries().filter((entry) => !entry.el.disabled);
    const focusedEl = event.target as HTMLElement;
    const index = list.findIndex((entry) => entry.el === focusedEl);
    if (index < 0) return;
    let target: (typeof list)[number] | undefined;
    const forward = vertical ? "ArrowDown" : "ArrowRight";
    const backward = vertical ? "ArrowUp" : "ArrowLeft";
    const rtl = !vertical && isRtl(event.currentTarget);
    if (event.key === forward) target = list[rtl ? index - 1 : index + 1];
    else if (event.key === backward) target = list[rtl ? index + 1 : index - 1];
    else if (event.key === "Home") target = list[0];
    else if (event.key === "End") target = list.at(-1);
    else return;
    event.preventDefault();
    // Up/Down in a vertical toolbar move focus instead of opening a menu button.
    event.stopPropagation();
    if (target) {
      setActiveKey(target.key);
      target.el.focus();
    }
  };

  const withTip = (node: ReactNode, item: ToolbarItem) => {
    const name = item.label ?? item.id;
    return (
      <Tooltip label={item.shortcut ? `${name} (${item.shortcut})` : name} placement={vertical ? "end" : "top"}>
        {node}
      </Tooltip>
    );
  };

  const renderItem = (item: ToolbarItem): ReactNode => {
    const name = item.label ?? item.id;
    if (item.type === "separator") {
      return (
        <div key={item.id} className="uxms-toolbar__item" data-toolbar-key={item.id} data-kind="separator">
          <Divider className="uxms-toolbar__separator" axis={vertical ? "horizontal" : "vertical"} />
        </div>
      );
    }
    if (item.type === "menu") {
      return (
        <div key={item.id} className="uxms-toolbar__item" data-toolbar-key={item.id} data-kind="menu">
          <DropdownMenu
            className="uxms-toolbar__menu"
            label={name}
            appearance="ghost"
            size={controlSize}
            shape={controlShape}
            iconStart={item.icon}
            disabled={item.disabled}
            items={withChecked(item.items ?? [], menuChecked)}
            onAction={(id) => onAction?.(id)}
            onCheckedChange={(_id, _value, next) => setMenuChecked((current) => ({ ...current, ...next }))}
          />
        </div>
      );
    }
    const isToggle = item.type === "toggle";
    const compact = !item.showLabel && Boolean(item.icon || item.glyph);
    const button = (
      <Button
        className="uxms-toolbar__button"
        appearance="ghost"
        size={controlSize}
        shape={controlShape}
        iconStart={item.glyph ? "none" : item.icon ?? "none"}
        iconOnly={compact && !item.glyph}
        ariaLabel={name}
        aria-label={item.glyph && !item.showLabel ? name : undefined}
        label={name}
        disabled={item.disabled}
        toggle={isToggle}
        selected={isToggle ? pressedMap[item.id] === true : undefined}
        data-glyph={item.glyph && !item.showLabel ? "" : undefined}
        onClick={() => (isToggle ? togglePressed(item.id, !(pressedMap[item.id] === true)) : onAction?.(item.id))}
      >
        {item.glyph && !item.showLabel ? <span className="uxms-toolbar__glyph">{item.glyph}</span> : undefined}
      </Button>
    );
    return (
      <div key={item.id} className="uxms-toolbar__item" data-toolbar-key={item.id} data-kind={isToggle ? "toggle" : "button"}>
        {compact && !item.disabled ? withTip(button, item) : button}
      </div>
    );
  };

  return (
    <div
      {...rest}
      ref={rootRef}
      role="toolbar"
      aria-label={(values["label"] as string) || undefined}
      aria-orientation={vertical ? "vertical" : undefined}
      className={cx("uxms-toolbar", className)}
      style={mergeStyle(tokens, style)}
      data-axis={vertical ? "vertical" : "horizontal"}
      data-size={controlSize}
      data-overflowing={hidden.length > 0 || undefined}
      onFocus={handleFocus}
      onBlur={handleBlur}
      onKeyDownCapture={handleKeyDown}
      onKeyDown={onKeyDown}
    >
      {shown.map(renderItem)}
      {hidden.length > 0 && (
        <div className="uxms-toolbar__item" data-toolbar-key={MORE} data-kind="menu">
          <DropdownMenu
            key={frozenKey.current}
            className="uxms-toolbar__more"
            label={moreLabel}
            appearance="ghost"
            size={controlSize}
            shape={controlShape}
            iconStart="nav.more"
            menuAlign="end"
            items={overflowItems}
            open={moreOpen}
            onOpenChange={setMoreOpen}
            onAction={(id) => {
              if (!toggleIds.has(id)) onAction?.(id);
            }}
            onCheckedChange={(id, value, next) => {
              if (toggleIds.has(id)) togglePressed(id, value);
              else setMenuChecked((current) => ({ ...current, ...Object.fromEntries(Object.entries(next).filter(([key]) => !toggleIds.has(key))) }));
            }}
          />
        </div>
      )}
    </div>
  );
}
