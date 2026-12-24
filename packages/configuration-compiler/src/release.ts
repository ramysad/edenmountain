import type { Actor } from "@uxms/token-registry";
import { COLOR_MODES } from "@uxms/token-registry";
import { resolvedCssValue } from "@uxms/token-resolver";
import type { StudioConfiguration, ValidationIssue } from "@uxms/validation-engine";
import type { StudioContext } from "./context.js";
import { canonicalJson, configurationHash } from "./hash.js";
import { exportConfigurationJson } from "./persistence.js";
import { compileTheme, exportCss } from "./tokens.js";

export type ReleaseStatus = "submitted" | "approved" | "rejected" | "published" | "superseded";
export type ReleaseAction = "submit" | "approve" | "reject" | "publish" | "rollback";

export interface ImpactReport {
  /** Releases are compared with the release that was live when they were submitted. */
  baseline: string | undefined;
  changedSettings: string[];
  changedTokens: number;
  affectedComponents: string[];
  themesCompared: number;
}

export interface ReleaseRecord {
  id: string;
  configurationId: string;
  revision: number;
  hash: string;
  status: ReleaseStatus;
  note: string;
  submittedBy: string;
  submittedAt: string;
  reviewedBy?: string;
  reviewedAt?: string;
  reviewNote?: string;
  publishedBy?: string;
  publishedAt?: string;
  configuration: StudioConfiguration;
  impact: ImpactReport;
}

export interface ReleaseEvent {
  releaseId: string;
  action: ReleaseAction;
  by: string;
  at: string;
  note?: string;
}

export interface ReleaseState {
  schemaVersion: 1;
  releases: ReleaseRecord[];
  /** Release currently live; rollback moves this pointer to an earlier published release. */
  publishedId: string | undefined;
  history: ReleaseEvent[];
}

export class ReleaseError extends Error {
  override name = "ReleaseError";
}

export function createReleaseState(): ReleaseState {
  return { schemaVersion: 1, releases: [], publishedId: undefined, history: [] };
}

const requireAdmin = (actor: Actor, action: string) => {
  if (actor.role !== "admin") throw new ReleaseError(`Only administrators can ${action} releases.`);
};

function find(state: ReleaseState, id: string): ReleaseRecord {
  const release = state.releases.find((r) => r.id === id);
  if (!release) throw new ReleaseError(`Unknown release "${id}".`);
  return release;
}

function update(state: ReleaseState, id: string, patch: Partial<ReleaseRecord>, event: ReleaseEvent): ReleaseState {
  return { ...state, releases: state.releases.map((r) => (r.id === id ? { ...r, ...patch } : r)), history: [...state.history, event] };
}

const SETTING_KEYS = ["tokens", "foundations", "properties", "recipes", "composition", "authoredComponents", "registry", "typography"] as const;

function flattenSettings(config: StudioConfiguration | undefined): Map<string, string> {
  const out = new Map<string, string>();
  const walk = (value: unknown, path: string) => {
    if (value && typeof value === "object" && !Array.isArray(value)) {
      for (const [key, child] of Object.entries(value)) walk(child, path ? `${path}.${key}` : key);
    } else if (value !== undefined) out.set(path, canonicalJson(value));
  };
  if (config) for (const key of SETTING_KEYS) walk(config[key], key);
  return out;
}

/**
 * What a release changes relative to a baseline: the authored settings that differ, the number of
 * resolved tokens that change in any theme and mode, and the components whose tokens or
 * component-layer properties change.
 */
