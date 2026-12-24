import type { StudioContext } from "@uxms/configuration-compiler";
import type { PropertyDefinition, PropertyValue, PropertyValues } from "@uxms/property-registry";
import { childSlots, cloneNode, cloneNodesMapped, createId, findNode, TEXT_OVERRIDE_FIELDS, walkNodes, withValue, type ComponentNode, type EditorNode, type NodeOverride, type PatternNode, type TextOverrideField } from "./nodes.js";

/**
 * Builder library items. A **component** is built from design-system primitives and components and
 * keeps its inside private: every use is configured through its API (exposed properties, slots and
 * variants), like a design-system component. A **section** is a page block (Level 5 pattern) whose
 * uses may also override any text or property inside. Both are linked: uses store only what they
 * change, so editing the master updates every page.
 */
export const LIBRARY_KINDS = ["component", "section"] as const;
export type LibraryKind = (typeof LIBRARY_KINDS)[number];

/** What an exposed property controls on a master node. */
export type PropertyBinding =
  | { nodeId: string; target: "prop"; property: string }
  | { nodeId: string; target: "text" }
  | { nodeId: string; target: "slotText"; slot: string }
  | { nodeId: string; target: "href" }
  | { nodeId: string; target: "visible" };

export interface ExposedProperty {
  /** Stable key used by instances, variants and exported code. */
  id: string;
  label: string;
  /** One or more master values set together; they share one value kind. */
  binds: PropertyBinding[];
}

/** A region of a master component that uses fill with their own content. */
export interface ExposedSlot {
  id: string;
  label: string;
  nodeId: string;
  region: string;
}

export interface ItemVariant {
  id: string;
  name: string;
  /** Exposed property values, keyed by property id. Unset properties keep the base design. */
  values: PropertyValues;
}

export interface ComponentApi {
  props: ExposedProperty[];
  slots: ExposedSlot[];
  variants: ItemVariant[];
}

export const emptyApi = (): ComponentApi => ({ props: [], slots: [], variants: [] });

export interface PatternDocument {
  id: string;
  name: string;
  description: string;
  category: string;
  kind: LibraryKind;
  api: ComponentApi;
  nodes: EditorNode[];
  updatedAt: string;
}

export const PATTERN_CATEGORIES = ["Header", "Hero", "Features", "Content", "Social proof", "Pricing", "Call to action", "Contact", "Footer", "Cards", "Navigation", "Actions", "Forms", "Data", "Other"] as const;

export function findPattern(patterns: readonly PatternDocument[], id: string): PatternDocument | undefined {
  return patterns.find((pattern) => pattern.id === id);
}

export function createPattern(name: string, nodes: readonly EditorNode[], category = "Other", description = "", kind: LibraryKind = "section", api: ComponentApi = emptyApi()): PatternDocument {
  return { id: createId("pattern"), name: name.trim() || "Untitled", description, category, kind, api: structuredClone(api), nodes: nodes.map(cloneNode), updatedAt: new Date().toISOString() };
}

/** A copy with fresh node ids; its API follows the new ids. */
export function duplicateItem(item: PatternDocument, name: string): PatternDocument {
  const { nodes, ids } = cloneNodesMapped(item.nodes);
  const map = (id: string) => ids.get(id) ?? id;
  return {
    ...item,
    id: createId("pattern"),
    name: name.trim() || item.name,
    nodes,
    api: {
      props: item.api.props.map((prop) => ({ ...prop, binds: prop.binds.map((bind) => ({ ...bind, nodeId: map(bind.nodeId) })) })),
      slots: item.api.slots.map((slot) => ({ ...slot, nodeId: map(slot.nodeId) })),
      variants: structuredClone(item.api.variants),
    },
    updatedAt: new Date().toISOString(),
  };
}

// ---------------------------------------------------------------------------------------------
// Resolution: the master with this use's values applied. Ids stay the master's, so section
// overrides keep addressing them; exposed slots are reported as outlets for the renderer.
// ---------------------------------------------------------------------------------------------

