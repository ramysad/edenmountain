import type { PreviewTypography } from "@uxms/validation-engine";
import { TYPOGRAPHY_CONTROL_GLOBALS, TYPOGRAPHY_DEFAULTS, TYPOGRAPHY_STYLE_WEIGHTS } from "./settings.js";

export function typographyArgsPatch(next: Record<string, unknown>, current: Record<string, unknown>, theme?: string): Record<string, unknown> {
  const patch = { ...next };
  for (const style of TYPOGRAPHY_STYLE_WEIGHTS) {
    const fontKey = style.fontKind === "expressive" || (theme === "eden-mountain" && /^h[1-6]$/.test(style.id)) ? "fontExpressive" : style.fontKind === "informative" ? "fontInformative" : undefined;
    if (fontKey && Object.hasOwn(next, fontKey) && next[fontKey] !== current[fontKey]) patch[style.key] = "auto";
  }
  return patch;
}

/**
 * The typography globals a design system's store implies: its saved preview typography, else the defaults, so one
 * system's font, scale or weights never carry over into another. `explicit` globals (from a shared URL) are left alone.
 */
export function typographyGlobalsFor(previewTypography: PreviewTypography | undefined, explicit: ReadonlySet<string> = new Set()): Record<string, string | number> {
  return Object.fromEntries(Object.entries(TYPOGRAPHY_CONTROL_GLOBALS).filter(([, global]) => !explicit.has(global)).map(([key, global]) => {
    const style = TYPOGRAPHY_STYLE_WEIGHTS.find((candidate) => candidate.key === key);
    const saved = style ? previewTypography?.weights?.[style.id] : (previewTypography as unknown as Record<string, unknown> | undefined)?.[key];
    return [global, (saved as string | number | undefined) ?? TYPOGRAPHY_DEFAULTS[global]!];
  }));
}

/**
 * Remembers the last design-system store the panel applied typography for. The panel remounts per story, so this
 * lives outside the component: `initial` is the first store of the page (URL globals apply), `switched` a different
 * store than before (its typography, or the defaults, must replace the previous system's).
 */
export function createStoreSwitchTracker<T>() {
  let applied: T | undefined;
  return {
    visit(store: T): { initial: boolean; switched: boolean } {
      const initial = applied === undefined;
      const switched = !initial && applied !== store;
      applied = store;
      return { initial, switched };
    },
  };
}

/** Globals to apply when a story's panel mounts, or `undefined` to leave them alone (same system, nothing saved). */
export function typographyPatchOnVisit(visit: { initial: boolean; switched: boolean }, previewTypography: PreviewTypography | undefined, explicit: ReadonlySet<string>): Record<string, string | number> | undefined {
  if (!visit.switched && !previewTypography) return undefined;
  return typographyGlobalsFor(previewTypography, visit.initial ? explicit : new Set());
}

/** Panel values for a saved preview typography; keys it does not set come from `defaults`. */
export function typographyArgsFrom(preview: PreviewTypography, defaults: Record<string, unknown>): Record<string, unknown> {
  return {
    ...defaults,
    fontExpressive: preview.fontExpressive,
    fontInformative: preview.fontInformative,
    typeScale: preview.typeScale,
    baselineFont: preview.baselineFont,
    ...Object.fromEntries(TYPOGRAPHY_STYLE_WEIGHTS.map((style) => [style.key, preview.weights?.[style.id] ?? "auto"])),
  };
}

/** The preview typography to save for panel values, or `undefined` when every value equals its defaults. */
export function previewTypographyFromArgs(values: Record<string, unknown>, defaults: Record<string, unknown>): PreviewTypography | undefined {
  if (Object.keys(defaults).every((key) => String(values[key] ?? defaults[key]) === String(defaults[key]))) return undefined;
  const weights = Object.fromEntries(TYPOGRAPHY_STYLE_WEIGHTS.flatMap((style) => {
    const weight = values[style.key];
    return weight === undefined || weight === "auto" ? [] : [[style.id, Number(weight)]];
  }));
  return {
    fontExpressive: String(values["fontExpressive"] ?? "auto"),
    fontInformative: String(values["fontInformative"] ?? "auto"),
    typeScale: Number(values["typeScale"] ?? defaults["typeScale"]),
    baselineFont: Number(values["baselineFont"] ?? defaults["baselineFont"]),
    ...(Object.keys(weights).length ? { weights } : {}),
  };
}
