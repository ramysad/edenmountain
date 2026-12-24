import { Fragment, useEffect, useId, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { Icon } from "./Icon.js";
import { definedProps, useComponentProps } from "./runtime.js";

/** Dates are ISO `YYYY-MM-DD` strings handled in UTC, so time zones never shift a day. */
export type IsoDate = string;

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const fromIso = (iso: IsoDate) => new Date(`${iso}T00:00:00Z`);
const toIso = (date: Date): IsoDate => date.toISOString().slice(0, 10);
export const isIsoDate = (value: unknown): value is IsoDate => typeof value === "string" && ISO.test(value) && !Number.isNaN(fromIso(value).getTime());

export function addDays(iso: IsoDate, days: number): IsoDate {
  const date = fromIso(iso);
  date.setUTCDate(date.getUTCDate() + days);
  return toIso(date);
}

/** Moves by whole months, clamping the day (31 Jan + 1 month → 28/29 Feb). */
export function addMonths(iso: IsoDate, months: number): IsoDate {
  const date = fromIso(iso);
  const day = date.getUTCDate();
  date.setUTCDate(1);
  date.setUTCMonth(date.getUTCMonth() + months);
  const last = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate();
  date.setUTCDate(Math.min(day, last));
  return toIso(date);
}

const FIRST_DAY = { sunday: 0, monday: 1, saturday: 6 } as const;
export type FirstDayOfWeek = keyof typeof FIRST_DAY;

function localToday(): IsoDate {
  const now = new Date();
  return toIso(new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())));
}

const monthOf = (iso: IsoDate): IsoDate => `${iso.slice(0, 7)}-01`;
const lastDayOfMonth = (iso: IsoDate): IsoDate => addDays(addMonths(monthOf(iso), 1), -1);

export type CalendarMode = "single" | "range";

/** A date range; `end` is missing while only the start has been picked. */
export interface CalendarRange {
  start?: IsoDate;
  end?: IsoDate;
}

export interface CalendarProps {
  /** "single" picks one date (aria-pressed day buttons); "range" picks a start and an end (aria-selected grid cells). */
  mode?: CalendarMode;
  value?: IsoDate;
  defaultValue?: IsoDate;
  onChange?: (date: IsoDate) => void;
  /** Controlled range (range mode). */
  rangeValue?: CalendarRange;
  defaultRangeValue?: CalendarRange;
  /** Called after each pick in range mode: first `{ start }`, then `{ start, end }`. */
  onRangeChange?: (range: CalendarRange) => void;
  /** Months shown side by side (1–3); keyboard focus moves seamlessly between them. */
  months?: number;
  min?: IsoDate;
  max?: IsoDate;
  /** BCP 47 locale for month and day names; defaults to the document language. */
  locale?: string;
  firstDayOfWeek?: FirstDayOfWeek;
  label?: string;
  tone?: string;
  shape?: string;
  disabled?: boolean;
  /** Overrides "today" (useful for tests and fixed demos). */
  today?: IsoDate;
  previousMonthLabel?: string;
  nextMonthLabel?: string;
  /** Visually hidden text read after the first and last day of a range. */
  rangeStartLabel?: string;
  rangeEndLabel?: string;
  recipe?: string;
  className?: string;
  style?: CSSProperties;
}

