import {
  childSlots,
  cloneNode,
  createComponentNode,
  createPage,
  createPatternNode,
  createPattern,
  createTextNode,
  createsCycle,
  detachInstance,
  duplicateItem,
  duplicateNode,
  exposedFor,
  findNode,
  findPattern,
  insertionTarget,
  insertNodes,
  instancedPatterns,
  moveNode,
  nudgeNode,
  pruneApi,
  pruneOverrides,
  removeNode,
  resolvePatternNodes,
  setOverrideHref,
  setOverrideProp,
  setOverrideSlotText,
  setOverrideText,
  setOverrideTextField,
  setOverrideVariant,
  slotAccepts,
  slugify,
  TEXT_SLOT_PROPS,
  updateNode,
  walkNodes,
  withValue,
  type DragItem,
  type EditorNode,
  type LibraryKind,
  type NodeLocation,
  type PageDocument,
  type PatternDocument,
  type PatternNode,
  type TextNode,
  type TextOverrideField,
  type TextStyleId,
} from "@uxms/builder-runtime";
import type { StudioContext } from "@uxms/configuration-compiler";
import type { PropertyValue } from "@uxms/property-registry";
import { layoutWithSections, PAGE_TEMPLATES, templateNodes, type RecipeFilter, type Workspace } from "./workspace.js";

/**
 * Workspace operations. Every edit returns a new workspace (immutable snapshots feed undo/redo) and
 * goes through the registry rules, so Builder never produces a structure Studio would reject.
 */
export type DocRef = { kind: "page"; id: string } | { kind: "pattern"; id: string };

export interface NodeSelection {
  nodeId: string;
  innerId?: string;
}

const now = () => new Date().toISOString();

export function documentNodes(workspace: Workspace, ref: DocRef): EditorNode[] {
  if (ref.kind === "page") return workspace.pages.find((page) => page.id === ref.id)?.nodes ?? [];
  return findPattern(workspace.patterns, ref.id)?.nodes ?? [];
}

export function withDocumentNodes(workspace: Workspace, ref: DocRef, nodes: EditorNode[]): Workspace {
  if (nodes === documentNodes(workspace, ref)) return workspace;
  if (ref.kind === "page") return { ...workspace, pages: workspace.pages.map((page) => (page.id === ref.id ? { ...page, nodes, updatedAt: now() } : page)) };
  // Master edits can remove nodes the API points at.
  return { ...workspace, patterns: workspace.patterns.map((pattern) => (pattern.id === ref.id ? pruneApi({ ...pattern, nodes, updatedAt: now() }) : pattern)) };
}

const TEXT_SAMPLES: Readonly<Record<TextStyleId, string>> = {
  display: "Make something people love",
  h1: "Page heading",
  h2: "Section heading",
  h3: "Subsection heading",
  h4: "Group heading",
  lead: "A short introduction that sets up what follows on this page.",
  body: "Write your paragraph here. Text uses the system type and color tokens, so it follows every theme and mode.",
  caption: "Caption text",
};

/** A new node for a library entry: registry defaults, plus starter copy where a component needs text. */
export function createNodeForItem(item: Exclude<DragItem, { kind: "move" }>): EditorNode {
  if (item.kind === "text") return createTextNode(TEXT_SAMPLES[item.textStyle], item.textStyle);
  if (item.kind === "pattern") return createPatternNode(item.patternId);
  const slotText = TEXT_SLOT_PROPS[item.component] ? { title: "A considered design", body: "Supporting content for this component." } : undefined;
  return createComponentNode(item.component, {}, {}, slotText ? { slotText } : {});
}

export interface EditResult {
  workspace: Workspace;
  selection?: NodeSelection | null;
  /** Set when the edit was refused, with the reason to show. */
  refused?: string;
}

/** Inserts a library entry or moves a layer, after checking the target slot accepts it. */
export function applyDrop(workspace: Workspace, ref: DocRef, ctx: StudioContext, item: DragItem, target: NodeLocation): EditResult {
  const nodes = documentNodes(workspace, ref);
  const doc = { nodes, patterns: workspace.patterns, ...(ref.kind === "pattern" ? { editingPatternId: ref.id } : {}) };
  const accepted = slotAccepts(ctx, doc, target.parentId, target.slot, item);
  if (!accepted.ok) return { workspace, refused: accepted.reason };
  if (item.kind === "move") {
    const next = moveNode(nodes, item.nodeId, target);
    return { workspace: withDocumentNodes(workspace, ref, next), selection: { nodeId: item.nodeId } };
  }
  const node = createNodeForItem(item);
  return { workspace: withDocumentNodes(workspace, ref, insertNodes(nodes, target, [node])), selection: { nodeId: node.id } };
}

