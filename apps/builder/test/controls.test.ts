import { createComponentNode, createPatternNode, createTextNode, findNode, findPattern, walkNodes, type EditorNode, type PatternNode } from "@uxms/builder-runtime";
import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { compileTheme } from "@uxms/configuration-compiler";
import { readStudioGlobals } from "@uxms/storybook-addon-studio/inspector";
import { buildCatalog, catalogTrail, searchCatalog, type CatalogNode } from "../src/model/catalog.js";
import { componentFieldSet, exposeFieldSet, instanceFieldSet, resolveTarget, textFieldSet, type ControlsEnv } from "../src/model/controls.js";
import { componentDocs, docBlocks, docInline, patternDocs, textDocs } from "../src/model/docs.js";
import { defaultThemeId, systemContext } from "../src/model/profiles.js";
import { emptySystemConfiguration } from "../src/model/system-config.js";
import { parseStudioCatalog, storybookId } from "../src/model/studio-catalog.js";
import { createStarterWorkspace, starterId, type Workspace } from "../src/model/workspace.js";
import type { Selection } from "../src/protocol.js";

const studioDir = fileURLToPath(new URL("../../storybook-studio/", import.meta.url));
function storyFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = `${dir}/${entry.name}`;
    if (entry.isDirectory()) return entry.name === "native" ? [] : storyFiles(path);
    return entry.name.endsWith(".stories.tsx") ? [path] : [];
  });
}
/** The Studio sidebar exactly as the Vite plugin reads it. */
const studioCatalog = parseStudioCatalog({
  sort: readFileSync(`${studioDir}.storybook/main.ts`, "utf8"),
  manager: readFileSync(`${studioDir}.storybook/manager.js`, "utf8"),
  stories: storyFiles(`${studioDir}stories`).map((file) => ({ file, source: readFileSync(file, "utf8") })),
});

const ctx = systemContext("studio");
const configuration = emptySystemConfiguration("studio", "Studio");
const themeId = defaultThemeId(ctx);
const compiled = compileTheme({ themeId, mode: "light", density: "comfortable" }, configuration, ctx);

function env(workspace: Workspace, selection: Selection, doc: ControlsEnv["doc"] = { kind: "page", id: workspace.pages[0]!.id }): ControlsEnv {
  return { ctx, themeId, configuration, compiled, globals: readStudioGlobals({}), workspace, doc, selection };
}

/** A workspace whose first page holds `nodes`, on top of the starter library. */
function withPage(nodes: EditorNode[]): Workspace {
  const workspace = createStarterWorkspace("studio");
  return { ...workspace, pages: [{ ...workspace.pages[0]!, nodes }, ...workspace.pages.slice(1)] };
}

const labels = (nodes: readonly CatalogNode[]) => nodes.map((node) => node.label);
const child = (node: CatalogNode | undefined, label: string) => node?.children.find((entry) => entry.label === label);

describe("the Studio sidebar as Builder's Add panel", () => {
  it("reads the Studio levels, group order, descriptions and every component's story path", () => {
    expect(studioCatalog.levels.slice(0, 7)).toEqual(["Overview", "1 Foundations", "2 Primitives", "3 Composites", "4 Complex components", "5 Patterns", "6 Templates"]);
    expect(studioCatalog.groups["2 Primitives"]).toEqual(["Actions", "Form controls", "Form text", "Display", "Feedback", "Overlays and behaviour", "Lists and navigation", "Utility"]);
    expect(studioCatalog.descriptions["2 Primitives"]).toBe("Level 2 · Single-purpose building blocks");
    expect(studioCatalog.components["button"]).toEqual(["2 Primitives", "Actions", "Button"]);
    expect(studioCatalog.components["feature-card"]).toEqual(["3 Composites", "Display", "Card", "Feature card"]);
    expect(studioCatalog.components["stack"]?.[0]).toBe("Archive");
  });

  it("mirrors the Studio tree: levels, curated groups, nested cards and the library under 5 Patterns", () => {
    const workspace = createStarterWorkspace("studio");
    const [builder, studio] = buildCatalog(ctx, workspace.patterns, studioCatalog);
    expect(labels([builder!, studio!])).toEqual(["Builder", "Studio"]);
    expect(labels(builder!.children)).toEqual(["Text", "Layout"]);
    expect(labels(child(builder, "Layout")!.children)).toEqual(expect.arrayContaining(["Stack", "Inline", "Grid", "Container"]));
    expect(labels(studio!.children)).toEqual(["2 Primitives", "3 Composites", "4 Complex components", "5 Patterns", "6 Templates", "Archive"]);
    expect(labels(child(studio, "2 Primitives")!.children)).toEqual(["Actions", "Form controls", "Form text", "Display", "Feedback", "Overlays and behaviour", "Lists and navigation", "Utility"]);
    expect(labels(child(child(studio, "2 Primitives"), "Actions")!.children)).toEqual(["Button", "Link"]);
    const card = child(child(child(studio, "3 Composites"), "Display"), "Card");
    expect(card?.kind).toBe("folder");
    expect(labels(card!.children)).toEqual(["Card", "Feature card", "News card", "Pricing card", "Product card", "Stats card", "User card"]);
    expect(card!.children[0]!.item?.item).toEqual({ kind: "component", component: "card" });
    const sections = child(child(studio, "5 Patterns"), "Sections");
    expect(labels(sections!.children).slice(0, 3)).toEqual(["Site header", "Hero", "Trusted by"]);
    // Modal overlays are behaviors, not page content.
    expect(JSON.stringify(studio)).not.toContain('"component":"dialog"');
  });

  it("finds items by name, description or folder and keeps their folders", () => {
    const tree = buildCatalog(ctx, createStarterWorkspace("studio").patterns, studioCatalog);
    const found = searchCatalog(tree, "feature card");
    const items: string[] = [];
    const visit = (nodes: readonly CatalogNode[]) => nodes.forEach((node) => (node.kind === "item" ? items.push(node.label) : visit(node.children)));
    visit(found);
    expect(items).toEqual(expect.arrayContaining(["Feature card"]));
    expect(searchCatalog(tree, "zzz-nothing")).toEqual([]);
    expect(catalogTrail(studioCatalog, ctx.components.require("feature-card"))).toBe("3 Composites · Display · Card");
    expect(catalogTrail(studioCatalog, ctx.components.require("stack"))).toBe("Builder · Layout");
  });
});

