import { createComponentNode, createPatternNode, createTextNode, findNode, regionSlots, removeExposedProperty, slotAccepts, insertionTarget, walkNodes, type EditorNode, type PatternNode } from "@uxms/builder-runtime";
import { transform } from "esbuild";
import { describe, expect, it } from "vitest";
import { pageToJsx } from "../src/model/codegen.js";
import { provenanceTag, resolveInheritance } from "../src/model/inheritance.js";
import { addSectionPage, applyDrop, copiedNode, deletePattern, detach, pasteNode, patternUsage, saveAsPattern, setInstanceProp, setInstanceVariant, setProperty, setSlotText, setText, updateItem } from "../src/model/operations.js";
import { ConfigServerClient, newerWorkspace } from "../src/model/persistence.js";
import { EDITOR_SYSTEM_IDS, defaultThemeId, systemContext } from "../src/model/profiles.js";
import { recipeFits, recipeOptions } from "../src/model/recipes.js";
import { emptySystemConfiguration } from "../src/model/system-config.js";
import { validateDocument } from "../src/model/validation.js";
import { createStarterWorkspace, PAGE_TEMPLATES, parseWorkspace, starterId, templateNodes, type Workspace } from "../src/model/workspace.js";

const studio = systemContext("studio");
const page = (workspace: Workspace, index = 0) => ({ kind: "page" as const, id: workspace.pages[index]!.id });

/** The first use of a library item on a page. */
function useOf(nodes: readonly EditorNode[], patternId: string): PatternNode | undefined {
  let found: PatternNode | undefined;
  walkNodes(nodes, (node) => {
    if (!found && node.type === "pattern" && node.patternId === patternId) found = node;
  });
  return found;
}

describe("starter library, site and page templates", () => {
  it.each(EDITOR_SYSTEM_IDS)("validate without errors in the %s system", (systemId) => {
    const ctx = systemContext(systemId);
    const allow = (recipeId: string) => recipeFits(ctx, recipeId);
    const workspace = createStarterWorkspace(systemId, allow);
    const configuration = emptySystemConfiguration(systemId, systemId);
    const themeId = defaultThemeId(ctx);
    const documents = [...workspace.pages.map((entry) => entry.nodes), ...workspace.patterns.map((entry) => entry.nodes), ...PAGE_TEMPLATES.map((template) => templateNodes(template, workspace.patterns, allow))];
    for (const nodes of documents) {
      const errors = validateDocument({ ctx, themeId, configuration, nodes, patterns: workspace.patterns }).filter((issue) => issue.severity === "error");
      expect(errors).toEqual([]);
    }
  });

  it("builds a three-page site from linked sections that use Builder components", () => {
    const workspace = createStarterWorkspace("studio");
    expect(workspace.pages.map((entry) => entry.slug)).toEqual(["/", "/pricing", "/contact"]);
    expect(workspace.patterns.filter((entry) => entry.kind === "component").map((entry) => entry.name)).toEqual(["Action group", "Feature card", "Plan card", "Testimonial", "Stat card"]);
    const home = workspace.pages[0]!.nodes;
    expect(useOf(home, starterId("hero"))).toBeDefined();
    // The pricing section uses the Plan card component three times, one in its Highlighted variant.
    const pricing = workspace.patterns.find((entry) => entry.id === starterId("pricing"))!;
    const plans: PatternNode[] = [];
    walkNodes(pricing.nodes, (node) => node.type === "pattern" && node.patternId === starterId("plan-card") && plans.push(node));
    expect(plans).toHaveLength(3);
    expect(plans[1]).toMatchObject({ variant: "highlighted", props: { plan: "Team" } });
    // Templates set each page's own hero copy through the section's exposed properties.
    const pricingPage = workspace.pages[1]!.nodes;
    expect(useOf(pricingPage, starterId("hero"))).toMatchObject({ props: { title: "Plans for every team" } });
  });
});

