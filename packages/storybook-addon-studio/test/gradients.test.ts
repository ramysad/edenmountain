import { describe, expect, it } from "vitest";
import {
  createDefaultStudioContext,
  MemoryStorage,
  compileTheme,
} from "@uxms/configuration-compiler";
import { resolvedCssValue } from "@uxms/token-resolver";
import {
  gradientChoiceId,
  gradientSnapshotSignature,
  type GradientSnapshot,
  type StudioGradient,
} from "@uxms/validation-engine";
import { StudioStateStore } from "../src/store.js";
import { actorFor } from "../src/admin.js";

const ctx = createDefaultStudioContext();
const story = "studio-1-foundations--color";
const definition: StudioGradient = {
  id: "g-test",
  name: "Gradient 1",
  kind: "linear",
  direction: "right",
  start: { source: "basic-black", opacity: 100, position: 0 },
  end: { source: "basic-white", opacity: 100, position: 100 },
};
const snapshot = (gradient = definition): GradientSnapshot => ({
  definitions: [gradient],
  sources: [
    {
      id: "basic-black",
      label: "Black",
      group: "Basic colors",
      seed: "#000000",
      value: "#000000",
    },
    {
      id: "basic-white",
      label: "White",
      group: "Basic colors",
      seed: "#ffffff",
      value: "#ffffff",
    },
  ],
});
const author = actorFor("designer");
const admin = actorFor("admin");
const edit = (store: StudioStateStore, gradient = definition) =>
  store.setStoryArgs(story, { color_gradients: JSON.stringify([gradient]) });

