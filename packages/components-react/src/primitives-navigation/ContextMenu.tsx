import { useEffect, useId, useRef, useState, type CSSProperties, type HTMLAttributes, type KeyboardEvent, type MouseEvent, type ReactNode } from "react";
import { definedProps, useComponentProps } from "../runtime.js";
import { cx, mergeStyle, useIsomorphicLayoutEffect, useOpenState, useOutsidePointerDown } from "./internal.js";
import { Menu, initialMenuChecked, type MenuCloseReason, type MenuItem, type MenuSelectableItem } from "./Menu.js";

export const DEFAULT_CONTEXT_MENU_ITEMS: MenuItem[] = [
  { id: "open", label: "Open", icon: "object.file" },
  { id: "rename", label: "Rename", icon: "action.edit", shortcut: "F2", keyshortcuts: "F2" },
  { id: "duplicate", label: "Duplicate", icon: "action.copy" },
  { id: "download", label: "Download", icon: "action.download" },
  { type: "separator" },
  { id: "delete", label: "Delete", icon: "action.delete", danger: true, shortcut: "Del", keyshortcuts: "Delete" },
];

export interface ContextMenuProps extends HTMLAttributes<HTMLDivElement> {
  /** Accessible name of the region the menu acts on. */
  label?: string;
  size?: "sm" | "md" | "lg";
  shape?: string;
  elevation?: string;
  /** Initially open at the start corner (schema); controlled when used with onOpenChange. */
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  items?: MenuItem[];
  onAction?: (id: string, item: MenuSelectableItem) => void;
  onCheckedChange?: (id: string, checked: boolean, next: Record<string, boolean>) => void;
  /** Accessible name of the menu (default: "<label> actions"). */
  menuLabel?: string;
  /** Visually hidden instructions linked to the region. */
  hint?: string;
  disabledFocusable?: boolean;
  children?: ReactNode;
  recipe?: string;
}

interface Point {
  x: number;
  y: number;
}

/**
 * Focusable, labelled region with a context menu: right-click opens it at the pointer, Shift+F10 or the
 * Menu key at the focused element. The menu is kept inside the region; Escape and choosing an item close
 * it and restore focus.
 */