describe("registry slot rules", () => {
  const doc = (nodes: EditorNode[], patterns = createStarterWorkspace("studio").patterns) => ({ nodes, patterns });

  it("exposes only React-node regions and follows each slot's accepted types and counts", () => {
    expect(regionSlots(studio, "marketing-layout").map((slot) => slot.name)).toEqual(["header", "children", "footer"]);
    expect(regionSlots(studio, "list").map((slot) => slot.name)).toEqual(["children"]);
    expect(regionSlots(studio, "button")).toEqual([]);
    const grid = createComponentNode("grid");
    const layout = createComponentNode("marketing-layout");
    const nodes = [grid, layout];
    expect(slotAccepts(studio, doc(nodes), grid.id, "children", { kind: "component", component: "card" }).ok).toBe(true);
    expect(slotAccepts(studio, doc(nodes), grid.id, "children", { kind: "text", textStyle: "body" }).ok).toBe(true);
    expect(slotAccepts(studio, doc(nodes), layout.id, "children", { kind: "component", component: "button" })).toEqual({ ok: false, reason: "Marketing layout · Content does not accept Button." });
    const card = createComponentNode("card", {}, { actions: [createComponentNode("button"), createComponentNode("button")] });
    expect(slotAccepts(studio, doc([card]), card.id, "actions", { kind: "component", component: "button" })).toMatchObject({ ok: false });
  });

  it("lets a use's slot take what the exposed region accepts", () => {
    const feature = createPatternNode(starterId("feature-card"));
    const nodes = [feature];
    expect(slotAccepts(studio, doc(nodes), feature.id, "actions", { kind: "component", component: "button" }).ok).toBe(true);
    expect(slotAccepts(studio, doc(nodes), feature.id, "actions", { kind: "component", component: "card" })).toEqual({ ok: false, reason: "Feature card · Actions does not accept Card." });
    expect(slotAccepts(studio, doc(nodes), feature.id, "missing", { kind: "component", component: "button" })).toMatchObject({ ok: false });
    expect(insertionTarget(studio, doc(nodes), feature.id, { kind: "component", component: "button" })).toEqual({ parentId: feature.id, slot: "actions", index: 0 });
  });
});

