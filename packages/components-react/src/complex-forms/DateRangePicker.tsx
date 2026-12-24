import { useEffect, useId, useMemo, useRef, useState, type CSSProperties, type FieldsetHTMLAttributes, type FocusEvent, type KeyboardEvent } from "react";
import { Button } from "../Button.js";
import { Calendar, addDays, type CalendarRange, type FirstDayOfWeek, type IsoDate } from "../Calendar.js";
import type { FieldStatus } from "../Checkbox.js";
import { cx, idList, mergeStyle, type CompositeSize } from "../composites/internal.js";
import { HelperText } from "../primitives-forms/HelperText.js";
import { IconButton } from "../primitives-forms/IconButton.js";
import { Label } from "../primitives-forms/Label.js";
import { ValidationMessage } from "../primitives-forms/ValidationMessage.js";
import { useOpenState, useOutsidePointerDown, useOverlayPlacement } from "../primitives-navigation/internal.js";
import { DarkSurface, definedProps, useComponentProps } from "../runtime.js";
import { formatDateInput, formatDateLong, getDateInputPattern, parseDateInput, resolveDateLocale, todayIso } from "./dates.js";

/** A date range as ISO strings; "" means not set. */
export interface DateRangeValue {
  start: IsoDate | "";
  end: IsoDate | "";
}

export interface DateRangePreset {
  id: string;
  label: string;
  range: { start: IsoDate; end: IsoDate };
}

export interface DateRangePickerChangeDetail {
  /** Validation message when a typed date is unusable or the end is before the start, otherwise null. */
  error: string | null;
}

export interface DateRangePickerMessages {
  invalid: (field: string, pattern: string) => string;
  beforeMin: (field: string, date: string) => string;
  afterMax: (field: string, date: string) => string;
  endBeforeStart: () => string;
}

export const DEFAULT_DATE_RANGE_PICKER_MESSAGES: DateRangePickerMessages = {
  invalid: (field, pattern) => `Enter the ${field.toLocaleLowerCase()} as a real date in the format ${pattern}.`,
  beforeMin: (field, date) => `Choose a ${field.toLocaleLowerCase()} on or after ${date}.`,
  afterMax: (field, date) => `Choose a ${field.toLocaleLowerCase()} on or before ${date}.`,
  endBeforeStart: () => "The end date must be the same as or after the start date.",
};

/** Today, Last 7 days, Last 30 days and This month (to date), relative to `today`. */
export function getDefaultDateRangePresets(today: IsoDate = todayIso()): DateRangePreset[] {
  return [
    { id: "today", label: "Today", range: { start: today, end: today } },
    { id: "last-7-days", label: "Last 7 days", range: { start: addDays(today, -6), end: today } },
    { id: "last-30-days", label: "Last 30 days", range: { start: addDays(today, -29), end: today } },
    { id: "this-month", label: "This month", range: { start: `${today.slice(0, 7)}-01`, end: today } },
  ];
}

/** Width the picker needs before the dialog shows two months side by side. */
const TWO_MONTHS_MIN_WIDTH = 660;

export interface DateRangePickerProps extends Omit<FieldsetHTMLAttributes<HTMLFieldSetElement>, "defaultValue" | "onChange" | "disabled"> {
  /** Legend naming the range, e.g. "Report period". */
  label?: string;
  description?: string;
  message?: string;
  status?: FieldStatus;
  required?: boolean;
  disabled?: boolean;
  size?: CompositeSize;
  shape?: string;
  firstDayOfWeek?: FirstDayOfWeek;
  /** Initially open (schema); controlled when used with onOpenChange. */
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Keep picks as a draft until Apply; Cancel and Escape discard them. */
  confirmSelection?: boolean;
  value?: DateRangeValue;
  defaultValue?: DateRangeValue;
  onValueChange?: (value: DateRangeValue, detail: DateRangePickerChangeDetail) => void;
  min?: IsoDate;
  max?: IsoDate;
  locale?: string;
  today?: IsoDate;
  /** Quick ranges shown as buttons in the dialog; `false` hides them. Defaults to Today, Last 7 days, Last 30 days, This month. */
  presets?: DateRangePreset[] | false;
  /** Months in the dialog; by default two when the picker is at least 660px wide, otherwise one. */
  months?: number;
  startLabel?: string;
  endLabel?: string;
  /** Submit the ISO dates under these names through hidden inputs. */
  startName?: string;
  endName?: string;
  formatHint?: string | false;
  chooseDatesLabel?: string;
  presetsLabel?: string;
  applyLabel?: string;
  cancelLabel?: string;
  /** Calendar navigation labels (translate these). */
  previousMonthLabel?: string;
  nextMonthLabel?: string;
  messages?: Partial<DateRangePickerMessages>;
  requiredText?: string;
  recipe?: string;
}

