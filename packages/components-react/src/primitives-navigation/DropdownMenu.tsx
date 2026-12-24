import { useId, useRef, useState, type CSSProperties, type HTMLAttributes, type KeyboardEvent } from "react";
import { Button } from "../Button.js";
import { definedProps, useComponentProps } from "../runtime.js";
import { cx, mergeStyle, useOpenState, useOutsidePointerDown, useOverlayPlacement } from "./internal.js";
import { DEFAULT_MENU_ITEMS, Menu, initialMenuChecked, type MenuCloseReason, type MenuItem, type MenuSelectableItem } from "./Menu.js";

export interface DropdownMenuProps extends Omit<HTMLAttributes<HTMLSpanElement>, "onChange"> {
  /** Trigger button text. */
  label?: string;
  appearance?: "solid" | "outline" | "ghost";
  size?: "sm" | "md" | "lg";
  tone?: string;
  shape?: string;
  elevation?: string;
  iconStart?: string;
  /** Align the menu with the start or end edge of the button. */
  menuAlign?: "start" | "end";
  /** Initially open (schema); controlled when used with onOpenChange. */
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  disabled?: boolean;
  items?: MenuItem[];
  onAction?: (id: string, item: MenuSelectableItem) => void;
  onCheckedChange?: (id: string, checked: boolean, next: Record<string, boolean>) => void;
  /** Keep disabled items reachable with the keyboard (see Menu). */
  disabledFocusable?: boolean;
  recipe?: string;
}

/**
 * WAI-ARIA menu button. Enter, Space and ArrowDown open the menu on its first item, ArrowUp on its last;
 * Escape closes it and returns focus to the button, Tab closes it and moves on, and choosing an item closes it.
 */
export function DropdownMenu({
  label,
  appearance,
  size,
  tone,
  shape,
  elevation,
  iconStart,
  menuAlign,
  open,
  defaultOpen,
  onOpenChange,
  disabled,
  items = DEFAULT_MENU_ITEMS,
  onAction,
  onCheckedChange,
  disabledFocusable,
  recipe,
  className,
  style,
  ...rest
}: DropdownMenuProps) {
  const { values, style: tokens } = useComponentProps(
    "dropdown-menu",
    definedProps({ label, appearance, size, tone, shape, elevation, iconStart, menuAlign, open, disabled }),
    recipe,
  );
  const [isOpen, setOpen] = useOpenState(open, defaultOpen ?? values["open"] === true, onOpenChange);
  const baseId = useId().replace(/:/g, "");
  const triggerId = `uxms-dropdown${baseId}-trigger`;
  const menuId = `uxms-dropdown${baseId}-menu`;
  const rootRef = useRef<HTMLSpanElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const [focusTarget, setFocusTarget] = useState<"first" | "last" | false>(false);
  const [checked, setChecked] = useState(() => initialMenuChecked(items));
  const { side, shift } = useOverlayPlacement(isOpen, rootRef, panelRef, "bottom", 4);

  const trigger = () => rootRef.current?.querySelector<HTMLButtonElement>(".uxms-dropdown-menu__trigger") ?? null;
  const openMenu = (focus: "first" | "last") => {
    setFocusTarget(focus);
    setOpen(true);
  };
  const close = (returnFocus: boolean) => {
    setOpen(false);
    setFocusTarget(false);
    if (returnFocus) trigger()?.focus();
  };

  useOutsidePointerDown(isOpen, [rootRef], () => close(false));

  const onTriggerKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      openMenu(event.key === "ArrowDown" ? "first" : "last");
    } else if (event.key === "Escape" && isOpen) {
      event.stopPropagation();
      close(true);
    }
  };

  const onMenuClose = (reason: MenuCloseReason, event?: KeyboardEvent<HTMLDivElement>) => {
    if (reason === "tab") {
      // Focus the button first so the browser's Tab continues from it; Shift+Tab stops on the button.
      if (event?.shiftKey) event.preventDefault();
      close(true);
      return;
    }
    close(true);
  };

  const isDisabled = values["disabled"] === true;

  return (
    <span
      {...rest}
      ref={rootRef}
      className={cx("uxms-dropdown-menu", className)}
      style={mergeStyle(tokens, style)}
      data-state={isOpen ? "open" : "closed"}
      data-align={values["menuAlign"] as string}
    >
      <Button
        id={triggerId}
        className="uxms-dropdown-menu__trigger"
        appearance={values["appearance"] as "solid" | "outline" | "ghost"}
        size={values["size"] as "sm" | "md" | "lg"}
        tone={values["tone"] as string}
        shape={values["shape"] as string}
        iconStart={(values["iconStart"] as string) ?? "none"}
        iconEnd="nav.chevron-down"
        label={values["label"] as string}
        disabled={isDisabled}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        aria-controls={isOpen ? menuId : undefined}
        onKeyDown={onTriggerKeyDown}
        onClick={() => (isOpen ? close(false) : openMenu("first"))}
      />
      {isOpen && (
        <div ref={panelRef} className="uxms-dropdown-menu__panel" data-side={side} style={{ "--_shift": `${shift}px` } as CSSProperties}>
          <Menu
            id={menuId}
            aria-labelledby={triggerId}
            items={items}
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
            initialFocus={focusTarget}
            disabledFocusable={disabledFocusable}
          />
        </div>
      )}
    </span>
  );
}