export function ContextMenu({
  label,
  size,
  shape,
  elevation,
  open,
  defaultOpen,
  onOpenChange,
  items = DEFAULT_CONTEXT_MENU_ITEMS,
  onAction,
  onCheckedChange,
  menuLabel,
  hint = "Press Shift+F10 or the Menu key for actions, or right-click.",
  disabledFocusable,
  children,
  recipe,
  className,
  style,
  ...rest
}: ContextMenuProps) {
  const { values, style: tokens } = useComponentProps("context-menu", definedProps({ label, size, shape, elevation, open }), recipe);
  const [isOpen, setOpen] = useOpenState(open, defaultOpen ?? values["open"] === true, onOpenChange);
  const hintId = `uxms-context-menu${useId().replace(/:/g, "")}-hint`;
  const regionRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const returnFocus = useRef<HTMLElement | null>(null);
  const [point, setPoint] = useState<Point>({ x: 0, y: 0 });
  const [position, setPosition] = useState<Point>({ x: 0, y: 0 });
  const [focusMenu, setFocusMenu] = useState(false);
  const [checked, setChecked] = useState(() => initialMenuChecked(items));
  const regionName = values["label"] as string;

  // Keep the menu inside the region (logical coordinates, so RTL mirrors naturally).
  useIsomorphicLayoutEffect(() => {
    if (!isOpen) return;
    const region = regionRef.current;
    const panel = panelRef.current;
    if (!region || !panel) {
      setPosition(point);
      return;
    }
    const inset = 8;
    const maxX = region.clientWidth - panel.offsetWidth - inset;
    const maxY = region.clientHeight - panel.offsetHeight - inset;
    setPosition({ x: Math.max(0, Math.min(point.x, maxX)), y: Math.max(0, Math.min(point.y, maxY)) });
  }, [isOpen, point]);

  useEffect(() => {
    if (!isOpen) setFocusMenu(false);
  }, [isOpen]);

  const openAt = (next: Point) => {
    const active = typeof document !== "undefined" ? document.activeElement : null;
    returnFocus.current = active instanceof HTMLElement && regionRef.current?.contains(active) ? active : regionRef.current;
    setPoint(next);
    setFocusMenu(true);
    setOpen(true);
  };

  const close = (restore: boolean) => {
    setOpen(false);
    if (restore) (returnFocus.current ?? regionRef.current)?.focus();
    returnFocus.current = null;
  };

  useOutsidePointerDown(isOpen, [panelRef], () => close(false));

  /** Logical offset of a client point inside the region. */
  const fromClient = (clientX: number, clientY: number): Point => {
    const region = regionRef.current;
    if (!region) return { x: 0, y: 0 };
    const rect = region.getBoundingClientRect();
    const rtl = getComputedStyle(region).direction === "rtl";
    return { x: rtl ? rect.right - clientX : clientX - rect.left, y: clientY - rect.top };
  };
  /** Just below the focused element, aligned with its start edge. */
  const fromFocus = (): Point => {
    const region = regionRef.current;
    const target = document.activeElement;
    if (!region || !(target instanceof HTMLElement) || target === region || !region.contains(target)) return { x: 8, y: 8 };
    const rect = target.getBoundingClientRect();
    const rtl = getComputedStyle(region).direction === "rtl";
    return fromClient(rtl ? rect.right : rect.left, rect.bottom);
  };

  const onContextMenu = (event: MouseEvent<HTMLDivElement>) => {
    rest.onContextMenu?.(event);
    if (panelRef.current?.contains(event.target as Node)) {
      event.preventDefault();
      return;
    }
    event.preventDefault();
    // Keyboard-generated context menu events carry no pointer position.
    const keyboard = event.clientX === 0 && event.clientY === 0;
    openAt(keyboard ? fromFocus() : fromClient(event.clientX, event.clientY));
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    rest.onKeyDown?.(event);
    if (panelRef.current?.contains(event.target as Node)) return;
    if ((event.key === "F10" && event.shiftKey) || event.key === "ContextMenu") {
      event.preventDefault();
      openAt(fromFocus());
    }
  };

  const onMenuClose = (reason: MenuCloseReason, event?: KeyboardEvent<HTMLDivElement>) => {
    if (reason === "tab") {
      if (event?.shiftKey) event.preventDefault();
      close(true);
      return;
    }
    close(true);
  };

  return (
    <div
      {...rest}
      ref={regionRef}
      role="group"
      aria-label={regionName || undefined}
      aria-describedby={[rest["aria-describedby"], hintId].filter(Boolean).join(" ")}
      tabIndex={rest.tabIndex ?? 0}
      className={cx("uxms-context-menu", className)}
      style={mergeStyle(tokens, style)}
      data-state={isOpen ? "open" : "closed"}
      onContextMenu={onContextMenu}
      onKeyDown={onKeyDown}
    >
      {children ?? <p className="uxms-context-menu__placeholder">Right-click here, or focus this area and press Shift+F10.</p>}
      <span id={hintId} className="uxms-visually-hidden">
        {hint}
      </span>
      {isOpen && (
        <div ref={panelRef} className="uxms-context-menu__panel" style={{ insetInlineStart: `${position.x}px`, insetBlockStart: `${position.y}px` } as CSSProperties}>
          <Menu
            items={items}
            label={menuLabel ?? `${regionName} actions`}
            size={values["size"] as "sm" | "md" | "lg"}
            shape={values["shape"] as string}
            elevation={values["elevation"] as string}
            checked={checked}
            onCheckedChange={(id, value, next) => {
              setChecked(next);
              onCheckedChange?.(id, value, next);
            }}
            onAction={onAction}
            onClose={onMenuClose}
            initialFocus={focusMenu ? "first" : false}
            disabledFocusable={disabledFocusable}
          />
        </div>
      )}
    </div>
  );
}
