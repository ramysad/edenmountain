import { GLOBALS, TYPOGRAPHY_STYLE_IDS, TYPOGRAPHY_WEIGHT_GLOBALS, type TypographyStyleId } from "./constants.js";

export interface PreviewSetting {
  global: string;
  label: string;
  description: string;
  options: Array<{ value: string; title: string; short?: string }>;
}

/** The supplemental preview settings shown in the "Preview as" menu. */
export const PREVIEW_SETTINGS: readonly PreviewSetting[] = [
  {
    global: GLOBALS.theme,
    label: "Theme",
    description: "Brand theme for every component",
    options: [
      { value: "corporate", title: "Corporate" },
      { value: "luxury", title: "Luxury" },
      { value: "playful", title: "Playful" },
      { value: "eden-mountain", title: "Eden Mountain" },
    ],
  },
  {
    global: GLOBALS.motion,
    label: "Motion",
    description: "Reduced-motion preference",
    options: [
      { value: "system", title: "Follow system" },
      { value: "reduce", title: "Reduced", short: "Reduced motion" },
      { value: "no-preference", title: "Full", short: "Full motion" },
    ],
  },
  {
    global: GLOBALS.contrast,
    label: "Contrast",
    description: "High-contrast accessibility mode",
    options: [
      { value: "system", title: "Follow system" },
      { value: "standard", title: "Standard" },
      { value: "more", title: "High", short: "High contrast" },
    ],
  },
];

export const PREVIEW_DEFAULTS: Record<string, string> = {
  [GLOBALS.theme]: "eden-mountain",
  [GLOBALS.mode]: "light",
  [GLOBALS.dir]: "ltr",
  [GLOBALS.motion]: "system",
  [GLOBALS.contrast]: "system",
};

export const TYPOGRAPHY_CONTROL_GLOBALS = {
  fontExpressive: GLOBALS.fontExpressive,
  fontInformative: GLOBALS.fontInformative,
  typeScale: GLOBALS.typeScale,
  baselineFont: GLOBALS.baselineFont,
  ...Object.fromEntries(TYPOGRAPHY_STYLE_IDS.map((id) => [`weight${id.split("-").map(part => part[0]!.toUpperCase() + part.slice(1)).join("")}`, TYPOGRAPHY_WEIGHT_GLOBALS[id]])),
} as const;

export const TYPOGRAPHY_DEFAULTS: Record<string, string | number> = {
  [GLOBALS.fontExpressive]: "auto",
  [GLOBALS.fontInformative]: "auto",
  [GLOBALS.typeScale]: 1.25,
  [GLOBALS.baselineFont]: 16,
  ...Object.fromEntries(Object.values(TYPOGRAPHY_WEIGHT_GLOBALS).map((global) => [global, "auto"])),
};

export const TYPOGRAPHY_SCALE_DESCRIPTIONS: Record<number, string> = {
  1.2: "Gentle steps for dense, product-led layouts.\nKeeps headings close to body copy.",
  1.25: "Balanced hierarchy for everyday interfaces.\nKeeps body copy comfortable and steady.",
  1.333: "Clearer steps for editorial pages.\nGives headings more presence around long-form text.",
  1.414: "More contrast between headings and body text.\nUseful for content-heavy layouts.",
  1.5: "Pronounced scale for display-led layouts.\nBest when content is brief and hierarchy is bold.",
  1.618: "Dramatic progression for expressive headlines.\nUse sparingly in compact reading layouts.",
};

export interface TypographyStyleWeight {
  id: TypographyStyleId;
  key: string;
  label: string;
  fontKind: "expressive" | "informative" | "mono";
  role: "display" | "heading" | "body" | "label" | "mono";
  defaultWeight: number;
}