describe("the inspector shows the Studio Controls", () => {
  it("gives a component the fields of its Studio Playground, without the design system's own values", () => {
    const button = createComponentNode("button", { label: "Continue" });
    const workspace = withPage([button]);
    const { fields } = componentFieldSet(env(workspace, { nodeId: button.id }), { node: button });
    expect(fields["variant"]?.type.name).toBe("Variant");
    expect(fields["variant"]?.type.table?.category).toBe("Button");
    expect(fields["intent"]?.type.control).toMatchObject({ labels: { default: "Brand" } });
    // Studio-only fields: preview states and the state colors (component tokens) stay in the Studio.
    expect(Object.keys(fields)).not.toContain("statePreview");
    expect(Object.keys(fields).some((key) => key.endsWith("Shade"))).toBe(false);
    // The Leading icon switch is the presence of the icon property.
    expect(fields["leadingIcon"]?.value).toBe(false);
    const on = fields["leadingIcon"]!.write(workspace, true);
    const iconStart = (findNode(on.pages[0]!.nodes, button.id)!.node as { props: Record<string, unknown> }).props["iconStart"];
    expect(iconStart).toBe("lucide:plus");
    // Choosing the value a layer inherits removes the edit rather than repeating it.
    const size = fields["size"]!;
    const sized = size.write(workspace, "lg");
    expect((findNode(sized.pages[0]!.nodes, button.id)!.node as { props: Record<string, unknown> }).props["size"]).toBe("lg");
    const back = componentFieldSet(env(sized, { nodeId: button.id }), { node: findNode(sized.pages[0]!.nodes, button.id)!.node }).fields["size"]!.write(sized, size.initial);
    expect((findNode(back.pages[0]!.nodes, button.id)!.node as { props: Record<string, unknown> }).props["size"]).toBeUndefined();
  });

  it("adds copy slots, links and recipes as Studio fields, in the Content and Recipe categories", () => {
    const card = createComponentNode("card", {}, {}, { slotText: { title: "Plans" } });
    const workspace = withPage([card]);
    const { fields } = componentFieldSet(env(workspace, { nodeId: card.id }), { node: card });
    expect(fields["slotText:title"]).toMatchObject({ value: "Plans", type: { table: { category: "Content" } } });
    expect(fields["builder:link"]?.type.options).toEqual(expect.arrayContaining(["none", "/", "/pricing", "custom"]));
    const linked = fields["builder:link"]!.write(workspace, "/pricing");
    expect((findNode(linked.pages[0]!.nodes, card.id)!.node as { href?: string }).href).toBe("/pricing");
    expect(fields["builder:linkAddress"]?.validate?.("javascript:alert(1)")).toMatch(/page path/);
    expect(fields["builder:recipe"]?.type.table?.category).toBe("Recipe");
  });

  it("presents text styles and a section use's copy through the same fields", () => {
    const text = createTextNode("Section heading", "h2");
    const workspace = withPage([text]);
    const { fields } = textFieldSet(env(workspace, { nodeId: text.id }), { node: text });
    expect(Object.keys(fields)).toEqual(["builder:text", "builder:textStyle", "builder:tone", "builder:align", "builder:tag"]);
    expect(fields["builder:align"]?.type.studioOptionIcons).toEqual({ start: "align-x-start", center: "align-x-center", end: "align-x-end" });
    // Choosing the style's own element removes the override.
    const tagged = fields["builder:tag"]!.write(workspace, "h3");
    expect((findNode(tagged.pages[0]!.nodes, text.id)!.node as { tag?: string }).tag).toBe("h3");
  });

  it("shows a component use's API and a section's inner component as Studio fields", () => {
    const workspace = createStarterWorkspace("studio");
    const doc = { kind: "page" as const, id: workspace.pages[0]!.id };
    let features: PatternNode | undefined;
    walkNodes(workspace.pages[0]!.nodes, (node) => {
      if (!features && node.type === "pattern" && node.patternId === starterId("features")) features = node;
    });
    const section = findPattern(workspace.patterns, starterId("features"))!;
    let cardUse: PatternNode | undefined;
    walkNodes(section.nodes, (node) => {
      if (!cardUse && node.type === "pattern" && node.patternId === starterId("feature-card")) cardUse = node;
    });
    const selection = { nodeId: features!.id, innerId: cardUse!.id };
    const target = resolveTarget(workspace, doc, selection)!;
    const api = instanceFieldSet(env(workspace, selection, doc), target.node as PatternNode, target);
    expect(Object.keys(api.fields)).toEqual(["api:title", "api:description", "slot:actions"]);
    expect(api.fields["api:title"]).toMatchObject({ value: "Linked to your tokens", type: { table: { category: "Content" } } });
    expect(api.fields["slot:actions"]?.type.studioReadOnly).toBe(true);
  });

  it("lets a page restyle text inside a section, over the master's values", () => {
    const workspace = createStarterWorkspace("studio");
    const doc = { kind: "page" as const, id: workspace.pages[0]!.id };
    let header: PatternNode | undefined;
    walkNodes(workspace.pages[0]!.nodes, (node) => {
      if (!header && node.type === "pattern" && node.patternId === starterId("site-header")) header = node;
    });
    const brand = findPattern(workspace.patterns, starterId("site-header"))!.nodes.find((node) => node.label === "Brand")!;
    const selection = { nodeId: header!.id, innerId: brand.id };
    const fields = () => {
      const target = resolveTarget(current, doc, selection)!;
      return textFieldSet(env(current, selection, doc), target).fields;
    };
    let current = workspace;
    expect(fields()["builder:tone"]).toMatchObject({ value: "primary", initial: "primary" });
    expect(fields()["builder:tone"]!.type.studioReadOnly).toBeUndefined();
    current = fields()["builder:tone"]!.write(current, "accent");
    current = fields()["builder:textStyle"]!.write(current, "h2");
    expect(fields()["builder:tone"]).toMatchObject({ value: "accent", initial: "primary" });
    expect(fields()["builder:textStyle"]).toMatchObject({ value: "h2", initial: "h4" });
    let use: PatternNode | undefined;
    walkNodes(current.pages[0]!.nodes, (node) => {
      if (node.id === header!.id) use = node as PatternNode;
    });
    expect(use!.overrides[brand.id]).toMatchObject({ tone: "accent", textStyle: "h2" });
    expect(findPattern(current.patterns, starterId("site-header"))!.nodes.find((node) => node.id === brand.id)).toMatchObject({ tone: "primary", textStyle: "h4" });
    // Choosing the master's value again, or reset, removes this page's change.
    current = fields()["builder:tone"]!.write(current, "primary");
    current = fields()["builder:textStyle"]!.write(current, undefined);
    walkNodes(current.pages[0]!.nodes, (node) => {
      if (node.id === header!.id) use = node as PatternNode;
    });
    expect(use!.overrides[brand.id]).toBeUndefined();
  });

  it("turns a master's values into its component properties from the Expose fields", () => {
    const workspace = createStarterWorkspace("studio");
    const item = findPattern(workspace.patterns, starterId("feature-card"))!;
    const card = item.nodes[0]!;
    const doc = { kind: "pattern" as const, id: item.id };
    const controls = env(workspace, { nodeId: card.id }, doc);
    const values = componentFieldSet(controls, { node: card });
    const expose = exposeFieldSet(controls, { node: card }, item, values, { confirmSlotRemoval: () => undefined });
    expect(expose.fields["expose:slotText:title"]?.value).toBe(true);
    expect(expose.fields["expose:slotText:eyebrow"]?.value).toBe(false);
    const exposed = expose.fields["expose:slotText:eyebrow"]!.write(workspace, true);
    expect(findPattern(exposed.patterns, item.id)!.api.props.map((prop) => prop.label)).toContain("Eyebrow");
    expect(expose.fields["expose:slot:actions"]?.value).toBe(true);
  });
});

