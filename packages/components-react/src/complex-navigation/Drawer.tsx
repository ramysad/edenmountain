import { useId, useRef, type CSSProperties, type ReactNode } from "react";
import { Button } from "../Button.js";
import { IconButton } from "../primitives-forms/IconButton.js";
import { definedProps, useComponentProps } from "../runtime.js";
import { cx, mergeStyle, useModalDialog, useOpenState, useScrollRegion } from "./internal.js";

export type DrawerSide = "start" | "end" | "bottom";

export interface DrawerProps {
  /** Sheet title; also its accessible name. */
  title?: string;
  /** Supporting sentence linked with aria-describedby. */
  description?: string;
  /** Edge it slides in from; start and end follow the reading direction. */
  side?: DrawerSide;
  /** Inline size (block size for the bottom side). */
  size?: "sm" | "md" | "lg";
  /** Open state (schema); controlled when used with onOpenChange. */
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Escape, the scrim and the "Close" button close it (default true). */
  dismissible?: boolean;
  /** Text of the trigger button rendered while the drawer manages its own state. */
  triggerLabel?: string;
  /** Icon of the default trigger button. */
  triggerIcon?: string;
  /** Hide the default trigger even when uncontrolled (e.g. when another control opens it). */
  hideTrigger?: boolean;
  closeLabel?: string;
  /** Footer actions, e.g. Reset and Apply; a function receives `close` for actions that should close the drawer. */
  footer?: ReactNode | ((close: () => void) => ReactNode);
  elevation?: string;
  children?: ReactNode;
  recipe?: string;
  className?: string;
  style?: CSSProperties;
  id?: string;
}

/**
 * Modal side sheet on the native <dialog>: showModal() makes the page inert and keeps focus inside,
 * Escape and the scrim close it when dismissible, and focus returns to the element that opened it.
 * It slides in from its side (no motion under reduced motion) and the body scrolls on its own.
 */
export function Drawer({
  title,
  description,
  side,
  size,
  open,
  defaultOpen,
  onOpenChange,
  dismissible,
  triggerLabel,
  triggerIcon,
  hideTrigger,
  closeLabel = "Close",
  footer,
  elevation,
  children,
  recipe,
  className,
  style,
  id,
}: DrawerProps) {
  const { values, style: tokens } = useComponentProps("drawer", definedProps({ title, description, side, size, open, dismissible, triggerLabel, elevation }), recipe);
  const controlled = open !== undefined && onOpenChange !== undefined;
  const [isOpen, setOpen] = useOpenState(open, defaultOpen ?? values["open"] === true, onOpenChange);
  const canDismiss = values["dismissible"] === true;
  const baseId = `uxms-drawer${useId().replace(/:/g, "")}`;
  const titleId = `${baseId}-title`;
  const descriptionId = `${baseId}-description`;
  const triggerId = `${baseId}-trigger`;
  const bodyRef = useRef<HTMLDivElement>(null);
  const heading = (values["title"] as string) ?? "";
  const text = ((values["description"] as string) ?? "").trim();
  const showTrigger = !controlled && !hideTrigger;

  const { dialogProps, requestClose } = useModalDialog({
    isOpen,
    dismissible: canDismiss,
    onClosed: () => setOpen(false),
    fallbackFocus: () => document.getElementById(triggerId),
  });
  const scrollRegion = useScrollRegion(bodyRef, heading, isOpen);

  return (
    <>
      {showTrigger && (
        <Button
          id={triggerId}
          className="uxms-drawer__trigger"
          appearance="outline"
          iconStart={triggerIcon ?? (values["side"] === "bottom" ? "nav.chevron-up" : "nav.sidebar")}
          label={values["triggerLabel"] as string}
          aria-haspopup="dialog"
          onClick={() => setOpen(true)}
        />
      )}
      <dialog
        {...dialogProps}
        id={id}
        className={cx("uxms-drawer", className)}
        style={mergeStyle(tokens, style)}
        data-side={values["side"] as string}
        data-size={values["size"] as string}
        aria-labelledby={titleId}
        aria-describedby={text ? descriptionId : undefined}
      >
        <div className="uxms-drawer__surface">
          <div className="uxms-drawer__header">
            <div className="uxms-drawer__heading">
              <h2 className="uxms-drawer__title" id={titleId}>
                {heading}
              </h2>
              {text && (
                <p className="uxms-drawer__description" id={descriptionId}>
                  {text}
                </p>
              )}
            </div>
            {canDismiss && <IconButton className="uxms-drawer__close" iconStart="action.close" label={closeLabel} appearance="ghost" size="md" onClick={requestClose} />}
          </div>
          <div ref={bodyRef} className="uxms-drawer__body" {...scrollRegion}>
            {children}
          </div>
          {footer && <div className="uxms-drawer__footer">{typeof footer === "function" ? footer(requestClose) : footer}</div>}
        </div>
      </dialog>
    </>
  );
}