export function releaseImpact(next: StudioConfiguration, baseline: StudioConfiguration | undefined, ctx: StudioContext, baselineId?: string): ImpactReport {
  const before = flattenSettings(baseline);
  const after = flattenSettings(next);
  const changedSettings = [...new Set([...before.keys(), ...after.keys()])].filter((key) => before.get(key) !== after.get(key)).sort();
  const changedPaths = new Set<string>();
  let themesCompared = 0;
  for (const theme of ctx.themes) {
    for (const mode of COLOR_MODES) {
      themesCompared++;
      const target = { themeId: theme.id, mode, density: "comfortable" as const };
      const a = compileTheme(target, baseline ?? { tokens: {} }, ctx);
      const b = compileTheme(target, next, ctx);
      for (const path of new Set([...a.tokens.keys(), ...b.tokens.keys()])) {
        if (resolvedCssValue(a, path) !== resolvedCssValue(b, path)) changedPaths.add(path);
      }
    }
  }
  const components = new Set<string>();
  for (const path of changedPaths) {
    const match = /^component\.([a-z0-9-]+)\./.exec(path);
    if (match) components.add(match[1]!);
  }
  for (const key of changedSettings) {
    const match = /^(?:properties\.components|recipes|properties\.breakpoints\.[^.]+\.components)\.([a-z0-9-]+)/.exec(key);
    if (match) components.add(match[1]!);
    if (key.startsWith("properties.global") || /^properties\.breakpoints\.[^.]+\.global/.test(key)) {
      const property = key.split(".").at(-1)!;
      for (const c of ctx.components.list()) if (c.properties.some((p) => p.property === property && p.inheritable)) components.add(c.id);
    }
  }
  return { baseline: baselineId, changedSettings, changedTokens: changedPaths.size, affectedComponents: [...components].sort(), themesCompared };
}

export function publishedRelease(state: ReleaseState): ReleaseRecord | undefined {
  return state.publishedId ? state.releases.find((r) => r.id === state.publishedId) : undefined;
}

/** Submits a saved, valid configuration revision for review. */
export function submitRelease(
  state: ReleaseState,
  config: StudioConfiguration,
  ctx: StudioContext,
  actor: Actor,
  options: { note?: string; issues?: ValidationIssue[]; now?: Date } = {},
): ReleaseState {
  if (config.revision < 1) throw new ReleaseError("Save the configuration before submitting it for release.");
  const errors = (options.issues ?? []).filter((i) => i.severity === "error");
  if (errors.length) throw new ReleaseError(`Fix ${errors.length} validation error(s) before submitting.`);
  const hash = configurationHash(config);
  if (state.releases.some((r) => r.hash === hash && (r.status === "submitted" || r.status === "approved"))) {
    throw new ReleaseError("This revision is already awaiting review or publication.");
  }
  const live = publishedRelease(state);
  if (live?.hash === hash) throw new ReleaseError("This revision is already live.");
  const at = (options.now ?? new Date()).toISOString();
  const id = `r${String(state.releases.length + 1).padStart(3, "0")}`;
  const release: ReleaseRecord = {
    id,
    configurationId: config.id,
    revision: config.revision,
    hash,
    status: "submitted",
    note: options.note?.trim() ?? "",
    submittedBy: actor.id,
    submittedAt: at,
    configuration: config,
    impact: releaseImpact(config, live?.configuration, ctx, live?.id),
  };
  return { ...state, releases: [...state.releases, release], history: [...state.history, { releaseId: id, action: "submit", by: actor.id, at, ...(release.note ? { note: release.note } : {}) }] };
}

export function approveRelease(state: ReleaseState, id: string, actor: Actor, options: { note?: string; now?: Date } = {}): ReleaseState {
  requireAdmin(actor, "approve");
  const release = find(state, id);
  if (release.status !== "submitted") throw new ReleaseError(`Release ${id} is ${release.status}; only submitted releases can be approved.`);
  const at = (options.now ?? new Date()).toISOString();
  const note = options.note?.trim();
  return update(state, id, { status: "approved", reviewedBy: actor.id, reviewedAt: at, ...(note ? { reviewNote: note } : {}) }, { releaseId: id, action: "approve", by: actor.id, at, ...(note ? { note } : {}) });
}

