import { assetFile } from "@uxms/builder-runtime";
import type { MediaKind } from "@uxms/property-registry";
import { formatBytes, type DesignerMediaAsset, type DesignerMediaLibrary } from "@uxms/storybook-addon-studio/inspector";
import type { ConfigServerClient, LinkState } from "./persistence.js";

/**
 * Images, videos and captions uploaded through Builder. The config server keeps them in the design system's folder
 * (`builder/assets/<hash>.<ext>`, committed like saves); documents reference them as `asset:<file>`, and every
 * renderer resolves that against the server's asset address, so a page does not depend on where the server runs.
 */
export interface StoredAsset {
  file: string;
  name: string;
  kind: MediaKind;
  type: string;
  size: number;
  uploadedAt: string;
}

const FILE = /^[a-f0-9]{24}\.(png|jpg|gif|webp|avif|mp4|webm|vtt)$/;
const KINDS: readonly MediaKind[] = ["image", "video", "captions"];

export function parseAssets(value: unknown): StoredAsset[] {
  const list = typeof value === "object" && value !== null && Array.isArray((value as { assets?: unknown }).assets) ? (value as { assets: unknown[] }).assets : [];
  return list.flatMap((entry): StoredAsset[] => {
    if (typeof entry !== "object" || entry === null) return [];
    const record = entry as Record<string, unknown>;
    const file = record["file"];
    const kind = record["kind"];
    if (typeof file !== "string" || !FILE.test(file) || !KINDS.includes(kind as MediaKind)) return [];
    return [{
      file,
      name: typeof record["name"] === "string" && record["name"].trim() ? record["name"].slice(0, 120) : file,
      kind: kind as MediaKind,
      type: typeof record["type"] === "string" ? record["type"] : "",
      size: typeof record["size"] === "number" ? record["size"] : 0,
      uploadedAt: typeof record["uploadedAt"] === "string" ? record["uploadedAt"] : "",
    }];
  });
}

const LIMITS: Record<MediaKind, number> = { image: 10 * 1024 * 1024, video: 50 * 1024 * 1024, captions: 1024 * 1024 };
const TYPES: Record<MediaKind, RegExp> = { image: /^image\/(png|jpeg|gif|webp|avif)$/, video: /^video\/(mp4|webm)$/, captions: /^text\/vtt$/ };
const EXTENSIONS: Record<MediaKind, RegExp> = { image: /\.(png|jpe?g|gif|webp|avif)$/i, video: /\.(mp4|m4v|webm)$/i, captions: /\.vtt$/i };
const ARTICLE: Record<MediaKind, string> = { image: "an image", video: "a video", captions: "a captions file" };

/** The kind of media a dropped or chosen file is, from its type or name. */
export function mediaKindOf(file: { name: string; type: string }): MediaKind | undefined {
  return KINDS.find((kind) => TYPES[kind].test(file.type) || EXTENSIONS[kind].test(file.name));
}

/** Why a file cannot be uploaded as `kind`, in words people can act on; the server checks the content again. */
export function mediaFileProblem(file: { name: string; type: string; size: number }, kind: MediaKind): string | undefined {
  if (!TYPES[kind].test(file.type) && !EXTENSIONS[kind].test(file.name)) {
    return kind === "image" ? `${file.name} is not a PNG, JPEG, GIF, WebP or AVIF image.` : kind === "video" ? `${file.name} is not an MP4 or WebM video.` : `${file.name} is not a WebVTT captions file (.vtt).`;
  }
  if (file.size > LIMITS[kind]) return `${file.name} is ${formatBytes(file.size)}; ${kind === "captions" ? "captions files" : `${kind}s`} can be at most ${formatBytes(LIMITS[kind])}.`;
  return undefined;
}

const PREVIEWABLE = /^(https?:\/\/|\/(?!\/)|\.\.?\/)/i;

export interface MediaLibraryOptions {
  client: ConfigServerClient | undefined;
  systemId: string;
  link: LinkState;
  /** Files known so far (for names); refreshed by the caller. */
  assets: readonly StoredAsset[];
  onStored(asset: StoredAsset): void;
  /** Every stored file, each time the library is listed. */
  onListed(assets: readonly StoredAsset[]): void;
}

/** The inspector's media library: previews, names, uploads and the uploaded files, on the config server. */
export function createMediaLibrary({ client, systemId, link, assets, onStored, onListed }: MediaLibraryOptions): DesignerMediaLibrary {
  const base = client?.assetBase(systemId);
  const names = new Map(assets.map((asset) => [asset.file, asset.name]));
  const toAsset = (stored: StoredAsset): DesignerMediaAsset => ({ value: `asset:${stored.file}`, url: `${base}${stored.file}`, name: stored.name, kind: stored.kind, size: stored.size });
  const library: DesignerMediaLibrary = {
    resolve: (value) => {
      const file = assetFile(value);
      if (file) return base ? `${base}${file}` : undefined;
      return PREVIEWABLE.test(value) ? value : undefined;
    },
    label: (value) => {
      const file = assetFile(value);
      return file ? names.get(file) ?? "Uploaded file" : undefined;
    },
  };
  if (!client || link !== "live") {
    return { ...library, unavailable: client ? "Start the config server (npm run config-server) to upload files. Links work meanwhile." : "Uploads need a config server; paste links instead." };
  }
  return {
    ...library,
    upload: async (file, kind) => {
      const problem = mediaFileProblem(file, kind);
      if (problem) throw new Error(problem);
      const stored = await client.uploadAsset(systemId, file, file.name);
      onStored(stored);
      if (stored.kind !== kind) throw new Error(`${file.name} is ${ARTICLE[stored.kind]}, not ${ARTICLE[kind]}. It was added to the library.`);
      return toAsset(stored);
    },
    list: async (kind) => {
      const stored = await client.listAssets(systemId);
      onListed(stored);
      return stored.filter((entry) => entry.kind === kind).map(toAsset);
    },
  };
}
