import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import { mkdir, readFile, rename, stat, writeFile, copyFile } from "node:fs/promises";
import type { IncomingMessage, ServerResponse } from "node:http";
import { join, relative, resolve } from "node:path";

export const ARTIFACT_NAMES = ["tokens.css", "configuration.json", "tokens.json", "manifest.json"] as const;
/** What Builder publishes into a design system: its library (components and sections) and its site (pages). */
export const BUILDER_CHANNELS = ["library", "site"] as const;
export type BuilderChannel = (typeof BUILDER_CHANNELS)[number];
const SYSTEM_ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const RELEASE_ID = /^r\d{3,}$/;
const VERSION_ID = /^v(\d{3,})$/;
const CONTENT_TYPES: Record<string, string> = { ".css": "text/css; charset=utf-8", ".json": "application/json; charset=utf-8" };

export type GitRunner = (args: string[], cwd: string) => Promise<void>;

export interface ConfigServerOptions {
  /** Directory holding `<system>/…` data. */
  dataDir: string;
  /** Commit every write with Git, limited to `dataDir`. */
  git?: boolean;
  /** Repository used for Git commits (defaults to the data directory). */
  gitCwd?: string;
  /** Browser origins allowed to call the API. Requests without an Origin header (CLI tools) are allowed. */
  allowedOrigins?: readonly string[];
  maxBodyBytes?: number;
  /** Largest uploaded video; images are capped at 10 MB and captions at 1 MB (or this, when smaller). */
  maxAssetBytes?: number;
  runGit?: GitRunner;
}

/** Studio Storybook (6006) and Builder (6030). */
export const DEFAULT_ORIGINS = ["http://127.0.0.1:6006", "http://localhost:6006", "http://127.0.0.1:6030", "http://localhost:6030"];

class HttpError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
  }
}

const defaultGit: GitRunner = (args, cwd) =>
  new Promise((done, fail) => {
    execFile("git", args, { cwd }, (error, stdout, stderr) => {
      // "nothing to commit" is not a failure for an idempotent write.
      if (error && !/nothing to commit|no changes added/i.test(`${stderr}${stdout}`)) fail(new Error(stderr || error.message));
      else done();
    });
  });

async function readBody(req: IncomingMessage, limit: number): Promise<unknown> {
  let size = 0;
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    const buffer = typeof chunk === "string" ? Buffer.from(chunk) : (chunk as Buffer);
    size += buffer.length;
    if (size > limit) throw new HttpError(413, `Request body exceeds ${limit} bytes`);
    chunks.push(buffer);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    throw new HttpError(400, "Request body must be JSON");
  }
}

async function writeAtomic(path: string, content: string) {
  await mkdir(resolve(path, ".."), { recursive: true });
  const temporary = `${path}.${process.pid}.tmp`;
  await writeFile(temporary, content, "utf8");
  await rename(temporary, path);
}

/* Builder media -------------------------------------------------------------------------------------------------- */

export type AssetKind = "image" | "video" | "captions";

export interface AssetEntry {
  /** `<content hash>.<ext>`: documents reference it as `asset:<file>`. */
  file: string;
  /** Original file name, for people. */
  name: string;
  type: string;
  kind: AssetKind;
  size: number;
  uploadedAt: string;
}

const ASSET_FILE = /^[a-f0-9]{24}\.(png|jpg|gif|webp|avif|mp4|webm|vtt)$/;
const ASSET_TYPES: Record<string, { type: string; kind: AssetKind }> = {
  png: { type: "image/png", kind: "image" },
  jpg: { type: "image/jpeg", kind: "image" },
  gif: { type: "image/gif", kind: "image" },
  webp: { type: "image/webp", kind: "image" },
  avif: { type: "image/avif", kind: "image" },
  mp4: { type: "video/mp4", kind: "video" },
  webm: { type: "video/webm", kind: "video" },
  vtt: { type: "text/vtt; charset=utf-8", kind: "captions" },
};
const KIND_LIMITS: Record<AssetKind, number> = { image: 10 * 1024 * 1024, video: 50 * 1024 * 1024, captions: 1024 * 1024 };
/** ISO-BMFF brands that are still images, not video. */
const IMAGE_BRANDS = new Set(["avif", "avis", "heic", "heix", "hevc", "hevx", "mif1", "msf1"]);

