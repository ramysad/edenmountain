import { useCallback, useRef, useState, type CSSProperties, type MouseEvent, type ReactNode } from "react";
import type { IconPack, IconWeight } from "@uxms/icon-engine";
import { Button } from "../Button.js";
import { Icon } from "../Icon.js";
import { definedProps, useComponentProps } from "../runtime.js";
import { cx } from "../primitives-display/internal.js";

export { cx, mergeStyle } from "../primitives-display/internal.js";

export type FeedbackStatus = "info" | "success" | "warning" | "error";
export type FeedbackHeadingLevel = "h1" | "h2" | "h3" | "h4";
export type FeedbackSize = "sm" | "md" | "lg";
export type FeedbackAlign = "start" | "center" | "end" | "stretch";

/** A button (onClick) or a button-styled link (href) offered by a feedback component. */
export interface FeedbackAction {
  label: string;
  onClick?: (event: MouseEvent<HTMLElement>) => void;
  href?: string;
  iconStart?: string;
  iconEnd?: string;
  /** Busy state: keeps the name, sets aria-busy and blocks repeat activation (buttons only). */
  loading?: boolean;
  disabled?: boolean;
}

export const STATUS_TONE: Record<FeedbackStatus, string> = { info: "tone.accent", success: "tone.success", warning: "tone.warning", error: "tone.danger" };
export const STATUS_ICON: Record<FeedbackStatus, string> = { info: "status.info", success: "status.success", warning: "status.warning", error: "status.error" };
export const STATUS_WORD: Record<FeedbackStatus, string> = { info: "Information", success: "Success", warning: "Warning", error: "Error" };

export function asStatus(value: unknown): FeedbackStatus {
  return value === "success" || value === "warning" || value === "error" ? value : "info";
}

export function headingTag(value: unknown): FeedbackHeadingLevel {
  return value === "h1" || value === "h3" || value === "h4" ? value : "h2";
}

function ActionLink({ action, appearance, size, tone, pack, weight, className }: FeedbackActionButtonProps) {
  const { values, style } = useComponentProps("button", definedProps({ appearance, size, tone, iconStart: action.iconStart, iconEnd: action.iconEnd, label: action.label }));
  const start = values["iconStart"] as string;
  const end = values["iconEnd"] as string;
  return (
    <a
      href={action.href}
      onClick={action.onClick}
      className={cx("uxms-button", "uxms-feedback-action", className)}
      style={style as CSSProperties}
      data-appearance={values["appearance"] as string}
      data-size={values["size"] as string}
    >
      {start && start !== "none" && <Icon name={start} pack={pack} weight={weight} />}
      <span className="uxms-button__label">{action.label}</span>
      {end && end !== "none" && <Icon name={end} pack={pack} weight={weight} />}
    </a>
  );
}

interface FeedbackActionButtonProps {
  action: FeedbackAction;
  appearance: "solid" | "outline" | "ghost";
  size?: FeedbackSize;
  tone?: string;
  pack?: IconPack;
  weight?: IconWeight;
  className?: string;
}

/** Renders a Button, or — for navigation — a native link that reuses the Button styling. */
export function FeedbackActionButton(props: FeedbackActionButtonProps) {
  const { action, appearance, size, tone, pack, weight, className } = props;
  if (action.href) return <ActionLink {...props} />;
  return (
    <Button
      appearance={appearance}
      size={size}
      tone={tone}
      iconStart={action.iconStart}
      iconEnd={action.iconEnd}
      iconPack={pack}
      iconWeight={weight}
      loading={action.loading}
      disabled={action.disabled}
      onClick={action.onClick}
      className={className}
      label={action.label}
    />
  );
}

/** Primary (solid) and secondary (outline) actions plus any extra content, or nothing. */
export function FeedbackActions({ className, primary, secondary, extra, size, pack, weight }: { className: string; primary?: FeedbackAction | undefined; secondary?: FeedbackAction | undefined; extra?: ReactNode; size?: FeedbackSize; pack?: IconPack; weight?: IconWeight }) {
  if (!primary && !secondary && !extra) return null;
  return (
    <div className={className}>
      {primary && <FeedbackActionButton action={primary} appearance="solid" size={size} pack={pack} weight={weight} />}
      {secondary && <FeedbackActionButton action={secondary} appearance="outline" size={size} pack={pack} weight={weight} />}
      {extra}
    </div>
  );
}

const TABBABLE = 'a[href], area[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), summary, iframe, [contenteditable="true"], [tabindex]:not([tabindex="-1"])';

/**
 * When focus is inside an element that is about to be removed (a dismissed alert or banner),
 * move it to the next focusable element after it — or the previous one — so keyboard and
 * screen-reader users are not dropped back at the top of the document.
 */
export function moveFocusBeforeRemoval(root: HTMLElement | null): void {
  if (!root || typeof document === "undefined" || !root.contains(document.activeElement)) return;
  const candidates = Array.from(document.querySelectorAll<HTMLElement>(TABBABLE)).filter((el) => !root.contains(el) && !el.closest("[hidden], [inert], [aria-hidden='true']"));
  const next = candidates.find((el) => root.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING);
  const previous = [...candidates].reverse().find((el) => root.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_PRECEDING);
  (next ?? previous)?.focus();
}

/** Uncontrolled (or controlled via `open`) dismissal that remembers nothing beyond this instance. */
export function useDismissal<T extends HTMLElement>(open: boolean | undefined, onDismiss: (() => void) | undefined) {
  const [internal, setInternal] = useState(true);
  const rootRef = useRef<T>(null);
  const dismiss = useCallback(() => {
    moveFocusBeforeRemoval(rootRef.current);
    if (open === undefined) setInternal(false);
    onDismiss?.();
  }, [open, onDismiss]);
  return { isOpen: open ?? internal, dismiss, rootRef };
}

/** Icon, framed icon (`media` = true) or a supplied illustration for the empty/error/success states. */
export function StateMedia({ id, media, icon, pack, weight }: { id: string; media: ReactNode; icon: string; pack: IconPack; weight: IconWeight }) {
  const illustration = media !== undefined && media !== null && typeof media !== "boolean" ? media : undefined;
  if (illustration !== undefined) return <div className={`uxms-${id}__media`} data-kind="illustration">{illustration}</div>;
  if (!icon || icon === "none") return null;
  return (
    <div className={`uxms-${id}__media`} data-kind={media === true ? "framed" : "icon"}>
      <Icon name={icon} pack={pack} weight={weight} size="1em" className={`uxms-${id}__icon`} />
    </div>
  );
}
