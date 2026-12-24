import type { ComponentDefinition } from "@uxms/component-registry";
import type { StudioContext } from "@uxms/configuration-compiler";
import { findNode, isDescendant, slotChildren, type EditorNode, type PatternNode, type TextStyleId } from "./nodes.js";
import { createsCycle, findPattern, patternRootTypes, type PatternDocument } from "./patterns.js";

/**
 * Region slots are registry slots whose React prop takes nodes (drop zones in the canvas). Other
 * registry slots are fed by properties (a MarketingSection title is its `title` property) or by
 * slot text fields (below), so they never take dropped content.
 */
export const REGION_SLOTS: Readonly<Record<string, readonly string[]>> = {
  stack: ["children"],
  inline: ["children"],
  cluster: ["children"],
  grid: ["children"],
  container: ["children"],
  list: ["children"],
  card: ["actions"],
  "marketing-layout": ["header", "children", "footer"],
  "marketing-section": ["children"],
  "form-layout": ["header", "intro", "children", "aside", "actions"],
  "detail-layout": ["header", "tabs", "children", "sidebar"],
  "dashboard-layout": ["header", "toolbar", "kpis", "children"],
  "auth-layout": ["brand", "children", "footer", "aside"],
  "app-shell": ["header", "navigation", "children", "aside", "footer"],
};

/** Text-only registry slots without a same-named property, edited as text fields: slot → React prop. */
export const TEXT_SLOT_PROPS: Readonly<Record<string, Readonly<Record<string, string>>>> = {
  card: { eyebrow: "eyebrow", title: "title", body: "children" },
};

/** Layout primitives also take running text as React children (it is not a registry slot type). */
const LAYOUT_FAMILY = new Set(["stack", "inline", "cluster", "grid", "container"]);

/** Modal and transient overlays are behaviors, not page content; Studio previews them. */
export const NON_PAGE_COMPONENTS = new Set(["dialog", "drawer", "command-palette", "confirm-dialog", "toast"]);

/** Components whose renderer takes an `href`: Builder links them to pages or URLs. */
export const LINK_COMPONENTS = new Set(["link", "card", "list-item"]);

export const SLOT_LABELS: Readonly<Record<string, string>> = {
  children: "Content",
  header: "Header",
  footer: "Footer",
  actions: "Actions",
  aside: "Aside",
  intro: "Introduction",
  tabs: "Tabs",
  sidebar: "Sidebar",
  toolbar: "Toolbar",
  kpis: "Key figures",
  brand: "Brand",
  navigation: "Navigation",
};

export const slotLabel = (slot: string) => SLOT_LABELS[slot] ?? slot.replace(/^./, (letter) => letter.toUpperCase());

export interface RegionSlot {
  name: string;
  label: string;
  accepts: readonly string[];
  max: number;
}

export function regionSlots(ctx: StudioContext, componentId: string): RegionSlot[] {
  const def = ctx.components.get(componentId);
  const names = REGION_SLOTS[componentId];
  if (!def || !names) return [];
  return names.flatMap((name) => {
    const slot = def.slots.find((candidate) => candidate.name === name);
    if (!slot) return [];
    const accepts = LAYOUT_FAMILY.has(componentId) && !slot.accepts.includes("text") ? [...slot.accepts, "text"] : slot.accepts;
    return [{ name, label: slotLabel(name), accepts, max: slot.max }];
  });
}

/**
 * The slots an instance offers: each exposed slot takes what the master region it exposes accepts,
 * so content placed through a Builder component follows the same registry contract.
 */
export function instanceSlots(ctx: StudioContext, patterns: readonly PatternDocument[], instance: Pick<PatternNode, "patternId">): RegionSlot[] {
  const item = findPattern(patterns, instance.patternId);
  if (!item) return [];
  return item.api.slots.flatMap((slot) => {
    const owner = findNode(item.nodes, slot.nodeId)?.node;
    if (owner?.type !== "component") return [];
    const region = regionSlots(ctx, owner.component).find((candidate) => candidate.name === slot.region);
    return region ? [{ name: slot.id, label: slot.label, accepts: region.accepts, max: region.max }] : [];
  });
}

/** Drop regions of any container node: component regions or instance slots. */
export function containerSlots(ctx: StudioContext, patterns: readonly PatternDocument[], node: EditorNode): RegionSlot[] {
  if (node.type === "component") return regionSlots(ctx, node.component);
  if (node.type === "pattern") return instanceSlots(ctx, patterns, node);
  return [];
}

export interface TextSlotField {
  slot: string;
  prop: string;
  label: string;
  required: boolean;
  maxLength: number;
}

export function textSlotFields(def: ComponentDefinition): TextSlotField[] {
  const props = TEXT_SLOT_PROPS[def.id];
  if (!props) return [];
  return def.slots.flatMap((slot) => {
    const prop = props[slot.name];
    return prop ? [{ slot: slot.name, prop, label: slotLabel(slot.name), required: slot.min > 0, maxLength: slot.name === "body" ? 600 : 160 }] : [];
  });
}