export function rejectRelease(state: ReleaseState, id: string, actor: Actor, options: { note?: string; now?: Date } = {}): ReleaseState {
  requireAdmin(actor, "reject");
  const release = find(state, id);
  if (release.status !== "submitted" && release.status !== "approved") throw new ReleaseError(`Release ${id} is ${release.status} and cannot be rejected.`);
  const note = options.note?.trim();
  if (!note) throw new ReleaseError("Explain why the release is rejected.");
  const at = (options.now ?? new Date()).toISOString();
  return update(state, id, { status: "rejected", reviewedBy: actor.id, reviewedAt: at, reviewNote: note }, { releaseId: id, action: "reject", by: actor.id, at, note });
}

export function publishRelease(state: ReleaseState, id: string, actor: Actor, options: { now?: Date } = {}): ReleaseState {
  requireAdmin(actor, "publish");
  const release = find(state, id);
  if (release.status !== "approved") throw new ReleaseError(`Release ${id} is ${release.status}; approve it before publishing.`);
  const at = (options.now ?? new Date()).toISOString();
  const previous = state.publishedId;
  const releases = state.releases.map((r) =>
    r.id === id ? { ...r, status: "published" as const, publishedBy: actor.id, publishedAt: at } : r.id === previous ? { ...r, status: "superseded" as const } : r,
  );
  return { ...state, releases, publishedId: id, history: [...state.history, { releaseId: id, action: "publish", by: actor.id, at }] };
}

/** Makes an earlier published release live again. The audit history keeps every step. */
export function rollbackRelease(state: ReleaseState, id: string, actor: Actor, options: { note?: string; now?: Date } = {}): ReleaseState {
  requireAdmin(actor, "roll back");
  const target = find(state, id);
  if (!target.publishedAt) throw new ReleaseError(`Release ${id} was never published, so it cannot be restored.`);
  if (state.publishedId === id) throw new ReleaseError(`Release ${id} is already live.`);
  const at = (options.now ?? new Date()).toISOString();
  const previous = state.publishedId;
  const releases = state.releases.map((r) => (r.id === id ? { ...r, status: "published" as const } : r.id === previous ? { ...r, status: "superseded" as const } : r));
  const note = options.note?.trim();
  return { ...state, releases, publishedId: id, history: [...state.history, { releaseId: id, action: "rollback", by: actor.id, at, ...(note ? { note } : {}) }] };
}

export interface ReleaseArtifacts {
  "tokens.css": string;
  "configuration.json": string;
  "tokens.json": string;
  "manifest.json": string;
}

export const RELEASE_ARTIFACT_NAMES = ["tokens.css", "configuration.json", "tokens.json", "manifest.json"] as const;

/** Deterministic distribution files for a release (no timestamps besides the release record). */
export function releaseArtifacts(release: ReleaseRecord, ctx: StudioContext, generator = "UX/UI Master Studio"): ReleaseArtifacts {
  const config = release.configuration;
  const themes: Record<string, Record<string, Record<string, string>>> = {};
  for (const theme of ctx.themes) {
    themes[theme.id] = {};
    for (const mode of COLOR_MODES) {
      const result = compileTheme({ themeId: theme.id, mode, density: "comfortable" }, config, ctx);
      themes[theme.id]![mode] = Object.fromEntries([...result.tokens.keys()].sort().flatMap((path) => {
        const value = resolvedCssValue(result, path);
        return value === undefined ? [] : [[path, value]];
      }));
    }
  }
  const manifest = {
    release: release.id,
    configuration: { id: config.id, name: config.name, revision: config.revision, hash: release.hash },
    system: config.systemId ?? "studio",
    publishedAt: release.publishedAt,
    themes: ctx.themes.map((t) => t.id),
    modes: COLOR_MODES,
    components: ctx.components.list().map((c) => c.id),
    files: RELEASE_ARTIFACT_NAMES,
    generator,
  };
  return {
    "tokens.css": exportCss(config, ctx, { generator: `${generator} · release ${release.id}` }),
    "configuration.json": exportConfigurationJson(config),
    "tokens.json": `${JSON.stringify(themes, null, 2)}\n`,
    "manifest.json": `${JSON.stringify(manifest, null, 2)}\n`,
  };
}

/* Storage ------------------------------------------------------------------------------------ */

