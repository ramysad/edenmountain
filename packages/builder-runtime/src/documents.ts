import { createId, TEXT_ALIGNS, TEXT_STYLES, TEXT_TAGS, TEXT_TONES, VIEWPORTS, type EditorNode, type NodeOverride, type PatternNode, type TextStyleId } from "./nodes.js";
import { emptyApi, isApiKey, LIBRARY_KINDS, pruneApi, type ComponentApi, type ExposedProperty, type ExposedSlot, type ItemVariant, type LibraryKind, type PatternDocument, type PropertyBinding } from "./patterns.js";

/**
 * Builder documents and their parsers. Documents come from browser storage, the config server and
 * imported files, so every field is checked and sanitized structurally; unknown or malformed parts
 * are dropped instead of reaching a renderer.
 *
 * - Library (`uxms.builder.library`): the components and sections Builder publishes into a design
 *   system. Studio shows them under 5 Patterns; sites and pages use them.
 * - Site (`uxms.builder.site`): published pages with the library items they use pinned, so a site
 *   only changes when it is published again. Values always come from the design system.
 */
export interface PageDocument {
  id: string;
  name: string;
  slug: string;
  nodes: EditorNode[];
  updatedAt: string;
}

export const LIBRARY_FORMAT = "uxms.builder.library";
export const SITE_FORMAT = "uxms.builder.site";
export const PUBLISH_FORMAT_VERSION = 1;

interface PublishedBase {
  formatVersion: typeof PUBLISH_FORMAT_VERSION;
  systemId: string;
  /** 1, 2, 3… assigned by the config server when the document is published. */
  version: number;
  publishedAt: string;
  note: string;
}

export interface LibraryDocument extends PublishedBase {
  format: typeof LIBRARY_FORMAT;
  items: PatternDocument[];
}

export interface SiteDocument extends PublishedBase {
  format: typeof SITE_FORMAT;
  themeId: string;
  pages: PageDocument[];
  /** Library items the pages use, pinned at publish time. */
  items: PatternDocument[];
}

const ID = /^[A-Za-z0-9_-]{1,80}$/;
const SLUG = /^\/[a-z0-9/-]{0,120}$/;
const MAX_TEXT = 5000;
const MAX_DEPTH = 32;
const MAX_NODES = 8000;
const MAX_ITEMS = 500;

export const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);
const str = (value: unknown, max = MAX_TEXT): string | undefined => (typeof value === "string" ? value.slice(0, max) : undefined);
const oneOf = <T extends string>(value: unknown, allowed: readonly T[]): T | undefined => (typeof value === "string" && (allowed as readonly string[]).includes(value) ? (value as T) : undefined);
const nowIso = () => new Date().toISOString();

export function slugify(value: string): string {
  const slug = value.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);
  return `/${slug}`;
}

export function createPage(name: string, nodes: EditorNode[] = [], slug = slugify(name)): PageDocument {
  return { id: createId("page"), name: name.trim() || "Untitled page", slug, nodes, updatedAt: nowIso() };
}

function primitives(value: unknown): Record<string, string | number | boolean> {
  if (!isRecord(value)) return {};
  const out: Record<string, string | number | boolean> = {};
  for (const [key, entry] of Object.entries(value)) {
    if (!ID.test(key)) continue;
    if (typeof entry === "string") out[key] = entry.slice(0, MAX_TEXT);
    else if (typeof entry === "boolean" || (typeof entry === "number" && Number.isFinite(entry))) out[key] = entry;
  }
  return out;
}

function strings(value: unknown): Record<string, string> {
  if (!isRecord(value)) return {};
  return Object.fromEntries(Object.entries(value).flatMap(([key, entry]) => (ID.test(key) && typeof entry === "string" ? [[key, entry.slice(0, MAX_TEXT)]] : [])));
}

