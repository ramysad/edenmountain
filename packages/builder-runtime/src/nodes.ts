import { BREAKPOINTS } from "@uxms/token-registry";
import type { PropertyValue, PropertyValues } from "@uxms/property-registry";

/**
 * A Builder document is a tree of three node kinds. Component nodes are design-system components
 * whose `props` hold only authored values: everything else is inherited at render time (design
 * default → system → theme → component → recipe → instance), so a value changed in the design system
 * reaches every page. Text nodes are token-styled copy. Instance nodes (`type: "pattern"`) point at a
 * Builder library item (a component or a section) and store only what this use changes.
 */
export const VIEWPORTS = ["desktop", "tablet", "mobile"] as const;
export type Viewport = (typeof VIEWPORTS)[number];

const breakpoint = (id: string) => BREAKPOINTS.find((entry) => entry.id === id)?.minWidth;
/** Viewport classes follow the system breakpoints: mobile below md, tablet md–lg, desktop from lg. */
export const VIEWPORT_MIN_WIDTH: Record<Viewport, number> = { mobile: 0, tablet: breakpoint("md") ?? 768, desktop: breakpoint("lg") ?? 1024 };

export function viewportForWidth(width: number): Viewport {
  if (width >= VIEWPORT_MIN_WIDTH.desktop) return "desktop";
  return width >= VIEWPORT_MIN_WIDTH.tablet ? "tablet" : "mobile";
}

export const TEXT_TAGS = ["h1", "h2", "h3", "h4", "h5", "h6", "p"] as const;
export type TextTag = (typeof TEXT_TAGS)[number];
export const TEXT_ALIGNS = ["start", "center", "end"] as const;
export type TextAlign = (typeof TEXT_ALIGNS)[number];
export const TEXT_TONES = ["primary", "secondary", "accent"] as const;
export type TextTone = (typeof TEXT_TONES)[number];

export interface TextStyleDefinition {
  id: string;
  label: string;
  tag: TextTag;
  family: "display" | "heading" | "body";
  size: "xs" | "sm" | "md" | "lg" | "xl" | "2xl" | "3xl" | "4xl";
  weight: "regular" | "medium" | "semibold";
  leading: "tight" | "snug" | "normal" | "relaxed";
  /** Readable line length for running text. */
  measure?: string;
}

export const TEXT_STYLES = [
  { id: "display", label: "Display", tag: "h1", family: "display", size: "4xl", weight: "semibold", leading: "tight" },
  { id: "h1", label: "Heading 1", tag: "h1", family: "heading", size: "3xl", weight: "semibold", leading: "tight" },
  { id: "h2", label: "Heading 2", tag: "h2", family: "heading", size: "2xl", weight: "semibold", leading: "tight" },
  { id: "h3", label: "Heading 3", tag: "h3", family: "heading", size: "xl", weight: "semibold", leading: "snug" },
  { id: "h4", label: "Heading 4", tag: "h4", family: "heading", size: "lg", weight: "semibold", leading: "snug" },
  { id: "lead", label: "Lead paragraph", tag: "p", family: "body", size: "lg", weight: "regular", leading: "relaxed", measure: "60ch" },
  { id: "body", label: "Paragraph", tag: "p", family: "body", size: "md", weight: "regular", leading: "relaxed", measure: "70ch" },
  { id: "caption", label: "Caption", tag: "p", family: "body", size: "sm", weight: "regular", leading: "normal", measure: "70ch" },
] as const satisfies readonly TextStyleDefinition[];
export type TextStyleId = (typeof TEXT_STYLES)[number]["id"];

export function textStyle(id: string): TextStyleDefinition {
  return TEXT_STYLES.find((style) => style.id === id) ?? TEXT_STYLES[6];
}

interface NodeBase {
  id: string;
  /** Layer name shown in the navigator; the component or text style name when absent. */
  label?: string;
  /** Viewport classes this node is hidden on. */
  hideOn?: Viewport[];
}

