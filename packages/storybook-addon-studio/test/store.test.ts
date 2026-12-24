import { describe, expect, it } from "vitest";
import { DEFAULT_DESIGN_SYSTEM_PROFILE, MemoryStorage, createDefaultStudioContext, createStudioContext } from "@uxms/configuration-compiler";
import { hasIconAlias } from "@uxms/icon-engine";
import { StudioStateStore, argTypesFromSchema } from "@uxms/storybook-addon-studio";

const ctx = createDefaultStudioContext({ has: hasIconAlias });

describe("studio state store", () => {
  it("swaps in a new context of the same profile without losing the draft", () => {
    const store = new StudioStateStore(ctx, new MemoryStorage());
    store.setToken("accent-palette", "palette.teal");
    const next = createDefaultStudioContext({ has: hasIconAlias });
    let notified = 0;
    store.subscribe(() => notified++);
    store.replaceContext(next);
    expect(store.baseCtx).toBe(next);
    expect(store.state.draft.tokens).toEqual({ "accent-palette": "palette.teal" });
    expect(notified).toBe(1);
    store.replaceContext(next);
    expect(notified).toBe(1);
    expect(() => store.replaceContext({ ...next, profile: { ...next.profile, id: "other" } })).toThrow(/expects profile/);
  });

  it("persists shared preview typography through save, reload, import and discard", () => {
    const storage = new MemoryStorage();
    const store = new StudioStateStore(ctx, storage);
    const settings = { fontExpressive: "Playfair Display", fontInformative: "Lato", typeScale: 1.5, baselineFont: 20,
      weights: { "display-2xl": 300, h1: 600, "body-strong": 700, "small-strong": 600, "tiny-strong": 800 } };
    store.setPreviewTypography(settings);
    expect(store.state.dirty).toBe(true);
    expect(store.save()).toBe(true);
    const reloaded = new StudioStateStore(ctx, storage);
    expect(reloaded.state.draft.previewTypography).toEqual(settings);
    expect(reloaded.state.dirty).toBe(false);
    const imported = new StudioStateStore(ctx, new MemoryStorage());
    expect(imported.importJson(reloaded.exportJson())).toEqual([]);
    expect(imported.state.draft.previewTypography).toEqual(settings);
    reloaded.setPreviewTypography({ ...settings, baselineFont: 24 });
    expect(reloaded.state.dirty).toBe(true);
    reloaded.discard();
    expect(reloaded.state.draft.previewTypography).toEqual(settings);
    reloaded.resetAll();
    expect(reloaded.state.draft.previewTypography).toBeUndefined();
  });

  it("versions story controls and content across reload, export/import, discard, reset and history", () => {
    const storage = new MemoryStorage();
    const store = new StudioStateStore(ctx, storage);
    const story = "studio-card--playground";
    const content = { title: "Saved title", description: "Saved body", items: ["One", "Two"], enabled: false };
    store.setStoryArgs(story, content);
    store.setStoryArgs("studio-title--playground", { title: "Independent title" });
    expect(store.state.dirty).toBe(true);
    expect(store.save()).toBe(true);
    const restored = new StudioStateStore(ctx, storage);
    expect(restored.state.draft.stories?.[story]).toEqual(content);
    expect(restored.state.dirty).toBe(false);
    const imported = new StudioStateStore(ctx, new MemoryStorage());
    expect(imported.importJson(restored.exportJson())).toEqual([]);
    expect(imported.state.draft.stories).toEqual(restored.state.draft.stories);
    restored.setStoryArgs(story, { title: "Second revision" });
    expect(restored.save()).toBe(true);
    restored.restoreRevision(1);
    expect(restored.state.draft.stories?.[story]).toEqual(content);
    restored.discard();
    expect(restored.state.draft.stories?.[story]).toEqual({ title: "Second revision" });
    restored.resetAll();
    expect(restored.state.draft.stories).toBeUndefined();
    expect(restored.save()).toBe(true);
    expect(new StudioStateStore(ctx, storage).state.draft.stories).toBeUndefined();
  });

  it("saves, reloads, exports, imports and discards story-scoped documentation", () => {
    const storage = new MemoryStorage();
    const store = new StudioStateStore(ctx, storage);
    const storyId = "studio-2-primitives-button--playground";
    const first = { summary: "Primary action", usage: "Use for the main action." };
    store.setStoryDocumentation(storyId, first);
    expect(store.state.draft.storyDocumentation?.[storyId]).toEqual(first);
    expect(store.state.draft.stories?.[storyId]).toBeUndefined();
    expect(store.state.dirty).toBe(true);
    expect(store.save()).toBe(true);

    const restored = new StudioStateStore(ctx, storage);
    expect(restored.state.draft.storyDocumentation?.[storyId]).toEqual(first);
    const imported = new StudioStateStore(ctx, new MemoryStorage());
    expect(imported.importJson(restored.exportJson())).toEqual([]);
    expect(imported.state.draft.storyDocumentation?.[storyId]).toEqual(first);

    restored.setStoryDocumentation(storyId, { ...first, accessibility: "Keep the label specific." });
    expect(restored.state.dirty).toBe(true);
    restored.discard();
    expect(restored.state.draft.storyDocumentation?.[storyId]).toEqual(first);
  });

  it("rejects malformed or oversized imported story documentation", () => {
    const store = new StudioStateStore(ctx, new MemoryStorage());
    const config = JSON.parse(store.exportJson());
    config.storyDocumentation = { "invalid.id": { summary: "Description" } };
    expect(store.importJson(JSON.stringify(config)).map(issue => issue.code)).toContain("invalid-story-documentation");
    config.storyDocumentation = { "button--playground": { summary: 42 } };
    expect(store.importJson(JSON.stringify(config)).map(issue => issue.code)).toContain("invalid-story-documentation");
    config.storyDocumentation = { "button--playground": { notes: "x".repeat(20_001) } };
    expect(store.importJson(JSON.stringify(config)).map(issue => issue.code)).toContain("invalid-story-documentation");
  });

  it("rejects malformed imported story content and surfaces storage save failures", () => {
    const store = new StudioStateStore(ctx, new MemoryStorage());
    const doc = JSON.parse(store.exportJson());
    doc.stories = { "invalid.id": { title: "Text" } };
    expect(store.importJson(JSON.stringify(doc)).map((issue) => issue.code)).toContain("invalid-story-args");
    doc.stories = { "card--playground": ["Not an args map"] };
    expect(store.importJson(JSON.stringify(doc)).map((issue) => issue.code)).toContain("invalid-story-args");
    const failing = new StudioStateStore(ctx, { getItem: () => null, removeItem: () => {}, setItem: () => { throw new Error("Quota exceeded"); } });
    failing.setStoryArgs("card--playground", { title: "Keep unsaved" });
    expect(failing.save()).toBe(false);
    expect(failing.state.dirty).toBe(true);
    expect(failing.state.message).toContain("Quota exceeded");
  });

  it("broadcasts drafts, saves, and restores after a reload", () => {
    const storage = new MemoryStorage();
    const sent: unknown[] = [];
    const store = new StudioStateStore(ctx, storage, (c) => sent.push(c));
    expect(store.state.loadState).toBe("default");
    store.setToken("accent-palette", "palette.violet");
    store.setToken("overlay-opacity", 70);
    expect(store.state.dirty).toBe(true);
    expect(sent.length).toBeGreaterThan(0);
    expect(store.save()).toBe(true);
    expect(store.state.dirty).toBe(false);

    const reloaded = new StudioStateStore(ctx, storage);
    expect(reloaded.state.loadState).toBe("restored");
    expect(reloaded.state.draft.tokens).toEqual({ "accent-palette": "palette.violet", "overlay-opacity": 70 });
    expect(reloaded.state.draft.revision).toBe(1);
  });

  it("blocks saving invalid configurations and supports reset-to-inherit", () => {
    const store = new StudioStateStore(ctx, new MemoryStorage());
    store.setComponentProperty("button", "iconOnly", true);
    store.setComponentProperty("button", "iconStart", "none");
    expect(store.save()).toBe(false);
    store.setComponentProperty("button", "iconOnly", undefined);
    store.setComponentProperty("button", "iconStart", undefined);
    expect(store.state.draft.properties.components["button"] ?? {}).toEqual({});
    expect(store.save()).toBe(true);
  });

  it("validates imports", () => {
    const store = new StudioStateStore(ctx, new MemoryStorage());
    const issues = store.importJson(JSON.stringify({ schemaVersion: 1, id: "x", name: "x", tokens: { "accent-palette": "#ff00ff" } }));
    expect(issues.some((i) => i.severity === "error")).toBe(true);
    expect(store.state.draft.tokens["accent-palette"]).toBeUndefined();
  });

  it("authors, saves and resets responsive overrides", () => {
    const storage = new MemoryStorage();
    const store = new StudioStateStore(ctx, storage);
    store.setResponsiveComponentProperty("md", "button", "size", "lg");
    store.setResponsiveGlobalProperty("md", "shape", "shape.pill");
    expect(store.state.issues).toEqual([]);
    expect(store.save()).toBe(true);

    const restored = new StudioStateStore(ctx, storage);
    expect(restored.state.draft.properties.breakpoints?.md).toEqual({
      global: { shape: "shape.pill" },
      components: { button: { size: "lg" } },
    });
    restored.setResponsiveComponentProperty("md", "button", "size", undefined);
    expect(restored.state.draft.properties.breakpoints?.md?.components).toBeUndefined();
  });

  it("persists and validates slot compositions", () => {
    const storage = new MemoryStorage();
    const store = new StudioStateStore(ctx, storage);
    store.setComposition({
      kind: "component",
      component: "card",
      slots: { title: [{ kind: "text", text: "A saved composition" }] },
    });
    expect(store.state.dirty).toBe(true);
    expect(store.state.issues).toEqual([]);
    expect(store.save()).toBe(true);

    const restored = new StudioStateStore(ctx, storage);
    expect(restored.state.draft.composition).toEqual({
      kind: "component",
      component: "card",
      slots: { title: [{ kind: "text", text: "A saved composition" }] },
    });
    restored.setComposition({
      kind: "component",
      component: "button",
      slots: { unsupported: [{ kind: "text", text: "Invalid" }] },
    });
    expect(restored.state.issues.map((issue) => issue.code)).toContain("composition:unknown-slot");
    expect(restored.save()).toBe(false);
  });

  it("marks configuration naming changes as unsaved", () => {
    const store = new StudioStateStore(ctx, new MemoryStorage());
    store.rename("Quarterly system review");
    expect(store.state.dirty).toBe(true);
    expect(store.save()).toBe(true);
  });

  it("isolates saved configurations by design-system profile", () => {
    const storage = new MemoryStorage();
    const solid = createStudioContext({ profile: { ...DEFAULT_DESIGN_SYSTEM_PROFILE, id: "solid", name: "Solid" } });
    const custom = createStudioContext({ profile: { ...DEFAULT_DESIGN_SYSTEM_PROFILE, id: "custom", name: "Custom" } });

    const solidStore = new StudioStateStore(solid, storage);
    solidStore.setToken("accent-palette", "palette.violet");
    solidStore.setStoryArgs("shared-card--playground", { title: "Solid content" });
    expect(solidStore.save()).toBe(true);

    const customStore = new StudioStateStore(custom, storage);
    expect(customStore.state.loadState).toBe("default");
    expect(customStore.state.draft.stories).toBeUndefined();
    customStore.setToken("accent-palette", "palette.emerald");
    customStore.setStoryArgs("shared-card--playground", { title: "Custom content" });
    expect(customStore.save()).toBe(true);

    expect(new StudioStateStore(solid, storage).state.draft.tokens["accent-palette"]).toBe("palette.violet");
    expect(new StudioStateStore(custom, storage).state.draft.tokens["accent-palette"]).toBe("palette.emerald");
    expect(new StudioStateStore(solid, storage).state.draft.stories?.["shared-card--playground"]?.title).toBe("Solid content");
    expect(new StudioStateStore(custom, storage).state.draft.stories?.["shared-card--playground"]?.title).toBe("Custom content");
  });

  it("rejects saved and imported configurations from an incompatible profile version", () => {
    const storage = new MemoryStorage();
    const versionOne = createStudioContext({ profile: { ...DEFAULT_DESIGN_SYSTEM_PROFILE, id: "versioned", name: "Versioned", profileVersion: 1 } });
    const original = new StudioStateStore(versionOne, storage);
    original.setToken("accent-palette", "palette.violet");
    expect(original.save()).toBe(true);

    const versionTwo = createStudioContext({ profile: { ...versionOne.profile, profileVersion: 2 } });
    const upgraded = new StudioStateStore(versionTwo, storage);
    expect(upgraded.state.loadState).toBe("storage-error");
    expect(upgraded.state.draft.tokens).toEqual({});

    const imported = JSON.parse(original.exportJson());
    imported.profileVersion = 1;
    const issues = upgraded.importJson(JSON.stringify(imported));
    expect(issues.map((issue) => issue.code)).toContain("profile-version-mismatch");
  });
});

