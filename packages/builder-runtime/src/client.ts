import { parseLibrary, parseSite, type LibraryDocument, type SiteDocument } from "./documents.js";

/**
 * Reading what Builder published, for any app (Studio's pattern catalog, a site renderer). The
 * config server URL follows the same `uxms.configServer` override as Studio and Builder; an empty
 * override turns the link off.
 */
export const DEFAULT_BUILDER_SERVER_URL = "http://127.0.0.1:6010";
export const BUILDER_SERVER_KEY = "uxms.configServer";
const SYSTEM_ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function builderServerUrl(storage?: { getItem(key: string): string | null }): string | undefined {
  try {
    const override = storage?.getItem(BUILDER_SERVER_KEY);
    if (override !== null && override !== undefined) return override.trim() ? override.trim().replace(/\/+$/, "") : undefined;
  } catch {
    // Storage may be unavailable (private mode); keep the default.
  }
  return DEFAULT_BUILDER_SERVER_URL;
}

type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export interface FetchOptions {
  fetch?: FetchLike;
  timeoutMs?: number;
}

async function getJson(url: string, options: FetchOptions): Promise<unknown | undefined> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? 2500);
  try {
    const response = await (options.fetch ?? ((input, init) => fetch(input, init)))(url, { signal: controller.signal });
    if (!response.ok) return undefined;
    return await response.json();
  } finally {
    clearTimeout(timer);
  }
}

function channelUrl(baseUrl: string, systemId: string, path: string): string {
  if (!SYSTEM_ID.test(systemId)) throw new Error(`Invalid system id "${systemId}"`);
  return `${baseUrl.replace(/\/+$/, "")}/api/${systemId}/builder/${path}`;
}

/** The published library of a system, or undefined when none is published (or the server is off). */
export async function fetchPublishedLibrary(baseUrl: string, systemId: string, options: FetchOptions = {}): Promise<LibraryDocument | undefined> {
  return parseLibrary(await getJson(channelUrl(baseUrl, systemId, "library"), options), systemId);
}

/** Where the config server serves a system's uploaded media; pass it to the renderer as `assetBase`. */
export function builderAssetBase(baseUrl: string, systemId: string): string {
  return channelUrl(baseUrl, systemId, "assets/");
}

export async function fetchPublishedSite(baseUrl: string, systemId: string, options: FetchOptions = {}): Promise<SiteDocument | undefined> {
  return parseSite(await getJson(channelUrl(baseUrl, systemId, "site"), options), systemId);
}

/** Calls `onPublish` whenever Builder publishes or restores a library or site version for the system. */
export function subscribePublished(baseUrl: string, systemId: string, onPublish: (channel: "library" | "site", version: number) => void): () => void {
  if (typeof EventSource === "undefined") return () => {};
  const source = new EventSource(channelUrl(baseUrl, systemId, "events"));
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