export interface ComponentNode extends NodeBase {
  type: "component";
  component: string;
  /** Authored values only. Absent properties inherit. */
  props: PropertyValues;
  recipe?: string;
  /** Region slots (React node props such as `children`, `header`, `footer`). */
  slots: Record<string, EditorNode[]>;
  /** Text-only registry slots without a property (a Card title), keyed by slot name. */
  slotText?: Record<string, string>;
  /** Link target for components that render links (Link, interactive Card, List item): a page path or URL. */
  href?: string;
}

export interface TextNode extends NodeBase {
  type: "text";
  text: string;
  textStyle: TextStyleId;
  /** Semantic element; defaults to the style's tag. */
  tag?: TextTag;
  align: TextAlign;
  tone: TextTone;
}

/**
 * Changes one use of a section makes to a node of its master, keyed by the master node id. On a
 * nested instance, `props` and `variant` set that instance's exposed properties.
 */
export interface NodeOverride {
  props?: PropertyValues;
  text?: string;
  /** A text node's style, color, alignment and element on this use. */
  textStyle?: TextStyleId;
  tone?: TextTone;
  align?: TextAlign;
  tag?: TextTag;
  slotText?: Record<string, string>;
  href?: string;
  variant?: string;
}

/** Text values a section use may set over its master's. */
export const TEXT_OVERRIDE_FIELDS = ["textStyle", "tone", "align", "tag"] as const;
export type TextOverrideField = (typeof TEXT_OVERRIDE_FIELDS)[number];

/** A linked use of a Builder library item (a component or a section). */
export interface PatternNode extends NodeBase {
  type: "pattern";
  patternId: string;
  /** Section overrides of master nodes. Components keep their inside private and take none. */
  overrides: Record<string, NodeOverride>;
  /** Values of the item's exposed properties, keyed by property id. */
  props?: PropertyValues;
  /** Selected variant; the item's base design when absent. */
  variant?: string;
  /** Content placed in the item's exposed slots, keyed by slot id. These nodes belong to this document. */
  slots?: Record<string, EditorNode[]>;
}

export type EditorNode = ComponentNode | TextNode | PatternNode;
/** Nodes that hold child lists: component regions, or the slots of an instance. */
export type ContainerNode = ComponentNode | PatternNode;

export const ROOT_SLOT = "root";

export interface NodeLocation {
  /** null for the document root. */
  parentId: string | null;
  slot: string;
  index: number;
}

export interface FoundNode {
  node: EditorNode;
  location: NodeLocation;
  /** Container ancestors, outermost first. */
  ancestors: ContainerNode[];
}

export function createId(prefix = "node"): string {
  const random = globalThis.crypto?.randomUUID?.().replace(/-/g, "").slice(0, 10) ?? Math.random().toString(36).slice(2, 12);
  return `${prefix}-${random}`;
}

export function createComponentNode(component: string, props: PropertyValues = {}, slots: Record<string, EditorNode[]> = {}, extra: Partial<Pick<ComponentNode, "recipe" | "label" | "slotText" | "href">> = {}): ComponentNode {
  return { id: createId("c"), type: "component", component, props, slots, ...extra };
}

export function createTextNode(text: string, textStyleId: TextStyleId = "body", extra: Partial<Pick<TextNode, "align" | "tone" | "tag" | "label">> = {}): TextNode {
  return { id: createId("t"), type: "text", text, textStyle: textStyleId, align: extra.align ?? "start", tone: extra.tone ?? "primary", ...(extra.tag ? { tag: extra.tag } : {}), ...(extra.label ? { label: extra.label } : {}) };
}

export function createPatternNode(patternId: string, extra: Partial<Pick<PatternNode, "props" | "variant" | "slots" | "label">> = {}): PatternNode {
  return { id: createId("p"), type: "pattern", patternId, overrides: {}, ...extra };
}

/** The child lists of a node: component regions, or the slot content of an instance. */
export function childSlots(node: EditorNode): Readonly<Record<string, EditorNode[]>> {
  if (node.type === "component") return node.slots;
  if (node.type === "pattern") return node.slots ?? {};
  return {};
}

const isContainer = (node: EditorNode): node is ContainerNode => node.type !== "text";

