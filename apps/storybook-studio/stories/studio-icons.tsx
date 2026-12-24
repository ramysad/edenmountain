import type { StoryObj } from "@storybook/react";
import { createElement, useEffect, useState } from "react";
import { Icon, ICON_SIZES, type IconSize } from "@uxms/components-react";
import { ADAPTERS, ICON_ALIASES, ICON_LICENSES, ICON_PACKS, resolveIcon, type IconPack, type IconWeight } from "@uxms/icon-engine";
import type { DesignerArgType } from "../../../packages/storybook-addon-studio/src/designer-controls.js";
import "../../../src/showcase/typography-token.js";
import "../../../src/showcase/typography-specimen.css";
import { CATALOG_STYLES, loadIconCatalog, type IconCatalog } from "./icon-catalog.js";
import { CatalogSvg, IconCatalogGrid } from "./icon-catalog-grid.js";

export type IconGalleryArgs = {
  library: IconPack;
  alias: string;
  size: IconSize;
} & Record<`${IconPack}Weight`, IconWeight> & Record<`${IconPack}CatalogStyle` | `${IconPack}Icon`, string>;

export const iconGalleryArgs: IconGalleryArgs = {
  library: "lucide",
  lucideWeight: "regular", materialWeight: "regular", phosphorWeight: "regular",
  heroiconsWeight: "regular", tablerWeight: "regular", carbonWeight: "regular",
  alias: "object.star", size: "md",
  lucideCatalogStyle: "all", materialCatalogStyle: "all", phosphorCatalogStyle: "all",
  heroiconsCatalogStyle: "all", tablerCatalogStyle: "all", carbonCatalogStyle: "all",
  lucideIcon: "", materialIcon: "", phosphorIcon: "", heroiconsIcon: "", tablerIcon: "", carbonIcon: "",
};

const SIZE_LABELS: Record<IconSize, string> = { xs: "XS", sm: "S", md: "M", lg: "L", xl: "XL", "2xl": "2XL", "3xl": "3XL" };
const SIZE_NAMES: Record<IconSize, string> = { xs: "Extra small", sm: "Small", md: "Medium", lg: "Large", xl: "Extra large", "2xl": "2X large", "3xl": "3X large" };
const sizeKeys = Object.keys(ICON_SIZES) as IconSize[];

export const iconGalleryArgTypes = {
  library: {
    name: "Library", options: ICON_PACKS, control: { type: "select", labels: Object.fromEntries(ICON_PACKS.map(pack => [pack, ADAPTERS[pack].label])) },
    studioDropdown: true, studioFloatingDropdown: true, table: { category: "Library" },
  },
  ...Object.fromEntries(ICON_PACKS.map(pack => [`${pack}Weight`, {
    name: "Style / weight", options: ADAPTERS[pack].weights,
    control: { type: "inline-radio", labels: { light: "L", regular: "R", bold: "B", fill: "F" } },
    studioOptionDescriptions: { light: "Light", regular: "Regular", bold: "Bold", fill: "Filled" },
    if: { arg: "library", eq: pack }, table: { category: "Icon preview" },
  }])),
  ...Object.fromEntries(ICON_PACKS.flatMap(pack => [
    [`${pack}CatalogStyle`, {
      name: "Library style", options: Object.keys(CATALOG_STYLES[pack]),
      control: { type: "select", labels: CATALOG_STYLES[pack] }, studioDropdown: true, studioFloatingDropdown: true,
      if: { arg: "library", eq: pack }, table: { category: "Library" },
    }],
    [`${pack}Icon`, {
      name: "Library icon", description: "Select an icon in the grid, or enter its library name. Leave empty to preview the semantic alias.",
      control: "text", if: { arg: "library", eq: pack }, table: { category: "Library" },
    }],
  ])),
  alias: {
    name: "Icon alias", options: ICON_ALIASES.map(icon => icon.alias),
    control: { type: "select", labels: Object.fromEntries(ICON_ALIASES.map(icon => [icon.alias, `${icon.label} · ${icon.alias}`])) },
    studioDropdown: true, studioFloatingDropdown: true, studioSearchableDropdown: true, studioIconAliasOptions: true,
    studioOptionTriggerLabels: Object.fromEntries(ICON_ALIASES.map(icon => [icon.alias, icon.label])),
    studioOptionTitles: Object.fromEntries(ICON_ALIASES.map(icon => [icon.alias, `${icon.label} · ${icon.alias}`])),
    table: { category: "Icon preview" },
  },
  size: {
    name: "Size", options: sizeKeys, control: { type: "select", labels: Object.fromEntries(sizeKeys.map(size => [size, SIZE_LABELS[size]])) },
    studioOptionDescriptions: Object.fromEntries(sizeKeys.map(size => [size, `${SIZE_NAMES[size]} · ${ICON_SIZES[size]}px`])),
    studioDropdown: true, studioFloatingDropdown: true, table: { category: "Icon preview" },
  },
} satisfies Record<string, DesignerArgType> & NonNullable<StoryObj<IconGalleryArgs>["argTypes"]>;

