import React, { createContext, useContext, useEffect, useRef, useState } from "react";
import type { MediaKind } from "@uxms/property-registry";

/** A stored file a media field can use. */
export interface DesignerMediaAsset {
  /** What the field saves: an `asset:` reference or a URL. */
  value: string;
  /** Address the browser loads for previews. */
  url: string;
  name: string;
  kind: MediaKind;
  size: number;
}

/**
 * Where media fields get files: previews of stored values, uploads and the files uploaded before. Hosts that keep
 * files (Builder, with the config server) provide it; without it a field takes a link and previews web addresses.
 */
export interface DesignerMediaLibrary {
  /** Loadable address of a stored value; undefined when it cannot be shown. */
  resolve(value: string): string | undefined;
  /** File name of a stored value, shown instead of its reference. */
  label?(value: string): string | undefined;
  upload?(file: File, kind: MediaKind): Promise<DesignerMediaAsset>;
  list?(kind: MediaKind): Promise<DesignerMediaAsset[]>;
  /** Why uploads are off right now (for example, the config server is not running). */
  unavailable?: string;
}

export const DesignerMediaContext = createContext<DesignerMediaLibrary | undefined>(undefined);

const ACCEPT: Record<MediaKind, string> = {
  image: "image/png,image/jpeg,image/gif,image/webp,image/avif",
  video: "video/mp4,video/webm",
  captions: "text/vtt,.vtt",
};
const NOUN: Record<MediaKind, string> = { image: "image", video: "video", captions: "captions file" };
const NOUNS: Record<MediaKind, string> = { image: "images", video: "videos", captions: "captions files" };

/** Web addresses and site paths preview as they are; other schemes are never loaded. */
const previewable = (value: string) => /^(https?:\/\/|\/(?!\/)|\.\.?\/)/i.test(value);
const isReference = (value: string) => /^asset:/i.test(value);

