export type StoryArgValue = string | number | boolean | null | StoryArgValue[] | { [key: string]: StoryArgValue };
export type StoryArgs = Record<string, StoryArgValue>;

export const STORY_DOCUMENTATION_FIELDS = ["summary", "usage", "accessibility", "notes"] as const;
export type StoryDocumentationField = (typeof STORY_DOCUMENTATION_FIELDS)[number];
export type StoryDocumentation = Partial<Record<StoryDocumentationField, string>>;
export type StoryDocumentationMap = Record<string, StoryDocumentation>;

/** Story content is data, never executable callbacks, React elements or prototype mutations. */
export function isStoryArgValue(value: unknown, depth = 0): value is StoryArgValue {
  if (value === null || typeof value === "boolean") return true;
  if (typeof value === "string") return value.length <= 100_000;
  if (typeof value === "number") return Number.isFinite(value);
  if (depth >= 10 || typeof value !== "object" || !value) return false;
  if (Array.isArray(value)) return value.length <= 1000 && value.every((item) => isStoryArgValue(item, depth + 1));
  if (Object.getPrototypeOf(value) !== Object.prototype && Object.getPrototypeOf(value) !== null) return false;
  const entries = Object.entries(value);
  return entries.length <= 1000 && entries.every(([key, item]) =>
    !["__proto__", "prototype", "constructor"].includes(key) && isStoryArgValue(item, depth + 1));
}

export function isStoryArgs(value: unknown): value is StoryArgs {
  return value !== null && typeof value === "object" && !Array.isArray(value) && isStoryArgValue(value);
}

export function isStoryDocumentation(value: unknown): value is StoryDocumentation {
  if (!value || typeof value !== "object" || Array.isArray(value) || (Object.getPrototypeOf(value) !== Object.prototype && Object.getPrototypeOf(value) !== null)) return false;
  const allowed = new Set<string>(STORY_DOCUMENTATION_FIELDS);
  return Object.entries(value).every(([key, text]) => allowed.has(key) && typeof text === "string" && text.length <= 20_000);
}

export function isStoryDocumentationMap(value: unknown): value is StoryDocumentationMap {
  if (!value || typeof value !== "object" || Array.isArray(value) || (Object.getPrototypeOf(value) !== Object.prototype && Object.getPrototypeOf(value) !== null)) return false;
  return Object.entries(value).length <= 1000 && Object.entries(value).every(([id, documentation]) =>
    /^[a-z0-9][a-z0-9-]*--[a-z0-9-]+$/.test(id) && isStoryDocumentation(documentation));
}
