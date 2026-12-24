import {
  Children,
  cloneElement,
  isValidElement,
  useEffect,
  useId,
  useRef,
  type CSSProperties,
  type FocusEvent,
  type HTMLAttributes,
  type KeyboardEvent,
  type ReactElement,
  type ReactNode,
} from "react";
import type { IconPack, IconWeight } from "@uxms/icon-engine";
import { Icon } from "../Icon.js";
import { IconButton } from "../primitives-forms/IconButton.js";
import { definedProps, useComponentProps } from "../runtime.js";
import { cx, mergeStyle, useDocumentEscape, useIsomorphicLayoutEffect, useOpenState, useOverlayPlacement, type OverlaySide } from "./internal.js";

export interface TooltipProps extends Omit<HTMLAttributes<HTMLSpanElement>, "children"> {
  /** Tooltip text. Plain text only: tooltips never hold interactive content. */
  label?: string;
  /** Optional plain-text details below the short label; never interactive content. */
  description?: string;
  /** Preferred side; flips when there is no room. Start and end follow the reading direction. */
  placement?: OverlaySide;
  /** Padding around the text: compact (the original tight bubble), default or relaxed. */
  tooltipDensity?: TooltipDensity;
  /** Initially shown (schema); controlled when used with onOpenChange. */
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Hover delay before showing, in ms (focus shows immediately). */
  delay?: number;
  /** Grace period after the pointer leaves, so it can move onto the tooltip. */
  hideDelay?: number;
  /** Status intent: "default" keeps the neutral tooltip; error, warning and success use that status's subtle surface, text and border. */
  status?: TooltipStatus;
  /** Lead the text with the status icon (ignored for the default status). */
  icon?: boolean;
  iconPack?: IconPack;
  iconWeight?: IconWeight;
  /** Id for the tooltip element, so a wrapped field can reference it from its own aria-describedby. */
  tooltipId?: string;
  /** One focusable element; it receives aria-describedby. */
  children?: ReactNode;
  recipe?: string;
}

export type TooltipStatus = "default" | "error" | "warning" | "success";
export type TooltipDensity = "compact" | "default" | "relaxed";

/**
 * WAI-ARIA tooltip: describes its trigger, appears on hover (after a delay) and focus, stays while the
 * pointer is over it (WCAG 1.4.13 hoverable) and is dismissed with Escape without moving focus.
 */
