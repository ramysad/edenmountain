import { ICON_ALIASES, type IconPack } from "@uxms/icon-engine";

type IconData = { body: string; width?: number; height?: number };
type IconSet = {
  prefix: string;
  width?: number;
  height?: number;
  icons: Record<string, IconData>;
  aliases?: Record<string, { parent: string }>;
};

export interface CatalogIcon {
  name: string;
  token: string;
  label: string;
  body: string;
  viewBox: string;
  style: string;
  mirrorInRtl: boolean;
}

export interface IconCatalog {
  icons: CatalogIcon[];
  byName: Map<string, CatalogIcon>;
}

export const CATALOG_STYLES: Record<IconPack, Record<string, string>> = {
  lucide: { all: "All icons", regular: "Outline" },
  material: { all: "All styles", regular: "Outlined", fill: "Filled", "outline-rounded": "Rounded outlined", rounded: "Rounded filled", "outline-sharp": "Sharp outlined", sharp: "Sharp filled" },
  phosphor: { all: "All weights", thin: "Thin", light: "Light", regular: "Regular", bold: "Bold", fill: "Filled", duotone: "Duotone" },
  heroicons: { all: "All styles", regular: "Outline · 24px", fill: "Solid · 24px", "20-solid": "Solid · 20px", "16-solid": "Solid · 16px" },
  tabler: { all: "All styles", regular: "Outline", fill: "Filled" },
  carbon: { all: "All styles", regular: "Regular", fill: "Filled" },
};

const loaders: Record<IconPack, () => Promise<{ default: IconSet }>> = {
  lucide: () => import("@iconify-json/lucide/icons.json"),
  material: () => import("@iconify-json/material-symbols/icons.json"),
  phosphor: () => import("@iconify-json/ph/icons.json"),
  heroicons: () => import("@iconify-json/heroicons/icons.json"),
  tabler: () => import("@iconify-json/tabler/icons.json"),
  carbon: () => import("@iconify-json/carbon/icons.json"),
};

const UNSAFE_SVG = /<script|<foreignObject|<style|\son[a-z]+\s*=|javascript:|(?:xlink:)?href\s*=|<image|url\(/i;

function iconStyle(pack: IconPack, name: string): string {
  if (pack === "material") {
    for (const suffix of ["outline-rounded", "outline-sharp", "rounded", "sharp", "outline"]) {
      if (name.endsWith(`-${suffix}`)) return suffix === "outline" ? "regular" : suffix;
    }
    return "fill";
  }
  if (pack === "phosphor") return /-(thin|light|bold|fill|duotone)$/.exec(name)?.[1] ?? "regular";
  if (pack === "heroicons") {
    if (name.endsWith("-16-solid")) return "16-solid";
    if (name.endsWith("-20-solid")) return "20-solid";
    return name.endsWith("-solid") ? "fill" : "regular";
  }
  return name.endsWith("-filled") ? "fill" : "regular";
}

export function createIconCatalog(pack: IconPack, data: IconSet): IconCatalog {
  const names = [...Object.keys(data.icons), ...Object.keys(data.aliases ?? {})].sort();
  const directional = new Set(ICON_ALIASES.filter(icon => icon.mirrorInRtl).map(icon => icon.names[pack]));
  const lookup = (name: string, seen = new Set<string>()): IconData => {
    if (seen.has(name)) throw new Error(`Cyclic icon alias: ${data.prefix}:${name}`);
    const icon = data.icons[name];
    if (icon) return icon;
    seen.add(name);
    const alias = data.aliases?.[name];
    if (!alias) throw new Error(`Missing icon: ${data.prefix}:${name}`);
    if (Object.keys(alias).some(key => key !== "parent")) throw new Error(`Unsupported icon alias transform: ${data.prefix}:${name}`);
    return lookup(alias.parent, seen);
  };
  const icons = names.map(name => {
    const icon = lookup(name);
    const withoutLocalReferences = icon.body
      .replace(/\b(?:xlink:)?href\s*=\s*(["'])#[\w-]+\1/gi, "")
      .replace(/url\(\s*(["']?)#[\w-]+\1\s*\)/gi, "");
    if (UNSAFE_SVG.test(withoutLocalReferences)) throw new Error(`Unsafe SVG content: ${data.prefix}:${name}`);
    const width = icon.width ?? data.width ?? 16;
    const height = icon.height ?? data.height ?? 16;
    if (!(width > 0 && height > 0)) throw new Error(`Invalid icon dimensions: ${data.prefix}:${name}`);
    return {
      name, token: `${data.prefix}:${name}`, label: name.replaceAll("-", " "),
      body: icon.body, viewBox: `0 0 ${width} ${height}`, style: iconStyle(pack, name),
      mirrorInRtl: directional.has(name),
    };
  });
  return { icons, byName: new Map(icons.map(icon => [icon.name, icon])) };
}

const cache = new Map<IconPack, IconCatalog>();
export async function loadIconCatalog(pack: IconPack): Promise<IconCatalog> {
  const cached = cache.get(pack);
  if (cached) return cached;
  const data = await loaders[pack]();
  const catalog = createIconCatalog(pack, data.default);
  cache.set(pack, catalog);
  return catalog;
}