export const outletKey = (nodeId: string, region: string) => `${nodeId}|${region}`;

export interface ResolvedItem {
  nodes: EditorNode[];
  /** Master regions filled by the instance: `outletKey(nodeId, region)` → slot. */
  outlets: ReadonlyMap<string, ExposedSlot>;
}

export type InstanceValues = Pick<PatternNode, "overrides" | "props" | "variant">;

/** Effective exposed values of a use: its own values over its variant's. */
export function instanceValues(item: PatternDocument, instance: Pick<PatternNode, "props" | "variant">): PropertyValues {
  const variant = instance.variant ? item.api.variants.find((entry) => entry.id === instance.variant) : undefined;
  const values: PropertyValues = {};
  for (const prop of item.api.props) {
    const value = instance.props?.[prop.id] ?? variant?.values[prop.id];
    if (value !== undefined) values[prop.id] = value;
  }
  return values;
}

function mergeOverride(below: NodeOverride | undefined, above: NodeOverride | undefined): NodeOverride | undefined {
  if (!below) return above;
  if (!above) return below;
  const variant = above.variant ?? below.variant;
  const href = above.href ?? below.href;
  const merged: NodeOverride = {
    ...(below.props || above.props ? { props: { ...below.props, ...above.props } } : {}),
    ...(above.text !== undefined ? { text: above.text } : below.text !== undefined ? { text: below.text } : {}),
    ...(below.slotText || above.slotText ? { slotText: { ...below.slotText, ...above.slotText } } : {}),
    ...(href !== undefined ? { href } : {}),
    ...(variant ? { variant } : {}),
  };
  for (const field of TEXT_OVERRIDE_FIELDS) {
    const value = above[field] ?? below[field];
    if (value) Object.assign(merged, { [field]: value });
  }
  return merged;
}

function applyOverride(node: EditorNode, override: NodeOverride): EditorNode {
  if (node.type === "component") {
    return {
      ...node,
      ...(override.props ? { props: { ...node.props, ...override.props } } : {}),
      ...(override.slotText ? { slotText: { ...node.slotText, ...override.slotText } } : {}),
      ...(override.href !== undefined ? { href: override.href } : {}),
    };
  }
  if (node.type === "text") {
    return {
      ...node,
      ...(override.text !== undefined ? { text: override.text } : {}),
      ...(override.textStyle ? { textStyle: override.textStyle } : {}),
      ...(override.tone ? { tone: override.tone } : {}),
      ...(override.align ? { align: override.align } : {}),
      ...(override.tag ? { tag: override.tag } : {}),
    };
  }
  return {
    ...node,
    ...(override.props ? { props: { ...node.props, ...override.props } } : {}),
    ...(override.variant ? { variant: override.variant } : {}),
  };
}

function mapTree(nodes: readonly EditorNode[], map: (node: EditorNode) => EditorNode, hidden: ReadonlySet<string>): EditorNode[] {
  return nodes.flatMap((node): EditorNode[] => {
    if (hidden.has(node.id)) return [];
    const mapped = map(node);
    if (mapped.type === "text") return [mapped];
    const slots = Object.fromEntries(Object.entries(childSlots(mapped)).map(([name, children]) => [name, mapTree(children, map, hidden)]));
    return [mapped.type === "component" ? { ...mapped, slots } : Object.keys(slots).length ? { ...mapped, slots } : mapped];
  });
}

/** Overrides produced by exposed property values, and the nodes a visibility property hides. */
export function apiOverrides(item: PatternDocument, values: PropertyValues): { overrides: Record<string, NodeOverride>; hidden: Set<string> } {
  const overrides: Record<string, NodeOverride> = {};
  const hidden = new Set<string>();
  for (const prop of item.api.props) {
    const value = values[prop.id];
    if (value === undefined) continue;
    for (const bind of prop.binds) {
      const current = overrides[bind.nodeId] ?? {};
      switch (bind.target) {
        case "prop":
          overrides[bind.nodeId] = { ...current, props: { ...current.props, [bind.property]: value } };
          break;
        case "text":
          overrides[bind.nodeId] = { ...current, text: String(value) };
          break;
        case "slotText":
          overrides[bind.nodeId] = { ...current, slotText: { ...current.slotText, [bind.slot]: String(value) } };
          break;
        case "href":
          overrides[bind.nodeId] = { ...current, href: String(value) };
          break;
        case "visible":
          if (value === false) hidden.add(bind.nodeId);
          break;
      }
    }
  }
  return { overrides, hidden };
}