export function Calendar({
  mode = "single",
  value,
  defaultValue,
  onChange,
  rangeValue,
  defaultRangeValue,
  onRangeChange,
  months,
  min,
  max,
  locale,
  firstDayOfWeek,
  label,
  tone,
  shape,
  disabled,
  today,
  previousMonthLabel = "Previous month",
  nextMonthLabel = "Next month",
  rangeStartLabel = "range start",
  rangeEndLabel = "range end",
  recipe,
  className,
  style,
}: CalendarProps) {
  const { values, style: tokens } = useComponentProps("calendar", definedProps({ firstDayOfWeek, label, tone, shape, disabled }), recipe);
  const isRange = mode === "range";
  const monthCount = Math.min(3, Math.max(1, Math.floor(months ?? 1)));
  const todayIso = today ?? localToday();
  const lang = locale ?? (typeof document !== "undefined" ? document.documentElement.lang || "en" : "en");
  const [internal, setInternal] = useState<IsoDate | undefined>(defaultValue);
  const selected = value ?? internal;
  const [internalRange, setInternalRange] = useState<CalendarRange>(defaultRangeValue ?? {});
  const range = rangeValue ?? internalRange;
  const [preview, setPreview] = useState<IsoDate | undefined>(undefined);
  const clamp = (iso: IsoDate) => (min && iso < min ? min : max && iso > max ? max : iso);
  const [focused, setFocused] = useState<IsoDate>(() => clamp((isRange ? range.start : selected) ?? todayIso));
  const [focusRequested, setFocusRequested] = useState(false);
  const buttons = useRef(new Map<IsoDate, HTMLButtonElement>());
  const headingId = useId();
  const isDisabled = values["disabled"] === true;
  const weekStart = FIRST_DAY[(values["firstDayOfWeek"] as FirstDayOfWeek) ?? "monday"] ?? 1;

  // The first visible month; adjusted while rendering so the focused day is always visible.
  const [viewState, setViewState] = useState<IsoDate>(() => monthOf(focused));
  let view = viewState;
  if (focused < view) view = monthOf(focused);
  else if (focused > lastDayOfMonth(addMonths(view, monthCount - 1))) view = addMonths(monthOf(focused), -(monthCount - 1));
  if (view !== viewState) setViewState(view);

  useEffect(() => {
    if (selected) setFocused(clamp(selected));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected]);
  const previousRange = useRef(range);
  useEffect(() => {
    const before = previousRange.current;
    previousRange.current = range;
    const target = range.end && range.end !== before.end ? range.end : range.start && range.start !== before.start ? range.start : undefined;
    if (isRange && target) setFocused(clamp(target));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [range.start, range.end, isRange]);
  useEffect(() => {
    if (!focusRequested) return;
    buttons.current.get(focused)?.focus();
    setFocusRequested(false);
  }, [focused, focusRequested]);

  const formats = useMemo(
    () => ({
      month: new Intl.DateTimeFormat(lang, { month: "long", year: "numeric", timeZone: "UTC" }),
      day: new Intl.DateTimeFormat(lang, { day: "numeric", timeZone: "UTC" }),
      full: new Intl.DateTimeFormat(lang, { dateStyle: "full", timeZone: "UTC" }),
      weekdayShort: new Intl.DateTimeFormat(lang, { weekday: "short", timeZone: "UTC" }),
      weekdayLong: new Intl.DateTimeFormat(lang, { weekday: "long", timeZone: "UTC" }),
    }),
    [lang],
  );

  // 2023-01-01 was a Sunday; offset from it to label weekday columns.
  const weekdays = Array.from({ length: 7 }, (_, i) => addDays("2023-01-01", (weekStart + i) % 7));
  const outOfRange = (iso: IsoDate) => Boolean((min && iso < min) || (max && iso > max));

  const rangeEnd = range.start && range.end && range.end >= range.start ? range.end : undefined;
  const previewEnd = isRange && range.start && !rangeEnd && preview && preview > range.start ? preview : undefined;
  const inRange = (iso: IsoDate) => Boolean(range.start && (iso === range.start || (rangeEnd && iso > range.start && iso <= rangeEnd)));

  const choose = (iso: IsoDate) => {
    if (isDisabled || outOfRange(iso)) return;
    setFocused(iso);
    if (isRange) {
      const next: CalendarRange = !range.start || rangeEnd || iso < range.start ? { start: iso } : { start: range.start, end: iso };
      if (rangeValue === undefined) setInternalRange(next);
      setPreview(undefined);
      onRangeChange?.(next);
      return;
    }
    if (value === undefined) setInternal(iso);
    onChange?.(iso);
  };
  const moveFocus = (iso: IsoDate) => {
    setFocused(clamp(iso));
    setFocusRequested(true);
  };
  const onKeyDown = (event: KeyboardEvent<HTMLTableElement>) => {
    const rtl = getComputedStyle(event.currentTarget).direction === "rtl";
    const dayOfWeek = (fromIso(focused).getUTCDay() - weekStart + 7) % 7;
    const moves: Record<string, () => IsoDate> = {
      ArrowRight: () => addDays(focused, rtl ? -1 : 1),
      ArrowLeft: () => addDays(focused, rtl ? 1 : -1),
      ArrowDown: () => addDays(focused, 7),
      ArrowUp: () => addDays(focused, -7),
      Home: () => addDays(focused, -dayOfWeek),
      End: () => addDays(focused, 6 - dayOfWeek),
      PageUp: () => addMonths(focused, event.shiftKey ? -12 : -1),
      PageDown: () => addMonths(focused, event.shiftKey ? 12 : 1),
    };
    const move = moves[event.key];
    if (!move) return;
    event.preventDefault();
    moveFocus(move());
  };

  const lastVisible = lastDayOfMonth(addMonths(view, monthCount - 1));
  const canGoBack = !min || addDays(view, -1) >= min;
  const canGoForward = !max || addDays(lastVisible, 1) <= max;
  const page = (direction: 1 | -1) => {
    const nextView = addMonths(view, direction);
    const nextLast = lastDayOfMonth(addMonths(nextView, monthCount - 1));
    setViewState(nextView);
    if (focused < nextView) setFocused(clamp(nextView));
    else if (focused > nextLast) setFocused(clamp(monthOf(nextLast)));
  };

  const renderMonth = (monthStart: IsoDate, index: number) => {
    const first = fromIso(monthStart);
    const offset = (first.getUTCDay() - weekStart + 7) % 7;
    const daysInMonth = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
    const cells: Array<IsoDate | undefined> = [...Array.from({ length: offset }, () => undefined), ...Array.from({ length: daysInMonth }, (_, i) => addDays(monthStart, i))];
    while (cells.length % 7) cells.push(undefined);
    const weeks = Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7));
    const monthHeadingId = index === 0 ? headingId : `${headingId}-${index}`;
    const isFirst = index === 0;
    const isLast = index === monthCount - 1;
    return (
      <Fragment key={monthStart}>
        <div className="uxms-calendar__header">
          {isFirst ? (
            <button type="button" className="uxms-calendar__nav" aria-label={previousMonthLabel} disabled={isDisabled || !canGoBack} onClick={() => page(-1)}>
              <Icon name="action.arrow-back" />
            </button>
          ) : (
            <span className="uxms-calendar__nav-spacer" aria-hidden="true" />
          )}
          <p className="uxms-calendar__month" id={monthHeadingId} aria-live="polite">{formats.month.format(first)}</p>
          {isLast ? (
            <button type="button" className="uxms-calendar__nav" aria-label={nextMonthLabel} disabled={isDisabled || !canGoForward} onClick={() => page(1)}>
              <Icon name="action.arrow-forward" />
            </button>
          ) : (
            <span className="uxms-calendar__nav-spacer" aria-hidden="true" />
          )}
        </div>
        <table
          className="uxms-calendar__grid"
          aria-labelledby={monthHeadingId}
          onKeyDown={onKeyDown}
          role={isRange ? "grid" : undefined}
          aria-multiselectable={isRange || undefined}
          onPointerLeave={isRange ? () => setPreview(undefined) : undefined}
        >
          <thead>
            <tr>
              {weekdays.map((day) => (
                <th key={day} scope="col">
                  <abbr title={formats.weekdayLong.format(fromIso(day))}>{formats.weekdayShort.format(fromIso(day))}</abbr>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {weeks.map((week, row) => (
              <tr key={row}>
                {week.map((iso, column) => {
                  if (!iso) return <td key={`empty-${row}-${column}`} role={isRange ? "gridcell" : undefined} />;
                  const fullLabel = formats.full.format(fromIso(iso));
                  const isStart = isRange && iso === range.start;
                  const isEnd = isRange && rangeEnd !== undefined && iso === rangeEnd;
                  const selectedInRange = isRange && inRange(iso);
                  const inPreview = previewEnd !== undefined && range.start !== undefined && iso > range.start && iso <= previewEnd;
                  return (
                    <td
                      key={iso}
                      role={isRange ? "gridcell" : undefined}
                      aria-selected={isRange ? selectedInRange : undefined}
                      data-in-range={selectedInRange || undefined}
                      data-range-start={isStart || undefined}
                      data-range-end={isEnd || (isStart && !rangeEnd && !previewEnd) || undefined}
                      data-preview={inPreview || undefined}
                      data-preview-end={(inPreview && iso === previewEnd) || undefined}
                    >
                      <button
                        ref={(element) => {
                          if (element) buttons.current.set(iso, element);
                          else buttons.current.delete(iso);
                        }}
                        type="button"
                        className="uxms-calendar__day"
                        tabIndex={iso === focused ? 0 : -1}
                        aria-label={isRange ? undefined : fullLabel}
                        aria-pressed={isRange ? undefined : iso === selected}
                        aria-current={iso === todayIso ? "date" : undefined}
                        disabled={isDisabled || outOfRange(iso)}
                        onClick={() => choose(iso)}
                        onPointerEnter={isRange ? () => setPreview(iso) : undefined}
                        onFocus={isRange ? () => setPreview(iso) : undefined}
                      >
                        {isRange ? (
                          <>
                            <span aria-hidden="true">{formats.day.format(fromIso(iso))}</span>
                            <span className="uxms-visually-hidden">
                              {fullLabel}
                              {isStart ? `, ${rangeStartLabel}` : ""}
                              {isEnd ? `, ${rangeEndLabel}` : ""}
                            </span>
                          </>
                        ) : (
                          formats.day.format(fromIso(iso))
                        )}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </Fragment>
    );
  };

  const monthStarts = Array.from({ length: monthCount }, (_, i) => addMonths(view, i));

  return (
    <div
      className={["uxms-calendar", className].filter(Boolean).join(" ")}
      style={{ ...(tokens as CSSProperties), ...style }}
      role="group"
      aria-label={values["label"] as string}
      data-disabled={isDisabled || undefined}
      data-mode={mode}
      data-months={monthCount > 1 ? monthCount : undefined}
    >
      {monthCount === 1 ? (
        renderMonth(view, 0)
      ) : (
        <div className="uxms-calendar__months">
          {monthStarts.map((monthStart, index) => (
            <div key={monthStart} className="uxms-calendar__panel">
              {renderMonth(monthStart, index)}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
