import { mkdtemp, readFile, rm } from "node:fs/promises";
import type { IncomingMessage, ServerResponse } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Readable } from "node:stream";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createConfigHandler } from "@uxms/config-server";

let dir: string;
beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), "uxms-config-"));
});
afterEach(async () => {
  await rm(dir, { recursive: true, force: true });
});

async function call(handler: ReturnType<typeof createConfigHandler>, method: string, url: string, body?: unknown, headers: Record<string, string> = {}) {
  const req = Readable.from(body === undefined ? [] : [Buffer.from(typeof body === "string" ? body : JSON.stringify(body))]) as unknown as IncomingMessage;
  Object.assign(req, { method, url, headers });
  const out = { status: 0, headers: {} as Record<string, string>, body: "" };
  const res = {
    set statusCode(value: number) { out.status = value; },
    setHeader(name: string, value: string) { out.headers[name.toLowerCase()] = value; },
    end(text: string) { out.body = text; },
  } as unknown as ServerResponse;
  await handler(req, res);
  return { ...out, json: () => JSON.parse(out.body) as Record<string, unknown> };
}

const state = (publishedId?: string) => ({
  schemaVersion: 1,
  releases: [{ id: "r001", status: "published" }],
  ...(publishedId ? { publishedId } : {}),
  history: [{ releaseId: "r001", action: "publish", by: "ada", at: "2026-10-28T10:00:00.000Z" }],
});

describe("configuration server", () => {
  it("reports health and stores configurations and release state as files", async () => {
    const handler = createConfigHandler({ dataDir: dir });
    expect((await call(handler, "GET", "/api/health")).json()).toEqual({ ok: true, git: false });
    expect((await call(handler, "GET", "/api/studio/configuration")).status).toBe(404);
    const config = { schemaVersion: 1, id: "studio", revision: 3, tokens: {}, properties: { global: {}, components: {} }, recipes: {} };
    expect((await call(handler, "PUT", "/api/studio/configuration", config)).status).toBe(200);
    expect(JSON.parse(await readFile(join(dir, "studio", "configuration.json"), "utf8")).revision).toBe(3);
    expect((await call(handler, "GET", "/api/studio/releases")).json()).toMatchObject({ schemaVersion: 1, releases: [] });
    expect((await call(handler, "PUT", "/api/studio/releases", state("r001"))).status).toBe(200);
    expect((await call(handler, "GET", "/api/studio/releases")).json()).toMatchObject({ publishedId: "r001" });
  });

  it("writes release artifacts and a stable published copy", async () => {
    const handler = createConfigHandler({ dataDir: dir });
    const files = { "tokens.css": ":root{}", "manifest.json": "{}" };
    expect((await call(handler, "PUT", "/api/studio/releases/r002/artifacts", { files, live: false })).status).toBe(200);
    expect((await call(handler, "GET", "/api/studio/published/tokens.css")).status).toBe(404);
    expect((await call(handler, "PUT", "/api/studio/releases/r002/artifacts", { files, live: true })).status).toBe(200);
    const published = await call(handler, "GET", "/api/studio/published/tokens.css");
    expect(published.body).toBe(":root{}");
    expect(published.headers["content-type"]).toContain("text/css");
    expect(await readFile(join(dir, "studio", "releases", "r002", "manifest.json"), "utf8")).toBe("{}");
  });

  it("rejects traversal, unknown artifacts, bad shapes, foreign origins and oversized bodies", async () => {
    const handler = createConfigHandler({ dataDir: dir, maxBodyBytes: 200 });
    expect((await call(handler, "GET", "/api/..%2F..%2Fetc/releases")).status).toBe(400);
    expect((await call(handler, "PUT", "/api/studio/releases/..%2Fx/artifacts", { files: {} })).status).toBe(400);
    expect((await call(handler, "PUT", "/api/studio/releases/r001/artifacts", { files: { "../evil.sh": "x" } })).status).toBe(422);
    expect((await call(handler, "PUT", "/api/studio/releases", { schemaVersion: 2 })).status).toBe(422);
    expect((await call(handler, "PUT", "/api/studio/releases", { ...state(), publishedId: "r999" })).status).toBe(422);
    expect((await call(handler, "PUT", "/api/studio/releases", "not json")).status).toBe(400);
    expect((await call(handler, "PUT", "/api/studio/configuration", { padding: "x".repeat(500) })).status).toBe(413);
    expect((await call(handler, "GET", "/api/health", undefined, { origin: "https://evil.example" })).status).toBe(403);
    const allowed = await call(handler, "GET", "/api/health", undefined, { origin: "http://localhost:6006" });
    expect(allowed.headers["access-control-allow-origin"]).toBe("http://localhost:6006");
  });

  it("commits each write with Git, limited to the data directory", async () => {
    const calls: Array<{ args: string[]; cwd: string }> = [];
    const handler = createConfigHandler({ dataDir: join(dir, "configurations"), git: true, gitCwd: dir, runGit: async (args, cwd) => void calls.push({ args, cwd }) });
    await call(handler, "PUT", "/api/studio/releases", state("r001"));
    expect(calls).toEqual([
      { args: ["add", "--", "configurations"], cwd: dir },
      { args: ["commit", "-m", "uxms(studio): publish r001 by ada", "--", "configurations"], cwd: dir },
    ]);
  });
});