export function resolveItem(item: PatternDocument, instance: InstanceValues): ResolvedItem {
  const { overrides: fromApi, hidden } = apiOverrides(item, instanceValues(item, instance));
  const ids = new Set([...Object.keys(fromApi), ...Object.keys(instance.overrides)]);
  const merged = new Map<string, NodeOverride>();
  for (const id of ids) {
    const override = mergeOverride(fromApi[id], instance.overrides[id]);
    if (override) merged.set(id, override);
  }
  const nodes = merged.size || hidden.size ? mapTree(item.nodes, (node) => {
    const override = merged.get(node.id);
    return override ? applyOverride(node, override) : node;
  }, hidden) : item.nodes;
  return { nodes, outlets: new Map(item.api.slots.map((slot) => [outletKey(slot.nodeId, slot.region), slot])) };
}

/** Master nodes with a use's values applied (exposed values, variant and section overrides). */
export function resolvePatternNodes(item: PatternDocument, instance: InstanceValues): EditorNode[] {
  return resolveItem(item, instance).nodes;
}

/** Root node types of an item, used for slot acceptance (an instance stands in for its roots). */
export function patternRootTypes(patterns: readonly PatternDocument[], id: string, seen: ReadonlySet<string> = new Set()): string[] {
  const pattern = findPattern(patterns, id);
  if (!pattern || seen.has(id)) return [];
  const next = new Set([...seen, id]);
  return pattern.nodes.flatMap((node) => (node.type === "pattern" ? patternRootTypes(patterns, node.patternId, next) : [node.type === "component" ? node.component : "text"]));
}

/** True when item `id` (directly, through nested instances or their slot content) contains an instance of `target`. */
export function patternContains(patterns: readonly PatternDocument[], id: string, target: string, seen: ReadonlySet<string> = new Set()): boolean {
  const pattern = findPattern(patterns, id);
  if (!pattern || seen.has(id)) return false;
  let found = false;
  walkNodes(pattern.nodes, (node) => {
    if (found || node.type !== "pattern") return;
    if (node.patternId === target || patternContains(patterns, node.patternId, target, new Set([...seen, id]))) found = true;
  });
  return found;
}

/** Ids of items instanced inside `nodes`. */
export function instancedPatterns(nodes: readonly EditorNode[]): Set<string> {
  const ids = new Set<string>();
  walkNodes(nodes, (node) => {
    if (node.type === "pattern") ids.add(node.patternId);
  });
  return ids;
}

/** Items used by `nodes`, including the items those items use, in dependency order. */
export function usedPatterns(patterns: readonly PatternDocument[], nodes: readonly EditorNode[]): PatternDocument[] {
  const out = new Map<string, PatternDocument>();
  const visit = (list: readonly EditorNode[]) => {
    for (const id of instancedPatterns(list)) {
      const pattern = findPattern(patterns, id);
      if (!pattern || out.has(id)) continue;
      out.set(id, pattern);
      visit(pattern.nodes);
    }
  };
  visit(nodes);
  return [...out.values()];
}

/** Placing an instance of `patternId` inside the master of `editingPatternId` would create a cycle. */
export function createsCycle(patterns: readonly PatternDocument[], editingPatternId: string | undefined, patternId: string): boolean {
  if (!editingPatternId) return false;
  return patternId === editingPatternId || patternContains(patterns, patternId, editingPatternId);
}

