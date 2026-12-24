import { useEffect, useId, useMemo, useRef, useState, type CSSProperties, type FocusEvent, type HTMLAttributes, type KeyboardEvent } from "react";
import { Calendar, type FirstDayOfWeek, type IsoDate } from "../Calendar.js";
import type { FieldStatus } from "../Checkbox.js";
import { FieldFrame, cx, idList, mergeStyle, type CompositeSize } from "../composites/internal.js";
import { HelperText } from "../primitives-forms/HelperText.js";
import { IconButton } from "../primitives-forms/IconButton.js";
import { useOpenState, useOutsidePointerDown, useOverlayPlacement } from "../primitives-navigation/internal.js";
import { DarkSurface, definedProps, useComponentProps } from "../runtime.js";
import { formatDateInput, formatDateLong, getDateInputPattern, parseDateInput, resolveDateLocale } from "./dates.js";

export interface DatePickerChangeDetail {
  /** What the person typed (trimmed); empty when the value came from the calendar. */
  text: string;
  /** Validation message when the text is not a usable date, otherwise null. */
  error: string | null;
}

export interface DatePickerMessages {
  invalid: (pattern: string) => string;
  beforeMin: (date: string) => string;
  afterMax: (date: string) => string;
}

export const DEFAULT_DATE_PICKER_MESSAGES: DatePickerMessages = {
  invalid: (pattern) => `Enter a real date in the format ${pattern}.`,
  beforeMin: (date) => `Choose a date on or after ${date}.`,
  afterMax: (date) => `Choose a date on or before ${date}.`,
};

export interface DatePickerProps extends Omit<HTMLAttributes<HTMLDivElement>, "defaultValue" | "onChange"> {
  label?: string;
  description?: string;
  /** Status message (shown when status is not "default"); overrides the built-in validation message. */
  message?: string;
  status?: FieldStatus;
  required?: boolean;
  disabled?: boolean;
  readOnly?: boolean;
  size?: CompositeSize;
  shape?: string;
  placeholder?: string;
  firstDayOfWeek?: FirstDayOfWeek;
  /** Initially open (schema); controlled when used with onOpenChange. */
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Selected date as ISO `YYYY-MM-DD` ("" for none). */
  value?: IsoDate | "";
  defaultValue?: IsoDate | "";
  /** Called with the ISO date, or "" when the field is empty or the typed text is not a usable date. */
  onValueChange?: (value: IsoDate | "", detail: DatePickerChangeDetail) => void;
  min?: IsoDate;
  max?: IsoDate;
  /** BCP 47 locale for the typed format and the calendar; defaults to the document language. */
  locale?: string;
  /** Overrides "today" in the calendar (fixed demos and tests). */
  today?: IsoDate;
  /** Submits the ISO value under this name through a hidden input. */
  name?: string;
  /** Format hint under the label; `false` hides it. Defaults to "Format: DD/MM/YYYY" for the locale. */
  formatHint?: string | false;
  /** Accessible name of the calendar button. */
  chooseDateLabel?: string;
  /** Calendar navigation labels (translate these). */
  previousMonthLabel?: string;
  nextMonthLabel?: string;
  messages?: Partial<DatePickerMessages>;
  requiredText?: string;
  recipe?: string;
}

/**
 * Labelled text input for a date typed in the locale's short format (or ISO), plus a calendar button
 * that opens a non-modal dialog. Picking a day fills the input, closes the dialog and returns focus to
 * the button; Escape closes it too. Dates outside `min`/`max` and unreal dates get a validation message.
 */
