/** Internal helpers shared by the complex-data family (not re-exported from the package). */
export { cx, mergeStyle } from "../primitives-display/internal.js";
export { LiveRegion, useAnnouncer, useControllableState } from "../composites/internal.js";
export { useIsomorphicLayoutEffect } from "../primitives-navigation/internal.js";

/** Case- and accent-insensitive text for matching search queries. */
export function normalizeText(text: string, locale?: string): string {
  return text.normalize("NFD").replace(/\p{M}/gu, "").toLocaleLowerCase(locale);
}

/** The document language, read only in the browser (SSR-safe). */
export function documentLocale(): string | undefined {
  return typeof document !== "undefined" ? document.documentElement.lang || undefined : undefined;
}

/** Milliseconds since the epoch, or NaN for unparseable input. */
export function toTime(value: Date | number | string | undefined): number {
  if (value === undefined) return Number.NaN;
  if (value instanceof Date) return value.getTime();
  return typeof value === "number" ? value : Date.parse(value);
}