export function findNode(nodes: readonly EditorNode[], id: string): FoundNode | undefined {
  const visit = (list: readonly EditorNode[], parent: ContainerNode | null, slot: string, ancestors: ContainerNode[]): FoundNode | undefined => {
    for (const [index, node] of list.entries()) {
      if (node.id === id) return { node, location: { parentId: parent?.id ?? null, slot, index }, ancestors };
      if (!isContainer(node)) continue;
      for (const [name, children] of Object.entries(childSlots(node))) {
        const found = visit(children, node, name, [...ancestors, node]);
        if (found) return found;
      }
    }
    return undefined;
  };
  return visit(nodes, null, ROOT_SLOT, []);
}

/** Visits every node depth-first, parents before children (including the slot content of instances). */
export function walkNodes(nodes: readonly EditorNode[], visit: (node: EditorNode, location: NodeLocation, depth: number) => void, depth = 0, parentId: string | null = null, slot = ROOT_SLOT): void {
  nodes.forEach((node, index) => {
    visit(node, { parentId, slot, index }, depth);
    for (const [name, children] of Object.entries(childSlots(node))) walkNodes(children, visit, depth + 1, node.id, name);
  });
}

export function countNodes(nodes: readonly EditorNode[]): number {
  let count = 0;
  walkNodes(nodes, () => count++);
  return count;
}

export function isDescendant(nodes: readonly EditorNode[], ancestorId: string, id: string): boolean {
  const found = findNode(nodes, ancestorId);
  return found ? findNode([found.node], id) !== undefined : false;
}

function withChildSlots(node: ContainerNode, slots: Record<string, EditorNode[]>): ContainerNode {
  if (node.type === "component") return { ...node, slots };
  const { slots: _previous, ...rest } = node;
  return Object.keys(slots).length ? { ...rest, slots } : rest;
}

/** Replaces one node; untouched branches keep their identity so React can skip them. */
export function updateNode(nodes: EditorNode[], id: string, update: (node: EditorNode) => EditorNode): EditorNode[] {
  let changed = false;
  const next = nodes.map((node) => {
    if (node.id === id) {
      const updated = update(node);
      if (updated !== node) changed = true;
      return updated;
    }
    if (!isContainer(node)) return node;
    let slotsChanged = false;
    const slots: Record<string, EditorNode[]> = {};
    for (const [name, children] of Object.entries(childSlots(node))) {
      const updated = updateNode(children, id, update);
      if (updated !== children) slotsChanged = true;
      slots[name] = updated;
    }
    if (!slotsChanged) return node;
    changed = true;
    return withChildSlots(node, slots);
  });
  return changed ? next : nodes;
}

function withSlot(slots: Readonly<Record<string, EditorNode[]>>, name: string, children: EditorNode[]): Record<string, EditorNode[]> {
  const next = { ...slots };
  if (children.length) next[name] = children;
  else delete next[name];
  return next;
}

/** Edits the children list of one slot (the document root when `parentId` is null). */
export function editSlot(nodes: EditorNode[], parentId: string | null, slot: string, edit: (children: EditorNode[]) => EditorNode[]): EditorNode[] {
  if (parentId === null) return edit(nodes);
  return updateNode(nodes, parentId, (parent) => (isContainer(parent) ? withChildSlots(parent, withSlot(childSlots(parent), slot, edit(childSlots(parent)[slot] ?? []))) : parent));
}

export function slotChildren(nodes: readonly EditorNode[], parentId: string | null, slot: string): readonly EditorNode[] {
  if (parentId === null) return nodes;
  const parent = findNode(nodes, parentId)?.node;
  return parent ? childSlots(parent)[slot] ?? [] : [];
}

export function insertNodes(nodes: EditorNode[], target: NodeLocation, inserted: readonly EditorNode[]): EditorNode[] {
  return editSlot(nodes, target.parentId, target.slot, (children) => {
    const index = Math.max(0, Math.min(target.index, children.length));
    return [...children.slice(0, index), ...inserted, ...children.slice(index)];
  });
}

