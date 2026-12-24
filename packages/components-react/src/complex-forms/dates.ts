import { isIsoDate, type IsoDate } from "../Calendar.js";

/**
 * Typed-date helpers shared by DatePicker and DateRangePicker.
 *
 * Format: the locale's numeric short date, derived from `Intl.DateTimeFormat(locale, { day: "2-digit",
 * month: "2-digit", year: "numeric" }).formatToParts()` — e.g. DD/MM/YYYY for en-GB, MM/DD/YYYY for en-US,
 * DD.MM.YYYY for de, YYYY/MM/DD for ja. Parsing also accepts ISO `YYYY-MM-DD`, any non-digit separator,
 * eight digits without separators, two-digit years (00–69 → 2000s, 70–99 → 1900s) and Arabic-Indic or
 * Persian digits.
 */
export interface DateInputPattern {
  /** Field order of the locale's short date. */
  order: Array<"day" | "month" | "year">;
  /** Human-readable pattern such as "DD/MM/YYYY". */
  pattern: string;
}

const BIDI_MARKS = /[\u200e\u200f\u061c\u202a-\u202e\u2066-\u2069]/g;
const SAMPLE = new Date(Date.UTC(2024, 10, 22));

function numericFormat(locale: string) {
  return new Intl.DateTimeFormat(locale, { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "UTC" });
}

/** Locale fallback used by the pickers: the given locale, else the document language, else "en". */
export function resolveDateLocale(locale: string | undefined): string {
  return locale ?? (typeof document !== "undefined" ? document.documentElement.lang || "en" : "en");
}

export function getDateInputPattern(locale: string): DateInputPattern {
  const parts = numericFormat(locale).formatToParts(SAMPLE);
  const order: DateInputPattern["order"] = [];
  let pattern = "";
  for (const part of parts) {
    if (part.type === "day" || part.type === "month" || part.type === "year") {
      order.push(part.type);
      pattern += part.type === "day" ? "DD" : part.type === "month" ? "MM" : "YYYY";
    } else if (part.type === "literal") pattern += part.value.replace(BIDI_MARKS, "");
  }
  if (order.length !== 3) return { order: ["year", "month", "day"], pattern: "YYYY-MM-DD" };
  return { order, pattern: pattern.trim() };
}

/** ISO date → the locale's numeric short date (bidi control marks removed so the text edits cleanly). */
export function formatDateInput(iso: IsoDate, locale: string): string {
  if (!isIsoDate(iso)) return "";
  return numericFormat(locale).format(new Date(`${iso}T00:00:00Z`)).replace(BIDI_MARKS, "");
}

/** ISO date → a long, unambiguous date for messages ("3 November 2026"). */
export function formatDateLong(iso: IsoDate, locale: string): string {
  if (!isIsoDate(iso)) return iso;
  return new Intl.DateTimeFormat(locale, { dateStyle: "long", timeZone: "UTC" }).format(new Date(`${iso}T00:00:00Z`));
}

function normalizeDigits(text: string): string {
  return text
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[\u06f0-\u06f9]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(BIDI_MARKS, "");
}

const pad = (n: number, width: number) => String(n).padStart(width, "0");

function build(year: number, month: number, day: number): IsoDate | null {
  if (year < 1000 || year > 9999 || month < 1 || month > 12 || day < 1) return null;
  const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
  if (day > last) return null;
  return `${pad(year, 4)}-${pad(month, 2)}-${pad(day, 2)}`;
}

function expandYear(token: string): number | null {
  if (token.length === 4) return Number(token);
  if (token.length === 2) {
    const n = Number(token);
    return n < 70 ? 2000 + n : 1900 + n;
  }
  return null;
}

/** Typed text → ISO date, or null when it is not a real calendar date in the locale's format (or ISO). */
export function parseDateInput(text: string, locale: string): IsoDate | null {
  const value = normalizeDigits(text).trim();
  if (!value) return null;
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(value);
  if (iso) return build(Number(iso[1]), Number(iso[2]), Number(iso[3]));
  const { order } = getDateInputPattern(locale);
  let tokens = value.split(/\D+/).filter(Boolean);
  if (tokens.length === 1 && /^\d{8}$/.test(tokens[0]!)) {
    const digits = tokens[0]!;
    let at = 0;
    tokens = order.map((field) => {
      const width = field === "year" ? 4 : 2;
      const token = digits.slice(at, at + width);
      at += width;
      return token;
    });
  }
  if (tokens.length !== 3) return null;
  // A four-digit first number is a year whatever the locale (2026/11/03).
  const fields = tokens[0]!.length === 4 ? (["year", "month", "day"] as const) : order;
  const parts: Record<string, string> = {};
  fields.forEach((field, index) => {
    parts[field] = tokens[index]!;
  });
  const { day = "", month = "", year = "" } = parts;
  if (day.length > 2 || month.length > 2) return null;
  const fullYear = expandYear(year);
  if (fullYear === null) return null;
  return build(fullYear, Number(month), Number(day));
}

/** Today in the user's time zone as an ISO date. */
export function todayIso(): IsoDate {
  const now = new Date();
  return `${pad(now.getFullYear(), 4)}-${pad(now.getMonth() + 1, 2)}-${pad(now.getDate(), 2)}`;
}