describe("workspace operations", () => {
  it("refuses drops the registry does not allow and selects inserted nodes", () => {
    const workspace = createStarterWorkspace("studio");
    const ref = page(workspace);
    const layout = workspace.pages[0]!.nodes[0]!;
    const refused = applyDrop(workspace, ref, studio, { kind: "component", component: "button" }, { parentId: layout.id, slot: "children", index: 0 });
    expect(refused.refused).toContain("does not accept Button");
    expect(refused.workspace).toBe(workspace);
    const added = applyDrop(workspace, ref, studio, { kind: "component", component: "marketing-section" }, { parentId: layout.id, slot: "children", index: 1 });
    expect(findNode(added.workspace.pages[0]!.nodes, added.selection!.nodeId)!.location).toMatchObject({ parentId: layout.id, slot: "children", index: 1 });
  });

  it("pastes a copied layer beside the original, as a new layer with its own ids", () => {
    const workspace = createStarterWorkspace("studio");
    const ref = page(workspace);
    const hero = useOf(workspace.pages[0]!.nodes, starterId("hero"))!;
    const titled = setInstanceProp(workspace, ref, { nodeId: hero.id }, "title", "Copied headline");
    const copied = copiedNode(titled, ref, { nodeId: hero.id })!;
    const pasted = pasteNode(titled, ref, studio, copied, { nodeId: hero.id }, hero.id);
    const original = findNode(titled.pages[0]!.nodes, hero.id)!.location;
    const copy = findNode(pasted.workspace.pages[0]!.nodes, pasted.selection!.nodeId)!;
    expect(copy.location).toEqual({ ...original, index: original.index + 1 });
    expect(copy.node).toMatchObject({ type: "pattern", patternId: starterId("hero"), props: { title: "Copied headline" } });
    expect(copy.node.id).not.toBe(hero.id);
    // Pasting again makes another layer, not the same one twice.
    const again = pasteNode(pasted.workspace, ref, studio, copied, { nodeId: hero.id }, hero.id);
    expect(again.selection!.nodeId).not.toBe(pasted.selection!.nodeId);
  });

  it("copies an element of a section use with that page's values, and pastes it where the page accepts it", () => {
    const workspace = createStarterWorkspace("studio");
    const ref = page(workspace);
    const header = useOf(workspace.pages[0]!.nodes, starterId("site-header"))!;
    const brand = workspace.patterns.find((entry) => entry.id === starterId("site-header"))!.nodes[0]!;
    const renamed = setText(workspace, ref, { nodeId: header.id, innerId: brand.id }, "Contoso");
    const copied = copiedNode(renamed, ref, { nodeId: header.id, innerId: brand.id });
    expect(copied).toMatchObject({ type: "text", text: "Contoso", label: "Brand" });
    const pasted = pasteNode(renamed, ref, studio, copied!, { nodeId: header.id, innerId: brand.id });
    const placed = findNode(pasted.workspace.pages[0]!.nodes, pasted.selection!.nodeId)!;
    const headerAt = findNode(renamed.pages[0]!.nodes, header.id)!.location;
    expect(placed.location).toEqual({ ...headerAt, index: headerAt.index + 1 });
    expect(placed.node).toMatchObject({ type: "text", text: "Contoso" });
    expect(pasted.workspace.patterns).toBe(renamed.patterns);
  });

  it("refuses to paste a use, or a layer holding one, into that item's own master", () => {
    const workspace = createStarterWorkspace("studio");
    const heroId = starterId("hero");
    const master = { kind: "pattern" as const, id: heroId };
    const use = createPatternNode(heroId);
    expect(pasteNode(workspace, master, studio, use, null)).toMatchObject({ workspace, refused: "A pattern cannot contain itself." });
    const wrapped = createComponentNode("grid", {}, { children: [use] });
    expect(pasteNode(workspace, master, studio, wrapped, null).refused).toBe("A pattern cannot contain itself.");
    expect(pasteNode(workspace, master, studio, createTextNode("Fine here"), null).refused).toBeUndefined();
  });

  it("stores section edits as overrides on the use and keeps the master untouched", () => {
    const workspace = createStarterWorkspace("studio");
    const hero = workspace.patterns.find((entry) => entry.id === starterId("hero"))!;
    const use = useOf(workspace.pages[0]!.nodes, hero.id)!;
    const section = hero.nodes[0]!;
    const next = setProperty(workspace, page(workspace), { nodeId: use.id, innerId: section.id }, "sectionTone", "subtle");
    expect(findNode(next.pages[0]!.nodes, use.id)!.node).toMatchObject({ overrides: { [section.id]: { props: { sectionTone: "subtle" } } } });
    expect(next.patterns.find((entry) => entry.id === hero.id)).toBe(hero);
  });

  it("sets exposed properties and variants on uses, including uses nested in a section", () => {
    const workspace = createStarterWorkspace("studio");
    const ref = page(workspace);
    const hero = useOf(workspace.pages[0]!.nodes, starterId("hero"))!;
    const titled = setInstanceProp(workspace, ref, { nodeId: hero.id }, "title", "A new headline");
    expect(findNode(titled.pages[0]!.nodes, hero.id)!.node).toMatchObject({ props: { title: "A new headline" } });
    const cleared = setInstanceProp(titled, ref, { nodeId: hero.id }, "title", undefined);
    expect(findNode(cleared.pages[0]!.nodes, hero.id)!.node).not.toHaveProperty("props");
    // The action group inside the hero master, changed for this page only.
    const heroItem = workspace.patterns.find((entry) => entry.id === starterId("hero"))!;
    const nested = useOf(heroItem.nodes, starterId("action-group"))!;
    const single = setInstanceVariant(workspace, ref, { nodeId: hero.id, innerId: nested.id }, "single");
    expect(findNode(single.pages[0]!.nodes, hero.id)!.node).toMatchObject({ overrides: { [nested.id]: { variant: "single" } } });
  });

  it("routes text edits inside a component use to the exposed property, and refuses private text", () => {
    const base = createStarterWorkspace("studio");
    const feature = createPatternNode(starterId("feature-card"));
    const label = createTextNode("Private");
    const workspace = { ...base, pages: [{ ...base.pages[0]!, nodes: [feature] }], patterns: [...base.patterns] };
    const item = workspace.patterns.find((entry) => entry.id === starterId("feature-card"))!;
    const card = item.nodes[0]!;
    const edited = setSlotText(workspace, page(workspace), { nodeId: feature.id, innerId: card.id }, "title", "Edited through the API");
    expect(edited.pages[0]!.nodes[0]).toMatchObject({ props: { title: "Edited through the API" } });
    expect(setText(workspace, page(workspace), { nodeId: feature.id, innerId: label.id }, "x")).toBe(workspace);
  });

  it("drops what uses set when a property is removed, and detaches without losing content", () => {
    const workspace = createStarterWorkspace("studio");
    const ref = page(workspace);
    const hero = useOf(workspace.pages[1]!.nodes, starterId("hero"))!;
    expect(hero.props).toHaveProperty("title");
    const removed = updateItem(workspace, starterId("hero"), (item) => removeExposedProperty(item, "title"));
    expect(findNode(removed.pages[1]!.nodes, hero.id)!.node).not.toMatchObject({ props: { title: expect.anything() } });
    const deleted = deletePattern(workspace, starterId("plan-card"));
    expect(deleted.patterns.some((entry) => entry.id === starterId("plan-card"))).toBe(false);
    let cards = 0;
    walkNodes(deleted.patterns.find((entry) => entry.id === starterId("pricing"))!.nodes, (node) => node.type === "component" && node.component === "card" && (cards += 1));
    expect(cards).toBe(3);
    const detached = detach(workspace, ref, useOf(workspace.pages[0]!.nodes, starterId("faq"))!.id);
    expect(findNode(detached.workspace.pages[0]!.nodes, detached.selection!.nodeId)!.node).toMatchObject({ type: "component", component: "marketing-section" });
  });

  it("saves a selection as a component or section and composes pages from sections", () => {
    const base = createStarterWorkspace("studio");
    const card = createComponentNode("card", {}, {}, { slotText: { title: "Saved" } });
    const workspace = { ...base, pages: [{ ...base.pages[0]!, nodes: [...base.pages[0]!.nodes, card] }] };
    const saved = saveAsPattern(workspace, page(workspace), card.id, "Promo card", "component");
    expect(saved.workspace.patterns.at(-1)).toMatchObject({ name: "Promo card", kind: "component", category: "Cards" });
    expect(patternUsage(saved.workspace, saved.patternId!).instances).toBe(1);
    const composed = addSectionPage(base, "Launch", [starterId("site-footer"), starterId("hero"), starterId("cta"), starterId("site-header")]);
    const layout = composed.workspace.pages.at(-1)!;
    expect(layout.slug).toBe("/launch");
    expect(layout.nodes[0]).toMatchObject({
      component: "marketing-layout",
      slots: {
        header: [{ patternId: starterId("site-header") }],
        children: [{ patternId: starterId("hero") }, { patternId: starterId("cta") }],
        footer: [{ patternId: starterId("site-footer") }],
      },
    });
  });
});

