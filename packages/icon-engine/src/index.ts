import { ICON_ALIASES, type IconAliasDefinition, type IconPack, type IconWeight } from "./aliases.js";
import { ICON_LICENSES, ICON_SUBSET } from "./generated/icon-subset.js";
import lucide from "@iconify-json/lucide/icons.json" with { type: "json" };

export * from "./aliases.js";
export { ICON_LICENSES };

const lucideGlyphs: Record<string, { body: string; width?: number; height?: number }> = lucide.icons;
export const LUCIDE_ICON_OPTIONS = Object.keys(lucideGlyphs).sort().map(name => ({
  value: `lucide:${name}`,
  label: name.replace(/(^|-)([a-z])/g, (_match, separator: string, letter: string) => `${separator ? " " : ""}${letter.toUpperCase()}`),
}));
const lucideLabels = new Map(LUCIDE_ICON_OPTIONS.map(option => [option.value, option.label]));

export const ICON_PACKS: readonly IconPack[] = ["lucide", "material", "phosphor", "heroicons", "tabler", "carbon"];
export const ICON_WEIGHTS: readonly IconWeight[] = ["light", "regular", "bold", "fill"];

interface Glyph {
  name: string;
  body: string;
  width: number;
  height: number;
  /** Weight actually rendered (may differ when the library lacks the requested weight). */
  weight: IconWeight;
}

export interface IconAdapter {
  id: IconPack;
  label: string;
  weights: readonly IconWeight[];
  resolve(name: string, weight: IconWeight): Glyph | undefined;
}

const glyph = (pack: IconPack, name: string) => ICON_SUBSET[pack]?.[name];

const LUCIDE_STROKE: Record<IconWeight, string> = { light: "1.5", regular: "2", bold: "2.5", fill: "2" };
const HEROICONS_STROKE: Record<IconWeight, string> = { light: "1", regular: "1.5", bold: "2.25", fill: "1.5" };

/** Outline libraries emulate light/bold through stroke width and use a filled variant when the library ships one. */
function strokeAdapter(id: IconPack, label: string, stroke: Record<IconWeight, string>, base: string, filledSuffix: string): IconAdapter {
  return {
    id,
    label,
    weights: ["light", "regular", "bold", "fill"],
    resolve(name, weight) {
      if (weight === "fill") {
        const filled = glyph(id, `${name}${filledSuffix}`);
        if (filled) return { name: `${name}${filledSuffix}`, ...filled, weight: "fill" };
      }
      const g = glyph(id, name);
      if (!g) return undefined;
      const actual: IconWeight = weight === "fill" ? "regular" : weight;
      return { name, ...g, body: g.body.replace(new RegExp(`stroke-width="${base}"`, "g"), `stroke-width="${stroke[actual]}"`), weight: actual };
    },
  };
}

export const ADAPTERS: Record<IconPack, IconAdapter> = {
  lucide: {
    id: "lucide",
    label: "Lucide",
    // Outline-only library: weights are emulated through stroke width; fill falls back to regular.
    weights: ["light", "regular", "bold"],
    resolve(name, weight) {
      const g = glyph("lucide", name);
      if (!g) return undefined;
      const actual: IconWeight = weight === "fill" ? "regular" : weight;
      return { name, ...g, body: g.body.replace(/stroke-width="2"/g, `stroke-width="${LUCIDE_STROKE[actual]}"`), weight: actual };
    },
  },
  material: {
    id: "material",
    label: "Material Symbols",
    // The Iconify distribution ships weight 400 only: outlined (regular) and filled.
    weights: ["regular", "fill"],
    resolve(name, weight) {
      if (weight === "fill") {
        const g = glyph("material", name);
        return g && { name, ...g, weight: "fill" };
      }
      const outlined = glyph("material", `${name}-outline`);
      if (outlined) return { name: `${name}-outline`, ...outlined, weight: "regular" };
      const g = glyph("material", name);
      return g && { name, ...g, weight: "regular" };
    },
  },
  phosphor: {
    id: "phosphor",
    label: "Phosphor",
    weights: ["light", "regular", "bold", "fill"],
    resolve(name, weight) {
      const full = weight === "regular" ? name : `${name}-${weight}`;
      const g = glyph("phosphor", full) ?? glyph("phosphor", name);
      if (!g) return undefined;
      return { name: glyph("phosphor", full) ? full : name, ...g, weight: glyph("phosphor", full) ? weight : "regular" };
    },
  },
  heroicons: strokeAdapter("heroicons", "Heroicons", HEROICONS_STROKE, "1.5", "-solid"),
  // Tabler ships filled variants for most, not all, aliases; the rest fall back to regular.
  tabler: strokeAdapter("tabler", "Tabler", LUCIDE_STROKE, "2", "-filled"),
  carbon: {
    id: "carbon",
    label: "Carbon",
    // Carbon glyphs are solid shapes at a single weight; some aliases have a filled variant.
    weights: ["regular", "fill"],
    resolve(name, weight) {
      const filled = weight === "fill" ? glyph("carbon", `${name}-filled`) : undefined;
      if (filled) return { name: `${name}-filled`, ...filled, weight: "fill" };
      const g = glyph("carbon", name);
      return g && { name, ...g, weight: "regular" };
    },
  },
};