export function IconGallery({ library, alias, size, onSelect, resolvedSizes, ...weights }: IconGalleryArgs & { onSelect?: (name: string) => void; resolvedSizes?: Partial<Record<IconSize, string>> }) {
  const [loaded, setLoaded] = useState<{ pack: IconPack; catalog?: IconCatalog; error?: string }>();
  useEffect(() => {
    if (!ICON_PACKS.includes(library)) return;
    let active = true;
    loadIconCatalog(library).then(
      catalog => { if (active) setLoaded({ pack: library, catalog }); },
      cause => { if (active) setLoaded({ pack: library, error: cause instanceof Error ? cause.message : String(cause) }); },
    );
    return () => { active = false; };
  }, [library]);
  if (!ICON_PACKS.includes(library)) return <p role="alert">Choose an available icon library in Controls.</p>;
  const weight = weights[`${library}Weight`];
  if (!ADAPTERS[library].weights.includes(weight)) return <p role="alert">Choose a supported style / weight in Controls.</p>;
  if (!Object.hasOwn(ICON_SIZES, size)) return <p role="alert">Choose an available icon size in Controls.</p>;
  const selected = resolveIcon(alias, library, weight);
  if (!selected) return <p role="alert">Choose an available icon alias in Controls.</p>;
  const license = ICON_LICENSES[library];
  const catalog = loaded?.pack === library ? loaded.catalog : undefined;
  const loadError = loaded?.pack === library ? loaded.error : undefined;
  const style = weights[`${library}CatalogStyle`];
  const nativeName = weights[`${library}Icon`];
  const nativeIcon = nativeName ? catalog?.byName.get(nativeName) : undefined;
  const icons = catalog?.icons.filter(icon => style === "all" || icon.style === style) ?? [];
  const validStyle = Object.hasOwn(CATALOG_STYLES[library], style);
  return <div className="icon-gallery" data-icon-library={library}>
    <section className="icon-gallery__preview" aria-label="Icon component preview">
      {nativeName ? nativeIcon ? <CatalogSvg icon={nativeIcon} pack={library} size={size} label={nativeIcon.label} /> : <p role={catalog ? "alert" : "status"}>{catalog ? `Unknown library icon: ${nativeName}` : "Loading selected library icon…"}</p>
        : <Icon name={alias} pack={library} weight={weight} size={size} label={selected.label} />}
      <span className="icon-gallery__label">{createElement("typography-token", { token: nativeIcon?.token ?? alias }, nativeIcon?.label ?? selected.label)}</span>
      <small>{createElement("typography-token", { token: `size.icon.${size}` }, `${SIZE_LABELS[size]} · ${resolvedSizes?.[size] ?? `${ICON_SIZES[size]}px`}`)} · {nativeIcon ? CATALOG_STYLES[library][nativeIcon.style] : selected.weight === "fill" ? "Filled" : selected.weight}</small>
      {!nativeName && !selected.weightSupported && <p role="status">This alias has no {weight} variant; the library renders {selected.weight}.</p>}
    </section>
    <ul className="icon-gallery__sizes" aria-label="Icon sizes">
      {sizeKeys.map(key => <li key={key}>
        {nativeIcon ? <CatalogSvg icon={nativeIcon} pack={library} size={key} /> : <Icon name={alias} pack={library} weight={weight} size={key} />}
        <span className="icon-gallery__label">{createElement("typography-token", { token: `size.icon.${key}` }, SIZE_LABELS[key])}</span><small>{resolvedSizes?.[key] ?? `${ICON_SIZES[key]}px`}</small>
      </li>)}
    </ul>
    <section aria-label={`${ADAPTERS[library].label} icons`}>
      <h2 className="icon-gallery__heading">Library icons · {catalog ? `${icons.length} / ${catalog.icons.length}` : "Loading"}</h2>
      {loadError ? <p role="alert">Unable to load {ADAPTERS[library].label}: {loadError}</p>
        : !catalog ? <p role="status">Loading the full {ADAPTERS[library].label} library…</p>
          : !validStyle ? <p role="alert">Choose an available library style in Controls.</p>
            : <IconCatalogGrid key={`${library}:${style}`} icons={icons} pack={library} onSelect={onSelect} />}
    </section>
    <p className="specimen__note">
      {license.name} {license.version} · {license.spdx} · © {license.author}.
      {" "}{library === "lucide" || library === "heroicons" || library === "tabler"
        ? "Light and bold are stroke-width adaptations."
        : library === "material" ? "Bundled Material Symbols use weight 400." : "Bundled library variants."}
      {" "}The full catalog includes every installed library icon and native alias. Library style filters native variants; Style / weight applies to the shared semantic component preview only. Select a catalog icon to preview its exact native style.
    </p>
  </div>;
}