export function Tooltip({ label, description, placement, tooltipDensity, open, defaultOpen, onOpenChange, delay = 400, hideDelay = 150, status = "default", icon = true, iconPack, iconWeight, tooltipId: bubbleId, children, recipe, className, style, ...rest }: TooltipProps) {
  const { values, style: tokens } = useComponentProps("tooltip", definedProps({ label, placement, tooltipDensity, open }), recipe);
  const [isOpen, setOpen] = useOpenState(open, defaultOpen ?? values["open"] === true, onOpenChange);
  const autoId = `uxms-tooltip${useId().replace(/:/g, "")}`;
  const tooltipId = bubbleId ?? autoId;
  const showIcon = icon && status !== "default";
  const rootRef = useRef<HTMLSpanElement>(null);
  const bubbleRef = useRef<HTMLSpanElement>(null);
  const showTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const hideTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const preferred = (values["placement"] as OverlaySide) ?? "top";
  // The top layer escapes clipping and filters while retaining inherited theme tokens.
  useIsomorphicLayoutEffect(() => {
    const bubble = bubbleRef.current;
    if (!bubble) return;
    bubble.setAttribute("popover", "manual");
    if (!bubble.showPopover) return;
    if (isOpen) bubble.showPopover();
    else bubble.hidePopover();
  }, [isOpen]);
  const text = values["label"] as string;
  // Wrapped text leaves the bubble at its maximum width; shrink it to the widest line before placement measures it.
  useIsomorphicLayoutEffect(() => {
    const bubble = bubbleRef.current;
    if (!isOpen || !bubble || typeof document === "undefined") return;
    const fit = () => {
      bubble.style.inlineSize = "";
      const content = bubble.querySelector<HTMLElement>(".uxms-tooltip__text");
      if (!content) return;
      const range = document.createRange();
      range.selectNodeContents(content);
      if (typeof range.getClientRects !== "function") return;
      const lines = Array.from(range.getClientRects()).filter(rect => rect.width > 0);
      if (lines.length < 2) return;
      const widest = Math.max(...lines.map(rect => rect.right)) - Math.min(...lines.map(rect => rect.left));
      const slack = content.getBoundingClientRect().width - widest;
      if (slack < 1) return;
      bubble.style.inlineSize = `${Math.ceil(bubble.getBoundingClientRect().width - slack)}px`;
    };
    fit();
    window.addEventListener("resize", fit);
    void document.fonts?.ready.then(fit);
    return () => window.removeEventListener("resize", fit);
  }, [isOpen, text, showIcon]);
  const { side, position } = useOverlayPlacement(isOpen, rootRef, bubbleRef, preferred, 8, true);

  const clearTimers = () => {
    clearTimeout(showTimer.current);
    clearTimeout(hideTimer.current);
  };
  useEffect(() => clearTimers, []);

  const show = (after = 0) => {
    clearTimers();
    if (after > 0) showTimer.current = setTimeout(() => setOpen(true), after);
    else setOpen(true);
  };
  const hide = (after = 0) => {
    clearTimers();
    if (after > 0) hideTimer.current = setTimeout(() => setOpen(false), after);
    else setOpen(false);
  };

  useDocumentEscape(isOpen, () => hide());

  const onKeyDown = (event: KeyboardEvent<HTMLSpanElement>) => {
    rest.onKeyDown?.(event);
    if (event.key === "Escape" && isOpen) {
      // Only the tooltip closes; a surrounding dialog keeps its own Escape for the next press.
      event.stopPropagation();
      hide();
    }
  };
  const onBlur = (event: FocusEvent<HTMLSpanElement>) => {
    rest.onBlur?.(event);
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) hide();
  };

  const only = Children.count(children) === 1 ? Children.toArray(children)[0] : undefined;
  let trigger: ReactNode;
  if (isValidElement(only)) {
    const element = only as ReactElement<Record<string, unknown>>;
    const describedBy = [element.props["aria-describedby"], tooltipId].filter(Boolean).join(" ");
    trigger = cloneElement(element, { "aria-describedby": describedBy });
  } else if (children !== undefined && children !== null && children !== false) {
    // Non-element content gets a focusable wrapper so keyboard users can reach the description.
    trigger = (
      <span className="uxms-tooltip__fallback" tabIndex={0} aria-describedby={tooltipId}>
        {children}
      </span>
    );
  } else {
    trigger = <IconButton iconStart="status.help" label="More information" appearance="ghost" size="sm" aria-describedby={tooltipId} />;
  }

  return (
    <span
      {...rest}
      ref={rootRef}
      className={cx("uxms-tooltip", className)}
      style={mergeStyle(tokens, style)}
      data-state={isOpen ? "open" : "closed"}
      onMouseEnter={(event) => {
        rest.onMouseEnter?.(event);
        show(isOpen ? 0 : delay);
      }}
      onMouseLeave={(event) => {
        rest.onMouseLeave?.(event);
        hide(hideDelay);
      }}
      onFocus={(event) => {
        rest.onFocus?.(event);
        show();
      }}
      onBlur={onBlur}
      onKeyDown={onKeyDown}
    >
      {trigger}
      <span
        ref={bubbleRef}
        id={tooltipId}
        role="tooltip"
        className="uxms-tooltip__bubble"
        data-side={side}
        data-density={values["tooltipDensity"] as string | undefined}
        data-status={status === "default" ? undefined : status}
        hidden={!isOpen}
        style={{ left: position.left, top: position.top, "--_arrow": `${position.arrow}px` } as CSSProperties}
      >
        {showIcon ? <Icon name={`status.${status}`} pack={iconPack} weight={iconWeight} className="uxms-tooltip__icon" /> : null}
        <span className="uxms-tooltip__text">
          {text}
          {description ? <span className="uxms-tooltip__description">{`\n${description}`}</span> : null}
        </span>
      </span>
    </span>
  );
}