/** Converts an instance into plain, editable nodes with fresh ids (values and slot content baked in). */
export function detachInstance(instance: PatternNode, patterns: readonly PatternDocument[]): EditorNode[] {
  const pattern = findPattern(patterns, instance.patternId);
  if (!pattern) return [];
  const { nodes, outlets } = resolveItem(pattern, instance);
  const fill = (list: readonly EditorNode[]): EditorNode[] =>
    list.map((node) => {
      if (node.type === "text") return node;
      const slots: Record<string, EditorNode[]> = {};
      for (const [region, children] of Object.entries(childSlots(node))) slots[region] = fill(children);
      if (node.type === "component") {
        for (const slot of pattern.api.slots) {
          const content = instance.slots?.[slot.id];
          if (slot.nodeId === node.id && content?.length && outlets.has(outletKey(node.id, slot.region))) slots[slot.region] = content;
        }
        return { ...node, slots };
      }
      return Object.keys(slots).length ? { ...node, slots } : node;
    });
  return fill(nodes).map(cloneNode);
}

// ---------------------------------------------------------------------------------------------
// Section overrides on one use.
// ---------------------------------------------------------------------------------------------

function withOverride(overrides: Readonly<Record<string, NodeOverride>>, nodeId: string, override: NodeOverride): Record<string, NodeOverride> {
  const next = { ...overrides };
  const clean: NodeOverride = {};
  if (override.props && Object.keys(override.props).length) clean.props = override.props;
  if (override.text !== undefined) clean.text = override.text;
  for (const field of TEXT_OVERRIDE_FIELDS) if (override[field]) Object.assign(clean, { [field]: override[field] });
  if (override.slotText && Object.keys(override.slotText).length) clean.slotText = override.slotText;
  if (override.href !== undefined) clean.href = override.href;
  if (override.variant) clean.variant = override.variant;
  if (Object.keys(clean).length) next[nodeId] = clean;
  else delete next[nodeId];
  return next;
}

export function setOverrideProp(overrides: Readonly<Record<string, NodeOverride>>, nodeId: string, property: string, value: PropertyValue | undefined): Record<string, NodeOverride> {
  const current = overrides[nodeId] ?? {};
  const props = withValue(current.props, property, value);
  const { props: _previous, ...rest } = current;
  return withOverride(overrides, nodeId, props ? { ...rest, props } : rest);
}

export function setOverrideText(overrides: Readonly<Record<string, NodeOverride>>, nodeId: string, text: string | undefined): Record<string, NodeOverride> {
  const current = { ...(overrides[nodeId] ?? {}) };
  if (text === undefined) delete current.text;
  else current.text = text;
  return withOverride(overrides, nodeId, current);
}

/** Sets or removes one text value (style, color, alignment, element) of a text node on this use. */
export function setOverrideTextField<F extends TextOverrideField>(overrides: Readonly<Record<string, NodeOverride>>, nodeId: string, field: F, value: NodeOverride[F] | undefined): Record<string, NodeOverride> {
  const current: NodeOverride = { ...(overrides[nodeId] ?? {}) };
  if (value === undefined) delete current[field];
  else current[field] = value;
  return withOverride(overrides, nodeId, current);
}

export function setOverrideSlotText(overrides: Readonly<Record<string, NodeOverride>>, nodeId: string, slot: string, text: string | undefined): Record<string, NodeOverride> {
  const current = overrides[nodeId] ?? {};
  const slotText = { ...(current.slotText ?? {}) };
  if (text === undefined) delete slotText[slot];
  else slotText[slot] = text;
  return withOverride(overrides, nodeId, { ...current, slotText });
}

export function setOverrideVariant(overrides: Readonly<Record<string, NodeOverride>>, nodeId: string, variant: string | undefined): Record<string, NodeOverride> {
  const { variant: _previous, ...rest } = overrides[nodeId] ?? {};
  return withOverride(overrides, nodeId, variant ? { ...rest, variant } : rest);
}

export function setOverrideHref(overrides: Readonly<Record<string, NodeOverride>>, nodeId: string, href: string | undefined): Record<string, NodeOverride> {
  const { href: _previous, ...rest } = overrides[nodeId] ?? {};
  return withOverride(overrides, nodeId, href !== undefined ? { ...rest, href } : rest);
}

