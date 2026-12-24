import { useCallback, useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import type { FieldStatus } from "../Checkbox.js";
import { HelperText } from "../primitives-forms/HelperText.js";
import { Label } from "../primitives-forms/Label.js";
import { ValidationMessage } from "../primitives-forms/ValidationMessage.js";

/** Internal helpers shared by the composites family (not re-exported from the package). */
export { cx, mergeStyle } from "../primitives-display/internal.js";
export { idList } from "../primitives-forms/field.js";

export type CompositeSize = "sm" | "md" | "lg";

/** Controlled when `value` is defined, otherwise internal state seeded from `defaultValue`. */
export function useControllableState<T>(value: T | undefined, defaultValue: T, onChange?: (next: T) => void): [T, (next: T) => void] {
  const [internal, setInternal] = useState<T>(defaultValue);
  const controlled = value !== undefined;
  const latest = useRef(onChange);
  latest.current = onChange;
  const set = useCallback(
    (next: T) => {
      if (!controlled) setInternal(next);
      latest.current?.(next);
    },
    [controlled],
  );
  return [controlled ? (value as T) : internal, set];
}

/**
 * Polite announcements through a persistent role="status" region. Repeating the same text appends a
 * no-break space so the change is still announced.
 */
export function useAnnouncer(): [string, (text: string) => void] {
  const [message, setMessage] = useState("");
  const announce = useCallback((text: string) => setMessage((current) => (current === text ? `${text}\u00a0` : text)), []);
  return [message, announce];
}

export function LiveRegion({ message, className }: { message: string; className?: string }) {
  return (
    <span className={className ?? "uxms-visually-hidden"} role="status" aria-live="polite" aria-atomic="true">
      {message}
    </span>
  );
}

/** Calls `onDismiss` on a pointerdown outside every given element while `active`. */
export function useOutsidePointerDown(active: boolean, refs: Array<RefObject<HTMLElement | null>>, onDismiss: () => void) {
  const latest = useRef(onDismiss);
  latest.current = onDismiss;
  const targets = useRef(refs);
  targets.current = refs;
  useEffect(() => {
    if (!active) return;
    const handler = (event: Event) => {
      const target = event.target as Node | null;
      if (target && targets.current.some((ref) => ref.current?.contains(target))) return;
      latest.current();
    };
    document.addEventListener("pointerdown", handler);
    return () => document.removeEventListener("pointerdown", handler);
  }, [active]);
}

/** Keeps the option referenced by aria-activedescendant visible inside a scrolling listbox. */
export function useScrollActiveIntoView(activeId: string | undefined) {
  useEffect(() => {
    if (!activeId) return;
    const el = document.getElementById(activeId);
    el?.scrollIntoView?.({ block: "nearest" });
  }, [activeId]);
}

/** Reading direction of an element: the computed value, else the nearest dir attribute (environments without layout). */
export function isRtl(el: Element): boolean {
  const computed = getComputedStyle(el).direction;
  if (computed === "rtl" || computed === "ltr") return computed === "rtl";
  return el.closest("[dir]")?.getAttribute("dir")?.toLowerCase() === "rtl";
}

/** Next enabled index in `direction`, wrapping (or clamping when `wrap` is false); -1 when nothing is enabled. */
export function nextEnabled(count: number, from: number, direction: 1 | -1, isDisabled: (index: number) => boolean, wrap = true): number {
  if (count === 0) return -1;
  let index = from;
  for (let step = 0; step < count; step++) {
    index += direction;
    if (index >= count) {
      if (!wrap) return from;
      index = 0;
    }
    if (index < 0) {
      if (!wrap) return from;
      index = count - 1;
    }
    if (!isDisabled(index)) return index;
  }
  return from >= 0 && from < count && !isDisabled(from) ? from : -1;
}

export function firstEnabled(count: number, isDisabled: (index: number) => boolean, fromEnd = false): number {
  return nextEnabled(count, fromEnd ? count : -1, fromEnd ? -1 : 1, isDisabled);
}

/** Wraps the first case-insensitive occurrence of `query` in a <mark>. */
export function highlightMatch(text: string, query: string, className: string): ReactNode {
  const needle = query.trim().toLocaleLowerCase();
  if (!needle) return text;
  const index = text.toLocaleLowerCase().indexOf(needle);
  if (index < 0) return text;
  return (
    <>
      {text.slice(0, index)}
      <mark className={className}>{text.slice(index, index + needle.length)}</mark>
      {text.slice(index + needle.length)}
    </>
  );
}

export function matchesQuery(text: string, query: string): boolean {
  const needle = query.trim().toLocaleLowerCase();
  return needle === "" || text.toLocaleLowerCase().includes(needle);
}

/**
 * Accepts an options array, or (from Layout Studio text slots) a comma/newline separated string,
 * falling back to sample options so a component renders sensibly with only its registry defaults.
 */
export function normalizeOptions<T extends { value: string; label: string }>(options: unknown, fallback: readonly T[]): T[] {
  if (Array.isArray(options)) return options as T[];
  if (typeof options === "string" && options.trim()) {
    return options
      .split(/[\n,]/)
      .map((part) => part.trim())
      .filter(Boolean)
      .map((label) => ({ value: label, label }) as T);
  }
  return [...fallback];
}

export interface FieldFrameProps {
  block: string;
  /** Control id the visible <label> points at (omit for non-labelable controls such as role="combobox" divs). */
  htmlFor?: string;
  labelId: string;
  label: string;
  labelHidden?: boolean;
  required?: boolean;
  optional?: boolean;
  size?: CompositeSize;
  description?: string;
  descriptionId: string;
  status: FieldStatus;
  message?: string;
  messageId: string;
  onLabelClick?: () => void;
  requiredText?: string;
  optionalText?: string;
  /** Changing the key remounts the message so a repeated error is announced again. */
  messageKey?: string | number;
  children: ReactNode;
}

/** Label + helper text + control + validation message, built from the form primitives. */
export function FieldFrame({ block, htmlFor, labelId, label, labelHidden, required, optional, size, description, descriptionId, status, message, messageId, onLabelClick, requiredText, optionalText, messageKey, children }: FieldFrameProps) {
  const labelNode = (
    <Label
      id={labelId}
      htmlFor={htmlFor}
      label={label}
      size={size}
      required={required === true}
      optional={required !== true && optional === true}
      className={`uxms-${block}__label`}
      onClick={onLabelClick}
      {...(requiredText ? { requiredText } : {})}
      {...(optionalText ? { optionalText } : {})}
    />
  );
  return (
    <>
      {labelHidden ? <span className="uxms-visually-hidden">{labelNode}</span> : labelNode}
      {description ? <HelperText id={descriptionId} description={description} size="sm" className={`uxms-${block}__description`} /> : null}
      {children}
      {status !== "default" && message ? <ValidationMessage key={messageKey} id={messageId} status={status} message={message} size="sm" className={`uxms-${block}__message`} /> : null}
    </>
  );
}

/** Ids shared by the field-like composites. */
export function fieldIds(base: string) {
  return {
    labelId: `${base}-label`,
    descriptionId: `${base}-description`,
    messageId: `${base}-message`,
    listboxId: `${base}-listbox`,
  };
}
