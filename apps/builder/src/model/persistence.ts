import { parseLibrary, parseSite, type LibraryDocument, type SiteDocument } from "@uxms/builder-runtime";
import { migrateConfiguration } from "@uxms/configuration-compiler";
import type { StudioConfiguration } from "@uxms/validation-engine";
import { parseAssets, type StoredAsset } from "./media.js";
import { parseWorkspace, type Workspace } from "./workspace.js";

/**
 * Persistence and the link to the design system. Workspaces are saved locally on every change and
 * to the config server when it runs. Values come from the server's live channel (Studio pushes every
 * draft there), so a value changed in Studio restyles Builder immediately. Builder publishes its
 * library and site back into the design system's folder as numbered versions.
 */
/** Same override key as the Studio panel, so one setting points Studio, Builder and sites at the same server. */
export { BUILDER_SERVER_KEY as CONFIG_SERVER_KEY, DEFAULT_BUILDER_SERVER_URL as DEFAULT_CONFIG_SERVER_URL, builderServerUrl as configServerUrl } from "@uxms/builder-runtime";
export const PREFS_KEY = "uxms.builder.prefs.v1";
export const workspaceKey = (systemId: string) => `uxms.builder.${systemId}.workspace.v1`;
/** Where the first editor build kept workspaces; read once when no Builder workspace exists. */
const legacyWorkspaceKey = (systemId: string) => `uxms.editor.${systemId}.workspace.v1`;

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export function loadLocalWorkspace(storage: StorageLike, systemId: string): Workspace | undefined {
  try {
    const raw = storage.getItem(workspaceKey(systemId)) ?? storage.getItem(legacyWorkspaceKey(systemId));
    return raw ? parseWorkspace(JSON.parse(raw), systemId) : undefined;
  } catch {
    return undefined;
  }
}

/** False when storage is full or unavailable; the caller reports it instead of losing work silently. */
export function saveLocalWorkspace(storage: StorageLike, workspace: Workspace): boolean {
  try {
    storage.setItem(workspaceKey(workspace.systemId), JSON.stringify(workspace));
    return true;
  } catch {
    return false;
  }
}

/** The newer of two copies: higher revision, then later update time. */
export function newerWorkspace(a: Workspace | undefined, b: Workspace | undefined): Workspace | undefined {
  if (!a || !b) return a ?? b;
  if (a.revision !== b.revision) return a.revision > b.revision ? a : b;
  return Date.parse(a.updatedAt) >= Date.parse(b.updatedAt) ? a : b;
}

export function toConfiguration(input: unknown, systemId: string): StudioConfiguration | undefined {
  if (typeof input !== "object" || input === null) return undefined;
  try {
    const migrated = migrateConfiguration(input) as StudioConfiguration;
    return { ...migrated, systemId };
  } catch {
    return undefined;
  }
}

export type LinkState = "connecting" | "live" | "offline" | "disabled";
export type PublishChannel = "library" | "site";

/** One entry of a channel's version history, newest last. */
export interface PublishedVersion {
  version: number;
  publishedAt: string;
  note: string;
  /** Set when the version restored an earlier one. */
  restoredFrom?: number;
  items: number;
  pages: number;
}

function parseVersions(value: unknown): PublishedVersion[] {
  const list = typeof value === "object" && value !== null && Array.isArray((value as { versions?: unknown }).versions) ? (value as { versions: unknown[] }).versions : [];
  return list.flatMap((entry): PublishedVersion[] => {
    if (typeof entry !== "object" || entry === null) return [];
    const record = entry as Record<string, unknown>;
    if (typeof record["version"] !== "number") return [];
    return [{
      version: record["version"],
      publishedAt: typeof record["publishedAt"] === "string" ? record["publishedAt"] : "",
      note: typeof record["note"] === "string" ? record["note"].slice(0, 240) : "",
      ...(typeof record["restoredFrom"] === "number" ? { restoredFrom: record["restoredFrom"] } : {}),
      items: typeof record["items"] === "number" ? record["items"] : 0,
      pages: typeof record["pages"] === "number" ? record["pages"] : 0,
    }];
  });
}