export function DatePicker({
  label,
  description,
  message,
  status,
  required,
  disabled,
  readOnly,
  size,
  shape,
  placeholder,
  firstDayOfWeek,
  open,
  defaultOpen,
  onOpenChange,
  value,
  defaultValue,
  onValueChange,
  min,
  max,
  locale,
  today,
  id: inputId,
  name,
  formatHint,
  chooseDateLabel = "Choose date",
  previousMonthLabel,
  nextMonthLabel,
  messages,
  requiredText,
  recipe,
  className,
  style,
  onKeyDown,
  onBlur,
  ...rest
}: DatePickerProps) {
  const { values, style: tokens } = useComponentProps(
    "date-picker",
    definedProps({ label, description, message, status, required, disabled, readOnly, size, shape, placeholder, firstDayOfWeek, open }),
    recipe,
  );
  const lang = resolveDateLocale(locale);
  const { pattern } = useMemo(() => getDateInputPattern(lang), [lang]);
  const copy = { ...DEFAULT_DATE_PICKER_MESSAGES, ...messages };
  const baseId = useId().replace(/:/g, "");
  const id = inputId ?? `uxms-date-picker${baseId}`;
  const ids = { labelId: `${id}-label`, descriptionId: `${id}-description`, hintId: `${id}-hint`, messageId: `${id}-message`, dialogId: `${id}-dialog` };

  const [internalValue, setInternalValue] = useState<IsoDate | "">(defaultValue ?? "");
  const current = value !== undefined ? value : internalValue;
  const [text, setText] = useState(() => (current ? formatDateInput(current, lang) : ""));
  const [error, setError] = useState<string | null>(null);
  const committed = useRef<IsoDate | "">(current);
  useEffect(() => {
    if (current === committed.current) return;
    committed.current = current;
    setText(current ? formatDateInput(current, lang) : "");
    setError(null);
  }, [current, lang]);

  const isDisabled = values["disabled"] === true;
  const isReadOnly = values["readOnly"] === true;
  const [isOpen, setOpen] = useOpenState(open, defaultOpen ?? values["open"] === true, onOpenChange);
  const showPopover = isOpen && !isDisabled && !isReadOnly;
  const rootRef = useRef<HTMLDivElement>(null);
  const controlRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const focusOnOpen = useRef(false);
  const { side, shift } = useOverlayPlacement(showPopover, controlRef, panelRef, "bottom");

  const trigger = () => rootRef.current?.querySelector<HTMLButtonElement>(".uxms-date-picker__trigger") ?? null;
  const close = (returnFocus: boolean) => {
    setOpen(false);
    if (returnFocus) trigger()?.focus();
  };
  const openPopover = () => {
    focusOnOpen.current = true;
    setOpen(true);
  };
  useEffect(() => {
    if (!showPopover || !focusOnOpen.current) return;
    focusOnOpen.current = false;
    panelRef.current?.querySelector<HTMLButtonElement>(".uxms-calendar__day[tabindex='0']")?.focus();
  }, [showPopover]);
  useOutsidePointerDown(showPopover, [rootRef], () => close(false));

  const emit = (next: IsoDate | "", detail: DatePickerChangeDetail) => {
    const changed = next !== committed.current || detail.error !== error;
    committed.current = next;
    if (value === undefined) setInternalValue(next);
    setError(detail.error);
    if (changed) onValueChange?.(next, detail);
  };

  const commit = (raw: string) => {
    const typed = raw.trim();
    if (!typed) {
      emit("", { text: "", error: null });
      return;
    }
    const parsed = parseDateInput(typed, lang);
    let problem: string | null = null;
    if (!parsed) problem = copy.invalid(pattern);
    else if (min && parsed < min) problem = copy.beforeMin(formatDateLong(min, lang));
    else if (max && parsed > max) problem = copy.afterMax(formatDateLong(max, lang));
    if (parsed && !problem) setText(formatDateInput(parsed, lang));
    emit(problem || !parsed ? "" : parsed, { text: typed, error: problem });
  };

  const choose = (iso: IsoDate) => {
    setText(formatDateInput(iso, lang));
    emit(iso, { text: "", error: null });
    close(true);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    onKeyDown?.(event);
    if (event.key === "Escape" && showPopover) {
      event.stopPropagation();
      close(true);
    }
  };
  const handleBlur = (event: FocusEvent<HTMLDivElement>) => {
    onBlur?.(event);
    const next = event.relatedTarget as Node | null;
    if (showPopover && next && !rootRef.current?.contains(next)) close(false);
  };

  const externalStatus = values["status"] as FieldStatus;
  const effectiveStatus: FieldStatus = externalStatus !== "default" ? externalStatus : error ? "error" : "default";
  const statusMessage = externalStatus !== "default" ? (values["message"] as string) : (error ?? "");
  const helper = values["description"] as string;
  const hint = formatHint === false ? "" : (formatHint ?? `Format: ${pattern}`);
  const fieldLabel = values["label"] as string;
  const describedBy = idList(helper && ids.descriptionId, hint && ids.hintId, effectiveStatus !== "default" && statusMessage && ids.messageId);
  const sizeValue = values["size"] as CompositeSize;

  return (
    <div
      {...rest}
      ref={rootRef}
      className={cx("uxms-date-picker", className)}
      style={mergeStyle(tokens, style)}
      data-size={sizeValue}
      data-status={effectiveStatus}
      data-state={showPopover ? "open" : "closed"}
      data-disabled={isDisabled || undefined}
      data-readonly={isReadOnly || undefined}
      onKeyDown={handleKeyDown}
      onBlur={handleBlur}
    >
      <FieldFrame
        block="date-picker"
        htmlFor={id}
        labelId={ids.labelId}
        label={fieldLabel}
        required={values["required"] === true}
        size={sizeValue}
        description={helper}
        descriptionId={ids.descriptionId}
        status={effectiveStatus}
        message={statusMessage}
        messageId={ids.messageId}
        messageKey={statusMessage}
        {...(requiredText ? { requiredText } : {})}
      >
        {hint ? <HelperText id={ids.hintId} description={hint} size="sm" className="uxms-date-picker__hint" /> : null}
        <div className="uxms-date-picker__control" ref={controlRef}>
          <input
            id={id}
            className="uxms-date-picker__input"
            type="text"
            autoComplete="off"
            spellCheck={false}
            value={text}
            placeholder={(values["placeholder"] as string) || undefined}
            required={values["required"] === true}
            disabled={isDisabled}
            readOnly={isReadOnly}
            aria-describedby={describedBy}
            aria-invalid={effectiveStatus === "error" || undefined}
            onChange={(event) => setText(event.target.value)}
            onBlur={(event) => commit(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") commit(event.currentTarget.value);
              if (event.key === "ArrowDown" && event.altKey && !isReadOnly) {
                event.preventDefault();
                commit(event.currentTarget.value);
                openPopover();
              }
            }}
          />
          <IconButton
            className="uxms-date-picker__trigger"
            iconStart="object.calendar"
            label={chooseDateLabel}
            appearance="ghost"
            size="sm"
            shape={values["shape"] as string}
            disabled={isDisabled || isReadOnly}
            aria-haspopup="dialog"
            aria-expanded={showPopover}
            aria-controls={showPopover ? ids.dialogId : undefined}
            onClick={() => (showPopover ? close(false) : openPopover())}
          />
          {showPopover && (
            <DarkSurface>
              <div
                ref={panelRef}
                id={ids.dialogId}
                role="dialog"
                aria-label={fieldLabel || chooseDateLabel}
                className="uxms-date-picker__popover"
                data-side={side}
                style={{ "--_shift": `${shift}px` } as CSSProperties}
              >
                <Calendar
                  className="uxms-date-picker__calendar"
                  label={fieldLabel || chooseDateLabel}
                  value={current || undefined}
                  onChange={choose}
                  min={min}
                  max={max}
                  locale={lang}
                  today={today}
                  firstDayOfWeek={values["firstDayOfWeek"] as FirstDayOfWeek}
                  {...(previousMonthLabel ? { previousMonthLabel } : {})}
                  {...(nextMonthLabel ? { nextMonthLabel } : {})}
                />
              </div>
            </DarkSurface>
          )}
        </div>
      </FieldFrame>
      {name ? <input type="hidden" name={name} value={current} /> : null}
    </div>
  );
}