export function deleteNode(workspace: Workspace, ref: DocRef, nodeId: string): EditResult {
  const nodes = documentNodes(workspace, ref);
  const found = findNode(nodes, nodeId);
  if (!found) return { workspace };
  const next = removeNode(nodes, nodeId);
  const parent = found.location.parentId;
  return { workspace: withDocumentNodes(workspace, ref, next), selection: parent ? { nodeId: parent } : null };
}

const dragItemOf = (node: EditorNode): Exclude<DragItem, { kind: "move" }> =>
  node.type === "pattern" ? { kind: "pattern", patternId: node.patternId } : node.type === "text" ? { kind: "text", textStyle: node.textStyle } : { kind: "component", component: node.component };

export function duplicate(workspace: Workspace, ref: DocRef, ctx: StudioContext, nodeId: string): EditResult {
  const nodes = documentNodes(workspace, ref);
  const found = findNode(nodes, nodeId);
  if (!found) return { workspace };
  // A duplicate must still fit its slot (counts are part of the registry contract).
  const fits = slotAccepts(ctx, { nodes, patterns: workspace.patterns }, found.location.parentId, found.location.slot, dragItemOf(found.node));
  if (!fits.ok) return { workspace, refused: fits.reason };
  const result = duplicateNode(nodes, nodeId);
  return { workspace: withDocumentNodes(workspace, ref, result.nodes), selection: result.id ? { nodeId: result.id } : undefined };
}

/** What Copy takes: the selected layer, or an element inside a section use with that use's values applied. */
export function copiedNode(workspace: Workspace, ref: DocRef, selection: NodeSelection): EditorNode | undefined {
  const node = findNode(documentNodes(workspace, ref), selection.nodeId)?.node;
  if (!node || !selection.innerId) return node;
  const found = instanceOf(workspace, ref, selection);
  // A component's inside is private: copying from it copies the use.
  if (!found || found.item.kind === "component") return node;
  return findNode(resolvePatternNodes(found.item, found.instance), selection.innerId)?.node;
}

/**
 * Pastes a new copy of `node`: right after the layer it was copied from while that layer is selected, otherwise
 * where Add inserts (inside the selection, after it or an ancestor, or at the end of the document).
 */
export function pasteNode(workspace: Workspace, ref: DocRef, ctx: StudioContext, node: EditorNode, selection: NodeSelection | null, sourceId?: string): EditResult {
  const nodes = documentNodes(workspace, ref);
  const editingPatternId = ref.kind === "pattern" ? ref.id : undefined;
  // Uses anywhere inside the copy count, not only a use at its root.
  if ([...instancedPatterns([node])].some((patternId) => createsCycle(workspace.patterns, editingPatternId, patternId))) return { workspace, refused: "A pattern cannot contain itself." };
  const doc = { nodes, patterns: workspace.patterns, ...(editingPatternId ? { editingPatternId } : {}) };
  const item = dragItemOf(node);
  const source = sourceId && selection?.nodeId === sourceId && !selection.innerId ? findNode(nodes, sourceId) : undefined;
  const beside = source && slotAccepts(ctx, doc, source.location.parentId, source.location.slot, item).ok ? { ...source.location, index: source.location.index + 1 } : undefined;
  const target = beside ?? insertionTarget(ctx, doc, selection?.nodeId, item);
  if (!target) return { workspace, refused: "Nothing here accepts the copied layer." };
  const copy = cloneNode(node);
  return { workspace: withDocumentNodes(workspace, ref, insertNodes(nodes, target, [copy])), selection: { nodeId: copy.id } };
}

export function nudge(workspace: Workspace, ref: DocRef, nodeId: string, delta: -1 | 1): EditResult {
  return { workspace: withDocumentNodes(workspace, ref, nudgeNode(documentNodes(workspace, ref), nodeId, delta)) };
}