describe("documentation as the Studio shows it", () => {
  it("links each component to its Studio story, pinned in the meta or derived from the title", () => {
    expect(studioCatalog.storyIds["media"]).toBe("studio-2-primitives-media");
    expect(studioCatalog.storyIds["button"]).toBe("studio-2-primitives-button");
    expect(studioCatalog.storyIds["feature-card"]).toBe("studio-3-composites-display-card-feature-card");
    expect(storybookId("Studio/3 Composites/Display/Card/Feature card")).toBe("studio-3-composites-display-card-feature-card");
  });

  it("gives Add items their place, status and the names of what they are built from", () => {
    const tree = buildCatalog(ctx, createStarterWorkspace("studio").patterns, studioCatalog);
    const product = child(child(child(child(tree[1], "3 Composites"), "Display"), "Card"), "Product card")!.item!;
    expect(product.meta).toBe("3 Composites · Display · Card · Beta");
    expect(product.composes).toEqual(expect.arrayContaining(["Badge", "Button", "Media"]));
    expect(child(child(tree[0], "Text"), "Heading 2")?.item?.meta).toBe("Builder · Text");
  });

  it("shows the Documentation panel text of the Playground, with text edited in Studio on top", () => {
    const docs = componentDocs(ctx, studioCatalog, configuration, "media")!;
    expect(docs.source).toBe("Studio/2 Primitives/Display/Media");
    expect(docs.sections.map((section) => section.label)).toEqual(["Summary", "Usage", "Accessibility", "Implementation notes"]);
    expect(docs.sections[0]!.text).toBe(ctx.components.get("media")!.description);
    expect(docs.sections[2]!.text).toContain("Name a video with player controls in Alternative text");
    expect(docs.sections[3]!.text).toContain("Story ID: studio-2-primitives-media--playground.");
    expect(docs.properties.find((property) => property.key === "videoSrc")).toMatchObject({ name: "Video" });
    expect(docs.docsUrl).toBe("http://127.0.0.1:6006/?path=/docs/studio-2-primitives-media--docs");
    expect(docs.editUrl).toBe("http://127.0.0.1:6006/?path=/story/studio-2-primitives-media--playground&addonPanel=uxms%2Fstudio%2Fdocumentation");
    const edited = componentDocs(ctx, studioCatalog, { ...configuration, storyDocumentation: { "studio-2-primitives-media--playground": { summary: "Our media rules." } } }, "media")!;
    expect(edited.sections[0]).toMatchObject({ text: "Our media rules.", edited: true });
    expect(edited.sections[1]!.edited).toBe(false);
  });

  it("documents Builder text styles and library items", () => {
    expect(textDocs("h2").sections.find((section) => section.key === "accessibility")?.text).toContain("Renders as an H2 heading");
    const workspace = createStarterWorkspace("studio");
    const hero = workspace.patterns.find((pattern) => pattern.name === "Hero")!;
    const docs = patternDocs(hero, { instances: 2, pages: 1 });
    expect(docs.source).toBe(`5 Patterns · Sections · ${hero.category}`);
    expect(docs.sections[1]!.text).toContain("Used 2 times on 1 page.");
    expect(docs.properties.map((property) => property.name)).toEqual(expect.arrayContaining(hero.api.props.map((prop) => prop.label)));
  });

  it("reads light Markdown into blocks and safe inline spans", () => {
    expect(docBlocks("Intro line\nsecond\n\nContent slots:\n- media: Image\n- title: Text\n\n## Notes\nDone")).toEqual([
      { kind: "paragraph", text: "Intro line second" },
      { kind: "paragraph", text: "Content slots:" },
      { kind: "list", items: ["media: Image", "title: Text"] },
      { kind: "heading", text: "Notes" },
      { kind: "paragraph", text: "Done" },
    ]);
    expect(docInline("Use `token.x` and **bold**, [docs](https://example.com) or [bad](javascript:alert(1))")).toEqual([
      { kind: "text", text: "Use " },
      { kind: "code", text: "token.x" },
      { kind: "text", text: " and " },
      { kind: "strong", text: "bold" },
      { kind: "text", text: ", " },
      { kind: "link", text: "docs", href: "https://example.com" },
      { kind: "text", text: " or [bad](javascript:alert(1))" },
    ]);
  });
});
