import { useEffect, useId, useRef, type CSSProperties, type HTMLAttributes, type KeyboardEvent, type ReactNode } from "react";
import { Button } from "../Button.js";
import { IconButton } from "../primitives-forms/IconButton.js";
import { DarkSurface, definedProps, useComponentProps } from "../runtime.js";
import { cx, firstFocusable, mergeStyle, useOpenState, useOutsidePointerDown, useOverlayPlacement, type OverlaySide } from "./internal.js";

export interface PopoverProps extends Omit<HTMLAttributes<HTMLDivElement>, "title"> {
  /** Trigger button text. */
  label?: string;
  /** Panel title; also the accessible name of the dialog. */
  title?: string;
  appearance?: "solid" | "outline" | "ghost";
  size?: "sm" | "md" | "lg";
  shape?: string;
  elevation?: string;
  iconStart?: string;
  placement?: OverlaySide;
  /** Initially open (schema); controlled when used with onOpenChange. */
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  closeLabel?: string;
  children?: ReactNode;
  recipe?: string;
}

/**
 * Disclosure button + non-modal dialog. Opening moves focus into the panel; Escape, the close button and
 * pointer presses outside close it, and Escape/close return focus to the trigger.
 */
export function Popover({
  label,
  title,
  appearance,
  size,
  shape,
  elevation,
  iconStart,
  placement,
  open,
  defaultOpen,
  onOpenChange,
  closeLabel = "Close",
  children,
  recipe,
  className,
  style,
  ...rest
}: PopoverProps) {
  const { values, style: tokens } = useComponentProps("popover", definedProps({ label, title, appearance, size, shape, elevation, placement, open }), recipe);
  const [isOpen, setOpen] = useOpenState(open, defaultOpen ?? values["open"] === true, onOpenChange);
  const baseId = useId().replace(/:/g, "");
  const panelId = `uxms-popover${baseId}-panel`;
  const titleId = `uxms-popover${baseId}-title`;
  const rootRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  // Focus only moves into the panel when the user opened it (not for an initially open popover).
  const focusOnOpen = useRef(false);
  const { side, shift } = useOverlayPlacement(isOpen, rootRef, panelRef, (values["placement"] as OverlaySide) ?? "bottom");

  const trigger = () => rootRef.current?.querySelector<HTMLButtonElement>(".uxms-popover__trigger") ?? null;

  useEffect(() => {
    if (!isOpen || !focusOnOpen.current) return;
    focusOnOpen.current = false;
    const panel = panelRef.current;
    (firstFocusable(panel?.querySelector(".uxms-popover__body") ?? null) ?? panel)?.focus();
  }, [isOpen]);

  const close = (returnFocus: boolean) => {
    setOpen(false);
    if (returnFocus) trigger()?.focus();
  };

  useOutsidePointerDown(isOpen, [rootRef], () => close(false));

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    rest.onKeyDown?.(event);
    if (event.key === "Escape" && isOpen) {
      event.stopPropagation();
      close(true);
    }
  };

  const heading = values["title"] as string;

  return (
    <div {...rest} ref={rootRef} className={cx("uxms-popover", className)} style={mergeStyle(tokens, style)} data-state={isOpen ? "open" : "closed"} onKeyDown={onKeyDown}>
      <Button
        className="uxms-popover__trigger"
        appearance={values["appearance"] as "solid" | "outline" | "ghost"}
        size={values["size"] as "sm" | "md" | "lg"}
        shape={values["shape"] as string}
        iconStart={iconStart ?? "none"}
        iconEnd="nav.chevron-down"
        label={values["label"] as string}
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        aria-controls={isOpen ? panelId : undefined}
        onClick={() => {
          if (isOpen) close(false);
          else {
            focusOnOpen.current = true;
            setOpen(true);
          }
        }}
      />
      {isOpen && (
        <DarkSurface>
          <div
            ref={panelRef}
            id={panelId}
            role="dialog"
            aria-labelledby={titleId}
            tabIndex={-1}
            className="uxms-popover__panel"
            data-side={side}
            style={{ "--_shift": `${shift}px` } as CSSProperties}
          >
            <div className="uxms-popover__header">
              <p className="uxms-popover__title" id={titleId}>
                {heading}
              </p>
              <IconButton className="uxms-popover__close" iconStart="action.close" label={closeLabel} appearance="ghost" size="sm" onClick={() => close(true)} />
            </div>
            <div className="uxms-popover__body">
              {children ?? <p>Arrives Thursday 14 November. Orders placed before 2 pm ship the same day.</p>}
            </div>
          </div>
        </DarkSurface>
      )}
    </div>
  );
}
