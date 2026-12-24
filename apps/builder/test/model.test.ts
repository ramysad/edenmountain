import {
  addVariant,
  apiKey,
  createComponentNode,
  createPattern,
  createPatternNode,
  createsCycle,
  createTextNode,
  detachInstance,
  duplicateItem,
  duplicateNode,
  editSlot,
  exposeProperty,
  exposeSlot,
  findNode,
  insertNodes,
  instanceValues,
  isUnsafeUrl,
  moveNode,
  nudgeNode,
  overrideCount,
  pageForPath,
  parseItems,
  parseLibrary,
  parseSite,
  patternRootTypes,
  pruneApi,
  pruneOverrides,
  removeNode,
  resolveItem,
  resolvePatternNodes,
  safeUrl,
  setOverrideProp,
  setOverrideText,
  setOverrideTextField,
  setVariantValue,
  unexposeBinding,
  usedPatterns,
  walkNodes,
  type ComponentNode,
  type EditorNode,
  type PatternNode,
} from "@uxms/builder-runtime";
import { describe, expect, it } from "vitest";
import { createHistory, commit, redo, undo, HISTORY_LIMIT } from "../src/model/history.js";

const tree = (): EditorNode[] => {
  const button = createComponentNode("button", { label: "Go" });
  const text = createTextNode("Hello", "h2");
  const stack = createComponentNode("stack", {}, { children: [text, button] });
  return [stack, createComponentNode("divider")];
};
const component = (node: EditorNode | undefined) => node as ComponentNode;