describe("saved and published gradients", () => {
  it("registers a new gradient when anyone saves it, keeps Publish for administrators and reloads reusable choices", () => {
    const storage = new MemoryStorage();
    const store = new StudioStateStore(ctx, storage);
    edit(store);
    expect(store.saveGradients(story, snapshot(), admin, true)).toBe(false);
    expect(store.saveGradients(story, snapshot(), author, true)).toBe(false);
    expect(store.saveGradients(story, snapshot(), author), store.state.message).toBe(true);
    // A designer's save makes the new gradient a component choice at once.
    expect(store.ctx.choices.has(gradientChoiceId(definition.id))).toBe(true);
    const restored = new StudioStateStore(ctx, storage);
    expect(restored.state.draft.registry?.gradientSnapshot).toEqual(snapshot());
    expect(gradientSnapshotSignature(restored.state.draft.registry?.gradientSnapshot)).toBe(gradientSnapshotSignature(snapshot()));
    const compiled = compileTheme(
      { themeId: "corporate", mode: "light", density: "comfortable" },
      restored.state.draft,
      restored.ctx,
    );
    expect(compiled.issues).toEqual([]);
    expect(resolvedCssValue(compiled, "gradient.studio.g-test")).toContain(
      "linear-gradient(90deg",
    );
  });

  it("registers new gradients when an administrator saves them, so components can offer them at once", () => {
    const store = new StudioStateStore(ctx, new MemoryStorage());
    edit(store);
    expect(store.saveGradients(story, snapshot(), admin), store.state.message).toBe(true);
    expect(store.ctx.choices.has(gradientChoiceId(definition.id))).toBe(true);
  });

  it("keeps the published snapshot on non-admin save, and applies administrator updates without changing identity", () => {
    const store = new StudioStateStore(ctx, new MemoryStorage());
    edit(store);
    store.saveGradients(story, snapshot(), admin);
    store.saveGradients(story, snapshot(), admin, true);
    const renamed = { ...definition, name: "Renamed", kind: "radial" as const };
    edit(store, renamed);
    expect(store.saveGradients(story, snapshot(renamed), author)).toBe(true);
    expect(store.ctx.choices.get(gradientChoiceId(definition.id))?.label).toBe(
      "Gradient 1",
    );
    // In the same designer save, a new gradient still becomes a choice; the existing one stays as published.
    const added = { ...definition, id: "g-added", name: "Added" };
    const both = { ...snapshot(renamed), definitions: [renamed, added] };
    store.setStoryArgs(story, { ...store.state.draft.stories?.[story], color_gradients: JSON.stringify(both.definitions) });
    expect(store.saveGradients(story, both, author), store.state.message).toBe(true);
    expect(store.ctx.choices.get(gradientChoiceId(added.id))?.label).toBe("Added");
    expect(store.ctx.choices.get(gradientChoiceId(definition.id))?.label).toBe("Gradient 1");
    edit(store, renamed);
    expect(store.saveGradients(story, snapshot(renamed), admin), store.state.message).toBe(true);
    expect(store.ctx.choices.get(gradientChoiceId(definition.id))?.label).toBe(
      "Renamed",
    );
    expect(
      store.state.draft.registry?.gradientSnapshot?.definitions[0]?.kind,
    ).toBe("radial");
  });

  it("protects published choices used by Card props, stories, token slots and compositions", () => {
    const store = new StudioStateStore(ctx, new MemoryStorage());
    edit(store);
    store.saveGradients(story, snapshot(), admin);
    store.saveGradients(story, snapshot(), admin, true);
    store.setComponentProperty(
      "card",
      "gradientFill",
      gradientChoiceId(definition.id),
    );
    store.setToken("brand-gradient", gradientChoiceId(definition.id));
    store.setStoryArgs("studio-2-primitives-card--playground", { gradientOverlay: gradientChoiceId(definition.id) });
    store.setComposition({ kind: "component", component: "card", props: { gradientFill: gradientChoiceId(definition.id) } });
    expect(store.gradientDeletionError([definition.id])).toContain(
      "properties.components.card.gradientFill",
    );
    expect(store.gradientDeletionError([definition.id])).toContain("tokens.brand-gradient");
    expect(store.gradientDeletionError([definition.id])).toContain("stories.studio-2-primitives-card--playground.gradientOverlay");
    expect(store.gradientDeletionError([definition.id])).toContain("composition.props.gradientFill");
    store.setStoryArgs(story, { color_gradients: "[]" });
    expect(
      store.saveGradients(story, { definitions: [], sources: [] }, admin),
    ).toBe(false);
    expect(store.ctx.choices.has(gradientChoiceId(definition.id))).toBe(true);
    store.setComponentProperty("card", "gradientFill", undefined);
    store.setToken("brand-gradient", undefined);
    store.setStoryArgs("studio-2-primitives-card--playground", {});
    store.setComposition(undefined);
    expect(
      store.saveGradients(story, { definitions: [], sources: [] }, admin),
      store.state.message,
    ).toBe(true);
    expect(store.ctx.choices.has(gradientChoiceId(definition.id))).toBe(false);
  });

  it("rejects non-administrator imports that change published tokens without changing the snapshot", () => {
    const store = new StudioStateStore(ctx, new MemoryStorage());
    edit(store); store.saveGradients(story, snapshot(), admin); store.saveGradients(story, snapshot(), admin, true);
    const config = JSON.parse(store.exportJson());
    config.registry.tokens.gradient.studio["g-test"].$extensions["studio.gradient"].kind = "radial";
    expect(store.importJson(JSON.stringify(config), author).map(issue => issue.code)).toContain("gradient-permission");
    expect(store.ctx.choices.has(gradientChoiceId(definition.id))).toBe(true);
    expect(store.state.draft.registry?.gradientSnapshot?.definitions[0]?.kind).toBe("linear");
  });

  it("retains the prior published registry on storage failure and rejects dangling imported definitions", () => {
    const memory = new MemoryStorage();
    let fail = false;
    const store = new StudioStateStore(ctx, {
      getItem: (key) => memory.getItem(key),
      removeItem: (key) => memory.removeItem(key),
      setItem: (key, value) => {
        if (fail) throw new Error("Quota exceeded");
        memory.setItem(key, value);
      },
    });
    edit(store);
    store.saveGradients(story, snapshot(), admin);
    store.saveGradients(story, snapshot(), admin, true);
    const registry = store.state.saved?.registry;
    const next = { ...definition, name: "Changed" };
    edit(store, next);
    fail = true;
    expect(store.saveGradients(story, snapshot(next), admin)).toBe(false);
    expect(store.state.saved?.registry).toBe(registry);
    expect(store.state.draft.registry).toBe(registry);
    expect(store.state.message).toMatch(/Quota exceeded/);
    const config = JSON.parse(store.exportJson());
    config.stories[story].color_gradients = JSON.stringify([
      { ...definition, start: { ...definition.start, source: "missing" } },
    ]);
    expect(
      store
        .importJson(JSON.stringify(config), admin)
        .some((issue) => issue.code === "invalid-gradients"),
    ).toBe(true);
  });
});