/** The instance a selection is inside, with its library item. */
function instanceOf(workspace: Workspace, ref: DocRef, selection: NodeSelection): { instance: PatternNode; item: PatternDocument } | undefined {
  const node = findNode(documentNodes(workspace, ref), selection.nodeId)?.node;
  if (node?.type !== "pattern") return undefined;
  const item = findPattern(workspace.patterns, node.patternId);
  return item ? { instance: node, item } : undefined;
}

function updateInstance(workspace: Workspace, ref: DocRef, nodeId: string, update: (instance: PatternNode) => PatternNode): Workspace {
  return withDocumentNodes(workspace, ref, updateNode(documentNodes(workspace, ref), nodeId, (node) => (node.type === "pattern" ? update(node) : node)));
}

/** Sets or clears (undefined) a property: on the node, or as a section override when the node is inside an instance. */
export function setProperty(workspace: Workspace, ref: DocRef, selection: NodeSelection, property: string, value: PropertyValue | undefined): Workspace {
  const nodes = documentNodes(workspace, ref);
  if (selection.innerId) return updateInstance(workspace, ref, selection.nodeId, (node) => ({ ...node, overrides: setOverrideProp(node.overrides, selection.innerId!, property, value) }));
  return withDocumentNodes(workspace, ref, updateNode(nodes, selection.nodeId, (node) => {
    if (node.type !== "component") return node;
    const props = { ...node.props };
    if (value === undefined) delete props[property];
    else props[property] = value;
    return { ...node, props };
  }));
}

/**
 * Sets an exposed property of an instance. For an instance nested inside a section (`innerId`), the
 * value is stored as an override on the outer use, like any other section override.
 */
export function setInstanceProp(workspace: Workspace, ref: DocRef, selection: NodeSelection, propId: string, value: PropertyValue | undefined): Workspace {
  if (selection.innerId) return updateInstance(workspace, ref, selection.nodeId, (node) => ({ ...node, overrides: setOverrideProp(node.overrides, selection.innerId!, propId, value) }));
  return updateInstance(workspace, ref, selection.nodeId, (node) => {
    const props = withValue(node.props, propId, value);
    const { props: _previous, ...rest } = node;
    return props ? { ...rest, props } : rest;
  });
}

export function setInstanceVariant(workspace: Workspace, ref: DocRef, selection: NodeSelection, variantId: string | undefined): Workspace {
  if (selection.innerId) return updateInstance(workspace, ref, selection.nodeId, (node) => ({ ...node, overrides: setOverrideVariant(node.overrides, selection.innerId!, variantId) }));
  return updateInstance(workspace, ref, selection.nodeId, (node) => {
    const { variant: _previous, ...rest } = node;
    return variantId ? { ...rest, variant: variantId } : rest;
  });
}

/**
 * Text inside an instance: a section stores an override; a component keeps its inside private, so
 * the edit goes to the exposed property bound to that text (and is refused without one).
 */
export function setText(workspace: Workspace, ref: DocRef, selection: NodeSelection, text: string | undefined): Workspace {
  if (selection.innerId) {
    const found = instanceOf(workspace, ref, selection);
    if (found?.item.kind === "component") {
      const exposed = exposedFor(found.item, { nodeId: selection.innerId, target: "text" });
      return exposed ? setInstanceProp(workspace, ref, { nodeId: selection.nodeId }, exposed.id, text) : workspace;
    }
    return updateInstance(workspace, ref, selection.nodeId, (node) => ({ ...node, overrides: setOverrideText(node.overrides, selection.innerId!, text) }));
  }
  if (text === undefined) return workspace;
  return withDocumentNodes(workspace, ref, updateNode(documentNodes(workspace, ref), selection.nodeId, (node) => (node.type === "text" && node.text !== text ? { ...node, text } : node)));
}

