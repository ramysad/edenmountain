/** Internal helpers shared by the complex-forms family (not re-exported from the package). */
export { headingTag } from "../composites-feedback/internal.js";

export type ComplexHeadingLevel = "h1" | "h2" | "h3" | "h4";

export type SubHeadingTag = "h2" | "h3" | "h4" | "h5" | "h6";

/** The heading level one below `level` (sections inside a titled form or wizard); h2 when unknown. */
export function subHeadingTag(level: unknown): SubHeadingTag {
  const depth = typeof level === "string" && /^h[1-5]$/.test(level) ? Number(level.slice(1)) : 2;
  return `h${depth + 1}` as SubHeadingTag;
}

/** True for a thenable, so handlers can return either a value or a promise. */
export function isPromise(value: unknown): value is Promise<unknown> {
  return typeof value === "object" && value !== null && typeof (value as { then?: unknown }).then === "function";
}

export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