/** Values this use sets: section overrides, exposed property values and a variant choice. */
export function overrideCount(instance: PatternNode): number {
  const inner = Object.values(instance.overrides).reduce(
    (sum, override) => sum + Object.keys(override.props ?? {}).length + Object.keys(override.slotText ?? {}).length + (override.text !== undefined ? 1 : 0) + (override.href !== undefined ? 1 : 0) + (override.variant ? 1 : 0) + TEXT_OVERRIDE_FIELDS.filter((field) => override[field]).length,
    0,
  );
  return inner + Object.keys(instance.props ?? {}).length + (instance.variant ? 1 : 0);
}

/**
 * Drops what a use sets for things the master no longer has: overrides of removed nodes, values of
 * removed properties, a removed variant and the content of removed slots.
 */
export function pruneOverrides(instance: PatternNode, pattern: PatternDocument): PatternNode {
  let changed = false;
  const overrides = Object.fromEntries(Object.entries(instance.overrides).filter(([id]) => findNode(pattern.nodes, id) !== undefined));
  if (Object.keys(overrides).length !== Object.keys(instance.overrides).length) changed = true;
  const propIds = new Set(pattern.api.props.map((prop) => prop.id));
  const slotIds = new Set(pattern.api.slots.map((slot) => slot.id));
  const props = instance.props ? Object.fromEntries(Object.entries(instance.props).filter(([id]) => propIds.has(id))) : undefined;
  if (props && Object.keys(props).length !== Object.keys(instance.props ?? {}).length) changed = true;
  const slots = instance.slots ? Object.fromEntries(Object.entries(instance.slots).filter(([id]) => slotIds.has(id))) : undefined;
  if (slots && Object.keys(slots).length !== Object.keys(instance.slots ?? {}).length) changed = true;
  const variantGone = Boolean(instance.variant && !pattern.api.variants.some((variant) => variant.id === instance.variant));
  if (variantGone) changed = true;
  if (!changed) return instance;
  const { props: _props, slots: _slots, variant, ...rest } = instance;
  return {
    ...rest,
    overrides,
    ...(props && Object.keys(props).length ? { props } : {}),
    ...(slots && Object.keys(slots).length ? { slots } : {}),
    ...(variant && !variantGone ? { variant } : {}),
  };
}

// ---------------------------------------------------------------------------------------------
// The component API: exposing master values, slots and variants.
// ---------------------------------------------------------------------------------------------

export function sameBinding(a: PropertyBinding, b: PropertyBinding): boolean {
  if (a.nodeId !== b.nodeId || a.target !== b.target) return false;
  if (a.target === "prop" && b.target === "prop") return a.property === b.property;
  if (a.target === "slotText" && b.target === "slotText") return a.slot === b.slot;
  return true;
}

export function exposedFor(item: PatternDocument, binding: PropertyBinding): ExposedProperty | undefined {
  return item.api.props.find((prop) => prop.binds.some((bind) => sameBinding(bind, binding)));
}

/** Words an API key may not be: keys become property names of exported React components. */
const RESERVED_KEYS = new Set(["await", "break", "case", "catch", "children", "class", "const", "continue", "debugger", "default", "delete", "do", "else", "enum", "export", "extends", "false", "finally", "for", "function", "if", "implements", "import", "in", "instanceof", "interface", "key", "let", "new", "null", "of", "package", "private", "protected", "public", "ref", "return", "static", "super", "switch", "this", "throw", "true", "try", "typeof", "var", "void", "while", "with", "yield"]);
export const API_KEY = /^[a-z][A-Za-z0-9]{0,47}$/;
export const isApiKey = (value: unknown): value is string => typeof value === "string" && API_KEY.test(value) && !RESERVED_KEYS.has(value);