export const TYPOGRAPHY_STYLE_WEIGHTS: readonly TypographyStyleWeight[] = [
  { id: "display-2xl", key: "weightDisplay2xl", label: "Display 2XL", fontKind: "expressive", role: "display", defaultWeight: 700 },
  { id: "display-xl", key: "weightDisplayXl", label: "Display XL", fontKind: "expressive", role: "display", defaultWeight: 700 },
  { id: "display-lg", key: "weightDisplayLg", label: "Display L", fontKind: "expressive", role: "display", defaultWeight: 700 },
  { id: "display-md", key: "weightDisplayMd", label: "Display M", fontKind: "expressive", role: "display", defaultWeight: 700 },
  { id: "display-sm", key: "weightDisplaySm", label: "Display S", fontKind: "expressive", role: "display", defaultWeight: 700 },
  { id: "h1", key: "weightH1", label: "H1", fontKind: "informative", role: "heading", defaultWeight: 700 },
  { id: "h2", key: "weightH2", label: "H2", fontKind: "informative", role: "heading", defaultWeight: 700 },
  { id: "h3", key: "weightH3", label: "H3", fontKind: "informative", role: "heading", defaultWeight: 700 },
  { id: "h4", key: "weightH4", label: "H4", fontKind: "informative", role: "heading", defaultWeight: 600 },
  { id: "h5", key: "weightH5", label: "H5", fontKind: "informative", role: "heading", defaultWeight: 600 },
  { id: "h6", key: "weightH6", label: "H6", fontKind: "informative", role: "heading", defaultWeight: 600 },
  { id: "p", key: "weightP", label: "Paragraph", fontKind: "informative", role: "body", defaultWeight: 400 },
  { id: "body", key: "weightBody", label: "Body", fontKind: "informative", role: "body", defaultWeight: 400 },
  { id: "body-strong", key: "weightBodyStrong", label: "Body Strong", fontKind: "informative", role: "body", defaultWeight: 600 },
  { id: "small", key: "weightSmall", label: "Small", fontKind: "informative", role: "body", defaultWeight: 400 },
  { id: "small-strong", key: "weightSmallStrong", label: "Small Strong", fontKind: "informative", role: "body", defaultWeight: 600 },
  { id: "tiny", key: "weightTiny", label: "Tiny", fontKind: "informative", role: "body", defaultWeight: 400 },
  { id: "tiny-strong", key: "weightTinyStrong", label: "Tiny Strong", fontKind: "informative", role: "body", defaultWeight: 600 },
  { id: "caption", key: "weightCaption", label: "Caption", fontKind: "informative", role: "body", defaultWeight: 400 },
  { id: "label", key: "weightLabel", label: "Label", fontKind: "informative", role: "label", defaultWeight: 600 },
  { id: "code", key: "weightCode", label: "Code", fontKind: "mono", role: "mono", defaultWeight: 400 },
];

const staticFontOptions = {
  auto: "System default",
  "Playfair Display": "Playfair Display",
  Amiri: "Amiri",
  "Antarctica Expanded": "Antarctica Expanded",
  Tajawal: "Tajawal",
  "system-ui": "System UI",
  Verdana: "Verdana",
  Cairo: "Cairo",
  Lato: "Lato",
  "Noto Sans Arabic": "Noto Sans Arabic",
} as const;

export const TYPOGRAPHY_ARG_TYPES = {
  fontExpressive: { name: "Expressive font", control: { type: "select", labels: staticFontOptions }, options: Object.keys(staticFontOptions), studioDropdown: true, studioFloatingDropdown: true, table: { category: "Fonts" } },
  fontInformative: { name: "Informative font", control: { type: "select", labels: staticFontOptions }, options: Object.keys(staticFontOptions), studioDropdown: true, studioFloatingDropdown: true, table: { category: "Fonts" } },
  typeScale: { name: "Typescale", control: { type: "select", labels: { "1.2": "Minor Third · 1.2", "1.25": "Major Third · 1.25", "1.333": "Perfect Fourth · 1.333", "1.414": "Augmented Fourth · 1.414", "1.5": "Perfect Fifth · 1.5", "1.618": "Golden Ratio · 1.618" } }, options: [1.2, 1.25, 1.333, 1.414, 1.5, 1.618], studioDropdown: true, studioFloatingDropdown: true, studioDropdownWidth: "panel", studioOptionDescriptions: Object.fromEntries(Object.entries(TYPOGRAPHY_SCALE_DESCRIPTIONS).map(([ratio, description]) => [ratio, description])), table: { category: "Type scale" } },
  baselineFont: { name: "Baseline font size", control: { type: "number", min: 12, max: 32, step: 1 }, studioUnit: "px", table: { category: "Type scale" } },
  ...Object.fromEntries(TYPOGRAPHY_STYLE_WEIGHTS.map((style) => [style.key, {
    name: style.label, control: { type: "select", labels: { auto: `System default · ${style.defaultWeight}` } }, options: ["auto"],
    studioDropdown: true, table: { category: "Style weights" },
  }])),
} as const;

/** One-line summary: theme always, the rest only when they differ from the default. */
export function previewSummary(globals: Record<string, unknown>): string {
  return PREVIEW_SETTINGS.flatMap((setting) => {
    const value = String(globals[setting.global] ?? PREVIEW_DEFAULTS[setting.global]);
    const always = setting.global === GLOBALS.theme;
    if (!always && value === PREVIEW_DEFAULTS[setting.global]) return [];
    const option = setting.options.find((o) => o.value === value);
    return [option?.short ?? option?.title ?? value];
  }).join(" · ");
}
