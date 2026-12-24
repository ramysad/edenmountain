import { resolveIcon, type IconPack, type IconWeight } from "@uxms/icon-engine";

export const ICON_SIZES = { xs: 12, sm: 16, md: 20, lg: 24, xl: 32, "2xl": 40, "3xl": 48 } as const;
export type IconSize = keyof typeof ICON_SIZES;

function isIconSize(size: string): size is IconSize {
  return Object.hasOwn(ICON_SIZES, size);
}

export interface IconProps {
  /** Registered semantic alias or native Lucide name, e.g. "action.add" or "lucide:plus". */
  name: string;
  pack?: IconPack;
  weight?: IconWeight;
  /** Accessible name. Omit for decorative icons (hidden from assistive technology). */
  label?: string;
  /** XS-3XL token key, or a CSS length for existing/custom sizing. */
  size?: IconSize | (string & {});
  className?: string;
}

export function Icon({ name, pack = "lucide", weight = "regular", label, size = "1.25em", className }: IconProps) {
  const icon = resolveIcon(name, pack, weight);
  if (!icon) return null;
  const dimension = isIconSize(size) ? `var(--uxms-size-icon-${size}, ${ICON_SIZES[size]}px)` : size;
  const classes = ["uxms-icon", icon.mirrorInRtl ? "uxms-icon--mirror" : "", className].filter(Boolean).join(" ");
  return (
    <svg
      className={classes}
      xmlns="http://www.w3.org/2000/svg"
      viewBox={icon.viewBox}
      width={dimension}
      height={dimension}
      data-icon={icon.alias}
      data-icon-pack={icon.pack}
      data-icon-glyph={icon.name}
      data-icon-weight={icon.weight}
      {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true, focusable: false })}
      // Bodies come only from licensed library data or validated registry entries.
      dangerouslySetInnerHTML={{ __html: icon.body }}
    />
  );
}