/** A camelCase key from a label, unique among `taken`. */
export function apiKey(label: string, taken: Iterable<string>): string {
  const words = label.normalize("NFKD").replace(/[^A-Za-z0-9]+/g, " ").trim().split(/\s+/).filter(Boolean);
  const base = words.map((word, index) => (index ? word[0]!.toUpperCase() + word.slice(1).toLowerCase() : word.toLowerCase())).join("").slice(0, 40) || "value";
  const prefixed = /^[a-z]/.test(base) ? base : `value${base}`;
  const key = RESERVED_KEYS.has(prefixed) ? `${prefixed}Value` : prefixed;
  const used = new Set(taken);
  if (!used.has(key)) return key;
  let index = 2;
  while (used.has(`${key}${index}`)) index += 1;
  return `${key}${index}`;
}

const touch = (item: PatternDocument, api: ComponentApi): PatternDocument => ({ ...item, api, updatedAt: new Date().toISOString() });

/** Exposes a master value as a new property, or adds it to `intoId` so one property drives both. */
export function exposeProperty(item: PatternDocument, binding: PropertyBinding, label: string, intoId?: string): PatternDocument {
  if (exposedFor(item, binding)) return item;
  if (intoId && item.api.props.some((prop) => prop.id === intoId)) {
    return touch(item, { ...item.api, props: item.api.props.map((prop) => (prop.id === intoId ? { ...prop, binds: [...prop.binds, binding] } : prop)) });
  }
  const id = apiKey(label, [...item.api.props.map((prop) => prop.id), ...item.api.slots.map((slot) => slot.id)]);
  return touch(item, { ...item.api, props: [...item.api.props, { id, label: label.trim() || id, binds: [binding] }] });
}

/** Removes one binding; a property left without bindings is removed, with its variant values. */
export function unexposeBinding(item: PatternDocument, binding: PropertyBinding): PatternDocument {
  const removed = new Set<string>();
  const props = item.api.props.flatMap((prop) => {
    const binds = prop.binds.filter((bind) => !sameBinding(bind, binding));
    if (binds.length === prop.binds.length) return [prop];
    if (!binds.length) {
      removed.add(prop.id);
      return [];
    }
    return [{ ...prop, binds }];
  });
  const variants = removed.size ? item.api.variants.map((variant) => ({ ...variant, values: Object.fromEntries(Object.entries(variant.values).filter(([id]) => !removed.has(id))) })) : item.api.variants;
  return touch(item, { ...item.api, props, variants });
}

export function removeExposedProperty(item: PatternDocument, propId: string): PatternDocument {
  return touch(item, {
    ...item.api,
    props: item.api.props.filter((prop) => prop.id !== propId),
    variants: item.api.variants.map((variant) => ({ ...variant, values: Object.fromEntries(Object.entries(variant.values).filter(([id]) => id !== propId)) })),
  });
}

export function renameExposed(item: PatternDocument, id: string, label: string): PatternDocument {
  const clean = label.slice(0, 60);
  return touch(item, {
    ...item.api,
    props: item.api.props.map((prop) => (prop.id === id ? { ...prop, label: clean } : prop)),
    slots: item.api.slots.map((slot) => (slot.id === id ? { ...slot, label: clean } : slot)),
  });
}

export function exposedSlotFor(item: PatternDocument, nodeId: string, region: string): ExposedSlot | undefined {
  return item.api.slots.find((slot) => slot.nodeId === nodeId && slot.region === region);
}

export function exposeSlot(item: PatternDocument, nodeId: string, region: string, label: string): PatternDocument {
  if (exposedSlotFor(item, nodeId, region)) return item;
  const id = apiKey(label, [...item.api.props.map((prop) => prop.id), ...item.api.slots.map((slot) => slot.id)]);
  return touch(item, { ...item.api, slots: [...item.api.slots, { id, label: label.trim() || id, nodeId, region }] });
}

export function removeExposedSlot(item: PatternDocument, slotId: string): PatternDocument {
  return touch(item, { ...item.api, slots: item.api.slots.filter((slot) => slot.id !== slotId) });
}