export interface ResolvedIcon {
  alias: string;
  label: string;
  pack: IconPack;
  name: string;
  requestedWeight: IconWeight;
  weight: IconWeight;
  /** False when the library could not honour the requested weight. */
  weightSupported: boolean;
  body: string;
  viewBox: string;
  mirrorInRtl: boolean;
  license: string;
}

const byAlias = new Map<string, IconAliasDefinition>(ICON_ALIASES.map((d) => [d.alias, d]));

export interface BrandIconDefinition {
  alias: string;
  label: string;
  keywords?: string[];
  mirrorInRtl?: boolean;
  /** Inner SVG markup (no <svg> wrapper). Must use currentColor so tones apply. */
  body: string;
  width: number;
  height: number;
  /** SPDX id or "Proprietary". */
  license: string;
}

const UNSAFE_SVG = /<script|<foreignObject|<style|\son[a-z]+\s*=|javascript:|(?:xlink:)?href\s*=|<image|<use|url\(/i;
const BRAND_ALIAS = /^brand\.[a-z0-9][a-z0-9-]*$/;
const brandIcons = new Map<string, BrandIconDefinition>();

/** Structurally identical to the token-registry Actor, kept local so this package has no dependencies. */
export interface IconActor {
  id: string;
  role: "admin" | "designer";
}

export class IconPermissionError extends Error {
  override name = "IconPermissionError";
}

const BUILT_IN_ALIASES = new Set(ICON_ALIASES.map((d) => d.alias));

/**
 * Checks a brand icon definition; returns problems rather than throwing so tooling can display them.
 * `ignoreRegisteredBrandIcons` validates a definition that will replace the current brand set.
 */
export function validateBrandIcon(def: BrandIconDefinition, options: { ignoreRegisteredBrandIcons?: boolean } = {}): string[] {
  const problems: string[] = [];
  if (!BRAND_ALIAS.test(def.alias)) problems.push(`Brand icon aliases must look like "brand.name" (received "${def.alias}")`);
  if (BUILT_IN_ALIASES.has(def.alias) || (!options.ignoreRegisteredBrandIcons && brandIcons.has(def.alias))) problems.push(`Icon alias "${def.alias}" is already registered`);
  if (!def.label.trim()) problems.push("A label is required");
  if (!def.license.trim()) problems.push("A license is required");
  if (!(def.width > 0 && def.height > 0)) problems.push("Width and height must be positive");
  if (!def.body.trim() || /<svg/i.test(def.body)) problems.push("Body must be inner SVG markup without the <svg> wrapper");
  if (UNSAFE_SVG.test(def.body)) problems.push("Body contains scripts, styles, links, images or event handlers");
  return problems;
}

/**
 * Registers a custom brand glyph as a semantic alias. Brand glyphs render identically in every
 * library, so components can use them regardless of the selected icon pack.
 */
export function registerBrandIcon(def: BrandIconDefinition, actor: IconActor): IconAliasDefinition {
  if (actor.role !== "admin") throw new IconPermissionError("Only administrators may register brand icons");
  const problems = validateBrandIcon(def);
  if (problems.length) throw new Error(problems.join("; "));
  return addBrandIcon(def);
}

function addBrandIcon(def: BrandIconDefinition): IconAliasDefinition {
  brandIcons.set(def.alias, { ...def });
  const alias: IconAliasDefinition = {
    alias: def.alias,
    label: def.label,
    keywords: def.keywords ?? [],
    mirrorInRtl: def.mirrorInRtl ?? false,
    names: Object.fromEntries(ICON_PACKS.map((pack) => [pack, def.alias])) as Record<IconPack, string>,
  };
  byAlias.set(def.alias, alias);
  return alias;
}

/**
 * Replaces every registered brand icon with an already-approved set (for example the icons stored
 * in an approved configuration). Invalid definitions are skipped and returned.
 */
export function setBrandIcons(defs: readonly BrandIconDefinition[]): Array<{ alias: string; problems: string[] }> {
  for (const alias of brandIcons.keys()) byAlias.delete(alias);
  brandIcons.clear();
  const rejected: Array<{ alias: string; problems: string[] }> = [];
  for (const def of defs) {
    const problems = validateBrandIcon(def);
    if (problems.length) rejected.push({ alias: def.alias, problems });
    else addBrandIcon(def);
  }
  return rejected;
}

export function unregisterBrandIcon(alias: string, actor: IconActor): boolean {
  if (actor.role !== "admin") throw new IconPermissionError("Only administrators may remove brand icons");
  if (!brandIcons.delete(alias)) return false;
  return byAlias.delete(alias);
}

export function listBrandIcons(): BrandIconDefinition[] {
  return [...brandIcons.values()];
}

/** Built-in aliases followed by registered brand icons. */
export function listIconAliases(): IconAliasDefinition[] {
  return [...byAlias.values()];
}

export function getIconAlias(alias: string): IconAliasDefinition | undefined {
  return byAlias.get(alias);
}
export function hasIconAlias(alias: string): boolean {
  return byAlias.has(alias) || alias.startsWith("lucide:") && Object.hasOwn(lucideGlyphs, alias.slice(7));
}

export function resolveIcon(alias: string, pack: IconPack = "lucide", weight: IconWeight = "regular"): ResolvedIcon | undefined {
  if (alias.startsWith("lucide:")) {
    const name = alias.slice(7);
    const glyph = Object.hasOwn(lucideGlyphs, name) ? lucideGlyphs[name] : undefined;
    if (!glyph) return undefined;
    const actual = weight === "fill" ? "regular" : weight;
    return {
      alias, name, label: lucideLabels.get(alias)!,
      pack: "lucide", requestedWeight: weight, weight: actual, weightSupported: weight === actual,
      body: glyph.body.replace(/stroke-width="2"/g, `stroke-width="${LUCIDE_STROKE[actual]}"`),
      viewBox: `0 0 ${glyph.width ?? lucide.width} ${glyph.height ?? lucide.height}`,
      mirrorInRtl: ICON_ALIASES.some(icon => icon.names.lucide === name && icon.mirrorInRtl),
      license: ICON_LICENSES.lucide.spdx,
    };
  }
  const def = byAlias.get(alias);
  if (!def) return undefined;
  const brand = brandIcons.get(alias);
  if (brand) {
    return {
      alias,
      label: def.label,
      pack,
      name: alias,
      requestedWeight: weight,
      weight: "regular",
      weightSupported: weight === "regular",
      body: brand.body,
      viewBox: `0 0 ${brand.width} ${brand.height}`,
      mirrorInRtl: def.mirrorInRtl,
      license: brand.license,
    };
  }
  const g = ADAPTERS[pack].resolve(def.names[pack], weight);
  if (!g) return undefined;
  return {
    alias,
    label: def.label,
    pack,
    name: g.name,
    requestedWeight: weight,
    weight: g.weight,
    weightSupported: g.weight === weight,
    body: g.body,
    viewBox: `0 0 ${g.width} ${g.height}`,
    mirrorInRtl: def.mirrorInRtl,
    license: ICON_LICENSES[pack].spdx,
  };
}

export function searchIcons(query: string): IconAliasDefinition[] {
  const q = query.trim().toLowerCase();
  const all = listIconAliases();
  if (!q) return all;
  return all.filter((d) => [d.alias, d.label, ...d.keywords, ...Object.values(d.names)].some((s) => s.toLowerCase().includes(q)));
}

/** Framework-free SVG markup. Bodies come from the generated, sanitized subset only. */
export function iconSvg(icon: ResolvedIcon, options: { size?: string; title?: string } = {}): string {
  const size = options.size ?? "1em";
  const title = options.title ? `<title>${options.title.replace(/[<>&"]/g, (c) => `&#${c.charCodeAt(0)};`)}</title>` : "";
  const aria = options.title ? 'role="img"' : 'aria-hidden="true" focusable="false"';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${icon.viewBox}" width="${size}" height="${size}" ${aria}>${title}${icon.body}</svg>`;
}