describe("schema-generated argTypes", () => {
  it("only exposes the component's own properties with approved options, never an inherit option", () => {
    const button = argTypesFromSchema("button", ctx);
    expect(Object.keys(button)).not.toContain("overlayOpacity");
    expect(button["tone"]!.options).not.toContain("inherit");
    expect(button["tone"]!.options!.every((o) => String(o).startsWith("tone."))).toBe(true);
    const card = argTypesFromSchema("card", ctx);
    expect(card["overlayOpacity"]!.control).toMatchObject({ type: "range", min: 0, max: 100, step: 10 });
    expect(card["overlayOpacity"]!.studioUnit).toBe("%");
    expect(card["overlayOpacity"]!.if).toEqual({ arg: "media", truthy: true });
  });

  it("shows the value the design gives, never \"inherit\" or \"design value\" labels", () => {
    for (const id of ["button", "input", "card", "switch", "alert", "tabs", "table"]) {
      for (const [name, argType] of Object.entries(argTypesFromSchema(id, ctx))) {
        // Gradient intent's Inherit is an explicit choice (follow the component's Intent); its default is the gradient's own intent.
        const choices = Object.entries(argType.control.labels ?? {}).filter(([option]) => !(name === "gradientIntent" && option === "component"));
        const labels = [...choices.map(([, label]) => label), argType.table.defaultValue.summary, argType.studioDefaultLabel ?? ""];
        for (const label of labels) expect(label, `${id}.${name}`).not.toMatch(/inherit|design value|^Default ·/i);
      }
    }
    const button = argTypesFromSchema("button", ctx);
    expect(button["appearance"]!.studioDefaultValue).toBe("solid");
    expect(button["tone"]!.studioDefaultValue).toBe("tone.accent");
    expect(button["tone"]!.studioSwatches!["tone.accent"]).toMatch(/^#[0-9a-f]{3,8}$/i);
  });
});