describe("Builder channels", () => {
  const workspace = (revision: number) => ({ format: "uxms.builder", formatVersion: 1, systemId: "studio", revision, updatedAt: "2026-11-24T10:00:00.000Z", pages: [], patterns: [] });
  const library = (items: unknown[] = [{ id: "builder-hero" }], note = "") => ({ format: "uxms.builder.library", formatVersion: 1, systemId: "studio", version: 0, publishedAt: "", note, items });
  const site = () => ({ format: "uxms.builder.site", formatVersion: 1, systemId: "studio", version: 0, publishedAt: "", note: "", themeId: "corporate", pages: [{ id: "page-home" }], items: [] });

  it("stores the Builder workspace in the system folder and accepts the Builder origin", async () => {
    const calls: string[][] = [];
    const handler = createConfigHandler({ dataDir: dir, git: true, runGit: async (args) => void calls.push(args) });
    expect((await call(handler, "GET", "/api/studio/builder/workspace")).status).toBe(404);
    expect((await call(handler, "PUT", "/api/studio/builder/workspace", workspace(4))).status).toBe(200);
    expect(JSON.parse(await readFile(join(dir, "studio", "builder", "workspace.json"), "utf8")).revision).toBe(4);
    expect((await call(handler, "GET", "/api/studio/builder/workspace")).json()).toMatchObject({ format: "uxms.builder", revision: 4 });
    expect(calls.at(-1)).toEqual(["commit", "-m", "uxms(studio): save Builder workspace revision 4", "--", "."]);
    const fromBuilder = await call(handler, "GET", "/api/studio/builder/workspace", undefined, { origin: "http://127.0.0.1:6030" });
    expect(fromBuilder.headers["access-control-allow-origin"]).toBe("http://127.0.0.1:6030");
  });

  it("numbers published versions, keeps every snapshot and restores an earlier one as the newest", async () => {
    const calls: string[][] = [];
    const handler = createConfigHandler({ dataDir: dir, git: true, runGit: async (args) => void calls.push(args) });
    expect((await call(handler, "GET", "/api/studio/builder/library")).status).toBe(404);
    expect((await call(handler, "POST", "/api/studio/builder/library", library([{ id: "a" }], "First"))).json()).toEqual({ ok: true, version: 1 });
    expect((await call(handler, "POST", "/api/studio/builder/library", library([{ id: "a" }, { id: "b" }]))).json()).toEqual({ ok: true, version: 2 });
    expect((await call(handler, "GET", "/api/studio/builder/library")).json()).toMatchObject({ version: 2, items: [{ id: "a" }, { id: "b" }] });
    expect((await call(handler, "GET", "/api/studio/builder/library/versions/v001")).json()).toMatchObject({ version: 1, note: "First" });
    expect(calls.at(-1)).toEqual(["commit", "-m", "uxms(studio): publish Builder library v2", "--", "."]);
    expect((await call(handler, "POST", "/api/studio/builder/library/restore", { version: 1 })).json()).toEqual({ ok: true, version: 3 });
    expect((await call(handler, "GET", "/api/studio/builder/library")).json()).toMatchObject({ version: 3, note: "Restored v1", items: [{ id: "a" }] });
    const history = (await call(handler, "GET", "/api/studio/builder/library/versions")).json() as { versions: Array<Record<string, unknown>> };
    expect(history.versions.map((entry) => [entry["version"], entry["items"], entry["restoredFrom"]])).toEqual([[1, 1, undefined], [2, 2, undefined], [3, 1, 1]]);
    expect(calls.at(-1)).toEqual(["commit", "-m", "uxms(studio): restore Builder library v1 as v3", "--", "."]);
    expect((await call(handler, "POST", "/api/studio/builder/site", site())).json()).toEqual({ ok: true, version: 1 });
    expect(JSON.parse(await readFile(join(dir, "studio", "builder", "site", "v001.json"), "utf8"))).toMatchObject({ themeId: "corporate", version: 1 });
  });

  it("serializes concurrent publishes so versions never collide", async () => {
    const handler = createConfigHandler({ dataDir: dir });
    const results = await Promise.all([1, 2, 3].map(() => call(handler, "POST", "/api/studio/builder/library", library())));
    expect(results.map((result) => result.json()["version"]).sort()).toEqual([1, 2, 3]);
  });

  it("rejects documents that are not Builder documents and bad version requests", async () => {
    const handler = createConfigHandler({ dataDir: dir });
    expect((await call(handler, "PUT", "/api/studio/builder/workspace", { ...workspace(1), format: "uxms.editor" })).status).toBe(422);
    expect((await call(handler, "PUT", "/api/studio/builder/workspace", { ...workspace(1), pages: "x" })).status).toBe(422);
    expect((await call(handler, "POST", "/api/studio/builder/library", { ...library(), format: "uxms.builder.site" })).status).toBe(422);
    expect((await call(handler, "POST", "/api/studio/builder/site", { ...site(), pages: undefined })).status).toBe(422);
    expect((await call(handler, "POST", "/api/studio/builder/library/restore", { version: 9 })).status).toBe(404);
    expect((await call(handler, "POST", "/api/studio/builder/library/restore", { version: "1" })).status).toBe(422);
    expect((await call(handler, "GET", "/api/studio/builder/library/versions/..%2F..%2Fx")).status).toBe(400);
    expect((await call(handler, "PUT", "/api/..%2Fetc/builder/workspace", workspace(1))).status).toBe(400);
    expect((await call(handler, "GET", "/api/studio/editor")).status).toBe(404);
  });
});

