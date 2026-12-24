import { scaleSizePx } from "@uxms/typography-engine";

export const ADDON_ID = "uxms/studio";
export const PANEL_ID = `${ADDON_ID}/panel`;
export const CONTENT_PANEL_ID = `${ADDON_ID}/content`;
export const DOCUMENTATION_PANEL_ID = `${ADDON_ID}/documentation`;
export const PARAM_KEY = "uxms";
export const EDIT_MODE_GLOBAL = "uxmsEditMode";

export const EVENTS = {
  /** manager → preview: the current (draft) configuration. */
  CONFIG: `${ADDON_ID}/config`,
  /** preview → manager: ask for the current configuration after the preview boots. */
  REQUEST_CONFIG: `${ADDON_ID}/request-config`,
  /** preview → manager: Option/Alt-click picked these component ids (innermost first). */
  PICK: `${ADDON_ID}/pick`,
  ELEMENTS: `${ADDON_ID}/elements`,
  ELEMENT_PICK: `${ADDON_ID}/element-pick`,
  ELEMENT_SELECT: `${ADDON_ID}/element-select`,
  REQUEST_ELEMENTS: `${ADDON_ID}/request-elements`,
} as const;

/** Toolbar globals owned by the studio. */
export const GLOBALS = {
  theme: "uxmsTheme",
  mode: "uxmsMode",
  dir: "uxmsDir",
  motion: "uxmsMotion",
  contrast: "uxmsContrast",
  fontExpressive: "uxmsFontExpressive",
  fontInformative: "uxmsFontInformative",
  typeScale: "uxmsTypeScale",
  baselineFont: "uxmsBaselineFont",
} as const;