/** What the user is dragging or inserting. */
export type DragItem =
  | { kind: "component"; component: string }
  | { kind: "text"; textStyle: TextStyleId }
  | { kind: "pattern"; patternId: string }
  | { kind: "move"; nodeId: string };

export interface StructureDocument {
  nodes: readonly EditorNode[];
  patterns: readonly PatternDocument[];
  /** Set while a pattern master is edited, to refuse instances that would contain themselves. */
  editingPatternId?: string;
}

/** Slot item types an item contributes (an instance stands in for its master's root nodes). */
export function itemTypes(item: DragItem, doc: StructureDocument): string[] {
  switch (item.kind) {
    case "component":
      return [item.component];
    case "text":
      return ["text"];
    case "pattern":
      return patternRootTypes(doc.patterns, item.patternId);
    case "move": {
      const node = findNode(doc.nodes, item.nodeId)?.node;
      if (!node) return [];
      if (node.type === "pattern") return patternRootTypes(doc.patterns, node.patternId);
      return [node.type === "component" ? node.component : "text"];
    }
  }
}

function contributedCount(node: EditorNode, patterns: readonly PatternDocument[]): number {
  return node.type === "pattern" ? patternRootTypes(patterns, node.patternId).length : 1;
}

export type Acceptance = { ok: true } | { ok: false; reason: string };

/** Whether `item` may be placed in `slot` of `parentId` (null = the document root), following the registry contract. */
export function slotAccepts(ctx: StudioContext, doc: StructureDocument, parentId: string | null, slot: string, item: DragItem): Acceptance {
  if (item.kind === "pattern" && createsCycle(doc.patterns, doc.editingPatternId, item.patternId)) {
    return { ok: false, reason: "A pattern cannot contain itself." };
  }
  if (item.kind === "move") {
    const moving = findNode(doc.nodes, item.nodeId)?.node;
    if (!moving) return { ok: false, reason: "The layer no longer exists." };
    if (parentId !== null && (parentId === item.nodeId || isDescendant(doc.nodes, item.nodeId, parentId))) {
      return { ok: false, reason: "A layer cannot move inside itself." };
    }
  }
  const types = itemTypes(item, doc);
  if (!types.length) return { ok: false, reason: "This pattern is empty." };
  if (parentId === null) return { ok: true };
  const parent = findNode(doc.nodes, parentId)?.node;
  if (!parent || parent.type === "text") return { ok: false, reason: "Only containers and component slots take content." };
  const region = containerSlots(ctx, doc.patterns, parent).find((candidate) => candidate.name === slot);
  const parentName = parent.type === "component" ? ctx.components.get(parent.component)?.name ?? parent.component : findPattern(doc.patterns, parent.patternId)?.name ?? "This component";
  if (!region) return { ok: false, reason: `${parentName} has no "${slot}" region.` };
  const refused = types.find((type) => !region.accepts.includes(type));
  if (refused) {
    const name = refused === "text" ? "Text" : ctx.components.get(refused)?.name ?? refused;
    return { ok: false, reason: `${parentName} · ${region.label} does not accept ${name}.` };
  }
  const siblings = slotChildren(doc.nodes, parentId, slot).filter((node) => item.kind !== "move" || node.id !== item.nodeId);
  const used = siblings.reduce((sum, node) => sum + contributedCount(node, doc.patterns), 0);
  if (used + types.length > region.max) return { ok: false, reason: `${parentName} · ${region.label} holds at most ${region.max}.` };
  return { ok: true };
}

/** The nearest place to insert `item` relative to the selection: inside it, after it, or at the end of the document. */
export function insertionTarget(ctx: StudioContext, doc: StructureDocument, selectedId: string | undefined, item: DragItem): { parentId: string | null; slot: string; index: number } | undefined {
  const found = selectedId ? findNode(doc.nodes, selectedId) : undefined;
  if (found) {
    for (const region of containerSlots(ctx, doc.patterns, found.node)) {
      if (slotAccepts(ctx, doc, found.node.id, region.name, item).ok) return { parentId: found.node.id, slot: region.name, index: slotChildren(doc.nodes, found.node.id, region.name).length };
    }
  }
  // Walk outward: after the selection, then after each ancestor.
  let current = found;
  while (current) {
    const { parentId, slot, index } = current.location;
    if (slotAccepts(ctx, doc, parentId, slot, item).ok) return { parentId, slot, index: index + 1 };
    current = parentId ? findNode(doc.nodes, parentId) : undefined;
  }
  return slotAccepts(ctx, doc, null, "root", item).ok ? { parentId: null, slot: "root", index: doc.nodes.length } : undefined;
}