type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export class ConfigServerClient {
  readonly baseUrl: string;
  readonly #fetch: FetchLike;

  constructor(baseUrl: string, fetchImpl: FetchLike = (input, init) => fetch(input, init)) {
    this.baseUrl = baseUrl.replace(/\/+$/, "");
    this.#fetch = fetchImpl;
  }

  #url(systemId: string, resource: string): string {
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(systemId)) throw new Error(`Invalid system id "${systemId}"`);
    return `${this.baseUrl}/api/${systemId}/${resource}`;
  }

  async #request(url: string, init: RequestInit = {}, timeoutMs = 4000): Promise<Response> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      return await this.#fetch(url, { ...init, signal: controller.signal });
    } finally {
      clearTimeout(timer);
    }
  }

  async #json(url: string): Promise<unknown | undefined> {
    const response = await this.#request(url);
    if (response.status === 404) return undefined;
    if (!response.ok) throw new Error(`${url} answered ${response.status}`);
    return response.json();
  }

  async #send(url: string, body: unknown, method: "PUT" | "POST" = "PUT"): Promise<unknown> {
    const response = await this.#request(url, { method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) }, 10000);
    let payload: unknown;
    try {
      payload = await response.json();
    } catch {
      payload = undefined;
    }
    if (!response.ok) throw new Error(`The config server refused it: ${(payload as { error?: string } | undefined)?.error ?? response.status}`);
    return payload;
  }

  async health(): Promise<boolean> {
    try {
      const response = await this.#request(`${this.baseUrl}/api/health`, {}, 1500);
      return response.ok;
    } catch {
      return false;
    }
  }

  /** What Studio currently shows: the live draft, else the published, else the saved configuration. */
  async getLive(systemId: string): Promise<StudioConfiguration | undefined> {
    return toConfiguration(await this.#json(this.#url(systemId, "live")), systemId);
  }

  /** The configuration applications use: the published release, else the saved configuration. */
  async getPublishedConfiguration(systemId: string): Promise<StudioConfiguration | undefined> {
    const published = await this.#json(this.#url(systemId, "published/configuration.json"));
    return toConfiguration(published ?? (await this.#json(this.#url(systemId, "configuration"))), systemId);
  }

  async getWorkspace(systemId: string): Promise<Workspace | undefined> {
    const raw = await this.#json(this.#url(systemId, "builder/workspace"));
    return raw === undefined ? undefined : parseWorkspace(raw, systemId);
  }

  async putWorkspace(workspace: Workspace): Promise<void> {
    await this.#send(this.#url(workspace.systemId, "builder/workspace"), workspace);
  }

  /** Publishes a new version; the server numbers it and returns the number. */
  async publish(systemId: string, channel: PublishChannel, document: LibraryDocument | SiteDocument): Promise<number> {
    const result = (await this.#send(this.#url(systemId, `builder/${channel}`), document, "POST")) as { version?: unknown } | undefined;
    if (typeof result?.version !== "number") throw new Error("The config server did not return a version.");
    return result.version;
  }

  async getLibrary(systemId: string): Promise<LibraryDocument | undefined> {
    return parseLibrary(await this.#json(this.#url(systemId, "builder/library")), systemId);
  }

  async getSite(systemId: string): Promise<SiteDocument | undefined> {
    return parseSite(await this.#json(this.#url(systemId, "builder/site")), systemId);
  }

  async versions(systemId: string, channel: PublishChannel): Promise<PublishedVersion[]> {
    return parseVersions(await this.#json(this.#url(systemId, `builder/${channel}/versions`)));
  }

  /** Restores an earlier version by publishing it again as the newest version. */
  async restore(systemId: string, channel: PublishChannel, version: number): Promise<number> {
    const result = (await this.#send(this.#url(systemId, `builder/${channel}/restore`), { version }, "POST")) as { version?: unknown } | undefined;
    if (typeof result?.version !== "number") throw new Error("The config server did not return a version.");
    return result.version;
  }

  /** Where the server serves the system's uploaded media; renderers take it as `assetBase`. */
  assetBase(systemId: string): string {
    return this.#url(systemId, "builder/assets/");
  }

  /** Uploaded media, newest first. */
  async listAssets(systemId: string): Promise<StoredAsset[]> {
    return parseAssets(await this.#json(this.#url(systemId, "builder/assets")));
  }

  /** Stores a media file. The server identifies it by its content and names it by its hash, so uploads are idempotent. */
  async uploadAsset(systemId: string, file: Blob, name: string): Promise<StoredAsset> {
    const response = await this.#request(`${this.#url(systemId, "builder/assets")}?name=${encodeURIComponent(name)}`, {
      method: "POST",
      headers: { "content-type": file.type || "application/octet-stream" },
      body: file,
    }, 120000);
    let payload: unknown;
    try {
      payload = await response.json();
    } catch {
      payload = undefined;
    }
    if (!response.ok) throw new Error((payload as { error?: string } | undefined)?.error ?? `The config server answered ${response.status}.`);
    const [asset] = parseAssets({ assets: [(payload as { asset?: unknown } | undefined)?.asset] });
    if (!asset) throw new Error("The config server did not return the stored file.");
    return asset;
  }

  /** Live configuration events from Studio; returns an unsubscribe function. */
  subscribe(systemId: string, onConfiguration: (configuration: StudioConfiguration) => void, onState: (state: LinkState) => void): () => void {
    if (typeof EventSource === "undefined") return () => {};
    const source = new EventSource(this.#url(systemId, "live/events"));
    source.addEventListener("open", () => onState("live"));
    source.addEventListener("error", () => onState(source.readyState === EventSource.CLOSED ? "offline" : "connecting"));
    source.addEventListener("configuration", (event) => {
      try {
        const configuration = toConfiguration(JSON.parse((event as MessageEvent<string>).data), systemId);
        if (configuration) onConfiguration(configuration);
      } catch {
        // Ignore malformed events; the next one replaces the state.
      }
    });
    return () => source.close();
  }

  /** Builder publish events (`library`, `site`) for this system; returns an unsubscribe function. */
  subscribeBuilder(systemId: string, onPublish: (channel: PublishChannel, version: number) => void): () => void {
    if (typeof EventSource === "undefined") return () => {};
    const source = new EventSource(this.#url(systemId, "builder/events"));
    for (const channel of ["library", "site"] as const) {
      source.addEventListener(channel, (event) => {
        try {
          const data = JSON.parse((event as MessageEvent<string>).data) as { version?: unknown };
          if (typeof data.version === "number") onPublish(channel, data.version);
        } catch {
          // Ignore malformed events.
        }
      });
    }
    return () => source.close();
  }
}