function overrides(value: unknown): Record<string, NodeOverride> {
  if (!isRecord(value)) return {};
  const out: Record<string, NodeOverride> = {};
  for (const [id, entry] of Object.entries(value)) {
    if (!ID.test(id) || !isRecord(entry)) continue;
    const override: NodeOverride = {};
    const props = primitives(entry["props"]);
    if (Object.keys(props).length) override.props = props;
    const text = str(entry["text"]);
    if (text !== undefined) override.text = text;
    const textStyle = oneOf(entry["textStyle"], TEXT_STYLE_IDS);
    if (textStyle) override.textStyle = textStyle as TextStyleId;
    const tone = oneOf(entry["tone"], TEXT_TONES);
    if (tone) override.tone = tone;
    const align = oneOf(entry["align"], TEXT_ALIGNS);
    if (align) override.align = align;
    const tag = oneOf(entry["tag"], TEXT_TAGS);
    if (tag) override.tag = tag;
    const slotText = strings(entry["slotText"]);
    if (Object.keys(slotText).length) override.slotText = slotText;
    const href = str(entry["href"], 2000);
    if (href !== undefined) override.href = href;
    const variant = str(entry["variant"], 48);
    if (variant && isApiKey(variant)) override.variant = variant;
    if (Object.keys(override).length) out[id] = override;
  }
  return out;
}

const TEXT_STYLE_IDS = TEXT_STYLES.map((style) => style.id);

/** Parses node trees, keeping ids unique across everything one parser reads. */
export class NodeParser {
  readonly seen = new Set<string>();
  count = 0;

  id(value: unknown, prefix: string): string {
    const id = typeof value === "string" && ID.test(value) && !this.seen.has(value) ? value : createId(prefix);
    this.seen.add(id);
    return id;
  }

  list(value: unknown, depth = 0): EditorNode[] {
    if (!Array.isArray(value) || depth > MAX_DEPTH) return [];
    return value.flatMap((entry) => {
      const node = this.node(entry, depth);
      return node ? [node] : [];
    });
  }

  #slots(value: unknown, depth: number, key: (name: string) => boolean): Record<string, EditorNode[]> {
    const slots: Record<string, EditorNode[]> = {};
    if (!isRecord(value)) return slots;
    for (const [name, children] of Object.entries(value)) {
      if (!key(name)) continue;
      const parsed = this.list(children, depth + 1);
      if (parsed.length) slots[name] = parsed;
    }
    return slots;
  }

  node(value: unknown, depth: number): EditorNode | undefined {
    if (!isRecord(value) || ++this.count > MAX_NODES) return undefined;
    const base = {
      ...(str(value["label"], 120) ? { label: str(value["label"], 120)! } : {}),
      ...(Array.isArray(value["hideOn"]) ? { hideOn: VIEWPORTS.filter((viewport) => (value["hideOn"] as unknown[]).includes(viewport)) } : {}),
    };
    if (base.hideOn && !base.hideOn.length) delete base.hideOn;
    switch (value["type"]) {
      case "component": {
        const componentId = str(value["component"], 80);
        if (!componentId || !ID.test(componentId)) return undefined;
        // Claim the id before the children, so an outer node keeps its id when a child duplicates it.
        const id = this.id(value["id"], "c");
        const slots = this.#slots(value["slots"], depth, (name) => ID.test(name));
        const recipe = str(value["recipe"], 120);
        const slotText = strings(value["slotText"]);
        const href = str(value["href"], 2000);
        return {
          id,
          type: "component",
          component: componentId,
          props: primitives(value["props"]),
          slots,
          ...(recipe ? { recipe } : {}),
          ...(Object.keys(slotText).length ? { slotText } : {}),
          ...(href ? { href } : {}),
          ...base,
        };
      }
      case "text": {
        const tag = oneOf(value["tag"], TEXT_TAGS);
        return {
          id: this.id(value["id"], "t"),
          type: "text",
          text: str(value["text"]) ?? "",
          textStyle: (oneOf(value["textStyle"], TEXT_STYLE_IDS) ?? "body") as TextStyleId,
          align: oneOf(value["align"], TEXT_ALIGNS) ?? "start",
          tone: oneOf(value["tone"], TEXT_TONES) ?? "primary",
          ...(tag ? { tag } : {}),
          ...base,
        };
      }
      case "pattern": {
        const patternId = str(value["patternId"], 80);
        if (!patternId || !ID.test(patternId)) return undefined;
        const id = this.id(value["id"], "p");
        const props = Object.fromEntries(Object.entries(primitives(value["props"])).filter(([key]) => isApiKey(key)));
        const variant = str(value["variant"], 48);
        const slots = this.#slots(value["slots"], depth, isApiKey);
        const node: PatternNode = { id, type: "pattern", patternId, overrides: overrides(value["overrides"]), ...base };
        if (Object.keys(props).length) node.props = props;
        if (variant && isApiKey(variant)) node.variant = variant;
        if (Object.keys(slots).length) node.slots = slots;
        return node;
      }
      default:
        return undefined;
    }
  }
}

