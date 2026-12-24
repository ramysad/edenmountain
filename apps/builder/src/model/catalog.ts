import { NON_PAGE_COMPONENTS, TEXT_STYLES, type DragItem, type PatternDocument } from "@uxms/builder-runtime";
import type { ComponentDefinition, ComponentLevel } from "@uxms/component-registry";
import type { StudioContext } from "@uxms/configuration-compiler";
import type { StudioCatalog } from "./studio-catalog.js";

/**
 * The Add panel, laid out like the Studio sidebar: a Studio root with the same levels, groups, names and order as the
 * Studio catalog (story titles), where 5 Patterns holds what Builder made, and a Builder root with the text styles and
 * layout containers Builder places around them. Everything comes from the system's registry, so a system only offers
 * what it defines.
 */
export type CatalogLevel = "layout" | "text" | ComponentLevel | "builder-component" | "section";

export interface CatalogItem {
  key: string;
  item: DragItem;
  label: string;
  description: string;
  /** Where it sits and its status, for its documentation on hover ("2 Primitives · Display · Beta"). */
  meta: string;
  level: CatalogLevel;
  icon: string;
  /** Names of the registry components this one is built from. */
  composes: readonly string[];
}

/** One row of the Add tree: a root (Builder, Studio), a folder (level, group) or an insertable item. */
export interface CatalogNode {
  id: string;
  label: string;
  kind: "root" | "folder" | "item";
  description?: string;
  item?: CatalogItem;
  children: CatalogNode[];
}

const LAYOUT_ICONS: Readonly<Record<string, string>> = {
  stack: "rows-3",
  inline: "columns-3",
  cluster: "layout-grid",
  grid: "grid-3x3",
  container: "frame",
  spacer: "move-vertical",
};

/** Registry levels of components the Studio catalog does not list, so a system's own components still appear. */
const LEVEL_FOLDERS: Readonly<Record<ComponentLevel, string>> = {
  primitive: "2 Primitives",
  composite: "3 Composites",
  complex: "4 Complex components",
  template: "6 Templates",
};
const PATTERNS_LEVEL = "5 Patterns";
const OTHER_GROUP = "More";

const byLabel = (a: CatalogNode, b: CatalogNode) => a.label.localeCompare(b.label, "en", { numeric: true, sensitivity: "base" });
const rank = (list: readonly string[], label: string) => {
  const index = list.indexOf(label);
  return index < 0 ? list.length : index;
};

/** The Studio path of a component, unless the Studio has archived it. */
export function studioPath(studio: StudioCatalog, componentId: string): string[] | undefined {
  const path = studio.components[componentId];
  return path && path[0] !== "Archive" ? path : undefined;
}

const STATUS_LABELS: Readonly<Record<ComponentDefinition["status"], string>> = { experimental: "Experimental", beta: "Beta", stable: "Stable" };

function componentItem(ctx: StudioContext, studio: StudioCatalog, def: ComponentDefinition, label: string, layout: boolean): CatalogItem {
  return {
    key: `component:${def.id}`,
    item: { kind: "component", component: def.id },
    label,
    description: def.description,
    meta: [catalogTrail(studio, def), STATUS_LABELS[def.status]].filter(Boolean).join(" · "),
    level: layout ? "layout" : def.level,
    icon: layout ? LAYOUT_ICONS[def.id] ?? "layout-template" : "layout-grid",
    composes: (def.composes ?? []).map((id) => ctx.components.get(id)?.name ?? id),
  };
}

function patternItem(pattern: PatternDocument): CatalogNode {
  return {
    id: `item:pattern:${pattern.id}`,
    label: pattern.name,
    kind: "item",
    children: [],
    item: {
      key: `pattern:${pattern.id}`,
      item: { kind: "pattern", patternId: pattern.id },
      label: pattern.name,
      description: pattern.description || `${pattern.category} ${pattern.kind}`,
      meta: `5 Patterns · ${pattern.kind === "component" ? "Components" : "Sections"} · ${pattern.category}`,
      level: pattern.kind === "component" ? "builder-component" : "section",
      icon: pattern.kind === "component" ? "component" : "panels-top-left",
      composes: [],
    },
  };
}

/** Within a folder, a component that is also a folder (Card holds Feature card) becomes that folder's first row. */
function nestSelfItems(node: CatalogNode): void {
  for (const child of node.children) nestSelfItems(child);
  const folders = new Map(node.children.filter((child) => child.kind === "folder").map((child) => [child.label, child]));
  node.children = node.children.filter((child) => {
    const folder = child.kind === "item" ? folders.get(child.label) : undefined;
    if (!folder) return true;
    folder.children.unshift(child);
    folder.description ??= child.item?.description;
    return false;
  });
}

function sortStudio(node: CatalogNode, studio: StudioCatalog, depth: number, level?: string): void {
  // The library keeps its own order (a site's sections read top to bottom).
  if (level === PATTERNS_LEVEL) return;
  if (depth === 0) node.children.sort((a, b) => rank(studio.levels, a.label) - rank(studio.levels, b.label) || byLabel(a, b));
  else if (depth === 1) {
    const order = level ? studio.groups[level] ?? [] : [];
    node.children.sort((a, b) => rank(order, a.label) - rank(order, b.label) || byLabel(a, b));
  } else {
    // A folder's own component stays first, as its Docs and Playground do in the Studio.
    const [first, ...rest] = node.children;
    const own = first?.kind === "item" && first.label === node.label;
    node.children = own ? [first!, ...rest.sort(byLabel)] : node.children.sort(byLabel);
  }
  for (const child of node.children) sortStudio(child, studio, depth + 1, depth === 0 ? child.label : level);
}

