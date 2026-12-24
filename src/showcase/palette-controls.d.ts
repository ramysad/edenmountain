export interface PaletteColor {
  category: string;
  name: string;
  token?: string;
  previewTokenPrefix?: string;
  value: string;
  anchor?: number;
  opacitySteps?: number[];
  /** Shade steps to show (default 50-1000); Studio ramps use the compiled 50-950 tokens. */
  shadeSteps?: number[];
  /** Compiled value per shade step; replaces the calculated shade for steps that exist as tokens. */
  shades?: Record<number, string> | undefined;
}
export type PaletteControlArgs = Record<`color_${string}`, string>;
export const BRAND_COLLECTION_KEY: "color_brand_collection";
export const OPACITY_SCALE_KEY: "color_opacity_scale";
export function readOpacityScale(value: unknown): number[];
export interface BrandCollection { added: { id: string; name: string; value: string }[]; removed: string[] }
export function readBrandCollection(value: unknown, brandKeys: string[]): BrandCollection;
export function paletteControlKey(color: PaletteColor): `color_${string}`;
export function paletteTokenPrefix(color: PaletteColor): string;
export function paletteControlArgs(colors: PaletteColor[]): PaletteControlArgs;
export function paletteControlTypes(colors: PaletteColor[]): Record<string, {
  name: string;
  control: "color" | "text";
  studioColorLabelKey?: string;
  studioColorLabel?: boolean;
  studioColorCollection?: boolean;
  studioOpacityScale?: boolean;
  table: { category: string };
  description?: string;
}>;
export function paletteControlErrors(colors: PaletteColor[], args: Partial<PaletteControlArgs>): string[];
export function applyPaletteControls(colors: PaletteColor[], args: Record<string, unknown>): PaletteColor[];
export function paletteGradientSources(colors: PaletteColor[], seeds: PaletteColor[], args: Record<string, unknown>, shadeSteps?: number[]): import("@uxms/validation-engine").GradientSource[];