export function setSlotText(workspace: Workspace, ref: DocRef, selection: NodeSelection, slot: string, text: string | undefined): Workspace {
  if (selection.innerId) {
    const found = instanceOf(workspace, ref, selection);
    if (found?.item.kind === "component") {
      const exposed = exposedFor(found.item, { nodeId: selection.innerId, target: "slotText", slot });
      return exposed ? setInstanceProp(workspace, ref, { nodeId: selection.nodeId }, exposed.id, text) : workspace;
    }
    return updateInstance(workspace, ref, selection.nodeId, (node) => ({ ...node, overrides: setOverrideSlotText(node.overrides, selection.innerId!, slot, text) }));
  }
  return withDocumentNodes(workspace, ref, updateNode(documentNodes(workspace, ref), selection.nodeId, (node) => {
    if (node.type !== "component") return node;
    const slotText = { ...(node.slotText ?? {}) };
    if (text === undefined) delete slotText[slot];
    else slotText[slot] = text;
    const { slotText: _previous, ...rest } = node;
    return Object.keys(slotText).length ? { ...rest, slotText } : rest;
  }));
}

/** Link target of a Link, interactive Card or List item (undefined removes it). */
export function setHref(workspace: Workspace, ref: DocRef, selection: NodeSelection, href: string | undefined): Workspace {
  if (selection.innerId) return updateInstance(workspace, ref, selection.nodeId, (node) => ({ ...node, overrides: setOverrideHref(node.overrides, selection.innerId!, href) }));
  return withDocumentNodes(workspace, ref, updateNode(documentNodes(workspace, ref), selection.nodeId, (node) => {
    if (node.type !== "component") return node;
    const { href: _previous, ...rest } = node;
    return href ? { ...rest, href } : rest;
  }));
}

/**
 * A text node's style, color, alignment or element: on the node, or for this use only inside a section. A
 * component keeps its inside private, so text inside one is not restyled from a use.
 */
export function setTextField<F extends TextOverrideField>(workspace: Workspace, ref: DocRef, selection: NodeSelection, field: F, value: TextNode[F] | undefined): Workspace {
  if (selection.innerId) {
    if (instanceOf(workspace, ref, selection)?.item.kind !== "section") return workspace;
    return updateInstance(workspace, ref, selection.nodeId, (node) => ({ ...node, overrides: setOverrideTextField(node.overrides, selection.innerId!, field, value) }));
  }
  return setNodeFields(workspace, ref, selection.nodeId, { [field]: value });
}

/** Structural fields of a document-level node (not overridable on instances). */
export type NodeFieldPatch = Partial<Pick<TextNode, "textStyle" | "align" | "tone" | "tag" | "label" | "hideOn">> & { recipe?: string | undefined };

export function setNodeFields(workspace: Workspace, ref: DocRef, nodeId: string, patch: NodeFieldPatch): Workspace {
  const nodes = documentNodes(workspace, ref);
  return withDocumentNodes(workspace, ref, updateNode(nodes, nodeId, (node) => {
    const next: Record<string, unknown> = { ...node };
    for (const [key, value] of Object.entries(patch)) {
      if (key === "recipe" && node.type !== "component") continue;
      if (["textStyle", "align", "tone", "tag"].includes(key) && node.type !== "text") continue;
      if (value === undefined || (Array.isArray(value) && !value.length) || value === "") delete next[key];
      else next[key] = value;
    }
    return next as unknown as EditorNode;
  }));
}

/** Replaces a node with a use of a new library item made from it. */
export function saveAsPattern(workspace: Workspace, ref: DocRef, nodeId: string, name: string, kind: LibraryKind = "section", category = kind === "component" ? "Cards" : "Content"): EditResult & { patternId?: string } {
  const nodes = documentNodes(workspace, ref);
  const found = findNode(nodes, nodeId);
  if (!found) return { workspace };
  const pattern = createPattern(name, [found.node], category, "", kind);
  const instance = createPatternNode(pattern.id);
  const replaced = updateNode(nodes, nodeId, () => instance);
  const next = withDocumentNodes({ ...workspace, patterns: [...workspace.patterns, pattern] }, ref, replaced);
  return { workspace: next, selection: { nodeId: instance.id }, patternId: pattern.id };
}

export function detach(workspace: Workspace, ref: DocRef, nodeId: string): EditResult {
  const nodes = documentNodes(workspace, ref);
  const found = findNode(nodes, nodeId);
  if (found?.node.type !== "pattern") return { workspace };
  const detached = detachInstance(found.node, workspace.patterns);
  const without = removeNode(nodes, nodeId);
  const next = insertNodes(without, found.location, detached);
  return { workspace: withDocumentNodes(workspace, ref, next), selection: detached[0] ? { nodeId: detached[0].id } : null };
}

