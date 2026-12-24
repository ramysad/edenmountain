/**
 * Link and media values are authored text, so they are checked before they reach an `href` or `src`.
 * Only web, mail and phone links, in-page anchors and relative paths are allowed; script, data and
 * other schemes are refused (OWASP A03 injection through URLs).
 */
export const URL_PROPERTY = /(href|url|src)$/i;

/**
 * Files uploaded through Builder are kept by the config server and referenced as `asset:<content hash>.<ext>`, so
 * documents do not depend on where the server runs. Renderers resolve them against the system's asset address.
 */
export const ASSET_REFERENCE = /^asset:([a-f0-9]{24}\.(?:png|jpg|gif|webp|avif|mp4|webm|vtt))$/;

export const assetFile = (value: string): string | undefined => ASSET_REFERENCE.exec(value.trim())?.[1];

const SAFE_SCHEME = /^(https?:|mailto:|tel:)/i;

export function isUnsafeUrl(value: string): boolean {
  // Browsers ignore control characters and whitespace inside schemes ("java\tscript:").
  const compact = value.replace(/[\u0000-\u0020\u007f-\u009f]/g, "");
  if (!compact) return false;
  if (/^(#|\/|\.\.?\/|\?)/.test(compact)) return false;
  if (ASSET_REFERENCE.test(compact)) return false;
  const scheme = /^([a-z][a-z0-9+.-]*):/i.exec(compact);
  return scheme ? !SAFE_SCHEME.test(compact) : false;
}

export function safeUrl(value: string, fallback = "#"): string {
  return isUnsafeUrl(value) ? fallback : value;
}

/**
 * The address a browser loads for a link or media value: an uploaded file under `assetBase` (empty without one,
 * so media shows its fallback), anything else checked like a link.
 */
export function resolveUrl(value: string, assetBase: string | undefined, fallback = "#"): string {
  const file = assetFile(value);
  if (file) return assetBase ? `${assetBase.replace(/\/*$/, "/")}${file}` : fallback;
  return safeUrl(value, fallback);
}