export function formatBytes(size: number): string {
  if (!Number.isFinite(size) || size < 0) return "";
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${Math.round(size / 1024)} KB`;
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}

function Thumbnail({ kind, url }: { kind: MediaKind; url: string }) {
  if (kind === "image") return <img src={url} alt="" loading="lazy" decoding="async" />;
  if (kind === "video") return <video src={url} muted playsInline preload="metadata" />;
  return <span className="designer-media-file">VTT</span>;
}

/**
 * A media address field: a preview, a link input and, when the host keeps files, Upload (or drop a file on the
 * field) and Library. Uploaded files are saved as references the host resolves; links stay as typed.
 */
export function MediaField({ id, label, kind, value, describedBy, onChange }: { id: string; label: string; kind: MediaKind; value: unknown; describedBy?: string; onChange: (value: unknown) => void }) {
  const library = useContext(DesignerMediaContext);
  const text = typeof value === "string" ? value.trim() : "";
  const reference = isReference(text);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [browsing, setBrowsing] = useState(false);
  const [assets, setAssets] = useState<DesignerMediaAsset[] | undefined>();
  const [dragging, setDragging] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const request = useRef(0);
  useEffect(() => setError(""), [text]);
  const preview = text ? library?.resolve(text) ?? (previewable(text) ? text : undefined) : undefined;
  const fileName = reference ? library?.label?.(text) ?? "Uploaded file" : undefined;
  const noun = NOUN[kind];
  const canUpload = Boolean(library?.upload);
  const canBrowse = Boolean(library?.list);
  const statusId = `${id}-media-status`;

  const upload = async (file: File | undefined) => {
    if (!file || !library?.upload) return;
    const current = ++request.current;
    setError("");
    setStatus(`Uploading ${file.name}…`);
    try {
      const asset = await library.upload(file, kind);
      if (request.current !== current) return;
      onChange(asset.value);
      setStatus(`Uploaded ${asset.name}.`);
      setBrowsing(false);
    } catch (cause) {
      if (request.current === current) {
        setStatus("");
        setError(cause instanceof Error ? cause.message : `${file.name} could not be uploaded.`);
      }
    }
  };
  const toggleLibrary = async () => {
    if (browsing) {
      setBrowsing(false);
      return;
    }
    if (!library?.list) return;
    setBrowsing(true);
    setAssets(undefined);
    try {
      setAssets(await library.list(kind));
    } catch (cause) {
      setBrowsing(false);
      setError(cause instanceof Error ? cause.message : `The uploaded ${NOUNS[kind]} could not be listed.`);
    }
  };
  const acceptsDrop = (event: React.DragEvent) => canUpload && Array.from(event.dataTransfer.types).includes("Files");

  return <div className="designer-media" data-dragging={dragging || undefined}
    onDragOver={event => { if (!acceptsDrop(event)) return; event.preventDefault(); event.dataTransfer.dropEffect = "copy"; setDragging(true); }}
    onDragLeave={event => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false); }}
    onDrop={event => { if (!acceptsDrop(event)) return; event.preventDefault(); setDragging(false); void upload(event.dataTransfer.files[0]); }}
    onKeyDown={event => { if (event.key === "Escape" && browsing) { event.stopPropagation(); setBrowsing(false); } }}>
    <div className="designer-media-preview" data-kind={kind} data-empty={preview ? undefined : true}>
      {preview ? <Thumbnail kind={kind} url={preview} /> : <span className="designer-media-empty">{text ? `This ${noun} cannot be previewed` : `No ${noun}`}{canUpload ? " · drop a file here" : ""}</span>}
    </div>
    {fileName && <p className="designer-media-name" title={fileName}>{fileName}</p>}
    <input id={id} type="url" inputMode="url" spellCheck={false} aria-label={`${label} link`} aria-describedby={[describedBy, status || error ? statusId : undefined].filter(Boolean).join(" ") || undefined}
      placeholder={reference ? "Paste a link to replace the file" : "https://…"} value={reference ? "" : text}
      onChange={event => onChange(event.currentTarget.value)} />
    <div className="designer-media-actions">
      {canUpload && <>
        <button type="button" aria-label={`Upload ${noun}`} onClick={() => fileInput.current?.click()}>Upload</button>
        <input ref={fileInput} type="file" accept={ACCEPT[kind]} hidden tabIndex={-1} onChange={event => { void upload(event.currentTarget.files?.[0]); event.currentTarget.value = ""; }} />
      </>}
      {canBrowse && <button type="button" aria-label={`${noun[0]!.toUpperCase()}${noun.slice(1)} library`} aria-expanded={browsing} aria-controls={`${id}-media-library`} onClick={() => void toggleLibrary()}>Library</button>}
      {text && <button type="button" aria-label={`Remove ${noun}`} onClick={() => { onChange(""); setStatus(""); }}>Remove</button>}
    </div>
    {!canUpload && library?.unavailable && <p className="designer-hint">{library.unavailable}</p>}
    {browsing && <div id={`${id}-media-library`} className="designer-media-library" role="group" aria-label={`Uploaded ${NOUNS[kind]}`}>
      {assets === undefined ? <p className="designer-hint" role="status">Loading…</p>
        : assets.length === 0 ? <p className="designer-hint">No uploaded {NOUNS[kind]} yet. Upload one, or drop a file on this field.</p>
        : assets.map(asset => <button key={asset.value} type="button" className="designer-media-asset" aria-pressed={asset.value === text}
          title={`${asset.name} · ${formatBytes(asset.size)}`} onClick={() => { onChange(asset.value); setBrowsing(false); }}>
          <span className="designer-media-asset-thumb"><Thumbnail kind={asset.kind} url={asset.url} /></span>
          <span className="designer-media-asset-name">{asset.name}</span>
        </button>)}
    </div>}
    {(status || error) && <p id={statusId} className={error ? "designer-error" : "designer-hint"} role={error ? "alert" : "status"}>{error || status}</p>}
  </div>;
}