describe("node tree", () => {
  it("finds nodes with their location and ancestors", () => {
    const nodes = tree();
    const stack = component(nodes[0]);
    const button = stack.slots["children"]![1]!;
    const found = findNode(nodes, button.id)!;
    expect(found.location).toEqual({ parentId: stack.id, slot: "children", index: 1 });
    expect(found.ancestors.map((node) => node.id)).toEqual([stack.id]);
    expect(findNode(nodes, "missing")).toBeUndefined();
  });

  it("inserts, removes and keeps untouched branches by identity", () => {
    const nodes = tree();
    const divider = nodes[1]!;
    const inserted = insertNodes(nodes, { parentId: nodes[0]!.id, slot: "children", index: 0 }, [createTextNode("First")]);
    expect(inserted[1]).toBe(divider);
    expect(component(findNode(inserted, nodes[0]!.id)!.node).slots["children"]).toHaveLength(3);
    const removed = removeNode(inserted, divider.id);
    expect(removed).toHaveLength(1);
    let cleared: EditorNode[] = removed;
    for (const child of component(removed[0]).slots["children"]!) cleared = removeNode(cleared, child.id);
    expect(component(cleared[0]).slots).toEqual({});
  });

  it("moves within a slot, refuses moves into a descendant, and nudges", () => {
    const nodes = tree();
    const stack = component(nodes[0]);
    const [text, button] = stack.slots["children"]!;
    const swapped = moveNode(nodes, text!.id, { parentId: stack.id, slot: "children", index: 2 });
    expect(component(swapped[0]).slots["children"]!.map((node) => node.id)).toEqual([button!.id, text!.id]);
    expect(moveNode(nodes, stack.id, { parentId: stack.id, slot: "children", index: 0 })).toBe(nodes);
    const out = moveNode(nodes, button!.id, { parentId: null, slot: "root", index: 2 });
    expect(out.map((node) => node.id)).toEqual([stack.id, nodes[1]!.id, button!.id]);
    expect(nudgeNode(nodes, nodes[1]!.id, -1).map((node) => node.id)).toEqual([nodes[1]!.id, stack.id]);
    expect(nudgeNode(nodes, stack.id, -1)).toBe(nodes);
  });

  it("duplicates with fresh ids for every descendant, including slot content of instances", () => {
    const instance = createPatternNode("pattern-x", { slots: { actions: [createComponentNode("button")] } });
    const nodes = [...tree(), instance];
    const { nodes: next, id } = duplicateNode(nodes, nodes[0]!.id);
    expect(next).toHaveLength(4);
    expect(next[1]!.id).toBe(id);
    const copy = duplicateNode(next, instance.id).nodes;
    const ids: string[] = [];
    walkNodes(copy, (node) => ids.push(node.id));
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("treats the slot content of an instance as document nodes", () => {
    const button = createComponentNode("button");
    const instance = createPatternNode("pattern-x", { slots: { actions: [button] } });
    const nodes: EditorNode[] = [instance];
    expect(findNode(nodes, button.id)!.location).toEqual({ parentId: instance.id, slot: "actions", index: 0 });
    const added = editSlot(nodes, instance.id, "actions", (children) => [...children, createTextNode("More")]);
    expect((added[0] as PatternNode).slots!["actions"]).toHaveLength(2);
    const emptied = removeNode(removeNode(added, button.id), (added[0] as PatternNode).slots!["actions"]![1]!.id);
    expect("slots" in emptied[0]!).toBe(false);
  });
});

describe("library items: sections", () => {
  it("applies section overrides on top of the master without changing master ids", () => {
    const pattern = createPattern("Hero", [createComponentNode("button", { label: "Master" }), createTextNode("Title")]);
    const [button, title] = pattern.nodes;
    let overrides = setOverrideProp({}, button!.id, "label", "Use");
    overrides = setOverrideText(overrides, title!.id, "Changed");
    const resolved = resolvePatternNodes(pattern, { overrides });
    expect(resolved[0]).toMatchObject({ id: button!.id, props: { label: "Use" } });
    expect(resolved[1]).toMatchObject({ id: title!.id, text: "Changed" });
    expect(pattern.nodes[0]).toMatchObject({ props: { label: "Master" } });
    expect(overrideCount({ id: "p", type: "pattern", patternId: pattern.id, overrides })).toBe(2);
    expect(setOverrideProp(overrides, button!.id, "label", undefined)[button!.id]).toBeUndefined();
  });

  it("restyles text inside a section on one use, and reads back only valid text values", () => {
    const pattern = createPattern("Header", [createTextNode("Northwind", "h4")]);
    const brand = pattern.nodes[0]!;
    let overrides = setOverrideTextField({}, brand.id, "tone", "accent");
    overrides = setOverrideTextField(overrides, brand.id, "textStyle", "h2");
    overrides = setOverrideTextField(overrides, brand.id, "tag", "p");
    expect(resolvePatternNodes(pattern, { overrides })[0]).toMatchObject({ id: brand.id, text: "Northwind", textStyle: "h2", tone: "accent", tag: "p" });
    expect(pattern.nodes[0]).toMatchObject({ textStyle: "h4", tone: "primary" });
    expect(overrideCount({ id: "p", type: "pattern", patternId: pattern.id, overrides })).toBe(3);
    const cleared = setOverrideTextField(setOverrideTextField(overrides, brand.id, "tone", undefined), brand.id, "textStyle", undefined);
    expect(cleared[brand.id]).toEqual({ tag: "p" });
    expect(setOverrideTextField(cleared, brand.id, "tag", undefined)[brand.id]).toBeUndefined();
    const [, wrapper] = parseItems([
      { id: "builder-brand", name: "Brand", kind: "section", nodes: [{ id: "t1", type: "text", text: "Northwind", textStyle: "h4" }] },
      { id: "builder-header", name: "Header", kind: "section", nodes: [{ id: "u1", type: "pattern", patternId: "builder-brand", overrides: { t1: { text: "Acme", tone: "accent", textStyle: "h2", align: "middle", tag: "h9" } } }] },
    ]);
    expect((wrapper!.nodes[0] as PatternNode).overrides).toEqual({ t1: { text: "Acme", tone: "accent", textStyle: "h2" } });
  });

  it("detaches into editable copies with new ids and detects cycles", () => {
    const inner = createPattern("Inner", [createComponentNode("button")]);
    const outer = createPattern("Outer", [createPatternNode(inner.id)]);
    const patterns = [inner, outer];
    expect(patternRootTypes(patterns, outer.id)).toEqual(["button"]);
    expect(createsCycle(patterns, inner.id, outer.id)).toBe(true);
    expect(createsCycle(patterns, outer.id, inner.id)).toBe(false);
    expect(usedPatterns(patterns, [createPatternNode(outer.id)]).map((entry) => entry.id)).toEqual([outer.id, inner.id]);
    const detached = detachInstance({ ...createPatternNode(inner.id), overrides: setOverrideProp({}, inner.nodes[0]!.id, "label", "Copy") }, patterns);
    expect(detached[0]).toMatchObject({ type: "component", props: { label: "Copy" } });
    expect(detached[0]!.id).not.toBe(inner.nodes[0]!.id);
  });
});

describe("library items: the component API", () => {
  const build = () => {
    const action = createComponentNode("button", { label: "Choose", variant: "secondary" });
    const badge = createComponentNode("badge", { label: "Popular" });
    const card = createComponentNode("card", { media: false }, { actions: [action] }, { slotText: { title: "$0", body: "Free" } });
    const link = createComponentNode("link", { label: "Details" }, {}, { href: "/plans" });
    let item = { ...createPattern("Plan", [badge, card, link], "Cards", "", "component"), nodes: [badge, card, link] };
    item = exposeProperty(item, { nodeId: card.id, target: "slotText", slot: "title" }, "Price");
    item = exposeProperty(item, { nodeId: action.id, target: "prop", property: "label" }, "Action label");
    item = exposeProperty(item, { nodeId: action.id, target: "prop", property: "variant" }, "Action style");
    item = exposeProperty(item, { nodeId: badge.id, target: "visible" }, "Show badge");
    item = exposeProperty(item, { nodeId: link.id, target: "href" }, "Link");
    item = exposeSlot(item, card.id, "actions", "Actions");
    const added = addVariant(item, "Highlighted");
    item = setVariantValue(added.item, added.variantId, "actionStyle", "primary");
    return { item, action, badge, card, link, variantId: added.variantId };
  };

  it("names properties with safe, unique keys", () => {
    const { item } = build();
    expect(item.api.props.map((prop) => prop.id)).toEqual(["price", "actionLabel", "actionStyle", "showBadge", "link"]);
    expect(apiKey("Default", [])).toBe("defaultValue");
    expect(apiKey("2 columns", [])).toBe("value2Columns");
    expect(apiKey("Price", ["price"])).toBe("price2");
  });

  it("resolves a use: its values over its variant over the master, with hidden nodes removed", () => {
    const { item, action, card, link, variantId } = build();
    const use = { ...createPatternNode(item.id), variant: variantId, props: { price: "$18", showBadge: false, link: "/team" } };
    expect(instanceValues(item, use)).toEqual({ price: "$18", actionStyle: "primary", showBadge: false, link: "/team" });
    const { nodes, outlets } = resolveItem(item, use);
    expect(nodes.map((node) => node.id)).toEqual([card.id, link.id]);
    expect(nodes[0]).toMatchObject({ slotText: { title: "$18", body: "Free" } });
    expect(findNode(nodes, action.id)!.node).toMatchObject({ props: { label: "Choose", variant: "primary" } });
    expect(nodes[1]).toMatchObject({ href: "/team" });
    expect(outlets.get(`${card.id}|actions`)).toMatchObject({ id: "actions" });
    // The master is unchanged.
    expect(item.nodes[1]).toMatchObject({ slotText: { title: "$0" } });
  });

  it("detaches with values and slot content baked in", () => {
    const { item } = build();
    const filled = createComponentNode("button", { label: "Buy now" });
    const use = { ...createPatternNode(item.id), props: { price: "$9" }, slots: { actions: [filled] } };
    const detached = detachInstance(use, [item]);
    const card = detached.find((node) => node.type === "component" && node.component === "card") as ComponentNode;
    expect(card.slotText).toMatchObject({ title: "$9" });
    expect(card.slots["actions"]![0]).toMatchObject({ component: "button", props: { label: "Buy now" } });
  });

  it("drops bindings to removed nodes, and a use's values for removed parts", () => {
    const { item, badge, variantId } = build();
    const pruned = pruneApi({ ...item, nodes: item.nodes.filter((node) => node.id !== badge.id) });
    expect(pruned.api.props.map((prop) => prop.id)).not.toContain("showBadge");
    const use = { ...createPatternNode(item.id), variant: variantId, props: { showBadge: false, price: "$1" }, slots: { actions: [createComponentNode("button")], gone: [createTextNode("x")] } };
    expect(pruneOverrides(use, pruned)).toMatchObject({ props: { price: "$1" }, variant: variantId, slots: { actions: expect.any(Array) } });
    expect(pruneOverrides(use, pruned).slots).not.toHaveProperty("gone");
    const unexposed = unexposeBinding(item, { nodeId: badge.id, target: "visible" });
    expect(unexposed.api.props.some((prop) => prop.id === "showBadge")).toBe(false);
  });

  it("duplicates an item with its API following the new node ids", () => {
    const { item } = build();
    const copy = duplicateItem(item, "Plan copy");
    const ids = new Set<string>();
    walkNodes(copy.nodes, (node) => ids.add(node.id));
    expect(copy.id).not.toBe(item.id);
    for (const prop of copy.api.props) for (const bind of prop.binds) expect(ids.has(bind.nodeId)).toBe(true);
    expect(ids.has(copy.api.slots[0]!.nodeId)).toBe(true);
  });
});

describe("documents", () => {
  it("sanitizes library items, their API and published documents", () => {
    const items = parseItems([
      {
        id: "builder-plan",
        name: "Plan",
        kind: "component",
        nodes: [{ id: "c1", type: "component", component: "button", props: { label: "Go" }, slots: {}, href: "javascript:alert(1)" }],
        api: {
          props: [
            { id: "label", label: "Label", binds: [{ nodeId: "c1", target: "prop", property: "label" }, { nodeId: "c1", target: "eval" }] },
            { id: "class", label: "Reserved", binds: [{ nodeId: "c1", target: "text" }] },
            { id: "ghost", label: "Ghost", binds: [{ nodeId: "missing", target: "visible" }] },
          ],
          slots: [{ id: "extra", label: "Extra", nodeId: "c1", region: "../x" }],
          variants: [{ id: "big", name: "Big", values: { label: "Large", other: "x" } }],
        },
      },
      { id: "builder-plan", name: "Duplicate id" },
      { id: "bad id!", name: "Bad" },
    ]);
    expect(items).toHaveLength(1);
    expect(items[0]!.kind).toBe("component");
    expect(items[0]!.api.props).toEqual([{ id: "label", label: "Label", binds: [{ nodeId: "c1", target: "prop", property: "label" }] }]);
    expect(items[0]!.api.slots).toEqual([]);
    expect(items[0]!.api.variants).toEqual([{ id: "big", name: "Big", values: { label: "Large" } }]);
    expect(parseLibrary({ format: "uxms.builder.library", formatVersion: 1, version: 3, items: [] }, "studio")).toMatchObject({ version: 3, items: [] });
    expect(parseLibrary({ format: "uxms.builder.site", formatVersion: 1 }, "studio")).toBeUndefined();
    const site = parseSite({ format: "uxms.builder.site", formatVersion: 1, version: 1, themeId: "corporate", pages: [{ id: "home", name: "Home", slug: "/", nodes: [] }, { id: "p", name: "Pricing", slug: "/pricing", nodes: [] }], items: [] }, "studio")!;
    expect(pageForPath(site.pages, "#/pricing")!.name).toBe("Pricing");
    expect(pageForPath(site.pages, "/nope")!.name).toBe("Home");
  });
});

describe("history", () => {
  it("undoes, redoes and coalesces one gesture", () => {
    let history = createHistory(0);
    history = commit(history, 1, "label", 1000);
    history = commit(history, 2, "label", 1200);
    expect(history.past).toEqual([0]);
    history = commit(history, 3, "size", 1300);
    expect(undo(history).present).toBe(2);
    expect(undo(undo(history)).present).toBe(0);
    expect(redo(undo(history)).present).toBe(3);
    let long = createHistory(0);
    for (let index = 1; index <= HISTORY_LIMIT + 20; index += 1) long = commit(long, index);
    expect(long.past).toHaveLength(HISTORY_LIMIT);
  });
});

describe("links", () => {
  it("refuses script and data URLs but keeps web, mail, phone and relative links", () => {
    for (const value of ["javascript:alert(1)", "JavaScript:alert(1)", "java\tscript:alert(1)", " data:text/html,x", "vbscript:x"]) expect(isUnsafeUrl(value)).toBe(true);
    for (const value of ["https://example.com", "mailto:a@b.c", "tel:+123", "#pricing", "/about", "../x", "?q=1", "relative/path", ""]) expect(isUnsafeUrl(value)).toBe(false);
    expect(safeUrl("javascript:alert(1)")).toBe("#");
  });
});