describe("inheritance and validation", () => {
  it("reports where each value comes from, with Auto or Inherit provenance", () => {
    const configuration = emptySystemConfiguration("studio", "Studio");
    const plain = resolveInheritance({ ctx: studio, themeId: "corporate", configuration, componentId: "button", own: { label: "Buy" } });
    expect(plain.entries["label"]).toMatchObject({ value: "Buy", source: "instance", authored: true, origin: "Set here", inherited: { value: "Continue", source: "default" } });
    expect(provenanceTag(plain.entries["label"]!.inherited.source)).toBe("Auto");
    const recipe = resolveInheritance({ ctx: studio, themeId: "corporate", configuration, componentId: "button", recipe: "button.primary-cta", own: {} });
    expect(recipe.entries["size"]).toMatchObject({ value: "lg", source: "recipe", origin: "From recipe Primary call to action" });
    const use = resolveInheritance({ ctx: studio, themeId: "corporate", configuration, componentId: "button", pattern: { name: "Hero", props: { label: "Master" } }, own: { size: "sm" } });
    expect(use.entries["label"]).toMatchObject({ value: "Master", source: "pattern", origin: "From Hero", authored: false });
    expect(provenanceTag(use.entries["label"]!.source)).toBe("Inherit");
    expect(use.entries["size"]).toMatchObject({ value: "sm", source: "instance", origin: "Set on this use" });
    for (const entry of Object.values(plain.entries)) expect(`${entry.origin} ${entry.inherited.origin}`).not.toMatch(/inherit|design value|Default ·/i);
  });

  it("maps structural, rule, text and link problems back to the node", () => {
    const configuration = emptySystemConfiguration("studio", "Studio");
    const button = createComponentNode("button");
    const layout = createComponentNode("marketing-layout", {}, { children: [button] });
    const card = createComponentNode("card", { media: false }, {}, { slotText: { title: "" } });
    const unsafe = createComponentNode("feature-card", { interactive: true, featureHref: "javascript:alert(1)" });
    const link = createComponentNode("link", { label: "Bad" }, {}, { href: "javascript:alert(1)" });
    const issues = validateDocument({ ctx: studio, themeId: "corporate", configuration, nodes: [layout, card, unsafe, link, createTextNode("Loose text")], patterns: [] });
    expect(issues).toContainEqual(expect.objectContaining({ code: "slot-not-accepted", nodeId: button.id }));
    expect(issues).toContainEqual(expect.objectContaining({ code: "required-text", nodeId: card.id }));
    expect(issues).toContainEqual(expect.objectContaining({ code: "unsafe-url", nodeId: unsafe.id }));
    expect(issues).toContainEqual(expect.objectContaining({ code: "unsafe-url", nodeId: link.id }));
  });

  it("validates content placed in a use's slot against the exposed region", () => {
    const configuration = emptySystemConfiguration("studio", "Studio");
    const { patterns } = createStarterWorkspace("studio");
    const crowded = createPatternNode(starterId("feature-card"), { slots: { actions: [createComponentNode("button"), createComponentNode("button"), createComponentNode("button")] } });
    const issues = validateDocument({ ctx: studio, themeId: "corporate", configuration, nodes: [crowded], patterns });
    expect(issues).toContainEqual(expect.objectContaining({ code: "slot-max", nodeId: crowded.id }));
  });

  it("offers recipes only where their values are approved", () => {
    expect(recipeOptions(studio, "card").every((option) => option.fits)).toBe(true);
  });
});