describe("live configuration channel", () => {
  const draft = (revision: number) => ({ schemaVersion: 1, id: "custom", revision, tokens: { "radius.surface": "radius.pill" }, properties: { global: {}, components: {} }, recipes: {} });

  it("serves the pushed draft, else the published or saved configuration, without writing files", async () => {
    const handler = createConfigHandler({ dataDir: dir });
    expect((await call(handler, "GET", "/api/custom/live")).status).toBe(404);
    await call(handler, "PUT", "/api/custom/configuration", draft(1));
    expect((await call(handler, "GET", "/api/custom/live")).json()).toMatchObject({ revision: 1 });
    expect((await call(handler, "PUT", "/api/custom/live", { nope: true })).status).toBe(422);
    expect((await call(handler, "PUT", "/api/custom/live", draft(2))).json()).toEqual({ ok: true, listeners: 0 });
    expect((await call(handler, "GET", "/api/custom/live")).json()).toMatchObject({ revision: 2 });
    expect(JSON.parse(await readFile(join(dir, "custom", "configuration.json"), "utf8")).revision).toBe(1);
  });

  it("streams pushed drafts to event-stream subscribers", async () => {
    const { createServer } = await import("node:http");
    const handler = createConfigHandler({ dataDir: dir });
    const server = createServer((req, res) => void handler(req, res));
    await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
    const base = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
    const controller = new AbortController();
    try {
      const stream = await fetch(`${base}/api/custom/live/events`, { signal: controller.signal });
      expect(stream.headers.get("content-type")).toContain("text/event-stream");
      const reader = stream.body!.getReader();
      const decoder = new TextDecoder();
      expect(decoder.decode((await reader.read()).value)).toContain("no configuration yet");
      const put = await fetch(`${base}/api/custom/live`, { method: "PUT", body: JSON.stringify(draft(5)) });
      expect(await put.json()).toEqual({ ok: true, listeners: 1 });
      let text = "";
      while (!text.includes("\n\n")) text += decoder.decode((await reader.read()).value);
      expect(text.startsWith("event: configuration\ndata: ")).toBe(true);
      expect(JSON.parse(text.split("data: ")[1]!)).toMatchObject({ revision: 5 });
    } finally {
      controller.abort();
      server.closeAllConnections();
      await new Promise((done) => server.close(done));
    }
  });
});