const EMPTY: DateRangeValue = { start: "", end: "" };
const sameRange = (a: DateRangeValue, b: DateRangeValue) => a.start === b.start && a.end === b.end;

/**
 * Fieldset with a legend, Start date and End date inputs (typed in the locale's short format or ISO) and a
 * button opening a non-modal dialog with quick-range presets and a range calendar — one month in narrow
 * containers, two side by side when there is room. An end before the start is reported as an error.
 */
export function DateRangePicker({
  label,
  description,
  message,
  status,
  required,
  disabled,
  size,
  shape,
  firstDayOfWeek,
  open,
  defaultOpen,
  onOpenChange,
  confirmSelection,
  value,
  defaultValue,
  onValueChange,
  min,
  max,
  locale,
  today,
  presets,
  months,
  startLabel = "Start date",
  endLabel = "End date",
  startName,
  endName,
  formatHint,
  chooseDatesLabel = "Choose dates",
  presetsLabel = "Quick ranges",
  applyLabel = "Apply",
  cancelLabel = "Cancel",
  previousMonthLabel,
  nextMonthLabel,
  messages,
  requiredText,
  recipe,
  id,
  className,
  style,
  onKeyDown,
  onBlur,
  ...rest
}: DateRangePickerProps) {
  const { values, style: tokens } = useComponentProps(
    "date-range-picker",
    definedProps({ label, description, message, status, required, disabled, size, shape, firstDayOfWeek, open, confirmSelection }),
    recipe,
  );
  const lang = resolveDateLocale(locale);
  const { pattern } = useMemo(() => getDateInputPattern(lang), [lang]);
  const copy = { ...DEFAULT_DATE_RANGE_PICKER_MESSAGES, ...messages };
  const baseId = useId().replace(/:/g, "");
  const rootId = id ?? `uxms-date-range-picker${baseId}`;
  const ids = {
    legend: `${rootId}-legend`,
    description: `${rootId}-description`,
    hint: `${rootId}-hint`,
    message: `${rootId}-message`,
    start: `${rootId}-start`,
    end: `${rootId}-end`,
    dialog: `${rootId}-dialog`,
  };
  const todayValue = today ?? todayIso();
  const presetList = presets === false ? [] : (presets ?? getDefaultDateRangePresets(todayValue));
  const confirm = values["confirmSelection"] === true;

  const [internalValue, setInternalValue] = useState<DateRangeValue>(defaultValue ?? EMPTY);
  const current = value ?? internalValue;
  const [texts, setTexts] = useState(() => ({ start: current.start ? formatDateInput(current.start, lang) : "", end: current.end ? formatDateInput(current.end, lang) : "" }));
  const [errors, setErrors] = useState<{ start: string | null; end: string | null; order: string | null }>({ start: null, end: null, order: null });
  const committed = useRef<DateRangeValue>(current);
  useEffect(() => {
    if (sameRange(current, committed.current)) return;
    committed.current = current;
    setTexts({ start: current.start ? formatDateInput(current.start, lang) : "", end: current.end ? formatDateInput(current.end, lang) : "" });
    setErrors({ start: null, end: null, order: null });
  }, [current, lang]);

  const isDisabled = values["disabled"] === true;
  const [isOpen, setOpen] = useOpenState(open, defaultOpen ?? values["open"] === true, onOpenChange);
  const showPopover = isOpen && !isDisabled;
  const [draft, setDraft] = useState<CalendarRange>(() => ({ ...(current.start ? { start: current.start } : {}), ...(current.end ? { end: current.end } : {}) }));
  const rootRef = useRef<HTMLFieldSetElement>(null);
  const anchorRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const focusOnOpen = useRef(false);
  const { side, shift } = useOverlayPlacement(showPopover, anchorRef, panelRef, "bottom");

  // Container-based month count: measure the picker's own width.
  const [autoMonths, setAutoMonths] = useState(1);
  useEffect(() => {
    const root = rootRef.current;
    if (!root || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver((entries) => {
      const width = entries[0]?.contentRect.width ?? root.getBoundingClientRect().width;
      setAutoMonths(width >= TWO_MONTHS_MIN_WIDTH ? 2 : 1);
    });
    observer.observe(root);
    return () => observer.disconnect();
  }, []);
  const monthCount = months ?? autoMonths;

  const trigger = () => rootRef.current?.querySelector<HTMLButtonElement>(".uxms-date-range-picker__trigger") ?? null;
  const close = (returnFocus: boolean) => {
    setOpen(false);
    if (returnFocus) trigger()?.focus();
  };
  const openPopover = () => {
    setDraft({ ...(current.start ? { start: current.start } : {}), ...(current.end ? { end: current.end } : {}) });
    focusOnOpen.current = true;
    setOpen(true);
  };
  useEffect(() => {
    if (!showPopover || !focusOnOpen.current) return;
    focusOnOpen.current = false;
    panelRef.current?.querySelector<HTMLButtonElement>(".uxms-calendar__day[tabindex='0']")?.focus();
  }, [showPopover]);
  useOutsidePointerDown(showPopover, [rootRef], () => close(false));

  const emit = (next: DateRangeValue, nextErrors: typeof errors) => {
    const error = nextErrors.start ?? nextErrors.end ?? nextErrors.order;
    const previousError = errors.start ?? errors.end ?? errors.order;
    const changed = !sameRange(next, committed.current) || error !== previousError;
    committed.current = next;
    if (value === undefined) setInternalValue(next);
    setErrors(nextErrors);
    if (changed) onValueChange?.(next, { error });
  };

  const fieldName = { start: startLabel, end: endLabel };
  const check = (field: "start" | "end", raw: string): { iso: IsoDate | ""; error: string | null } => {
    const typed = raw.trim();
    if (!typed) return { iso: "", error: null };
    const parsed = parseDateInput(typed, lang);
    if (!parsed) return { iso: "", error: copy.invalid(fieldName[field], pattern) };
    if (min && parsed < min) return { iso: "", error: copy.beforeMin(fieldName[field], formatDateLong(min, lang)) };
    if (max && parsed > max) return { iso: "", error: copy.afterMax(fieldName[field], formatDateLong(max, lang)) };
    return { iso: parsed, error: null };
  };

  const commitTyped = (field: "start" | "end", raw: string) => {
    const result = check(field, raw);
    const next = { ...committed.current, [field]: result.iso };
    if (result.iso) setTexts((t) => ({ ...t, [field]: formatDateInput(result.iso, lang) }));
    const nextErrors = { ...errors, [field]: result.error };
    nextErrors.order = next.start && next.end && next.end < next.start ? copy.endBeforeStart() : null;
    emit(next, nextErrors);
  };

  const commitRange = (range: CalendarRange) => {
    const next: DateRangeValue = { start: range.start ?? "", end: range.end ?? range.start ?? "" };
    setTexts({ start: next.start ? formatDateInput(next.start, lang) : "", end: next.end ? formatDateInput(next.end, lang) : "" });
    emit(next, { start: null, end: null, order: null });
  };

  const onCalendarChange = (range: CalendarRange) => {
    setDraft(range);
    if (!confirm && range.start && range.end) {
      commitRange(range);
      close(true);
    }
  };
  const choosePreset = (preset: DateRangePreset) => {
    if (confirm) {
      setDraft({ ...preset.range });
      return;
    }
    commitRange(preset.range);
    close(true);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLFieldSetElement>) => {
    onKeyDown?.(event);
    if (event.key === "Escape" && showPopover) {
      event.stopPropagation();
      close(true);
    }
  };
  const handleBlur = (event: FocusEvent<HTMLFieldSetElement>) => {
    onBlur?.(event);
    const next = event.relatedTarget as Node | null;
    if (showPopover && next && !rootRef.current?.contains(next)) close(false);
  };

  const externalStatus = values["status"] as FieldStatus;
  const internalError = errors.start ?? errors.end ?? errors.order;
  const effectiveStatus: FieldStatus = externalStatus !== "default" ? externalStatus : internalError ? "error" : "default";
  const statusMessage = externalStatus !== "default" ? (values["message"] as string) : (internalError ?? "");
  const helper = values["description"] as string;
  const hint = formatHint === false ? "" : (formatHint ?? `Format: ${pattern}`);
  const isRequired = values["required"] === true;
  const sizeValue = values["size"] as CompositeSize;
  const describedBy = idList(helper && ids.description, hint && ids.hint, effectiveStatus !== "default" && statusMessage && ids.message);
  const invalid = (field: "start" | "end") =>
    externalStatus === "error" || Boolean(errors[field]) || (Boolean(errors.order) && field === "end") || undefined;

  const input = (field: "start" | "end") => (
    <div className="uxms-date-range-picker__field">
      <Label htmlFor={ids[field]} label={fieldName[field]} size={sizeValue} className="uxms-date-range-picker__label" />
      <input
        id={ids[field]}
        className="uxms-date-range-picker__input"
        type="text"
        autoComplete="off"
        spellCheck={false}
        value={texts[field]}
        required={isRequired}
        aria-describedby={describedBy}
        aria-invalid={invalid(field)}
        onChange={(event) => setTexts((t) => ({ ...t, [field]: event.target.value }))}
        onBlur={(event) => commitTyped(field, event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter") commitTyped(field, event.currentTarget.value);
          if (event.key === "ArrowDown" && event.altKey) {
            event.preventDefault();
            commitTyped(field, event.currentTarget.value);
            openPopover();
          }
        }}
      />
    </div>
  );

  const presetSelected = (preset: DateRangePreset) => draft.start === preset.range.start && (draft.end ?? draft.start) === preset.range.end;

  return (
    <fieldset
      {...rest}
      id={rootId}
      ref={rootRef}
      className={cx("uxms-date-range-picker", className)}
      style={mergeStyle(tokens, style)}
      disabled={isDisabled}
      aria-labelledby={ids.legend}
      data-size={sizeValue}
      data-status={effectiveStatus}
      data-state={showPopover ? "open" : "closed"}
      data-disabled={isDisabled || undefined}
      onKeyDown={handleKeyDown}
      onBlur={handleBlur}
    >
      <legend className="uxms-date-range-picker__legend" id={ids.legend}>
        {values["label"] as string}
        {isRequired && (
          <>
            {" "}
            <span className="uxms-date-range-picker__required" aria-hidden="true">
              *
            </span>
            <span className="uxms-visually-hidden">({requiredText ?? "required"})</span>
          </>
        )}
      </legend>
      {helper ? <HelperText id={ids.description} description={helper} size="sm" className="uxms-date-range-picker__description" /> : null}
      {hint ? <HelperText id={ids.hint} description={hint} size="sm" className="uxms-date-range-picker__hint" /> : null}
      <div className="uxms-date-range-picker__body" ref={anchorRef}>
        <div className="uxms-date-range-picker__fields">
          {input("start")}
          {input("end")}
          <IconButton
            className="uxms-date-range-picker__trigger"
            iconStart="object.calendar"
            label={chooseDatesLabel}
            appearance="outline"
            size={sizeValue}
            shape={values["shape"] as string}
            disabled={isDisabled}
            aria-haspopup="dialog"
            aria-expanded={showPopover}
            aria-controls={showPopover ? ids.dialog : undefined}
            onClick={() => (showPopover ? close(false) : openPopover())}
          />
        </div>
        {showPopover && (
          <DarkSurface>
            <div
              ref={panelRef}
              id={ids.dialog}
              role="dialog"
              aria-label={(values["label"] as string) || chooseDatesLabel}
              className="uxms-date-range-picker__popover"
              data-side={side}
              data-months={monthCount}
              style={{ "--_shift": `${shift}px` } as CSSProperties}
            >
              {presetList.length > 0 && (
                <div className="uxms-date-range-picker__presets" role="group" aria-label={presetsLabel}>
                  {presetList.map((preset) => (
                    <Button
                      key={preset.id}
                      className="uxms-date-range-picker__preset"
                      appearance="outline"
                      size="sm"
                      toggle
                      selected={presetSelected(preset)}
                      label={preset.label}
                      onClick={() => choosePreset(preset)}
                    />
                  ))}
                </div>
              )}
              <Calendar
                className="uxms-date-range-picker__calendar"
                mode="range"
                months={monthCount}
                label={values["label"] as string}
                rangeValue={draft}
                onRangeChange={onCalendarChange}
                min={min}
                max={max}
                locale={lang}
                today={todayValue}
                firstDayOfWeek={values["firstDayOfWeek"] as FirstDayOfWeek}
                {...(previousMonthLabel ? { previousMonthLabel } : {})}
                {...(nextMonthLabel ? { nextMonthLabel } : {})}
              />
              {confirm && (
                <div className="uxms-date-range-picker__actions">
                  <Button appearance="ghost" size="sm" label={cancelLabel} onClick={() => close(true)} />
                  <Button
                    appearance="solid"
                    size="sm"
                    label={applyLabel}
                    disabled={!draft.start}
                    onClick={() => {
                      commitRange(draft);
                      close(true);
                    }}
                  />
                </div>
              )}
            </div>
          </DarkSurface>
        )}
      </div>
      <ValidationMessage id={ids.message} status={effectiveStatus} message={statusMessage} size="sm" className="uxms-date-range-picker__message" key={statusMessage} />
      {startName ? <input type="hidden" name={startName} value={current.start} /> : null}
      {endName ? <input type="hidden" name={endName} value={current.end} /> : null}
    </fieldset>
  );
}
