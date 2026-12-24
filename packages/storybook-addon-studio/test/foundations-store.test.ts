import { afterEach, describe, expect, it, vi } from "vitest";
import { MemoryStorage, createDefaultStudioContext } from "@uxms/configuration-compiler";
import { hasIconAlias } from "@uxms/icon-engine";
import { StudioStateStore } from "@uxms/storybook-addon-studio";
import { frameBatched } from "../src/frame-batch.js";

const ctx = createDefaultStudioContext({ has: hasIconAlias });
afterEach(() => vi.useRealTimers());

describe("palette seed and slot exclusion", () => {
  it("setting the accent seed clears the accent palette slot, and the slot clears the seed", () => {
    const store = new StudioStateStore(ctx, new MemoryStorage());
    store.setToken("accent-palette", "palette.violet");
    store.setFoundation("brand.accent.500", "#123456");
    expect(store.state.draft.tokens["accent-palette"]).toBeUndefined();
    expect(store.state.draft.foundations).toEqual({ brand: { accent: { "500": "#123456" } } });
    store.setToken("accent-palette", "palette.violet");
    expect(store.state.draft.foundations).toBeUndefined();
    expect(store.state.draft.tokens["accent-palette"]).toBe("palette.violet");
    // resetting a slot or a seed never touches the other
    store.setFoundation("brand.accent.500", undefined);
    expect(store.state.draft.tokens["accent-palette"]).toBe("palette.violet");
    store.setToken("accent-palette", undefined);
    store.setFoundation("brand.accent.500", "#123456");
    store.setToken("accent-palette", undefined);
    expect(store.state.draft.foundations).toEqual({ brand: { accent: { "500": "#123456" } } });
  });

  it("the neutral pair behaves the same, other seeds and slots are independent, live edits included", () => {
    vi.useFakeTimers();
    const store = new StudioStateStore(ctx, new MemoryStorage());
    store.setToken("neutral-palette", "neutral.stone");
    store.setToken("accent-palette", "palette.violet");
    store.setFoundation("color.green.500", "#00aa00");
    store.setFoundationLive("brand.neutral.500", "#334455");
    store.flushFoundations();
    expect(store.state.draft.tokens).toEqual({ "accent-palette": "palette.violet" });
    expect(store.state.draft.foundations).toEqual({ brand: { neutral: { "500": "#334455" } }, color: { green: { "500": "#00aa00" } } });
    // a queued seed edit loses to a later slot choice
    store.setFoundationLive("brand.accent.500", "#112233");
    store.setToken("accent-palette", "palette.teal");
    store.flushFoundations();
    expect(store.state.draft.tokens["accent-palette"]).toBe("palette.teal");
    expect(store.state.draft.foundations).toEqual({ brand: { neutral: { "500": "#334455" } }, color: { green: { "500": "#00aa00" } } });
  });
});