export function addVariant(item: PatternDocument, name: string): { item: PatternDocument; variantId: string } {
  const id = apiKey(name, item.api.variants.map((variant) => variant.id));
  return { item: touch(item, { ...item.api, variants: [...item.api.variants, { id, name: name.trim() || id, values: {} }] }), variantId: id };
}

export function renameVariant(item: PatternDocument, variantId: string, name: string): PatternDocument {
  return touch(item, { ...item.api, variants: item.api.variants.map((variant) => (variant.id === variantId ? { ...variant, name: name.slice(0, 60) } : variant)) });
}

export function setVariantValue(item: PatternDocument, variantId: string, propId: string, value: PropertyValue | undefined): PatternDocument {
  return touch(item, {
    ...item.api,
    variants: item.api.variants.map((variant) => (variant.id === variantId ? { ...variant, values: withValue(variant.values, propId, value) ?? {} } : variant)),
  });
}

export function removeVariant(item: PatternDocument, variantId: string): PatternDocument {
  return touch(item, { ...item.api, variants: item.api.variants.filter((variant) => variant.id !== variantId) });
}

/** Drops bindings and slots that point at master nodes (or regions) that no longer exist. */
export function pruneApi(item: PatternDocument): PatternDocument {
  const live = (nodeId: string) => findNode(item.nodes, nodeId)?.node;
  const props = item.api.props.flatMap((prop) => {
    const binds = prop.binds.filter((bind) => {
      const node = live(bind.nodeId);
      if (!node) return false;
      if (bind.target === "prop" || bind.target === "slotText" || bind.target === "href") return node.type === "component";
      if (bind.target === "text") return node.type === "text";
      return true;
    });
    return binds.length ? [binds.length === prop.binds.length ? prop : { ...prop, binds }] : [];
  });
  const slots = item.api.slots.filter((slot) => live(slot.nodeId)?.type === "component");
  if (props.length === item.api.props.length && slots.length === item.api.slots.length && props.every((prop, index) => prop === item.api.props[index])) return item;
  const propIds = new Set(props.map((prop) => prop.id));
  return touch(item, { props, slots, variants: item.api.variants.map((variant) => ({ ...variant, values: Object.fromEntries(Object.entries(variant.values).filter(([id]) => propIds.has(id))) })) });
}

/** How an exposed property is edited, from its first binding. */
export type ExposedField =
  | { kind: "property"; def: PropertyDefinition; node: ComponentNode; property: string }
  | { kind: "text"; multiline: boolean }
  | { kind: "link" }
  | { kind: "boolean" }
  | { kind: "missing" };

export function exposedField(ctx: StudioContext, item: PatternDocument, prop: ExposedProperty): ExposedField {
  const bind = prop.binds[0];
  const node = bind ? findNode(item.nodes, bind.nodeId)?.node : undefined;
  if (!bind || !node) return { kind: "missing" };
  switch (bind.target) {
    case "prop": {
      const def = node.type === "component" ? ctx.properties.get(bind.property) : undefined;
      return def && node.type === "component" ? { kind: "property", def, node, property: bind.property } : { kind: "missing" };
    }
    case "text":
      return { kind: "text", multiline: node.type === "text" && node.text.length > 60 };
    case "slotText":
      return { kind: "text", multiline: bind.slot === "body" };
    case "href":
      return { kind: "link" };
    case "visible":
      return { kind: "boolean" };
  }
}

/** The master's own value of an exposed property (undefined: the design system decides). */
export function exposedDefault(item: PatternDocument, prop: ExposedProperty): PropertyValue | undefined {
  const bind = prop.binds[0];
  const node = bind ? findNode(item.nodes, bind.nodeId)?.node : undefined;
  if (!bind || !node) return undefined;
  switch (bind.target) {
    case "prop":
      return node.type === "component" ? node.props[bind.property] : undefined;
    case "text":
      return node.type === "text" ? node.text : undefined;
    case "slotText":
      return node.type === "component" ? node.slotText?.[bind.slot] ?? "" : undefined;
    case "href":
      return node.type === "component" ? node.href ?? "" : undefined;
    case "visible":
      return true;
  }
}
