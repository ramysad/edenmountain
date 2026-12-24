import type { ColorMode, Density } from "@uxms/token-registry";
import { GLOBALS, TYPOGRAPHY_WEIGHT_GLOBALS } from "./constants.js";
import { PREVIEW_DEFAULTS, TYPOGRAPHY_STYLE_WEIGHTS } from "./settings.js";

export type Direction = "ltr" | "rtl";
export type MotionPreference = "system" | "reduce" | "no-preference";

export interface StudioGlobals {
  theme: string;
  mode: ColorMode;
  density: Density;
  dir: Direction;
  motion: MotionPreference;
  contrast: "system" | "standard" | "more";
  fontExpressive: string;
  fontInformative: string;
  typeScale: number;
  baselineFont: number;
  fontWeights: Record<string, number>;
}

export function readStudioGlobals(globals: Record<string, unknown>): StudioGlobals {
  return {
    theme: String(globals[GLOBALS.theme] ?? PREVIEW_DEFAULTS[GLOBALS.theme]),
    mode: globals[GLOBALS.mode] === "dark" ? "dark" : "light",
    density: "comfortable" as Density,
    dir: globals[GLOBALS.dir] === "rtl" ? "rtl" : "ltr",
    motion: (["reduce", "no-preference"].includes(String(globals[GLOBALS.motion])) ? globals[GLOBALS.motion] : "system") as MotionPreference,
    contrast: globals[GLOBALS.contrast] === "more" ? "more" : globals[GLOBALS.contrast] === "standard" ? "standard" : "system",
    fontExpressive: String(globals[GLOBALS.fontExpressive] ?? "auto"),
    fontInformative: String(globals[GLOBALS.fontInformative] ?? "auto"),
    typeScale: [1.2, 1.25, 1.333, 1.414, 1.5, 1.618].includes(Number(globals[GLOBALS.typeScale])) ? Number(globals[GLOBALS.typeScale]) : 1.25,
    baselineFont: Number.isFinite(Number(globals[GLOBALS.baselineFont])) ? Math.min(32, Math.max(12, Number(globals[GLOBALS.baselineFont]))) : 16,
    fontWeights: Object.fromEntries(TYPOGRAPHY_STYLE_WEIGHTS.flatMap(({ id }) => {
      const value = Number(globals[TYPOGRAPHY_WEIGHT_GLOBALS[id]]);
      return Number.isInteger(value) && value >= 100 && value <= 1000 ? [[id, value]] : [];
    })),
  };
}

