import { pruneFoundations } from "@uxms/token-registry";

/** FNV-1a 32-bit, used for reproducible export fingerprints (not for security). */
export function hashString(input: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, "0");
}

/** JSON with sorted object keys so semantically equal values serialize identically. */
export function canonicalJson(value: unknown): string {
  return JSON.stringify(value, (_key, v: unknown) =>
    v && typeof v === "object" && !Array.isArray(v)
      ? Object.fromEntries(Object.entries(v as Record<string, unknown>).sort(([a], [b]) => a.localeCompare(b)))
      : v,
  );
}

/** Hash of saveable configuration content only (excludes revision metadata and timestamps). */
export function configurationHash(config: { name?: unknown; systemId?: unknown; profileVersion?: unknown; tokens: unknown; foundations?: unknown; spacing?: unknown; properties: unknown; recipes: unknown; composition?: unknown; authoredComponents?: unknown; stories?: unknown; storyDocumentation?: unknown; registry?: unknown; typography?: unknown; previewTypography?: unknown }): string {
  return hashString(canonicalJson({
    name: config.name,
    systemId: config.systemId,
    profileVersion: config.profileVersion,
    tokens: config.tokens,
    // Absent or empty foundations serialize to nothing, so hashes of existing configurations are unchanged.
    foundations: pruneFoundations(config.foundations),
    spacing: config.spacing && Object.keys(config.spacing).length ? config.spacing : undefined,
    properties: config.properties,
    recipes: config.recipes,
    composition: config.composition,
    authoredComponents: config.authoredComponents,
    stories: config.stories,
    storyDocumentation: config.storyDocumentation,
    registry: config.registry,
    typography: config.typography,
    previewTypography: config.previewTypography,
  }));
}
