/**
 * The Studio sidebar, as Builder's Add panel mirrors it. The Studio keeps its catalog organization in Storybook story
 * titles (`Studio/3 Composites/Display/Card/Feature card`) and its level and group order in the sidebar sort, so this
 * reads them from those sources at build time instead of keeping a second copy that could drift.
 */
export interface StudioCatalog {
  /** Studio levels in sidebar order ("Overview", "1 Foundations", "2 Primitives", …). */
  levels: string[];
  /** Curated group order within a level ("2 Primitives" → ["Actions", "Form controls", …]). */
  groups: Record<string, string[]>;
  /** One-line folder descriptions shown on hover, by folder name. */
  descriptions: Record<string, string>;
  /** Registry component → its sidebar path below Studio (["3 Composites", "Display", "Card", "Feature card"]). */
  components: Record<string, string[]>;
  /** Registry component → its Storybook id ("studio-2-primitives-media"): `<id>--docs` and `<id>--playground`. */
  storyIds: Record<string, string>;
}

export interface StudioCatalogSources {
  /** `.storybook/main.ts`: the sidebar sort (`storySorts`) with the level and group order. */
  sort: string;
  /** `.storybook/manager.js`: the folder descriptions. */
  manager: string;
  stories: ReadonlyArray<{ file: string; source: string }>;
}

export const EMPTY_STUDIO_CATALOG: StudioCatalog = { levels: [], groups: {}, descriptions: {}, components: {}, storyIds: {} };

const GROUP_LISTS: Readonly<Record<string, string>> = {
  "2 Primitives": "primitiveGroups",
  "3 Composites": "compositeGroups",
  "4 Complex components": "complexGroups",
};

function stringList(source: string, name: string): string[] {
  const list = new RegExp(`\\bconst ${name}\\s*=\\s*\\[([^\\]]*)\\]`).exec(source)?.[1];
  return list ? [...list.matchAll(/"([^"]+)"/g)].map((match) => match[1]!) : [];
}

const archived = (path: readonly string[]) => path[0] === "Archive";

/** Storybook's id for a title (`sanitize` in @storybook/csf). */
export function storybookId(title: string): string {
  return title.toLowerCase().replace(/[ ’–—―′¿'`~!@#$%^&*()_|+\-=?;:'",.<>{}[\]\\\/]/g, "-").replace(/-+/g, "-").replace(/^-+|-+$/g, "");
}

export function parseStudioCatalog({ sort, manager, stories }: StudioCatalogSources): StudioCatalog {
  const levels = stringList(sort, "studioLevels");
  const groups = Object.fromEntries(Object.entries(GROUP_LISTS).map(([level, name]) => [level, stringList(sort, name)]));
  const block = /\bconst DESCRIPTIONS\s*=\s*\{([\s\S]*?)\n\};/.exec(manager)?.[1] ?? "";
  const descriptions = Object.fromEntries([...block.matchAll(/^\s*(?:"([^"]+)"|([A-Za-z]\w*))\s*:\s*"([^"]*)"/gm)].map((match) => [match[1] ?? match[2]!, match[3]!]));
  const components: Record<string, string[]> = {};
  const storyIds: Record<string, string> = {};
  for (const { source } of stories) {
    // The meta title is the first Studio title; copy fixtures may also have a `title` before it.
    const titled = /\btitle:\s*"Studio\/([^"]+)"/.exec(source);
    const title = titled?.[1];
    const component = /\buxms:\s*\{[^}]*?\bcomponent:\s*"([^"]+)"/.exec(source)?.[1];
    if (!titled || !title || !component) continue;
    const path = title.split("/").map((part) => part.trim()).filter(Boolean);
    if (!path.length || !levels.includes(path[0]!)) continue;
    const known = components[component];
    // A live catalog entry wins over an archived one.
    if (known && !(archived(known) && !archived(path))) continue;
    components[component] = path;
    // Moved stories pin their original id in the meta, just after the title.
    const pinned = /\n\s*id:\s*"(studio-[a-z0-9-]+)"/.exec(source.slice(titled.index, titled.index + 400))?.[1];
    storyIds[component] = pinned ?? storybookId(`Studio/${title}`);
  }
  return { levels, groups, descriptions, components, storyIds };
}