/** Clears everything a use sets (section overrides, exposed values, variant); slot content stays. */
export function resetOverrides(workspace: Workspace, ref: DocRef, nodeId: string): Workspace {
  return updateInstance(workspace, ref, nodeId, (node) => {
    const { props: _props, variant: _variant, ...rest } = node;
    return { ...rest, overrides: {} };
  });
}

/** Where an item is used: pages and other items, with use counts. */
export function patternUsage(workspace: Workspace, patternId: string): { pages: PageDocument[]; patterns: PatternDocument[]; instances: number } {
  let instances = 0;
  const count = (nodes: readonly EditorNode[]) => {
    let found = 0;
    walkNodes(nodes, (node) => {
      if (node.type === "pattern" && node.patternId === patternId) found += 1;
    });
    instances += found;
    return found > 0;
  };
  const pages = workspace.pages.filter((page) => count(page.nodes));
  const patterns = workspace.patterns.filter((pattern) => pattern.id !== patternId && count(pattern.nodes));
  return { pages, patterns, instances };
}

/** Uses of an item that place content in one of its slots. */
export function slotContentUses(workspace: Workspace, patternId: string, slotId: string): number {
  let uses = 0;
  for (const nodes of [...workspace.pages.map((page) => page.nodes), ...workspace.patterns.map((pattern) => pattern.nodes)]) {
    walkNodes(nodes, (node) => {
      if (node.type === "pattern" && node.patternId === patternId && node.slots?.[slotId]?.length) uses += 1;
    });
  }
  return uses;
}

function mapAllDocuments(workspace: Workspace, map: (nodes: EditorNode[]) => EditorNode[]): Workspace {
  return {
    ...workspace,
    pages: workspace.pages.map((page) => {
      const nodes = map(page.nodes);
      return nodes === page.nodes ? page : { ...page, nodes, updatedAt: now() };
    }),
    patterns: workspace.patterns.map((pattern) => {
      const nodes = map(pattern.nodes);
      return nodes === pattern.nodes ? pattern : { ...pattern, nodes, updatedAt: now() };
    }),
  };
}

/** Maps every node of a tree (instance slot content included), keeping untouched branches. */
function mapNodes(nodes: EditorNode[], map: (node: EditorNode) => EditorNode | EditorNode[]): EditorNode[] {
  let changed = false;
  const visit = (list: EditorNode[]): EditorNode[] =>
    list.flatMap((node) => {
      const mapped = map(node);
      if (mapped !== node) changed = true;
      return (Array.isArray(mapped) ? mapped : [mapped]).map((entry) => {
        if (entry.type === "text") return entry;
        const slots = childSlots(entry);
        let slotsChanged = false;
        const next: Record<string, EditorNode[]> = {};
        for (const [name, children] of Object.entries(slots)) {
          const visited = visit(children);
          if (visited.length !== children.length || visited.some((child, index) => child !== children[index])) slotsChanged = true;
          next[name] = visited;
        }
        if (!slotsChanged) return entry;
        changed = true;
        return entry.type === "component" ? { ...entry, slots: next } : { ...entry, slots: next };
      });
    });
  const result = visit(nodes);
  return changed ? result : nodes;
}

/** Deletes an item; its uses become plain, editable copies so no page loses content. */
export function deletePattern(workspace: Workspace, patternId: string): Workspace {
  const detached = mapAllDocuments(workspace, (nodes) => mapNodes(nodes, (node) => (node.type === "pattern" && node.patternId === patternId ? detachInstance(node, workspace.patterns) : node)));
  return { ...detached, patterns: detached.patterns.filter((pattern) => pattern.id !== patternId) };
}

export function updatePattern(workspace: Workspace, patternId: string, patch: Partial<Pick<PatternDocument, "name" | "description" | "category" | "kind">>): Workspace {
  return { ...workspace, patterns: workspace.patterns.map((pattern) => (pattern.id === patternId ? { ...pattern, ...patch, updatedAt: now() } : pattern)) };
}

