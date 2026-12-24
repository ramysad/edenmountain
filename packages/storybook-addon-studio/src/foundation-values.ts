import type { FoundationShadowLayer, FoundationValue } from "@uxms/token-registry";

/** Structural equality for foundation values (numbers, bezier tuples and shadow layer lists). */
export const sameFoundationValue = (a: unknown, b: unknown): boolean => a === b || (typeof a === "string" && typeof b === "string" && a.toLowerCase() === b.toLowerCase()) || (typeof a === "object" && a !== null && JSON.stringify(a) === JSON.stringify(b));

const HEX = /^#([\da-f]{6})([\da-f]{2})?$/i;

/** Splits `#rrggbb[aa]` into its opaque color and an alpha percentage (0-100); aliases and anything else are `undefined`. */
export function splitColorAlpha(color: string): { hex: string; alpha: number } | undefined {
  const match = HEX.exec(color);
  if (!match) return undefined;
  return { hex: `#${match[1]!.toLowerCase()}`, alpha: match[2] ? Math.round(parseInt(match[2], 16) / 255 * 100) : 100 };
}

/** `#rrggbb` at an alpha percentage: opaque colors stay six digits. */
export function withAlpha(hex: string, alpha: number): string {
  return alpha >= 100 ? hex.toLowerCase() : `${hex.toLowerCase()}${Math.round(alpha / 100 * 255).toString(16).padStart(2, "0")}`;
}

/** Replaces the opaque part of a color and keeps its alpha bytes exactly. */
export function withColorKeepingAlpha(color: string, hex: string): string {
  const match = HEX.exec(color);
  return `${hex.toLowerCase()}${match?.[2] ?? ""}`;
}

/** CSS `box-shadow` for shadow layers; a palette alias (not resolvable here) previews as a neutral shadow. */
export function shadowCss(layers: readonly FoundationShadowLayer[]): string {
  return layers.map(layer => `${layer.inset ? "inset " : ""}${layer.x}px ${layer.y}px ${layer.blur}px ${layer.spread}px ${HEX.test(layer.color) ? layer.color : "rgb(0 0 0 / 20%)"}`).join(", ");
}

/** "0 4 12 · 12%" for the first layer, plus "+2" when more layers follow. */
export function shadowSummary(layers: readonly FoundationShadowLayer[]): string {
  const first = layers[0];
  if (!first) return "No shadow";
  const alpha = splitColorAlpha(first.color)?.alpha;
  return `${first.inset ? "inset " : ""}${first.x} ${first.y} ${first.blur}${alpha === undefined ? "" : ` · ${alpha}%`}${layers.length > 1 ? ` +${layers.length - 1}` : ""}`;
}

export const isShadowValue = (value: unknown): value is FoundationShadowLayer[] => Array.isArray(value) && value.every(layer => typeof layer === "object" && layer !== null && !Array.isArray(layer));
export const isBezierValue = (value: unknown): value is [number, number, number, number] => Array.isArray(value) && value.length === 4 && value.every(n => typeof n === "number" && Number.isFinite(n));

export const bezierCss = (curve: readonly number[]): string => `cubic-bezier(${curve.join(", ")})`;
export const bezierSummary = (curve: readonly number[]): string => curve.join(", ");

/** Rounds away float noise from stepping (0.1 + 0.05). */
export const roundValue = (value: number): number => Math.round(value * 1e4) / 1e4;

export type { FoundationValue };