export const TYPOGRAPHY_STYLE_IDS = [
  "display-2xl", "display-xl", "display-lg", "display-md", "display-sm",
  "h1", "h2", "h3", "h4", "h5", "h6", "p", "body", "body-strong", "small", "small-strong", "tiny", "tiny-strong", "caption", "label", "code",
] as const;
export type TypographyStyleId = (typeof TYPOGRAPHY_STYLE_IDS)[number];
export const TYPOGRAPHY_STYLE_PRESETS = [
  { label: "Display 2XL", variant: "display-2xl", fontKind: "expressive", exponent: 11, weight: 700, lineHeight: 1.15, mobileMax: 56, sample: "text" },
  { label: "Display XL", variant: "display-xl", fontKind: "expressive", exponent: 10, weight: 700, lineHeight: 1.15, mobileMax: 52, sample: "text" },
  { label: "Display L", variant: "display-lg", fontKind: "expressive", exponent: 9, weight: 700, lineHeight: 1.15, mobileMax: 48, sample: "text" },
  { label: "Display M", variant: "display-md", fontKind: "expressive", exponent: 8, weight: 700, lineHeight: 1.15, mobileMax: 44, sample: "text" },
  { label: "Display S", variant: "display-sm", fontKind: "expressive", exponent: 7, weight: 700, lineHeight: 1.15, mobileMax: 40, sample: "text" },
  { label: "H1", variant: "h1", fontKind: "informative", exponent: 6, weight: 700, lineHeight: 1.1, mobileMax: 40, sample: "text" },
  { label: "H2", variant: "h2", fontKind: "informative", exponent: 5, weight: 700, lineHeight: 1.2, mobileMax: 36, sample: "text" },
  { label: "H3", variant: "h3", fontKind: "informative", exponent: 4, weight: 700, lineHeight: 1.2, mobileMax: 32, sample: "text" },
  { label: "H4", variant: "h4", fontKind: "informative", exponent: 3, weight: 600, lineHeight: 1.2, mobileMax: 28, sample: "text" },
  { label: "H5", variant: "h5", fontKind: "informative", exponent: 2, weight: 600, lineHeight: 1.2, mobileMax: 24, sample: "text" },
  { label: "H6", variant: "h6", fontKind: "informative", exponent: 1, weight: 600, lineHeight: 1.2, mobileMax: 22, sample: "text" },
  { label: "Paragraph", variant: "p", fontKind: "informative", exponent: 0, weight: 400, lineHeight: 1.5, mobileMax: 20, sample: "paragraph" },
  { label: "Body", variant: "body", fontKind: "informative", exponent: 0, weight: 400, lineHeight: 1.5, mobileMax: 20, sample: "paragraph" },
  { label: "Body Strong", variant: "body-strong", fontKind: "informative", exponent: 0, weight: 600, lineHeight: 1.5, mobileMax: 20, sample: "paragraph" },
  { label: "Small", variant: "small", fontKind: "informative", exponent: -1, weight: 400, lineHeight: 1.4, mobileMax: 18, sample: "text" },
  { label: "Small Strong", variant: "small-strong", fontKind: "informative", exponent: -1, weight: 600, lineHeight: 1.4, mobileMax: 18, sample: "text" },
  { label: "Tiny", variant: "tiny", fontKind: "informative", exponent: -2, weight: 400, lineHeight: 1.4, mobileMax: 16, sample: "text" },
  { label: "Tiny Strong", variant: "tiny-strong", fontKind: "informative", exponent: -2, weight: 600, lineHeight: 1.4, mobileMax: 16, sample: "text" },
  { label: "Caption", variant: "caption", fontKind: "informative", exponent: -1, weight: 400, lineHeight: 1.5, mobileMax: 18, sample: "text" },
  { label: "Label", variant: "label", fontKind: "informative", exponent: -1, weight: 600, lineHeight: 1.5, mobileMax: 18, sample: "label" },
  { label: "Code", variant: "code", fontKind: "mono", exponent: -1, weight: 400, lineHeight: 1.5, mobileMax: 18, sample: "code" },
] as const;
export function typographyStylePresets(base: number, ratio: number) {
  return TYPOGRAPHY_STYLE_PRESETS.filter(style => style.fontKind !== "expressive" ||
    !TYPOGRAPHY_STYLE_PRESETS.some(other => other.fontKind === "expressive" && other.exponent < style.exponent &&
      Math.min(128, scaleSizePx(base, ratio, other.exponent)) === Math.min(128, scaleSizePx(base, ratio, style.exponent))));
}
export const TYPOGRAPHY_WEIGHT_GLOBALS = Object.fromEntries(TYPOGRAPHY_STYLE_IDS.map((id) => [
  id,
  `uxmsTypographyWeight${id.split("-").map(part => part[0]!.toUpperCase() + part.slice(1)).join("")}`,
])) as Record<TypographyStyleId, string>;

export const CANVAS_GRID_KEY = "uxms.canvas.grid";
export const CANVAS_ANNOTATIONS_KEY = "uxms.canvas.annotations";

/** An inner element whose padding and gaps Measure annotates. Without declared parts, Measure discovers the root's BEM elements and nested components that own padding or gaps. */
export interface MeasurementPart { selector: string; label: string }

/** Story parameter: `parameters.uxms = { component: "button" }` links a story to a registry component. */
export interface StudioParameters {
  /** Selects the configuration namespace and native adapter for this story. */
  system?: "studio" | "solid";
  component?: string;
  /** Measurement chrome for a single component root in standalone stories; defaults to `.uxms-<component>`, `false` opts out. */
  measurementCanvas?: { target: string; parts?: MeasurementPart[] } | false;
  typographyControls?: boolean;
  /** Shows the Shape editor panel, where administrators draw and register new shape foundations. */
  shapeEditor?: boolean;
  /** Offers "Add new shape" above the Controls action bar: the edited corner/edge factors become a named custom shape. */
  customShapes?: boolean;
  /** Opt out of click-to-inspect when nested components demonstrate foundation interactions. */
  inspection?: boolean;
  /** Disable the studio decorator for a story (e.g. raw documentation pages). */
  disable?: boolean;
}