export interface ReleaseStorage {
  readonly kind: "memory" | "browser" | "server";
  readonly label: string;
  load(): Promise<ReleaseState>;
  save(state: ReleaseState): Promise<void>;
  /** Stores release files; `live` also replaces the stable published copy. */
  writeArtifacts?(releaseId: string, files: ReleaseArtifacts, live: boolean): Promise<void>;
}

function parseState(raw: string | null | undefined): ReleaseState {
  if (!raw) return createReleaseState();
  const parsed = JSON.parse(raw) as ReleaseState;
  if (parsed.schemaVersion !== 1 || !Array.isArray(parsed.releases)) throw new ReleaseError("Unsupported release history format.");
  return parsed;
}

export class MemoryReleaseStorage implements ReleaseStorage {
  readonly kind = "memory" as const;
  readonly label = "In memory";
  state = createReleaseState();
  artifacts = new Map<string, ReleaseArtifacts>();
  live: string | undefined;
  async load() {
    return this.state;
  }
  async save(state: ReleaseState) {
    this.state = state;
  }
  async writeArtifacts(releaseId: string, files: ReleaseArtifacts, live: boolean) {
    this.artifacts.set(releaseId, files);
    if (live) this.live = releaseId;
  }
}

export interface KeyValueLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

/** Release history in browser storage; artifacts are downloaded rather than stored. */
export class BrowserReleaseStorage implements ReleaseStorage {
  readonly kind = "browser" as const;
  readonly label = "This browser (localStorage)";
  constructor(private readonly storage: KeyValueLike, private readonly key: string) {}
  async load() {
    return parseState(this.storage.getItem(this.key));
  }
  async save(state: ReleaseState) {
    this.storage.setItem(this.key, JSON.stringify(state));
  }
}

/** Client for the local configuration server (`npm run config-server`). */
export class HttpReleaseStorage implements ReleaseStorage {
  readonly kind = "server" as const;
  readonly label: string;
  constructor(private readonly baseUrl: string, private readonly systemId: string, private readonly fetchImpl: typeof fetch = (...args) => fetch(...args)) {
    this.label = `Configuration server (${baseUrl})`;
  }
  #url(path: string) {
    return `${this.baseUrl.replace(/\/$/, "")}/api/${encodeURIComponent(this.systemId)}/${path}`;
  }
  async #send(path: string, init?: RequestInit) {
    const response = await this.fetchImpl(this.#url(path), { ...init, headers: { "content-type": "application/json", ...(init?.headers ?? {}) } });
    if (!response.ok) throw new ReleaseError(`Server responded ${response.status}: ${await response.text()}`);
    return response;
  }
  async load() {
    return parseState(await (await this.#send("releases")).text());
  }
  async save(state: ReleaseState) {
    await this.#send("releases", { method: "PUT", body: JSON.stringify(state) });
  }
  async writeArtifacts(releaseId: string, files: ReleaseArtifacts, live: boolean) {
    await this.#send(`releases/${encodeURIComponent(releaseId)}/artifacts`, { method: "PUT", body: JSON.stringify({ files, live }) });
  }

  /** Mirrors a saved configuration revision into the server's data directory. */
  async saveConfiguration(config: StudioConfiguration) {
    await this.#send("configuration", { method: "PUT", body: JSON.stringify(config) });
  }

  /** Resolves to the server storage when the server answers its health check, otherwise undefined. */
  static async detect(baseUrl: string, systemId: string, fetchImpl: typeof fetch = (...args) => fetch(...args), timeoutMs = 800): Promise<HttpReleaseStorage | undefined> {
    const controller = typeof AbortController === "function" ? new AbortController() : undefined;
    const timer = setTimeout(() => controller?.abort(), timeoutMs);
    try {
      const response = await fetchImpl(`${baseUrl.replace(/\/$/, "")}/api/health`, controller ? { signal: controller.signal } : {});
      return response.ok ? new HttpReleaseStorage(baseUrl, systemId, fetchImpl) : undefined;
    } catch {
      return undefined;
    } finally {
      clearTimeout(timer);
    }
  }
}
