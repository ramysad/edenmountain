import { useCallback, useEffect, useId, useRef, useState, type ChangeEvent, type CSSProperties, type TextareaHTMLAttributes } from "react";
import type { FieldStatus } from "../Checkbox.js";
import { definedProps, useComponentProps } from "../runtime.js";
import { FieldMessage, RequiredMark, classNames, idList } from "./field.js";

export interface TextareaProps extends Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, "disabled" | "readOnly" | "required" | "rows" | "maxLength" | "placeholder"> {
  label?: string;
  description?: string;
  /** Status message; announced and linked to the field when status is not "default". */
  message?: string;
  status?: FieldStatus;
  size?: "sm" | "md" | "lg";
  shape?: string;
  /** Visible lines; the minimum height when auto-resizing. */
  rows?: number;
  /** Grow with the content up to the max-height token, then scroll. */
  autoResize?: boolean;
  /** Soft character limit (0 = none): extra characters are flagged, never cut off. */
  maxLength?: number;
  /** Show a character counter (linked with aria-describedby; announced only near or over the limit). */
  showCount?: boolean;
  required?: boolean;
  disabled?: boolean;
  readOnly?: boolean;
  placeholder?: string;
  /** Stretch to the container width. */
  fullWidth?: boolean;
  /** Counter wording, e.g. for translation. `limit` is 0 when there is no limit. */
  formatCount?: (count: number, limit: number) => string;
  recipe?: string;
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
function defaultCount(count: number, limit: number): string {
  if (limit <= 0) return plural(count, "character");
  const remaining = limit - count;
  return remaining >= 0 ? `${plural(remaining, "character")} left` : `${plural(-remaining, "character")} too many`;
}
/** Announce once 90% of the limit is used, so screen-reader users hear about it before going over. */
const NEAR_LIMIT = 0.9;
const ANNOUNCE_DELAY_MS = 600;

export function Textarea({
  label,
  description,
  message,
  status,
  size,
  shape,
  rows,
  autoResize,
  maxLength,
  showCount,
  required,
  disabled,
  readOnly,
  placeholder,
  fullWidth,
  formatCount = defaultCount,
  recipe,
  id,
  className,
  style,
  value,
  defaultValue,
  onChange,
  ...rest
}: TextareaProps) {
  const { values, style: tokens } = useComponentProps(
    "textarea",
    definedProps({ label, description, message, status, size, shape, rows, autoResize, maxLength, showCount, required, disabled, readOnly, placeholder, fullWidth }),
    recipe,
  );
  const autoId = useId();
  const fieldId = id ?? `uxms-textarea${autoId}`;
  const descriptionId = `${fieldId}-description`;
  const messageId = `${fieldId}-message`;
  const countId = `${fieldId}-count`;
  const ref = useRef<HTMLTextAreaElement>(null);
  const typed = useRef(false);

  const controlled = value !== undefined;
  const [internal, setInternal] = useState(() => String(defaultValue ?? ""));
  const text = controlled ? String(value ?? "") : internal;

  const effectiveStatus = values["status"] as FieldStatus;
  const helper = values["description"] as string;
  const statusMessage = effectiveStatus !== "default" ? (values["message"] as string) : "";
  const limit = Number(values["maxLength"]) || 0;
  const counting = values["showCount"] === true;
  const grow = values["autoResize"] === true;
  const visibleRows = Number(values["rows"]) || 4;
  const count = text.length;
  const overLimit = limit > 0 && count > limit;
  const nearLimit = limit > 0 && count >= limit * NEAR_LIMIT;
  const countText = formatCount(count, limit);

  // Polite announcement, debounced while typing and only near or over the limit.
  const [announcement, setAnnouncement] = useState("");
  useEffect(() => {
    if (!counting || !nearLimit || !typed.current) {
      setAnnouncement("");
      return;
    }
    const timer = setTimeout(() => setAnnouncement(countText), ANNOUNCE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [counting, nearLimit, countText]);

  const resize = useCallback(() => {
    const el = ref.current;
    if (!el || !grow) return;
    el.style.blockSize = "auto";
    const computed = getComputedStyle(el);
    const borders = (parseFloat(computed.borderTopWidth) || 0) + (parseFloat(computed.borderBottomWidth) || 0);
    el.style.blockSize = `${el.scrollHeight + borders}px`;
  }, [grow]);

  useEffect(() => {
    if (grow) resize();
    else if (ref.current) ref.current.style.blockSize = "";
  }, [grow, resize, text, visibleRows]);

  useEffect(() => {
    if (!grow) return;
    window.addEventListener("resize", resize);
    return () => window.removeEventListener("resize", resize);
  }, [grow, resize]);

  const handleChange = (event: ChangeEvent<HTMLTextAreaElement>) => {
    typed.current = true;
    if (!controlled) setInternal(event.target.value);
    onChange?.(event);
  };

  const describedBy = idList(helper && descriptionId, statusMessage && messageId, counting && countId, rest["aria-describedby"]);
  const invalid = effectiveStatus === "error" || overLimit;

  return (
    <div
      className={classNames("uxms-textarea", className)}
      style={{ ...(tokens as CSSProperties), ...style }}
      data-size={values["size"] as string}
      data-status={effectiveStatus}
      data-disabled={values["disabled"] === true || undefined}
      data-readonly={values["readOnly"] === true || undefined}
      data-full-width={values["fullWidth"] === true || undefined}
      data-auto-resize={grow || undefined}
      data-over-limit={overLimit || undefined}
    >
      <label className="uxms-textarea__label" htmlFor={fieldId}>
        {values["label"] as string}
        {values["required"] === true && <RequiredMark block="textarea" />}
      </label>
      {helper && (
        <p className="uxms-textarea__description" id={descriptionId}>
          {helper}
        </p>
      )}
      <textarea
        {...rest}
        ref={ref}
        id={fieldId}
        className="uxms-textarea__field"
        rows={visibleRows}
        value={text}
        onChange={handleChange}
        placeholder={(values["placeholder"] as string) || undefined}
        required={values["required"] === true}
        disabled={values["disabled"] === true}
        readOnly={values["readOnly"] === true}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
      />
      {counting && (
        <p className="uxms-textarea__count" id={countId} data-near-limit={nearLimit || undefined}>
          {countText}
        </p>
      )}
      <FieldMessage block="textarea" id={messageId} status={effectiveStatus} message={statusMessage} />
      {counting && limit > 0 && (
        <span className="uxms-visually-hidden" aria-live="polite" aria-atomic="true">
          {announcement}
        </span>
      )}
    </div>
  );
}