describe("persistence and export", () => {
  it("sanitizes stored workspaces, including first-build editor workspaces", () => {
    const parsed = parseWorkspace({
      format: "uxms.editor",
      formatVersion: 1,
      revision: 3,
      pages: [{ id: "page-1", name: "Home", slug: "/", nodes: [
        { id: "a", type: "component", component: "button", props: { label: "Ok", bad: { nested: true }, "__proto__": "x" }, slots: { children: [{ id: "a", type: "text", text: "dup", textStyle: "nope", align: "middle", tone: "loud" }] } },
        { id: "b", type: "script", text: "<script>" },
        { id: "c", type: "pattern", patternId: "../etc", overrides: {} },
      ] }],
      patterns: [{ id: "pattern-1", name: "P", nodes: [], description: 1 }],
      tokenDraft: { tokens: { x: 1 } },
    }, "studio")!;
    expect(parsed.format).toBe("uxms.builder");
    expect(parsed).not.toHaveProperty("tokenDraft");
    const nodes = parsed.pages[0]!.nodes;
    expect(nodes).toHaveLength(1);
    expect(Object.keys((nodes[0] as Extract<EditorNode, { type: "component" }>).props)).toEqual(["label"]);
    const child = (nodes[0] as Extract<EditorNode, { type: "component" }>).slots["children"]![0]!;
    expect(child).toMatchObject({ type: "text", textStyle: "body", align: "start", tone: "primary" });
    expect(child.id).not.toBe("a");
    expect(parsed.patterns[0]).toMatchObject({ id: "pattern-1", description: "", kind: "section", api: { props: [], slots: [], variants: [] } });
    expect(parseWorkspace({ format: "other" }, "studio")).toBeUndefined();
  });

  it("keeps the newest copy and talks to the config server's Builder endpoints", async () => {
    const a = { ...createStarterWorkspace("studio"), revision: 2 };
    const b = { ...a, revision: 5 };
    expect(newerWorkspace(a, b)).toBe(b);
    expect(newerWorkspace(undefined, a)).toBe(a);
    const calls: Array<{ url: string; init?: RequestInit }> = [];
    const client = new ConfigServerClient("http://127.0.0.1:6010/", async (url, init) => {
      calls.push({ url, ...(init ? { init } : {}) });
      if (url.endsWith("/live")) return new Response(JSON.stringify({ error: "none" }), { status: 404 });
      if (url.endsWith("/versions")) return new Response(JSON.stringify({ versions: [{ version: 1, publishedAt: "2026-11-24T10:00:00.000Z", note: "First", items: 3, pages: 0 }] }), { status: 200 });
      return new Response(JSON.stringify({ ok: true, version: 4 }), { status: 200 });
    });
    expect(await client.getLive("studio")).toBeUndefined();
    await client.putWorkspace(b);
    expect(calls.at(-1)).toMatchObject({ url: "http://127.0.0.1:6010/api/studio/builder/workspace", init: { method: "PUT" } });
    expect(JSON.parse(String(calls.at(-1)!.init!.body))).toMatchObject({ format: "uxms.builder", revision: 5 });
    expect(await client.publish("studio", "library", { format: "uxms.builder.library", formatVersion: 1, systemId: "studio", version: 0, publishedAt: "", note: "", items: [] })).toBe(4);
    expect(calls.at(-1)).toMatchObject({ url: "http://127.0.0.1:6010/api/studio/builder/library", init: { method: "POST" } });
    expect(await client.versions("studio", "library")).toEqual([{ version: 1, publishedAt: "2026-11-24T10:00:00.000Z", note: "First", items: 3, pages: 0 }]);
    expect(await client.restore("studio", "site", 1)).toBe(4);
    expect(calls.at(-1)).toMatchObject({ url: "http://127.0.0.1:6010/api/studio/builder/site/restore", init: { method: "POST", body: JSON.stringify({ version: 1 }) } });
    await expect(client.getWorkspace("../etc")).rejects.toThrow("Invalid system id");
  });

  it("exports Builder components as React components with typed properties, and sections inline", async () => {
    const workspace = createStarterWorkspace("studio");
    for (const entry of workspace.pages) {
      const code = pageToJsx({ ctx: studio, name: entry.name, nodes: entry.nodes, patterns: workspace.patterns, themeId: "corporate", systemLabel: "Studio" });
      // The export is valid TSX.
      await expect(transform(code, { loader: "tsx" })).resolves.toBeDefined();
    }
    const code = pageToJsx({ ctx: studio, name: "Pricing", nodes: workspace.pages[1]!.nodes, patterns: workspace.patterns, themeId: "corporate", systemLabel: "Studio" });
    expect(code).toContain("export function PricingPage()");
    expect(code).toContain("{/* Section: Pricing */}");
    expect(code).toContain("export interface PlanCardComponentProps {");
    expect(code).toContain('actionStyle?: "primary" | "secondary" | "tertiary";');
    expect(code).toMatch(/export function PlanCardComponent\(\{ plan = "Starter", price = "\$0 per month",/);
    expect(code).toMatch(/<PlanCardComponent\s+plan="Team"[\s\S]*?actionStyle="primary"/);
    expect(code).toContain("{showSecondary ? (");
    expect(code).toContain('import type { ReactNode } from "react";');
    expect(code).not.toContain("tone.accent");
    const tricky = pageToJsx({ ctx: studio, name: "x", nodes: [createComponentNode("button", { label: 'Say "hi" {now}' }), createTextNode("<b>&</b>")], patterns: [], themeId: "corporate", systemLabel: "Studio" });
    expect(tricky).toContain('label={"Say \\"hi\\" {now}"}');
    expect(tricky).toContain('{"<b>&</b>"}');
  });
});