describe("Builder media", () => {
  const PNG = Buffer.from("89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d4944415478da63f8ffff3f0005fe02fea7d6a5d50000000049454e44ae426082", "hex");
  const MP4 = Buffer.concat([Buffer.from([0, 0, 0, 0x18]), Buffer.from("ftypisom"), Buffer.alloc(64, 7)]);

  async function serve(options: Parameters<typeof createConfigHandler>[0]) {
    const { createServer } = await import("node:http");
    const handler = createConfigHandler(options);
    const server = createServer((req, res) => void handler(req, res));
    await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
    const base = `http://127.0.0.1:${(server.address() as { port: number }).port}/api/studio/builder/assets`;
    const close = async () => {
      server.closeAllConnections();
      await new Promise((done) => server.close(done));
    };
    return { base, close };
  }

  it("identifies files by content and refuses everything else", async () => {
    const { sniffAsset } = await import("@uxms/config-server");
    expect(sniffAsset(PNG)).toBe("png");
    expect(sniffAsset(Buffer.from([0xff, 0xd8, 0xff, 0xe0]))).toBe("jpg");
    expect(sniffAsset(Buffer.from("GIF89a..."))).toBe("gif");
    expect(sniffAsset(Buffer.from("RIFF\0\0\0\0WEBPVP8 "))).toBe("webp");
    expect(sniffAsset(Buffer.from("\0\0\0\x1cftypavif\0\0\0\0"))).toBe("avif");
    expect(sniffAsset(MP4)).toBe("mp4");
    expect(sniffAsset(Buffer.from([0x1a, 0x45, 0xdf, 0xa3, 1]))).toBe("webm");
    expect(sniffAsset(Buffer.from("WEBVTT\n\n00:00.000 --> 00:01.000\nHello"))).toBe("vtt");
    expect(sniffAsset(Buffer.from("<svg xmlns=\"http://www.w3.org/2000/svg\"><script>alert(1)</script></svg>"))).toBeUndefined();
    expect(sniffAsset(Buffer.from("<!doctype html><script>alert(1)</script>"))).toBeUndefined();
    expect(sniffAsset(Buffer.from("\0\0\0\x18ftypheic\0\0\0\0"))).toBeUndefined();
  });

  it("stores an upload once under its content hash, lists it and commits it", async () => {
    const commits: string[][] = [];
    const { base, close } = await serve({ dataDir: dir, git: true, runGit: async (args) => void commits.push(args) });
    try {
      expect(await (await fetch(base)).json()).toEqual({ assets: [] });
      const upload = await fetch(`${base}?name=${encodeURIComponent("../../Hero photo.png")}`, { method: "POST", headers: { "content-type": "image/png" }, body: PNG });
      const { asset } = (await upload.json()) as { asset: { file: string; name: string; kind: string; size: number } };
      expect(asset).toMatchObject({ name: "Hero photo.png", kind: "image", size: PNG.length });
      expect(asset.file).toMatch(/^[a-f0-9]{24}\.png$/);
      expect(Buffer.compare(await readFile(join(dir, "studio", "builder", "assets", asset.file)), PNG)).toBe(0);
      expect(commits.filter(([command]) => command === "commit")).toHaveLength(1);
      // The same bytes again: the same file, no second commit.
      const again = (await (await fetch(`${base}?name=copy.png`, { method: "POST", body: PNG })).json()) as { asset: { file: string; name: string } };
      expect(again.asset).toMatchObject({ file: asset.file, name: "Hero photo.png" });
      expect(commits.filter(([command]) => command === "commit")).toHaveLength(1);
      const listed = (await (await fetch(base)).json()) as { assets: Array<{ file: string }> };
      expect(listed.assets.map((entry) => entry.file)).toEqual([asset.file]);
    } finally {
      await close();
    }
  });

  it("refuses scripts, unknown formats and files over the limit", async () => {
    const { base, close } = await serve({ dataDir: dir, maxAssetBytes: 1024 });
    try {
      const svg = await fetch(`${base}?name=x.svg`, { method: "POST", headers: { "content-type": "image/svg+xml" }, body: "<svg><script>alert(1)</script></svg>" });
      expect(svg.status).toBe(415);
      const big = await fetch(`${base}?name=big.png`, { method: "POST", body: Buffer.concat([PNG, Buffer.alloc(2048)]) });
      expect(big.status).toBe(413);
      expect((await fetch(`${base}/..%2F..%2Fconfiguration.json`)).status).toBe(404);
      expect((await fetch(`${base}/not-a-file.png`)).status).toBe(404);
    } finally {
      await close();
    }
  });

  it("serves files with their type, safe headers and byte ranges", async () => {
    const { base, close } = await serve({ dataDir: dir });
    try {
      const { asset } = (await (await fetch(`${base}?name=clip.mp4`, { method: "POST", body: MP4 })).json()) as { asset: { file: string } };
      const whole = await fetch(`${base}/${asset.file}`);
      expect(whole.status).toBe(200);
      expect(whole.headers.get("content-type")).toBe("video/mp4");
      expect(whole.headers.get("x-content-type-options")).toBe("nosniff");
      expect(whole.headers.get("content-security-policy")).toContain("sandbox");
      expect(whole.headers.get("accept-ranges")).toBe("bytes");
      expect(Buffer.from(await whole.arrayBuffer()).length).toBe(MP4.length);
      const part = await fetch(`${base}/${asset.file}`, { headers: { range: "bytes=4-11" } });
      expect(part.status).toBe(206);
      expect(part.headers.get("content-range")).toBe(`bytes 4-11/${MP4.length}`);
      expect(Buffer.from(await part.arrayBuffer()).toString()).toBe("ftypisom");
      const beyond = await fetch(`${base}/${asset.file}`, { headers: { range: `bytes=${MP4.length + 10}-` } });
      expect(beyond.status).toBe(416);
    } finally {
      await close();
    }
  });
});