/** Applies an API edit (expose, rename, variants…) and drops what uses set for removed parts. */
export function updateItem(workspace: Workspace, patternId: string, update: (item: PatternDocument) => PatternDocument): Workspace {
  const current = findPattern(workspace.patterns, patternId);
  if (!current) return workspace;
  const next = update(current);
  if (next === current) return workspace;
  return pruneInstances({ ...workspace, patterns: workspace.patterns.map((pattern) => (pattern.id === patternId ? next : pattern)) }, patternId);
}

export function duplicatePattern(workspace: Workspace, patternId: string): { workspace: Workspace; patternId?: string } {
  const pattern = findPattern(workspace.patterns, patternId);
  if (!pattern) return { workspace };
  const copy = duplicateItem(pattern, `${pattern.name} copy`);
  return { workspace: { ...workspace, patterns: [...workspace.patterns, copy] }, patternId: copy.id };
}

/** After a master or API edit, uses drop what they set for things the master no longer has. */
export function pruneInstances(workspace: Workspace, patternId: string): Workspace {
  const pattern = findPattern(workspace.patterns, patternId);
  if (!pattern) return workspace;
  return mapAllDocuments(workspace, (nodes) => mapNodes(nodes, (node) => (node.type === "pattern" && node.patternId === patternId ? pruneOverrides(node, pattern) : node)));
}

const uniqueSlug = (workspace: Workspace, slug: string, ignoreId?: string) => {
  const taken = new Set(workspace.pages.filter((page) => page.id !== ignoreId).map((page) => page.slug));
  if (!taken.has(slug)) return slug;
  const base = slug === "/" ? "/page" : slug;
  let index = 2;
  while (taken.has(`${base}-${index}`)) index += 1;
  return `${base}-${index}`;
};

export function addPage(workspace: Workspace, name: string, templateId = "blank", allow?: RecipeFilter): { workspace: Workspace; pageId: string } {
  const template = PAGE_TEMPLATES.find((candidate) => candidate.id === templateId) ?? PAGE_TEMPLATES[0]!;
  const page = createPage(name, templateNodes(template, workspace.patterns, allow));
  page.slug = uniqueSlug(workspace, page.slug);
  return { workspace: { ...workspace, pages: [...workspace.pages, page] }, pageId: page.id };
}

/** A page composed from library sections, in order. Header and footer sections go to the layout's header and footer. */
export function addSectionPage(workspace: Workspace, name: string, sectionIds: readonly string[]): { workspace: Workspace; pageId: string } {
  const chosen = sectionIds.flatMap((id) => findPattern(workspace.patterns, id) ?? []);
  const header = chosen.find((entry) => entry.category === "Header");
  const footer = chosen.find((entry) => entry.category === "Footer");
  const body = chosen.filter((entry) => entry !== header && entry !== footer).map((entry) => ({ id: entry.id }));
  const page = createPage(name, [layoutWithSections(workspace.patterns, header?.id, body, footer?.id)]);
  page.slug = uniqueSlug(workspace, page.slug);
  return { workspace: { ...workspace, pages: [...workspace.pages, page] }, pageId: page.id };
}

export function updatePage(workspace: Workspace, pageId: string, patch: { name?: string; slug?: string }): Workspace {
  return {
    ...workspace,
    pages: workspace.pages.map((page) => {
      if (page.id !== pageId) return page;
      const name = patch.name?.trim() ? patch.name.trim().slice(0, 80) : page.name;
      const slug = patch.slug !== undefined ? uniqueSlug(workspace, slugify(patch.slug.replace(/^\//, "")), pageId) : page.slug;
      return { ...page, name, slug, updatedAt: now() };
    }),
  };
}

export function duplicatePage(workspace: Workspace, pageId: string): { workspace: Workspace; pageId?: string } {
  const page = workspace.pages.find((candidate) => candidate.id === pageId);
  if (!page) return { workspace };
  const copy = createPage(`${page.name} copy`, page.nodes.map(cloneNode));
  copy.slug = uniqueSlug(workspace, `${page.slug === "/" ? "/home" : page.slug}-copy`);
  return { workspace: { ...workspace, pages: [...workspace.pages, copy] }, pageId: copy.id };
}

export function deletePage(workspace: Workspace, pageId: string): Workspace {
  if (workspace.pages.length <= 1) return workspace;
  return { ...workspace, pages: workspace.pages.filter((page) => page.id !== pageId) };
}
