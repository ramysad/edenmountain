import { describe, expect, it } from "vitest";
import {
  BrowserReleaseStorage,
  HttpReleaseStorage,
  MemoryStorage,
  MemoryReleaseStorage,
  approveRelease,
  createDefaultStudioContext,
  createReleaseState,
  publishRelease,
  publishedRelease,
  rejectRelease,
  releaseArtifacts,
  rollbackRelease,
  submitRelease,
} from "@uxms/configuration-compiler";
import { createEmptyConfiguration } from "@uxms/validation-engine";

const ctx = createDefaultStudioContext();
const admin = { id: "ada", role: "admin" as const };
const designer = { id: "dee", role: "designer" as const };
const now = new Date("2026-10-28T10:00:00Z");
const saved = (revision: number, tokens: Record<string, string | number> = {}, components: Record<string, Record<string, string>> = {}) => ({
  ...createEmptyConfiguration("studio", "Brand"),
  revision,
  tokens,
  properties: { global: {}, components, breakpoints: {} },
});

describe("release workflow", () => {
  it("submits, approves and publishes with an audit trail", () => {
    let state = submitRelease(createReleaseState(), saved(1, { "accent-palette": "palette.violet" }), ctx, designer, { note: "Violet rebrand", now });
    expect(state.releases[0]).toMatchObject({ id: "r001", status: "submitted", submittedBy: "dee", note: "Violet rebrand" });
    expect(() => approveRelease(state, "r001", designer)).toThrow(/Only administrators/);
    expect(() => publishRelease(state, "r001", admin)).toThrow(/approve it before publishing/);
    state = approveRelease(state, "r001", admin, { now });
    state = publishRelease(state, "r001", admin, { now });
    expect(publishedRelease(state)?.id).toBe("r001");
    expect(state.history.map((e) => `${e.action}:${e.by}`)).toEqual(["submit:dee", "approve:ada", "publish:ada"]);
  });

  it("refuses unsaved, invalid, duplicate and already-live revisions", () => {
    expect(() => submitRelease(createReleaseState(), saved(0), ctx, designer)).toThrow(/Save the configuration/);
    expect(() => submitRelease(createReleaseState(), saved(1), ctx, designer, { issues: [{ severity: "error", code: "x", path: "", message: "bad" }] })).toThrow(/validation error/);
    const pending = submitRelease(createReleaseState(), saved(1), ctx, designer);
    expect(() => submitRelease(pending, saved(1), ctx, designer)).toThrow(/already awaiting/);
    const live = publishRelease(approveRelease(pending, "r001", admin), "r001", admin);
    expect(() => submitRelease(live, saved(1), ctx, designer)).toThrow(/already live/);
  });

  it("requires a reason to reject", () => {
    const state = submitRelease(createReleaseState(), saved(1), ctx, designer);
    expect(() => rejectRelease(state, "r001", admin)).toThrow(/Explain why/);
    expect(rejectRelease(state, "r001", admin, { note: "Contrast too low" }).releases[0]).toMatchObject({ status: "rejected", reviewNote: "Contrast too low" });
  });

  it("reports impact against the live release, including affected components", () => {
    let state = publishRelease(approveRelease(submitRelease(createReleaseState(), saved(1), ctx, designer), "r001", admin), "r001", admin);
    state = submitRelease(state, saved(2, { "control-shape": "shape.pill" }, { card: { surface: "surface.glass" } }), ctx, designer);
    const impact = state.releases[1]!.impact;
    expect(impact.baseline).toBe("r001");
    expect(impact.changedSettings).toEqual(["properties.components.card.surface", "tokens.control-shape"]);
    expect(impact.changedTokens).toBeGreaterThan(0);
    expect(impact.affectedComponents).toEqual(expect.arrayContaining(["button", "input", "card", "select", "tabs"]));
    expect(impact.themesCompared).toBe(ctx.themes.length * 2);
  });

  it("includes authored components in release impact and configuration artifacts", () => {
    const authoredComponents = {
      "profile-card": {
        schemaVersion: 1 as const,
        id: "profile-card",
        name: "Profile card",
        description: "A reusable profile summary.",
        root: { kind: "text" as const, text: "Profile" },
        properties: [],
        slots: [],
        runtimes: ["react" as const, "custom-element" as const],
      },
    };
    const state = submitRelease(createReleaseState(), { ...saved(1), authoredComponents }, ctx, designer, { now });
    const release = state.releases[0]!;
    const artifacts = releaseArtifacts(release, ctx);

    expect(release.impact.changedSettings.some(path => path.startsWith("authoredComponents.profile-card."))).toBe(true);
    expect(JSON.parse(artifacts["configuration.json"]).authoredComponents).toEqual(authoredComponents);
  });

  it("rolls back to an earlier published release and keeps the history", () => {
    let state = createReleaseState();
    for (const [revision, palette] of [[1, "palette.violet"], [2, "palette.teal"]] as const) {
      state = submitRelease(state, saved(revision, { "accent-palette": palette }), ctx, designer);
      const id = state.releases.at(-1)!.id;
      state = publishRelease(approveRelease(state, id, admin), id, admin);
    }
    expect(state.releases.map((r) => r.status)).toEqual(["superseded", "published"]);
    expect(() => rollbackRelease(state, "r001", designer)).toThrow(/Only administrators/);
    state = rollbackRelease(state, "r001", admin, { note: "Teal failed review" });
    expect(state.publishedId).toBe("r001");
    expect(state.releases.map((r) => r.status)).toEqual(["published", "superseded"]);
    expect(state.history.at(-1)).toMatchObject({ action: "rollback", releaseId: "r001", note: "Teal failed review" });
    expect(() => rollbackRelease(state, "r001", admin)).toThrow(/already live/);
  });

  it("produces deterministic release artifacts", () => {
    const state = publishRelease(approveRelease(submitRelease(createReleaseState(), saved(1, { "accent-palette": "palette.violet" }), ctx, designer, { now }), "r001", admin, { now }), "r001", admin, { now });
    const release = state.releases[0]!;
    const files = releaseArtifacts(release, ctx);
    expect(Object.keys(files)).toEqual(["tokens.css", "configuration.json", "tokens.json", "manifest.json"]);
    expect(files["tokens.css"]).toContain("--uxms-brand-accent-500: var(--uxms-color-violet-500)");
    const tokens = JSON.parse(files["tokens.json"]);
    expect(tokens.corporate.light["brand.accent.600"]).toMatch(/^#/);
    expect(JSON.parse(files["manifest.json"])).toMatchObject({ release: "r001", configuration: { revision: 1 }, components: expect.arrayContaining(["dialog", "calendar"]) });
    expect(releaseArtifacts(release, ctx)).toEqual(files);
  });
});

describe("release storage", () => {
  it("round-trips through memory and browser storage", async () => {
    const state = submitRelease(createReleaseState(), saved(1), ctx, designer, { now });
    const memory = new MemoryReleaseStorage();
    await memory.save(state);
    expect(await memory.load()).toEqual(state);
    const browser = new BrowserReleaseStorage(new MemoryStorage(), "uxms.studio.releases.v1");
    expect((await browser.load()).releases).toEqual([]);
    await browser.save(state);
    expect(await browser.load()).toEqual(state);
  });

  it("detects the configuration server and talks to its API", async () => {
    const requests: Array<{ url: string; method: string }> = [];
    const fakeFetch = (async (url: string, init?: RequestInit) => {
      requests.push({ url, method: init?.method ?? "GET" });
      if (url.endsWith("/api/health")) return new Response(JSON.stringify({ ok: true }));
      if (url.endsWith("/releases") && !init?.method) return new Response(JSON.stringify(createReleaseState()));
      return new Response("{}");
    }) as typeof fetch;
    expect(await HttpReleaseStorage.detect("http://127.0.0.1:6010", "studio", (async () => { throw new Error("offline"); }) as typeof fetch)).toBeUndefined();
    const storage = await HttpReleaseStorage.detect("http://127.0.0.1:6010/", "studio", fakeFetch);
    expect(storage?.kind).toBe("server");
    await storage!.load();
    await storage!.writeArtifacts!("r001", { "tokens.css": "", "configuration.json": "", "tokens.json": "", "manifest.json": "" }, true);
    expect(requests.map((r) => `${r.method} ${r.url}`)).toEqual([
      "GET http://127.0.0.1:6010/api/health",
      "GET http://127.0.0.1:6010/api/studio/releases",
      "PUT http://127.0.0.1:6010/api/studio/releases/r001/artifacts",
    ]);
  });
});