function binding(value: unknown): PropertyBinding | undefined {
  if (!isRecord(value) || typeof value["nodeId"] !== "string" || !ID.test(value["nodeId"])) return undefined;
  const nodeId = value["nodeId"];
  switch (value["target"]) {
    case "prop":
      return typeof value["property"] === "string" && ID.test(value["property"]) ? { nodeId, target: "prop", property: value["property"] } : undefined;
    case "slotText":
      return typeof value["slot"] === "string" && ID.test(value["slot"]) ? { nodeId, target: "slotText", slot: value["slot"] } : undefined;
    case "text":
      return { nodeId, target: "text" };
    case "href":
      return { nodeId, target: "href" };
    case "visible":
      return { nodeId, target: "visible" };
    default:
      return undefined;
  }
}

function api(value: unknown): ComponentApi {
  if (!isRecord(value)) return emptyApi();
  const keys = new Set<string>();
  const claim = (key: unknown): key is string => {
    if (!isApiKey(key) || keys.has(key)) return false;
    keys.add(key);
    return true;
  };
  const props = (Array.isArray(value["props"]) ? value["props"] : []).flatMap((entry): ExposedProperty[] => {
    if (!isRecord(entry) || !claim(entry["id"])) return [];
    const binds = (Array.isArray(entry["binds"]) ? entry["binds"] : []).flatMap((bind) => binding(bind) ?? []).slice(0, 20);
    return binds.length ? [{ id: entry["id"] as string, label: str(entry["label"], 60)?.trim() || (entry["id"] as string), binds }] : [];
  });
  const slots = (Array.isArray(value["slots"]) ? value["slots"] : []).flatMap((entry): ExposedSlot[] => {
    if (!isRecord(entry) || !claim(entry["id"]) || typeof entry["nodeId"] !== "string" || !ID.test(entry["nodeId"]) || typeof entry["region"] !== "string" || !ID.test(entry["region"])) return [];
    return [{ id: entry["id"] as string, label: str(entry["label"], 60)?.trim() || (entry["id"] as string), nodeId: entry["nodeId"], region: entry["region"] }];
  });
  const propIds = new Set(props.map((prop) => prop.id));
  const variantIds = new Set<string>();
  const variants = (Array.isArray(value["variants"]) ? value["variants"] : []).flatMap((entry): ItemVariant[] => {
    if (!isRecord(entry) || !isApiKey(entry["id"]) || variantIds.has(entry["id"])) return [];
    variantIds.add(entry["id"]);
    const values = Object.fromEntries(Object.entries(primitives(entry["values"])).filter(([key]) => propIds.has(key)));
    return [{ id: entry["id"], name: str(entry["name"], 60)?.trim() || entry["id"], values }];
  });
  return { props, slots, variants };
}