/**
 * The file's real type from its first bytes; the declared type and name are not trusted. SVG, HTML and every other
 * format are refused, so nothing stored can run script when opened (OWASP A03/A05).
 */
export function sniffAsset(bytes: Uint8Array): string | undefined {
  const ascii = (start: number, end: number) => String.fromCharCode(...bytes.subarray(start, end));
  if (bytes.length >= 8 && bytes[0] === 0x89 && ascii(1, 4) === "PNG" && bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a) return "png";
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "jpg";
  if (bytes.length >= 6 && (ascii(0, 6) === "GIF87a" || ascii(0, 6) === "GIF89a")) return "gif";
  if (bytes.length >= 12 && ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return "webp";
  if (bytes.length >= 12 && ascii(4, 8) === "ftyp") return IMAGE_BRANDS.has(ascii(8, 12)) ? (ascii(8, 12).startsWith("avi") ? "avif" : undefined) : "mp4";
  if (bytes.length >= 4 && bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3) return "webm";
  const text = bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf ? 3 : 0;
  if (bytes.length >= text + 6 && ascii(text, text + 6) === "WEBVTT" && (bytes.length === text + 6 || [0x20, 0x09, 0x0a, 0x0d].includes(bytes[text + 6]!))) return "vtt";
  return undefined;
}

/** A display name without paths or control characters. */
function assetName(raw: string | null, ext: string): string {
  const base = (raw ?? "").split(/[\\/]/).pop()!.replace(/[\u0000-\u001f\u007f<>"`]/g, "").trim().slice(0, 120);
  return base || `upload.${ext}`;
}

async function readRaw(req: IncomingMessage, limit: number): Promise<Buffer> {
  const declared = Number(req.headers["content-length"]);
  if (Number.isFinite(declared) && declared > limit) throw new HttpError(413, `Files can be at most ${Math.round(limit / 1024 / 1024)} MB`);
  let size = 0;
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    const buffer = typeof chunk === "string" ? Buffer.from(chunk) : (chunk as Buffer);
    size += buffer.length;
    if (size > limit) throw new HttpError(413, `Files can be at most ${Math.round(limit / 1024 / 1024)} MB`);
    chunks.push(buffer);
  }
  return Buffer.concat(chunks);
}

async function readOptional(path: string): Promise<string | undefined> {
  try {
    return await readFile(path, "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return undefined;
    throw error;
  }
}

interface ReleaseStateBody {
  schemaVersion: 1;
  releases: Array<{ id: string }>;
  publishedId?: string | null;
  history: Array<{ action: string; releaseId: string; by: string }>;
}

function assertReleaseState(value: unknown): asserts value is ReleaseStateBody {
  const state = value as Partial<ReleaseStateBody> | null;
  if (!state || typeof state !== "object" || state.schemaVersion !== 1 || !Array.isArray(state.releases) || !Array.isArray(state.history)) {
    throw new HttpError(422, "Expected a release state with schemaVersion 1, releases and history");
  }
  for (const release of state.releases) {
    if (typeof release?.id !== "string" || !RELEASE_ID.test(release.id)) throw new HttpError(422, "Release ids must look like r001");
  }
  if (state.publishedId !== undefined && state.publishedId !== null && !state.releases.some((r) => r.id === state.publishedId)) {
    throw new HttpError(422, "publishedId must reference a release");
  }
}

function assertConfiguration(value: unknown) {
  const config = value as { schemaVersion?: unknown; id?: unknown; tokens?: unknown; properties?: unknown } | null;
  if (!config || typeof config !== "object" || typeof config.schemaVersion !== "number" || typeof config.id !== "string" || typeof config.tokens !== "object" || typeof config.properties !== "object") {
    throw new HttpError(422, "Expected a Studio configuration");
  }
}

/** Structural checks only; Builder and every reader sanitize each node when they load a document. */
function assertBuilderWorkspace(value: unknown): asserts value is { revision?: unknown } {
  const doc = value as { format?: unknown; formatVersion?: unknown; pages?: unknown; patterns?: unknown } | null;
  if (!doc || typeof doc !== "object" || doc.format !== "uxms.builder" || typeof doc.formatVersion !== "number" || !Array.isArray(doc.pages) || !Array.isArray(doc.patterns)) {
    throw new HttpError(422, "Expected a Builder workspace");
  }
}

interface PublishedDocument {
  format: string;
  formatVersion: number;
  items: unknown[];
  pages?: unknown[];
  note?: unknown;
}

function assertPublished(channel: BuilderChannel, value: unknown): asserts value is PublishedDocument {
  const doc = value as { format?: unknown; formatVersion?: unknown; items?: unknown; pages?: unknown; themeId?: unknown } | null;
  const valid =
    Boolean(doc) &&
    typeof doc === "object" &&
    doc!.format === `uxms.builder.${channel}` &&
    doc!.formatVersion === 1 &&
    Array.isArray(doc!.items) &&
    (channel === "library" || (Array.isArray(doc!.pages) && typeof doc!.themeId === "string"));
  if (!valid) throw new HttpError(422, `Expected a Builder ${channel} document`);
}

interface VersionEntry {
  version: number;
  publishedAt: string;
  note: string;
  restoredFrom?: number;
  items: number;
  pages: number;
}

const versionFile = (version: number) => `v${String(version).padStart(3, "0")}.json`;

/**
 * Request handler for the configuration server. Data layout under `dataDir`:
 *   <system>/configuration.json            last saved configuration
 *   <system>/releases.json                 release state and audit history
 *   <system>/releases/<id>/<artifact>      files for every release
 *   <system>/published/<artifact>          stable copy of the live release for applications
 *   <system>/builder/workspace.json        Builder workspace (library and pages being edited)
 *   <system>/builder/library.json          published Builder library (components and sections)
 *   <system>/builder/site.json             published Builder site (pages with the items they use)
 *   <system>/builder/<channel>/vNNN.json   every published library/site version
 *   <system>/builder/<channel>/versions.json  version history
 *   <system>/builder/assets/<hash>.<ext>   uploaded media (images, videos, captions), named by content
 *   <system>/builder/assets.json           their original names, types and sizes
 *
 * `/api/<system>/live` holds the Studio draft in memory (PUT) and serves it, or the published/saved configuration
 * when no draft was pushed (GET); `/api/<system>/live/events` streams every pushed draft as Server-Sent Events.
 * `POST /api/<system>/builder/<channel>` publishes a new numbered version, `POST …/restore` republishes an
 * earlier one as the newest, and `/api/<system>/builder/events` streams `library` and `site` publish events.
 * `POST /api/<system>/builder/assets?name=<file name>` stores a media file sent as the raw body, `GET …/assets` lists
 * them and `GET …/assets/<file>` serves one (byte ranges, so videos seek).
 */
export function createConfigHandler(options: ConfigServerOptions) {
  const dataDir = resolve(options.dataDir);
  const origins = new Set(options.allowedOrigins ?? DEFAULT_ORIGINS);
  const limit = options.maxBodyBytes ?? 5 * 1024 * 1024;
  const assetLimit = options.maxAssetBytes ?? KIND_LIMITS.video;
  const runGit = options.runGit ?? defaultGit;
  const gitCwd = options.gitCwd ?? dataDir;
  // Live drafts are memory-only: they are previews, not revisions, so they are never written or committed.
  const live = new Map<string, string>();
  const subscribers = new Map<string, Set<ServerResponse>>();
  const builderSubscribers = new Map<string, Set<ServerResponse>>();
  const sseEvent = (content: string) => `event: configuration\ndata: ${JSON.stringify(JSON.parse(content))}\n\n`;
  // Publishing reads the history, then writes the next version: one publish per system and channel at a time.
  const queues = new Map<string, Promise<unknown>>();
  const serialize = <T>(key: string, task: () => Promise<T>): Promise<T> => {
    const run = (queues.get(key) ?? Promise.resolve()).then(task, task);
    queues.set(key, run.catch(() => undefined));
    return run;
  };

  const commit = async (message: string) => {
    if (!options.git) return;
    const scope = relative(gitCwd, dataDir) || ".";
    await runGit(["add", "--", scope], gitCwd);
    await runGit(["commit", "-m", message, "--", scope], gitCwd);
  };

  return async function handle(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const origin = req.headers.origin;
    const send = (status: number, body: string, type = "application/json; charset=utf-8") => {
      res.statusCode = status;
      res.setHeader("content-type", type);
      res.setHeader("x-content-type-options", "nosniff");
      if (origin && origins.has(origin)) {
        res.setHeader("access-control-allow-origin", origin);
        res.setHeader("vary", "origin");
      }
      res.end(body);
    };
    const json = (status: number, value: unknown) => send(status, `${JSON.stringify(value, null, 2)}\n`);
    try {
      if (origin && !origins.has(origin)) throw new HttpError(403, `Origin ${origin} is not allowed`);
      if (req.method === "OPTIONS") {
        res.setHeader("access-control-allow-methods", "GET, PUT, POST, OPTIONS");
        res.setHeader("access-control-allow-headers", "content-type");
        return send(204, "");
      }
      const url = new URL(req.url ?? "/", "http://localhost");
      let parts: string[];
      try {
        parts = url.pathname.split("/").filter(Boolean).map(decodeURIComponent);
      } catch {
        throw new HttpError(400, "Malformed path");
      }
      if (parts[0] !== "api") throw new HttpError(404, "Not found");
      if (parts[1] === "health" && parts.length === 2 && req.method === "GET") return json(200, { ok: true, git: Boolean(options.git) });

      const system = parts[1] ?? "";
      if (!SYSTEM_ID.test(system)) throw new HttpError(400, "Invalid system id");
      const root = join(dataDir, system);
      const [resource, id, sub] = parts.slice(2);

      if (resource === "configuration" && parts.length === 3) {
        const path = join(root, "configuration.json");
        if (req.method === "GET") {
          const content = await readOptional(path);
          return content === undefined ? json(404, { error: "No configuration saved" }) : send(200, content);
        }
        if (req.method === "PUT") {
          const body = await readBody(req, limit);
          assertConfiguration(body);
          await writeAtomic(path, `${JSON.stringify(body, null, 2)}\n`);
          await commit(`uxms(${system}): save configuration revision ${String((body as { revision?: unknown }).revision ?? "?")}`);
          return json(200, { ok: true });
        }
      }

      const openStream = (listeners: Map<string, Set<ServerResponse>>, initial: string) => {
        res.writeHead(200, {
          "content-type": "text/event-stream; charset=utf-8",
          "cache-control": "no-store",
          connection: "keep-alive",
          "x-content-type-options": "nosniff",
          ...(origin && origins.has(origin) ? { "access-control-allow-origin": origin, vary: "origin" } : {}),
        });
        res.write(initial);
        const set = listeners.get(system) ?? new Set<ServerResponse>();
        listeners.set(system, set.add(res));
        const keepAlive = setInterval(() => res.write(": keep-alive\n\n"), 20000);
        req.on("close", () => {
          clearInterval(keepAlive);
          set.delete(res);
        });
      };

      if (resource === "builder") {
        const [, , , channel, action, arg] = parts;
        if (channel === "workspace" && parts.length === 4) {
          const path = join(root, "builder", "workspace.json");
          if (req.method === "GET") {
            const content = await readOptional(path);
            return content === undefined ? json(404, { error: "No Builder workspace saved" }) : send(200, content);
          }
          if (req.method === "PUT") {
            const body = await readBody(req, limit);
            assertBuilderWorkspace(body);
            await writeAtomic(path, `${JSON.stringify(body, null, 2)}\n`);
            await commit(`uxms(${system}): save Builder workspace revision ${String(body.revision ?? "?")}`);
            return json(200, { ok: true });
          }
        }
        if (channel === "events" && parts.length === 4 && req.method === "GET") return openStream(builderSubscribers, ": builder events\n\n");
        if (channel === "assets") {
          const assetsDir = join(root, "builder", "assets");
          const indexPath = join(root, "builder", "assets.json");
          const readIndex = async (): Promise<AssetEntry[]> => {
            const raw = await readOptional(indexPath);
            const parsed = raw ? (JSON.parse(raw) as { assets?: AssetEntry[] }) : undefined;
            return Array.isArray(parsed?.assets) ? parsed.assets.filter((entry) => ASSET_FILE.test(entry?.file ?? "")) : [];
          };
          if (parts.length === 4 && req.method === "GET") return json(200, { assets: (await readIndex()).reverse() });
          if (parts.length === 4 && req.method === "POST") {
            const body = await readRaw(req, assetLimit);
            const ext = sniffAsset(body);
            if (!ext) throw new HttpError(415, "Upload a PNG, JPEG, GIF, WebP or AVIF image, an MP4 or WebM video, or WebVTT captions.");
            const { type, kind } = ASSET_TYPES[ext]!;
            const max = Math.min(KIND_LIMITS[kind], assetLimit);
            if (body.length > max) throw new HttpError(413, `${kind === "captions" ? "Captions" : kind === "image" ? "Images" : "Videos"} can be at most ${Math.round(max / 1024 / 1024)} MB`);
            const file = `${createHash("sha256").update(body).digest("hex").slice(0, 24)}.${ext}`;
            const name = assetName(url.searchParams.get("name"), ext);
            const entry = await serialize(`${system}/assets`, async () => {
              const index = await readIndex();
              const known = index.find((candidate) => candidate.file === file);
              if (known) return known;
              await mkdir(assetsDir, { recursive: true });
              const temporary = join(assetsDir, `${file}.${process.pid}.tmp`);
              await writeFile(temporary, body);
              await rename(temporary, join(assetsDir, file));
              const added: AssetEntry = { file, name, type, kind, size: body.length, uploadedAt: new Date().toISOString() };
              await writeAtomic(indexPath, `${JSON.stringify({ assets: [...index, added] }, null, 2)}\n`);
              await commit(`uxms(${system}): add Builder ${kind} ${name.replace(/[\r\n]/g, " ")}`);
              return added;
            });
            return json(200, { ok: true, asset: entry });
          }
          if (parts.length === 5 && (req.method === "GET" || req.method === "HEAD")) {
            const file = action ?? "";
            if (!ASSET_FILE.test(file)) throw new HttpError(404, "Unknown asset");
            const path = join(assetsDir, file);
            let size: number;
            try {
              size = (await stat(path)).size;
            } catch {
              throw new HttpError(404, "Unknown asset");
            }
            const headers: Record<string, string> = {
              "content-type": ASSET_TYPES[file.slice(file.lastIndexOf(".") + 1)]!.type,
              "accept-ranges": "bytes",
              // Content-addressed: a file never changes under its name.
              "cache-control": "public, max-age=31536000, immutable",
              "x-content-type-options": "nosniff",
              "content-security-policy": "default-src 'none'; sandbox",
              "cross-origin-resource-policy": "cross-origin",
              ...(origin && origins.has(origin) ? { "access-control-allow-origin": origin, vary: "origin" } : {}),
            };
            const range = typeof req.headers.range === "string" ? /^bytes=(\d*)-(\d*)$/.exec(req.headers.range.trim()) : null;
            let start = 0;
            let end = size - 1;
            if (range && (range[1] || range[2])) {
              start = range[1] ? Number(range[1]) : Math.max(0, size - Number(range[2]));
              end = range[1] && range[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
              if (start > end || start >= size) {
                res.writeHead(416, { ...headers, "content-range": `bytes */${size}` });
                return void res.end();
              }
              res.writeHead(206, { ...headers, "content-range": `bytes ${start}-${end}/${size}`, "content-length": String(end - start + 1) });
            } else {
              res.writeHead(200, { ...headers, "content-length": String(size) });
            }
            if (req.method === "HEAD" || size === 0) return void res.end();
            await new Promise<void>((done) => {
              const stream = createReadStream(path, { start, end });
              // Headers are already sent, so a read error can only end the response.
              stream.on("error", () => {
                res.destroy();
                done();
              });
              res.on("close", () => {
                stream.destroy();
                done();
              });
              stream.pipe(res);
            });
            return;
          }
        }
        if ((BUILDER_CHANNELS as readonly string[]).includes(channel ?? "")) {
          const name = channel as BuilderChannel;
          const current = join(root, "builder", `${name}.json`);
          const historyDir = join(root, "builder", name);
          const historyPath = join(historyDir, "versions.json");
          const readHistory = async (): Promise<VersionEntry[]> => {
            const raw = await readOptional(historyPath);
            const parsed = raw ? (JSON.parse(raw) as { versions?: VersionEntry[] }) : undefined;
            return Array.isArray(parsed?.versions) ? parsed.versions : [];
          };
          /** Writes `doc` as the next version and the current document, records it, commits and notifies. */
          const publish = async (doc: PublishedDocument, message: (version: number) => string, restoredFrom?: number) => {
            const history = await readHistory();
            const version = (history.at(-1)?.version ?? 0) + 1;
            const publishedAt = new Date().toISOString();
            const note = typeof doc.note === "string" ? doc.note.slice(0, 240) : "";
            const content = `${JSON.stringify({ ...doc, version, publishedAt, note }, null, 2)}\n`;
            await writeAtomic(join(historyDir, versionFile(version)), content);
            await writeAtomic(current, content);
            const entry: VersionEntry = { version, publishedAt, note, ...(restoredFrom ? { restoredFrom } : {}), items: doc.items.length, pages: doc.pages?.length ?? 0 };
            await writeAtomic(historyPath, `${JSON.stringify({ versions: [...history, entry] }, null, 2)}\n`);
            await commit(message(version));
            for (const listener of builderSubscribers.get(system) ?? []) listener.write(`event: ${name}\ndata: ${JSON.stringify({ version })}\n\n`);
            return version;
          };
          if (parts.length === 4 && req.method === "GET") {
            const content = await readOptional(current);
            return content === undefined ? json(404, { error: `No ${name} published yet` }) : send(200, content);
          }
          if (parts.length === 4 && req.method === "POST") {
            const body = await readBody(req, limit);
            assertPublished(name, body);
            const version = await serialize(`${system}/${name}`, () => publish(body, (next) => `uxms(${system}): publish Builder ${name} v${next}`));
            return json(200, { ok: true, version });
          }
          if (action === "versions" && parts.length === 5 && req.method === "GET") return json(200, { versions: await readHistory() });
          if (action === "versions" && parts.length === 6 && req.method === "GET") {
            const match = VERSION_ID.exec(arg ?? "");
            if (!match) throw new HttpError(400, "Version ids look like v001");
            const content = await readOptional(join(historyDir, versionFile(Number(match[1]))));
            return content === undefined ? json(404, { error: "No such version" }) : send(200, content);
          }
          if (action === "restore" && parts.length === 5 && req.method === "POST") {
            const body = (await readBody(req, limit)) as { version?: unknown } | null;
            const wanted = body?.version;
            if (typeof wanted !== "number" || !Number.isInteger(wanted) || wanted < 1) throw new HttpError(422, "Expected { version }");
            const version = await serialize(`${system}/${name}`, async () => {
              const content = await readOptional(join(historyDir, versionFile(wanted)));
              if (content === undefined) throw new HttpError(404, "No such version");
              const doc = JSON.parse(content) as unknown;
              assertPublished(name, doc);
              return publish({ ...doc, note: `Restored v${wanted}` }, (next) => `uxms(${system}): restore Builder ${name} v${wanted} as v${next}`, wanted);
            });
            return json(200, { ok: true, version });
          }
        }
      }

      if (resource === "releases" && parts.length === 3) {
        const path = join(root, "releases.json");
        if (req.method === "GET") return send(200, (await readOptional(path)) ?? `${JSON.stringify({ schemaVersion: 1, releases: [], history: [] })}\n`);
        if (req.method === "PUT") {
          const body = await readBody(req, limit);
          assertReleaseState(body);
          await writeAtomic(path, `${JSON.stringify(body, null, 2)}\n`);
          const last = body.history.at(-1);
          await commit(`uxms(${system}): ${last ? `${last.action} ${last.releaseId} by ${last.by}` : "update releases"}`);
          return json(200, { ok: true });
        }
      }

      if (resource === "releases" && id && sub === "artifacts" && parts.length === 5 && req.method === "PUT") {
        if (!RELEASE_ID.test(id)) throw new HttpError(400, "Invalid release id");
        const body = (await readBody(req, limit)) as { files?: Record<string, unknown>; live?: unknown } | null;
        const files = body?.files;
        if (!files || typeof files !== "object") throw new HttpError(422, "Expected { files, live }");
        for (const [name, content] of Object.entries(files)) {
          if (!(ARTIFACT_NAMES as readonly string[]).includes(name)) throw new HttpError(422, `Unexpected artifact "${name}"`);
          if (typeof content !== "string") throw new HttpError(422, `Artifact "${name}" must be text`);
        }
        const releaseDir = join(root, "releases", id);
        for (const [name, content] of Object.entries(files)) await writeAtomic(join(releaseDir, name), content as string);
        if (body?.live === true) {
          await mkdir(join(root, "published"), { recursive: true });
          for (const name of Object.keys(files)) await copyFile(join(releaseDir, name), join(root, "published", name));
        }
        await commit(`uxms(${system}): ${body?.live === true ? `publish ${id}` : `store artifacts for ${id}`}`);
        return json(200, { ok: true });
      }

      if (resource === "published" && id && parts.length === 4 && req.method === "GET") {
        if (!(ARTIFACT_NAMES as readonly string[]).includes(id)) throw new HttpError(404, "Unknown artifact");
        const content = await readOptional(join(root, "published", id));
        if (content === undefined) throw new HttpError(404, "Nothing published yet");
        return send(200, content, CONTENT_TYPES[id.slice(id.lastIndexOf("."))]);
      }
      if (resource === "live" && (parts.length === 3 || (parts.length === 4 && id === "events"))) {
        const current = async () => live.get(system) ?? (await readOptional(join(root, "published", "configuration.json"))) ?? (await readOptional(join(root, "configuration.json")));
        if (id === "events" && req.method === "GET") {
          const initial = await current();
          return openStream(subscribers, initial === undefined ? ": no configuration yet\n\n" : sseEvent(initial));
        }
        if (parts.length === 3 && req.method === "GET") {
          const content = await current();
          return content === undefined ? json(404, { error: "No live configuration" }) : send(200, content);
        }
        if (parts.length === 3 && req.method === "PUT") {
          const body = await readBody(req, limit);
          assertConfiguration(body);
          const content = JSON.stringify(body);
          live.set(system, content);
          for (const listener of subscribers.get(system) ?? []) listener.write(sseEvent(content));
          return json(200, { ok: true, listeners: subscribers.get(system)?.size ?? 0 });
        }
      }

      throw new HttpError(404, "Not found");
    } catch (error) {
      const status = error instanceof HttpError ? error.status : 500;
      json(status, { error: error instanceof Error ? error.message : String(error) });
    }
  };
}
