import { useEffect, useId, useRef, type CSSProperties, type KeyboardEvent, type MouseEvent, type ReactNode, type SyntheticEvent } from "react";
import { Button } from "./Button.js";
import { definedProps, useComponentProps } from "./runtime.js";

export interface DialogProps {
  open?: boolean;
  /** Called after the dialog closes (close button, Escape or backdrop when dismissible, or `open` → false). */
  onClose?: () => void;
  /** Dialog title; also its accessible name. */
  title?: string;
  /** Schema name for the title. */
  label?: string;
  description?: ReactNode;
  children?: ReactNode;
  /** Footer actions, e.g. Cancel and Confirm buttons. */
  actions?: ReactNode;
  size?: "sm" | "md" | "lg";
  shape?: string;
  elevation?: string;
  motion?: string;
  /** When false, Escape and the backdrop do not close the dialog and no close button is shown. */
  dismissible?: boolean;
  closeLabel?: string;
  recipe?: string;
  className?: string;
  style?: CSSProperties;
}

/**
 * Modal dialog on the native <dialog> element: showModal() makes the rest of the page inert,
 * keeps focus inside and closes on Escape; focus returns to the element that opened it.
 */
export function Dialog({ open, onClose, title, label, description, children, actions, size, shape, elevation, motion, dismissible, closeLabel = "Close", recipe, className, style }: DialogProps) {
  const { values, style: tokens } = useComponentProps("dialog", definedProps({ open, size, shape, elevation, motion, dismissible, label: title ?? label }), recipe);
  const ref = useRef<HTMLDialogElement>(null);
  const returnFocus = useRef<HTMLElement | null>(null);
  const titleId = useId();
  const descriptionId = useId();
  const isOpen = values["open"] === true;
  const canDismiss = values["dismissible"] === true;
  const motionId = String(values["motion"] ?? "motion.none").replace(/^motion\./, "");

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (isOpen && !dialog.open) {
      returnFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      if (typeof dialog.showModal === "function") dialog.showModal();
      else dialog.setAttribute("open", "");
    } else if (!isOpen && dialog.open) {
      if (typeof dialog.close === "function") dialog.close();
      else dialog.removeAttribute("open");
    }
  }, [isOpen]);

  const handleClose = () => {
    returnFocus.current?.focus?.();
    returnFocus.current = null;
    onClose?.();
  };
  const requestClose = () => {
    const dialog = ref.current;
    if (dialog && typeof dialog.close === "function") dialog.close();
    else {
      dialog?.removeAttribute("open");
      handleClose();
    }
  };
  const handleCancel = (event: SyntheticEvent<HTMLDialogElement>) => {
    if (!canDismiss) event.preventDefault();
  };
  // Browsers close modal dialogs on Escape through a close watcher, but may skip it (for example without
  // recent user activation or in embedded browsers), so Escape is also handled here.
  const handleKeyDown = (event: KeyboardEvent<HTMLDialogElement>) => {
    if (event.key !== "Escape") return;
    event.preventDefault();
    if (canDismiss) requestClose();
  };
  // The dialog element itself only receives clicks on its backdrop; content sits in the inner surface.
  const handleClick = (event: MouseEvent<HTMLDialogElement>) => {
    if (canDismiss && event.target === event.currentTarget) requestClose();
  };

  return (
    <dialog
      ref={ref}
      className={["uxms-dialog", className].filter(Boolean).join(" ")}
      style={{ ...(tokens as CSSProperties), ...style }}
      data-size={values["size"] as string}
      data-motion={motionId === "none" ? undefined : motionId}
      aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}
      onClose={handleClose}
      onCancel={handleCancel}
      onClick={handleClick}
      onKeyDown={handleKeyDown}
    >
      <div className="uxms-dialog__surface">
        <header className="uxms-dialog__header">
          <h2 className="uxms-dialog__title" id={titleId}>{values["label"] as string}</h2>
          {canDismiss && <Button className="uxms-dialog__close" appearance="ghost" size="sm" iconStart="action.close" iconOnly ariaLabel={closeLabel} onClick={requestClose} />}
        </header>
        {description && <div className="uxms-dialog__description" id={descriptionId}>{description}</div>}
        {children && <div className="uxms-dialog__body">{children}</div>}
        {actions && <footer className="uxms-dialog__actions">{actions}</footer>}
      </div>
    </dialog>
  );
}