export function buildCatalog(ctx: StudioContext, patterns: readonly PatternDocument[], studio: StudioCatalog): CatalogNode[] {
  const components = ctx.components.list().filter((def) => !NON_PAGE_COMPONENTS.has(def.id));
  // Layout containers the Studio does not list (it archived them) belong to Builder's own root.
  const layout = components.filter((def) => def.family === "layout" && def.level === "primitive" && !studioPath(studio, def.id));
  const layoutIds = new Set(layout.map((def) => def.id));

  const studioRoot: CatalogNode = { id: "studio", label: "Studio", kind: "root", children: [], ...(studio.descriptions["Studio"] ? { description: studio.descriptions["Studio"] } : {}) };
  const folders = new Map<string, CatalogNode>();
  const folder = (path: readonly string[]): CatalogNode => {
    let parent = studioRoot;
    path.forEach((label, index) => {
      const id = `folder:${path.slice(0, index + 1).join("/")}`;
      let node = folders.get(id);
      if (!node) {
        node = { id, label, kind: "folder", children: [], ...(studio.descriptions[label] ? { description: studio.descriptions[label] } : {}) };
        folders.set(id, node);
        parent.children.push(node);
      }
      parent = node;
    });
    return parent;
  };
  for (const def of components) {
    if (layoutIds.has(def.id)) continue;
    const path = studio.components[def.id] ?? [LEVEL_FOLDERS[def.level] ?? LEVEL_FOLDERS.complex, OTHER_GROUP, def.name];
    const name = path.at(-1)!;
    folder(path.slice(0, -1)).children.push({ id: `item:${def.id}`, label: name, kind: "item", item: componentItem(ctx, studio, def, name, false), children: [] });
  }
  const sections = patterns.filter((pattern) => pattern.kind === "section");
  const builderComponents = patterns.filter((pattern) => pattern.kind === "component");
  if (patterns.length) {
    const level = folder([PATTERNS_LEVEL]);
    level.description ??= "Level 5 · Reusable solutions to common user tasks";
    if (sections.length) level.children.push({ id: "folder:patterns/sections", label: "Sections", kind: "folder", description: "Linked page blocks: drop one in, then edit its copy", children: sections.map(patternItem) });
    if (builderComponents.length) level.children.push({ id: "folder:patterns/components", label: "Components", kind: "folder", description: "Components built in Builder, configured through their properties", children: builderComponents.map(patternItem) });
  }
  nestSelfItems(studioRoot);
  sortStudio(studioRoot, studio, 0);

  const builderRoot: CatalogNode = {
    id: "builder",
    label: "Builder",
    kind: "root",
    description: "Text and layout containers Builder places around the design system's components",
    children: [
      {
        id: "folder:builder/text",
        label: "Text",
        kind: "folder" as const,
        description: "Copy styled by the system type tokens",
        children: TEXT_STYLES.map((style): CatalogNode => ({
          id: `item:text:${style.id}`,
          label: style.label,
          kind: "item",
          children: [],
          item: {
            key: `text:${style.id}`,
            item: { kind: "text", textStyle: style.id },
            label: style.label,
            description: `${style.family === "body" ? "Body" : "Heading"} text · ${style.size.toUpperCase()} size token`,
            meta: "Builder · Text",
            level: "text",
            icon: style.tag === "p" ? "pilcrow" : "heading",
            composes: [],
          },
        })),
      },
      {
        id: "folder:builder/layout",
        label: "Layout",
        kind: "folder" as const,
        description: "Containers that arrange content with system spacing",
        children: layout.map((def): CatalogNode => ({ id: `item:${def.id}`, label: def.name, kind: "item", item: componentItem(ctx, studio, def, def.name, true), children: [] })),
      },
    ].filter((node) => node.children.length),
  };
  return [builderRoot, studioRoot].filter((root) => root.children.length);
}

/** Every query term must match an item's name, description, id or folder path; folders keep their matching rows. */
export function searchCatalog(nodes: readonly CatalogNode[], query: string): CatalogNode[] {
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!terms.length) return [...nodes];
  const visit = (node: CatalogNode, path: string): CatalogNode | undefined => {
    const trail = `${path} ${node.label}`;
    if (node.kind === "item") {
      const haystack = `${trail} ${node.item?.description ?? ""} ${node.item?.key ?? ""}`.toLowerCase();
      return terms.every((term) => haystack.includes(term)) ? node : undefined;
    }
    const children = node.children.flatMap((child) => visit(child, trail) ?? []);
    return children.length ? { ...node, children } : undefined;
  };
  return nodes.flatMap((node) => visit(node, "") ?? []);
}

/** The Studio sidebar trail of a component ("3 Composites · Display · Card"), or where Builder lists it. */
export function catalogTrail(studio: StudioCatalog, def: ComponentDefinition): string {
  const path = studioPath(studio, def.id);
  if (path) return path.slice(0, -1).join(" · ");
  if (def.family === "layout" && def.level === "primitive") return "Builder · Layout";
  return LEVEL_FOLDERS[def.level] ?? def.level;
}