describe("foundation edits in the store", () => {
  it("saves spacing additions and icon aliases, round-trips them and restores saved or source values", () => {
    const storage = new MemoryStorage();
    const store = new StudioStateStore(ctx, storage);
    store.setSpacing({ "4": 7, "32": 32 });
    store.setFoundation("size.icon.md", 24);
    store.setToken("icon-size-md", "spacing-scale.sm");
    expect(store.state.draft.foundations).toBeUndefined();
    expect(store.save()).toBe(true);
    const restored = new StudioStateStore(ctx, storage);
    expect(restored.state.draft.spacing).toEqual({ "4": 7, "32": 32 });
    expect(restored.state.draft.tokens["icon-size-md"]).toBe("spacing-scale.sm");
    const imported = new StudioStateStore(ctx, new MemoryStorage());
    expect(imported.importJson(restored.exportJson())).toEqual([]);
    expect(imported.state.draft.spacing).toEqual(restored.state.draft.spacing);
    restored.setSpacing(undefined);
    restored.discardSpacing();
    expect(restored.state.draft.spacing).toEqual({ "4": 7, "32": 32 });
    restored.setSpacing({ "4": 4 });
    expect(restored.state.draft.spacing).toBeUndefined();
    expect(() => restored.setSpacing({ "4": 2 })).toThrow(/unique/);
    expect(restored.state.draft.spacing).toBeUndefined();
    restored.resetAll();
    expect(restored.state.draft.spacing).toBeUndefined();
    expect(restored.state.draft.tokens).toEqual({});
    expect(restored.state.draft.stories).toBeUndefined();
  });
  it("keeps live legacy icon pixels and semantic slot edits mutually exclusive", () => {
    const store = new StudioStateStore(ctx, new MemoryStorage());
    store.setFoundationLive("size.icon.md", 24);
    store.setToken("icon-size-md", "spacing-scale.sm");
    store.flushFoundations();
    expect(store.state.draft.foundations).toBeUndefined();
    expect(store.state.draft.tokens["icon-size-md"]).toBe("spacing-scale.sm");
    store.setFoundation("size.icon.md", 20);
    expect(store.state.draft.tokens["icon-size-md"]).toBeUndefined();
    store.setToken("icon-size-md", undefined);
    expect(store.state.draft.foundations).toEqual({ size: { icon: { md: 20 } } });
  });

  it("sets, reverts, discards, resets, saves, restores and round-trips export/import", () => {
    const storage = new MemoryStorage();
    const store = new StudioStateStore(ctx, storage);
    expect(store.state.dirty).toBe(false);

    store.setFoundation("grid.space-unit", 8);
    expect(store.state.draft.foundations).toEqual({ grid: { "space-unit": 8 } });
    expect(store.state.dirty).toBe(true);
    expect(store.state.draft.stories).toBeUndefined();

    // Reverting the only override drops the empty container, so the draft is not dirty.
    store.setFoundation("grid.space-unit", undefined);
    expect(store.state.draft.foundations).toBeUndefined();
    expect(store.state.dirty).toBe(false);

    store.setFoundation("grid.space-unit", 8);
    store.discard();
    expect(store.state.draft.foundations).toBeUndefined();
    expect(store.state.dirty).toBe(false);

    store.setFoundation("grid.space-unit", 8);
    store.resetAll();
    expect(store.state.draft.foundations).toBeUndefined();
    expect(store.state.dirty).toBe(false);

    store.setFoundation("grid.space-unit", 8);
    store.setFoundation("size.control.56", 60);
    expect(store.save()).toBe(true);
    expect(store.state.dirty).toBe(false);

    const reloaded = new StudioStateStore(ctx, storage);
    expect(reloaded.state.draft.foundations).toEqual({ grid: { "space-unit": 8 }, size: { control: { "56": 60 } } });
    expect(reloaded.state.dirty).toBe(false);

    const imported = new StudioStateStore(ctx, new MemoryStorage());
    expect(imported.importJson(reloaded.exportJson())).toEqual([]);
    expect(imported.state.draft.foundations).toEqual(reloaded.state.draft.foundations);

    // Discarding foundations returns to the saved revision and leaves other layers alone.
    reloaded.setToken("accent-palette", "palette.teal");
    reloaded.setFoundation("grid.space-unit", 4);
    reloaded.discardFoundations();
    expect(reloaded.state.draft.foundations).toEqual({ grid: { "space-unit": 8 }, size: { control: { "56": 60 } } });
    expect(reloaded.state.draft.tokens["accent-palette"]).toBe("palette.teal");
  });

  it("reports an order violation as a validation error that blocks saving", () => {
    const store = new StudioStateStore(ctx, new MemoryStorage());
    store.setFoundation("size.icon.xl", 40);
    expect(store.state.issues.find((issue) => issue.code === "foundation-order")?.path).toBe("foundations.size.icon.xl");
    expect(store.save()).toBe(false);
  });

  it("applies live edits once per frame and flushes before save", () => {
    vi.useFakeTimers();
    const store = new StudioStateStore(ctx, new MemoryStorage());
    const updates: unknown[] = [];
    store.subscribe((state) => updates.push(state.draft.foundations));
    for (const value of [28, 36, 28]) store.setFoundationLive("size.icon.xl", value);
    store.setFoundationLive("size.icon.2xl", 44);
    expect(updates).toHaveLength(0);
    expect(store.foundationsWithPending).toEqual({ size: { icon: { xl: 28, "2xl": 44 } } });
    vi.advanceTimersByTime(60);
    expect(updates).toEqual([{ size: { icon: { xl: 28, "2xl": 44 } } }]);

    store.setFoundationLive("size.icon.xl", 36);
    expect(store.save()).toBe(true);
    expect(store.state.saved?.foundations).toEqual({ size: { icon: { xl: 36, "2xl": 44 } } });
    const afterSave = updates.length;
    vi.advanceTimersByTime(60);
    expect(updates).toHaveLength(afterSave); // nothing left in the queue
  });

  it("drops queued live edits on discard", () => {
    vi.useFakeTimers();
    const store = new StudioStateStore(ctx, new MemoryStorage());
    store.setFoundationLive("size.icon.xl", 28);
    store.discard();
    vi.advanceTimersByTime(60);
    expect(store.state.draft.foundations).toBeUndefined();
  });

  it("broadcasts the latest draft once per frame", () => {
    vi.useFakeTimers();
    const sent: Array<[string, number]> = [];
    const batch = frameBatched<string, number>((key, value) => sent.push([key, value]));
    for (let value = 1; value <= 30; value++) batch.push("studio", value);
    batch.push("solid", 7);
    expect(sent).toEqual([]);
    vi.advanceTimersByTime(60);
    expect(sent).toEqual([["studio", 30], ["solid", 7]]);
    batch.push("studio", 31);
    batch.flush();
    expect(sent.at(-1)).toEqual(["studio", 31]);
    vi.advanceTimersByTime(60);
    expect(sent).toHaveLength(3);
  });

  it("keeps each design system's foundations separate", () => {
    const storage = new MemoryStorage();
    const studio = new StudioStateStore(ctx, storage);
    const other = new StudioStateStore({ ...ctx, profile: { ...ctx.profile, id: "other" } }, storage);
    studio.setFoundation("grid.space-unit", 8);
    expect(studio.save()).toBe(true);
    expect(other.state.draft.foundations).toBeUndefined();
    expect(new StudioStateStore({ ...ctx, profile: { ...ctx.profile, id: "other" } }, storage).state.draft.foundations).toBeUndefined();
  });
});