export function removeNode(nodes: EditorNode[], id: string): EditorNode[] {
  const found = findNode(nodes, id);
  if (!found) return nodes;
  return editSlot(nodes, found.location.parentId, found.location.slot, (children) => children.filter((child) => child.id !== id));
}

/** Moves a node; a move into itself or its own descendants is refused (returns the input). */
export function moveNode(nodes: EditorNode[], id: string, target: NodeLocation): EditorNode[] {
  const found = findNode(nodes, id);
  if (!found) return nodes;
  if (target.parentId !== null && (target.parentId === id || isDescendant(nodes, id, target.parentId))) return nodes;
  const { location } = found;
  const sameSlot = location.parentId === target.parentId && location.slot === target.slot;
  if (sameSlot && (target.index === location.index || target.index === location.index + 1)) return nodes;
  const index = sameSlot && location.index < target.index ? target.index - 1 : target.index;
  return insertNodes(removeNode(nodes, id), { ...target, index }, [found.node]);
}

const cloneSlots = (slots: Readonly<Record<string, EditorNode[]>>) => Object.fromEntries(Object.entries(slots).map(([name, children]) => [name, children.map(cloneNode)]));

/** A deep copy with fresh ids. Instances keep their override keys (they address master ids). */
export function cloneNode(node: EditorNode): EditorNode {
  if (node.type === "component") {
    return { ...node, id: createId("c"), props: { ...node.props }, slots: cloneSlots(node.slots), ...(node.slotText ? { slotText: { ...node.slotText } } : {}) };
  }
  if (node.type === "text") return { ...node, id: createId("t") };
  return {
    ...node,
    id: createId("p"),
    overrides: structuredClone(node.overrides),
    ...(node.props ? { props: { ...node.props } } : {}),
    ...(node.slots ? { slots: cloneSlots(node.slots) } : {}),
  };
}

export function duplicateNode(nodes: EditorNode[], id: string): { nodes: EditorNode[]; id?: string } {
  const found = findNode(nodes, id);
  if (!found) return { nodes };
  const copy = cloneNode(found.node);
  return { nodes: insertNodes(nodes, { ...found.location, index: found.location.index + 1 }, [copy]), id: copy.id };
}

/** Deep copies with fresh ids, recording old → new ids (so references such as API bindings can follow). */
export function cloneNodesMapped(nodes: readonly EditorNode[]): { nodes: EditorNode[]; ids: Map<string, string> } {
  const ids = new Map<string, string>();
  const visit = (node: EditorNode): EditorNode => {
    const copy = cloneNode(node);
    ids.set(node.id, copy.id);
    if (copy.type === "text") return copy;
    const slots = Object.fromEntries(Object.entries(childSlots(node)).map(([name, children]) => [name, children.map(visit)]));
    if (copy.type === "component") return { ...copy, slots };
    return Object.keys(slots).length ? { ...copy, slots } : copy;
  };
  return { nodes: nodes.map(visit), ids };
}

/** Moves a node one step within its slot. */
export function nudgeNode(nodes: EditorNode[], id: string, delta: -1 | 1): EditorNode[] {
  const found = findNode(nodes, id);
  if (!found) return nodes;
  const siblings = slotChildren(nodes, found.location.parentId, found.location.slot);
  const index = found.location.index + delta;
  if (index < 0 || index >= siblings.length) return nodes;
  return editSlot(nodes, found.location.parentId, found.location.slot, (children) => {
    const next = [...children];
    const [moved] = next.splice(found.location.index, 1);
    if (moved) next.splice(index, 0, moved);
    return next;
  });
}

export function nodeTypeOf(node: EditorNode): string {
  return node.type === "component" ? node.component : node.type;
}

/** Sets or clears (undefined) one entry of a value record, returning undefined when it becomes empty. */
export function withValue(values: PropertyValues | undefined, key: string, value: PropertyValue | undefined): PropertyValues | undefined {
  const next: PropertyValues = { ...(values ?? {}) };
  if (value === undefined) delete next[key];
  else next[key] = value;
  return Object.keys(next).length ? next : undefined;
}