/** Parses library items. Items are parsed before pages: instance overrides address master ids, so masters keep theirs. */
export function parseItems(value: unknown, parser: NodeParser = new NodeParser()): PatternDocument[] {
  const ids = new Set<string>();
  return (Array.isArray(value) ? value : []).slice(0, MAX_ITEMS).flatMap((entry): PatternDocument[] => {
    if (!isRecord(entry) || typeof entry["id"] !== "string" || !ID.test(entry["id"]) || ids.has(entry["id"])) return [];
    ids.add(entry["id"]);
    const kind: LibraryKind = oneOf(entry["kind"], LIBRARY_KINDS) ?? "section";
    const item: PatternDocument = {
      id: entry["id"],
      name: str(entry["name"], 80)?.trim() || "Untitled",
      description: str(entry["description"], 240) ?? "",
      category: str(entry["category"], 40) ?? "Other",
      kind,
      api: api(entry["api"]),
      nodes: parser.list(entry["nodes"]),
      updatedAt: str(entry["updatedAt"], 40) ?? nowIso(),
    };
    return [pruneApi(item)];
  });
}

export function parsePages(value: unknown, parser: NodeParser = new NodeParser()): PageDocument[] {
  const ids = new Set<string>();
  return (Array.isArray(value) ? value : []).slice(0, MAX_ITEMS).flatMap((entry): PageDocument[] => {
    if (!isRecord(entry)) return [];
    const id = typeof entry["id"] === "string" && ID.test(entry["id"]) && !ids.has(entry["id"]) ? entry["id"] : createId("page");
    ids.add(id);
    const name = str(entry["name"], 80)?.trim() || "Untitled page";
    const slug = typeof entry["slug"] === "string" && SLUG.test(entry["slug"]) ? entry["slug"] : slugify(name);
    return [{ id, name, slug, nodes: parser.list(entry["nodes"]), updatedAt: str(entry["updatedAt"], 40) ?? nowIso() }];
  });
}

function publishedBase(input: Record<string, unknown>, systemId: string): PublishedBase {
  const version = typeof input["version"] === "number" && Number.isInteger(input["version"]) && input["version"] >= 0 ? input["version"] : 0;
  return { formatVersion: PUBLISH_FORMAT_VERSION, systemId, version, publishedAt: str(input["publishedAt"], 40) ?? nowIso(), note: str(input["note"], 240) ?? "" };
}

export function parseLibrary(input: unknown, systemId: string): LibraryDocument | undefined {
  if (!isRecord(input) || input["format"] !== LIBRARY_FORMAT || input["formatVersion"] !== PUBLISH_FORMAT_VERSION) return undefined;
  return { format: LIBRARY_FORMAT, ...publishedBase(input, systemId), items: parseItems(input["items"]) };
}

export function parseSite(input: unknown, systemId: string): SiteDocument | undefined {
  if (!isRecord(input) || input["format"] !== SITE_FORMAT || input["formatVersion"] !== PUBLISH_FORMAT_VERSION) return undefined;
  const parser = new NodeParser();
  const items = parseItems(input["items"], parser);
  return { format: SITE_FORMAT, ...publishedBase(input, systemId), themeId: str(input["themeId"], 80) ?? "", pages: parsePages(input["pages"], parser), items };
}

export function createLibraryDocument(systemId: string, items: readonly PatternDocument[], note = ""): LibraryDocument {
  return { format: LIBRARY_FORMAT, formatVersion: PUBLISH_FORMAT_VERSION, systemId, version: 0, publishedAt: nowIso(), note, items: structuredClone([...items]) };
}

export function createSiteDocument(systemId: string, themeId: string, pages: readonly PageDocument[], items: readonly PatternDocument[], note = ""): SiteDocument {
  return { format: SITE_FORMAT, formatVersion: PUBLISH_FORMAT_VERSION, systemId, version: 0, publishedAt: nowIso(), note, themeId, pages: structuredClone([...pages]), items: structuredClone([...items]) };
}

/** The page for a path: exact slug, else the home page (`/`), else the first page. */
export function pageForPath(pages: readonly PageDocument[], path: string): PageDocument | undefined {
  const clean = `/${path.replace(/^[#/]+/, "").replace(/\/+$/, "")}`;
  return pages.find((page) => page.slug === clean) ?? pages.find((page) => page.slug === "/") ?? pages[0];
}
