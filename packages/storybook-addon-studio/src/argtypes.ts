import { INHERIT, type Condition, type MediaKind, type PropertyDefinition } from "@uxms/property-registry";
import { resolvePaletteScale, type StudioContext } from "@uxms/configuration-compiler";
import { SOCIAL_PLATFORMS } from "@uxms/components-react";
import { ICON_ALIASES, LUCIDE_ICON_OPTIONS, type IconPack } from "@uxms/icon-engine";
import { SEMANTIC_RADII, type Choice, type ChoiceCategory } from "@uxms/token-registry";
import { resolvedCssValue, type ResolveResult } from "@uxms/token-resolver";
import { choicePresentation, choicePreviewToken, cssPixels, customChoiceGroups, defaultThemeResolution, designDefault, type DesignDefault, type ShapeGlyph } from "./design-values.js";
import { TYPOGRAPHY_STYLE_PRESETS } from "./constants.js";
import { COLOR_INTENTS, semanticColorPresentation, type ColorIntent, type SemanticColorBinding } from "./semantic-color-controls.js";
import { readStudioGlobals } from "./globals.js";
import { typographyStylePresentation, type TypographyStyleBinding } from "./typography-controls.js";
import type { TextContrast, TextContrastTarget } from "./text-contrast.js";
import { registerStatePreviewMetadata } from "./state-preview.js";

/** Subset of Storybook's ArgType shape, kept local so the helper has no Storybook dependency. */
export interface StudioArgType {
  /** Advisory warning shown under the field while every listed arg matches one of its values ("*.suffix" matches by ending); never blocks the edit. */
  studioWarnWhen?: { args: Record<string, readonly string[]>; message: string };
  studioInfo?: string;
  name: string;
  description: string;
  control: { type: "select" | "inline-radio" | "boolean" | "range" | "number" | "text"; min?: number; max?: number; step?: number; labels?: Record<string, string> };
  options?: Array<string | number | boolean>;
  table: { category: string; defaultValue: { summary: string } };
  if?: { arg: string; truthy?: boolean; eq?: unknown; neq?: unknown };
  /** The registry property this argType was generated from; the Controls router re-resolves it live. */
  studioProperty?: string;
  /** The effective design default as an option key (or boolean/number); shown until the user edits. */
  studioDefaultValue?: string | number | boolean;
  /** Opacity field whose choices are the Foundations > Color opacity scale, within this range and step. */
  studioOpacitySteps?: { min: number; max: number; step: number };
  /** Token-only default that is not one of the options: concise real value, tooltip and preview. */
  studioDefaultLabel?: string;
  /** Effective menu selection only; does not author an override. */
  studioDefaultSelection?: string | number | boolean;
  studioDefaultTitle?: string;
  studioDefaultSwatch?: string;
  studioDefaultShape?: ShapeGlyph;
  studioFloatingDropdown?: boolean;
  studioSearchableDropdown?: boolean;
  studioSwatches?: Record<string, string>;
  studioOptionTokens?: Record<string, string>;
  studioOptionShapes?: Record<string, ShapeGlyph>;
  /** Menu section per option; ungrouped options come first (custom shapes are listed under "Custom shapes"). */
  studioOptionGroups?: Record<string, string>;
  /** A 16×16 SVG path per option, drawn as its glyph in the dropdown and trigger (social platform marks). */
  studioOptionPaths?: Record<string, string>;
  studioOptionValues?: Record<string, string>;
  studioOptionDescriptions?: Record<string, string>;
  studioOptionTokenNames?: Record<string, string>;
  studioOptionTitles?: Record<string, string>;
  studioIconAliasOptions?: boolean;
  studioUnit?: string;
  /** Text shown instead of "0" when 0 means "none/all" rather than a quantity. */
  studioZeroLabel?: string;
  /** Option value (booleans: "false" / "true") to a layout glyph id; `*` is the axis ("align-*-start"). See `designer-controls.tsx`. */
  studioOptionIcons?: Record<string, string>;
  studioIconAxis?: { role: "cross" | "main"; arg?: string; default?: "horizontal" | "vertical" };
  studioFieldIcon?: string;
  studioStepOrder?: string[];
  studioStepDefault?: { next?: string; previous?: string };
  studioOptionTriggerLabels?: Record<string, string>;
  studioSegments?: boolean;
  studioSegmentColumns?: number;
  studioFullRow?: boolean;
  /** A media address (image, video or captions): a preview, a link field and, where the host stores files, Upload and Library. */
  studioMedia?: MediaKind;
  studioCorner?: "top-left" | "top-right" | "bottom-left" | "bottom-right";
  studioCornerLink?: string;
  studioEdge?: "left" | "right";
  studioEdgeLink?: string;
  studioInheritOption?: boolean;
  studioIconPack?: IconPack;
  studioOrder?: number;
  studioAuthoredPresentation?: boolean;
  studioInlineControl?: string;
  /** Shared visible label: this field and its `studioInlineControl` partner render as equal cells in one row. */
  studioRowLabel?: string;
  /** Short hover text naming what the control sets ("Set height"). */
  studioControlTitle?: string;
  /** The unedited default reads like an input placeholder (secondary ink): an Auto value. */
  studioDefaultPlaceholder?: boolean;
  studioShadeToken?: PaletteShadeBinding;
  studioSemanticColor?: SemanticColorBinding;
  studioTypography?: TypographyStyleBinding;
  studioTextContrast?: TextContrastTarget;
  studioOptionContrast?: Record<string, TextContrast>;
  studioSelectedContrast?: TextContrast;
  studioPreviewState?: { arg: string; value: string; aliases?: readonly string[] };
  studioStateArgs?: Record<string, Record<string, unknown>>;
  /** The option that stands for "no override": choosing it removes the stored value instead of saving it. */
  studioUnsetOption?: string;
  /** Option tokens chosen by another arg (Badge Border swatches follow Intent); `unset` keys the arg's unedited value. */
  studioOptionTokensByArg?: { arg: string; unset: string; tokens: Record<string, Record<string, string>> };
  /** Unedited selection chosen by another arg (Badge Border follows Variant); `unset` keys the arg's unedited value. */
  studioDefaultValueByArg?: { arg: string; unset: string; values: Record<string, string | number> };
  /** A gradient direction rendered as the 3×3 inward-arrow grid. */
  studioDirectionGrid?: boolean;
  /** CSS of the gradient the direction applies to, previewed beside the grid. */
  studioDirectionPreview?: string;
  /** An editable list stored as a JSON string of `{ id, label, icon? }` (or choice and text) rows; see `StudioItemList`. */
  studioItemList?: StudioItemList;
}

/**
 * An editable list of named rows (Main navigation utility actions): each row has a name field, an optional icon
 * selector and a delete action; the category heading carries the Add action. The value is a JSON string.
 */
export interface StudioItemList {
  /** Accessible name of each row's name field ("Action name"). */
  itemLabel: string;
  /** Heading action ("Add action"). */
  addLabel: string;
  /** Name given to an added row, numbered ("Action" → "Action 4"). */
  newLabel: string;
  maxItems: number;
  /** Each row's icon selector: the icon property's searchable glyph dropdown. Omit for name-only rows. */
  icon?: StudioArgType;
  /** Icon given to an added row. */
  newIcon?: string;
  /**
   * A dropdown before the text field, stored under `key` (Footer social platforms). With `unique`, Add picks the
   * first unused option and is disabled once every option is used; `newText` gives an added row's text per option.
   */
  choice?: { key: string; type: StudioArgType; unique?: boolean; newText?: Record<string, string> };
  /** Key of each row's text field: `label` (a name) by default; `href` takes a URL. */
  textKey?: string;
  textType?: "text" | "url";
  /** A short text field before the name, stored under `key` (a stat's "4.5" before its "Rating" label); `newValue` fills an added row. */
  value?: { key: string; label: string; newValue: string };
  /** Boolean arg that shows the per-row icon field; without it the icon field is always shown. */
  iconWhen?: string;
}

/** The searchable glyph selector of an icon property: every semantic alias, optionally with None. */
export function iconChoiceArgType(base: Pick<StudioArgType, "name" | "description" | "table">, allowNone: boolean): StudioArgType {
  const options = [...(allowNone ? ["none"] : []), ...ICON_ALIASES.map((a) => a.alias)];
  return {
    ...base,
    options,
    control: { type: "select", labels: { none: "None", ...Object.fromEntries(ICON_ALIASES.map((a) => [a.alias, a.label])) } },
    studioFloatingDropdown: true,
    studioSearchableDropdown: true,
    studioIconAliasOptions: true,
    studioOptionDescriptions: Object.fromEntries(ICON_ALIASES.map((a) => [a.alias, a.alias])),
    studioOptionTokenNames: Object.fromEntries(ICON_ALIASES.map((a) => [a.alias, a.alias])),
    studioOptionTitles: Object.fromEntries(ICON_ALIASES.map((a) => [a.alias, `${a.label} · ${a.alias}`])),
  };
}

/** The platform dropdown of a social link row: each option shows the platform's glyph and name. */
function socialPlatformArgType(): StudioArgType {
  const platforms = Object.entries(SOCIAL_PLATFORMS);
  return {
    name: "Platform",
    description: "Platform of the link; it sets the glyph and the accessible name.",
    options: platforms.map(([id]) => id),
    control: { type: "select", labels: Object.fromEntries(platforms.map(([id, platform]) => [id, platform.name])) },
    studioFloatingDropdown: true,
    studioOptionPaths: Object.fromEntries(platforms.map(([id, platform]) => [id, platform.path])),
    table: { category: "Social links", defaultValue: { summary: "" } },
  };
}

/** Profile URL given to an added social link row. */
const SOCIAL_HOME_URLS: Record<string, string> = {
  facebook: "https://www.facebook.com/", x: "https://x.com/", instagram: "https://www.instagram.com/",
  linkedin: "https://www.linkedin.com/", youtube: "https://www.youtube.com/",
};

/** Resolves the arg-dependent option tokens and default of a field for the current args. */
export function argDependentPresentation(type: Pick<StudioArgType, "studioOptionTokensByArg" | "studioDefaultValueByArg">, args: Record<string, unknown>): Partial<StudioArgType> {
  const key = (arg: string, unset: string) => {
    const value = args[arg];
    return value === undefined || value === INHERIT ? unset : String(value);
  };
  const tokensBy = type.studioOptionTokensByArg;
  const defaultBy = type.studioDefaultValueByArg;
  const tokens = tokensBy ? tokensBy.tokens[key(tokensBy.arg, tokensBy.unset)] ?? tokensBy.tokens[tokensBy.unset] : undefined;
  const value = defaultBy ? defaultBy.values[key(defaultBy.arg, defaultBy.unset)] ?? defaultBy.values[defaultBy.unset] : undefined;
  return { ...(tokens ? { studioOptionTokens: tokens } : {}), ...(value !== undefined ? { studioDefaultValue: value } : {}) };
}

export type PaletteShadeBinding = string | { arg: string; defaultValue: string; tokens: Record<string, string> } | { token: string; scaleToken: string; allowNoFill?: boolean };
export type ButtonPreviewState = "default" | "hover" | "pressed" | "focus" | "disabled" | "loading";

const BUTTON_COLOR_INTENTS: Record<string, ColorIntent> = { default: "accent", neutral: "neutral", destructive: "danger" };
/** Outline and Ghost paint hover and pressed as an opacity.10 tint of the role (styles.css). */
const BUTTON_TINT = { arg: "variant", values: ["secondary", "tertiary"], defaultValue: "primary", opacityToken: "opacity.10" } as const;
const buttonStateColor = (token: string, suffix?: "hover" | "active"): SemanticColorBinding => ({
  scope: "surface", token, defaultToken: "semantic.color.accent.bg", intentArg: "intent", intentValues: BUTTON_COLOR_INTENTS, intentDefault: "default",
  intentRole: "bg", ...(suffix ? { tint: BUTTON_TINT, intentTokens: Object.fromEntries(["accent", "neutral", "danger"].map(tone => [tone, `component.button.intent.${tone}.bg-${suffix}`])) } : {}),
});

/** Button state fills: intent-scoped surface roles; hover and pressed default to the compiled ±100 palette steps. */
export const BUTTON_STATE_COLOR_BINDINGS: Record<ButtonPreviewState, SemanticColorBinding> = {
  default: buttonStateColor("component.button.tone.bg"),
  hover: buttonStateColor("component.button.tone.bg-hover", "hover"),
  pressed: buttonStateColor("component.button.tone.bg-active", "active"),
  focus: buttonStateColor("component.button.tone.bg"),
  disabled: { scope: "surface", token: "semantic.color.disabled.bg", defaultToken: "semantic.color.disabled.bg" },
  loading: buttonStateColor("component.button.tone.bg"),
};

export type FieldPreviewState = "default" | "hover" | "focus" | "readOnly" | "disabled";
export const FIELD_STATE_COMPONENTS = ["input", "select", "textarea", "number-input"] as const;
export type FieldStateComponent = typeof FIELD_STATE_COMPONENTS[number];
const FIELD_STATE_LABELS: Record<FieldPreviewState, string> = { default: "Default", hover: "Hover", focus: "Focus", readOnly: "Read only", disabled: "Disabled" };
/** A field's Status is its color intent: Error fills with the subtle Danger role, Warning and Success with theirs. */
const FIELD_STATUS_INTENTS: Record<string, ColorIntent> = { default: "system", error: "danger", warning: "warning", success: "success" };

const fieldStatusColor = (scope: SemanticColorBinding["scope"], token: string, defaultToken: string, intentRole: NonNullable<SemanticColorBinding["intentRole"]>): SemanticColorBinding => ({
  scope, token, defaultToken, intentArg: "status", intentValues: FIELD_STATUS_INTENTS, intentDefault: "default", intentRole,
});

/** Field fills (Input, Select, Textarea, Number input): sunken at rest and sunken-hover on hover; a Status uses its intent's subtle and subtle-hover roles. */
export function fieldStateColorBindings(componentId: FieldStateComponent): Partial<Record<FieldPreviewState, SemanticColorBinding>> {
  const fill = fieldStatusColor("surface", `component.${componentId}.bg`, "semantic.color.surface.sunken", "subtle");
  return {
    default: fill,
    hover: fieldStatusColor("surface", `component.${componentId}.bg-hover`, "semantic.color.surface.sunken-hover", "subtle-hover"),
    focus: fill,
    ...(componentId === "select" ? {} : { readOnly: { scope: "surface", token: `component.${componentId}.readonly-bg`, defaultToken: "semantic.color.surface.sunken" } }),
    disabled: { scope: "surface", token: "semantic.color.disabled.bg", defaultToken: "semantic.color.disabled.bg" },
  };
}

/** Focus is drawn in Brand until a Status takes over, so focus menus offer the Brand roles and default to the focus ring. */
const FOCUS_STATUS_INTENTS: Record<string, ColorIntent> = { ...FIELD_STATUS_INTENTS, default: "accent" };
const focusColor = (componentId: FieldStateComponent): SemanticColorBinding => ({
  scope: "border", token: `component.${componentId}.focus-ring-color`, defaultToken: "semantic.color.focus.ring", allowNoFill: true,
  intentArg: "status", intentValues: FOCUS_STATUS_INTENTS, intentDefault: "default", intentRole: "border", intentTokens: { accent: "semantic.color.focus.ring" },
});
/** Fields whose focus is a stroke on their own edge plus a soft glow (Input, Number input); Select and Textarea draw an outer focus ring. */
const GLOW_FIELDS: readonly FieldStateComponent[] = ["input", "number-input"];

/**
 * Field borders: the subtle field border at rest, field-hover on hover; a Status uses its intent's border. Every state offers None.
 * Input and Number input draw focus in the Brand focus ring (or the Status color) and offer that intent's subtle border too.
 */
export function fieldStateBorderBindings(componentId: FieldStateComponent): Partial<Record<FieldPreviewState, SemanticColorBinding>> {
  const border = (token: string, defaultToken: string): SemanticColorBinding => ({ ...fieldStatusColor("border", token, defaultToken, "border"), allowNoFill: true });
  const rest = border(`component.${componentId}.border-color`, "semantic.color.border.field");
  return {
    default: rest,
    hover: border(`component.${componentId}.border-color-hover`, "semantic.color.border.field-hover"),
    focus: GLOW_FIELDS.includes(componentId) ? focusColor(componentId) : rest,
    ...(componentId === "select" ? {} : { readOnly: rest }),
    disabled: { scope: "border", token: "semantic.color.disabled.border", defaultToken: "semantic.color.disabled.border", allowNoFill: true },
  };
}

/** The focus glow color (Input, Number input): Brand focus ring or the Status color by default, any intent role, or None. */
export function fieldFocusGlowBinding(componentId: FieldStateComponent): SemanticColorBinding | undefined {
  return GLOW_FIELDS.includes(componentId) ? focusColor(componentId) : undefined;
}

export function shadeTokenPath(binding: PaletteShadeBinding, args: Record<string, unknown>): string {
  if (typeof binding === "string") return binding;
  if ("token" in binding) return binding.token;
  const value = args[binding.arg] ?? binding.defaultValue;
  const path = typeof value === "string" && Object.hasOwn(binding.tokens, value) ? binding.tokens[value] : undefined;
  if (!path) throw new Error(`No palette shade binding for ${binding.arg}: ${String(value)}.`);
  return path;
}

export function paletteShadePresentation(binding: PaletteShadeBinding, resolved: ResolveResult, args: Record<string, unknown>): Partial<StudioArgType> {
  const path = shadeTokenPath(binding, args);
  const transparent = resolvedCssValue(resolved, path) === "#00000000";
  const noFill = typeof binding === "object" && "allowNoFill" in binding && binding.allowNoFill;
  const { family, step, steps } = resolvePaletteScale(resolved, typeof binding === "object" && "scaleToken" in binding ? binding.scaleToken : path);
  const colors = steps.map(shade => {
    const path = `${family}.${shade}`;
    const color = resolvedCssValue(resolved, path);
    if (!color) throw new Error(`Missing palette shade ${path}.`);
    return { shade, path, color };
  });
  return {
    options: noFill ? ["none", ...steps] : steps, studioDefaultValue: transparent ? (noFill ? "none" : undefined) : step,
    ...(noFill ? { control: { type: "select" as const, labels: { none: "No fill" } } } : {}),
    ...(transparent ? { studioDefaultLabel: "Transparent", studioDefaultSwatch: "#00000000", studioDefaultTitle: `Design value · ${path} · transparent` } : {}),
    studioSwatches: { ...(noFill ? { none: "#00000000" } : {}), ...Object.fromEntries(colors.map(({ shade, color }) => [shade, color])) },
    studioOptionDescriptions: Object.fromEntries(colors.map(({ shade, path, color }) => [shade, `${path} · ${color}`])),
    studioOptionTokenNames: Object.fromEntries(colors.map(({ shade, path }) => [shade, path])),
    studioOptionTitles: Object.fromEntries(colors.map(({ shade, path, color }) => [shade, `${path} · ${color}`])),
  };
}

function toIf(conditions: Condition[] | undefined): StudioArgType["if"] {
  const c = conditions?.[0];
  if (!c) return undefined;
  if (c.truthy !== undefined) return { arg: c.property, truthy: c.truthy };
  if (c.equals !== undefined) return { arg: c.property, eq: c.equals };
  if (c.notEquals !== undefined) return { arg: c.property, neq: c.notEquals };
  return undefined;
}

/* Segment fit ---------------------------------------------------------------------------------- */

/** Advance widths (px) of the 11px inspector segment font; unknown characters use a wide fallback. */
const SEGMENT_GLYPHS: Record<string, number> = Object.fromEntries([
  ..."abcdefghijklmnopqrstuvwxyz".split("").map((c, i) => [c, [5.8, 6.4, 5.1, 6.4, 5.9, 3.7, 6.5, 6.3, 2.6, 2.6, 5.5, 3.3, 9.4, 6.3, 6.1, 6.4, 6.4, 3.9, 5.3, 3.9, 6.2, 5.7, 9.3, 5.8, 5.7, 5.1][i]!] as const),
  ..."ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("").map((c, i) => [c, [8, 7.4, 7.4, 8.2, 6.4, 6, 8, 8.4, 2.8, 3.6, 6.9, 6, 9.4, 8.1, 8.4, 7, 8.4, 7.4, 6.8, 6.6, 8, 7.6, 12.1, 7.2, 6.6, 6.5][i]!] as const),
  ..."0123456789".split("").map((c) => [c, 6.6] as const),
  [" ", 2.8], ["·", 2.5], [":", 2.5], [".", 2.5], ["-", 4.7], ["/", 3.1], ["(", 3.5], [")", 3.5], ["%", 10.2],
]);
/** Value column left for segments at a 320px panel while the field's reset icon is visible. */
const SEGMENT_BUDGET = 136;

/** Estimated one-row width of a segment control: labels (with a font-fallback margin), 4px padding, 2px gaps and chrome. */
export function segmentsWidth(labels: readonly string[]): number {
  const text = labels.reduce((sum, label) => sum + [...label].reduce((width, ch) => width + (SEGMENT_GLYPHS[ch] ?? 9), 0), 0);
  return text * 1.03 + labels.length * 8 + Math.max(0, labels.length - 1) * 2 + 6;
}

/** One-row width of icon-only segments: a 28px target (16px glyph) per option, 2px gaps, 4px padding and chrome. */
export const ICON_SEGMENT_WIDTH = 28;
export function iconSegmentsWidth(count: number): number {
  return count * ICON_SEGMENT_WIDTH + Math.max(0, count - 1) * 2 + 6;
}

/**
 * Up to four short options render as one-row segments; anything that would wrap becomes a dropdown. Icon segments
 * (`icons`) carry no text, so only their count and the icon width decide.
 */
export function segmentsFit(labels: readonly string[], icons = false): boolean {
  if (icons) return labels.length > 0 && labels.length <= 4 && iconSegmentsWidth(labels.length) <= SEGMENT_BUDGET;
  return labels.length > 0 && labels.length <= 4 && segmentsWidth(labels) <= SEGMENT_BUDGET;
}

/** Full names for abbreviated option labels, used as accessible names and tooltips ("M" → "Medium"). */
const EXPANDED_LABELS: Record<string, string> = {
  XS: "Extra small", S: "Small", SM: "Small", M: "Medium", MD: "Medium", L: "Large", LG: "Large", XL: "Extra large", "2XL": "Extra extra large",
  H1: "Heading 1", H2: "Heading 2", H3: "Heading 3", H4: "Heading 4", H5: "Heading 5", H6: "Heading 6", NONE: "None",
};
export const expandedLabel = (label: string): string => EXPANDED_LABELS[label] ?? label;

/* Layout icons --------------------------------------------------------------------------------- */

interface IconSpec {
  /** Option value to glyph id (`*` = glyph axis). */
  options?: Record<string, string>;
  /** Accessible names where the glyph's own name would be misleading for this property. */
  titles?: Record<string, string>;
  /** Which axis the property controls, for axis-aware glyph sets. */
  axisRole?: "cross" | "main";
  /** Leading glyph inside the field. */
  field?: string;
  /** Token choices step through their approved values by resolved size. */
  stepper?: boolean;
}

/**
 * Figma-style icons by property id, declared once so every system shows the same controls. Unlisted properties get
 * none. Options that a property does not define are ignored, so a registry change cannot break a control.
 */
const ICON_PROPERTIES: Record<string, IconSpec> = {
  align: { axisRole: "cross", options: { start: "align-*-start", center: "align-*-center", end: "align-*-end", stretch: "align-*-stretch" } },
  justify: { axisRole: "main", options: { start: "justify-*-start", center: "justify-*-center", end: "justify-*-end", between: "justify-*-between" } },
  axis: { options: { vertical: "direction-vertical", horizontal: "direction-horizontal" } },
  orientation: { options: { vertical: "direction-vertical", horizontal: "direction-horizontal" } },
  wrap: { options: { false: "wrap-off", true: "wrap-on" } },
  placement: { options: { top: "place-top", bottom: "place-bottom", start: "place-start", end: "place-end" }, titles: { top: "Place above", bottom: "Place below", start: "Place at start", end: "Place at end" } },
  side: { options: { start: "place-start", end: "place-end", bottom: "place-bottom" }, titles: { start: "Start edge", end: "End edge", bottom: "Bottom edge" } },
  menuAlign: { options: { start: "align-x-start", end: "align-x-end" }, titles: { start: "Align to start", end: "Align to end" } },
  fullWidth: { options: { false: "hug", true: "fill" } },
  gap: { field: "gap", stepper: true },
  padding: { field: "padding", stepper: true },
  columns: { field: "columns" },
  containerWidth: { field: "max-width" },
  overlayOpacity: { field: "opacity" },
  // Each ratio previews its own shape, in the list and the trigger.
  mediaAspect: { options: { "21:9": "ratio-21-9", "16:9": "ratio-16-9", "3:2": "ratio-3-2", "4:3": "ratio-4-3", "1:1": "ratio-1-1", "3:4": "ratio-3-4", "2:3": "ratio-2-3", "9:16": "ratio-9-16", "9:21": "ratio-9-21" } },
  count: { field: "count" },
  max: { field: "max" },
};

/**
 * One subject with two properties renders as one paired row (CONTROLS-STANDARD "Paired rows"): the row shows the
 * subject, each cell keeps its full accessible name and a short "Set …" title. Declared once by property id, so every
 * component and system that has both properties gets the same row; a lone property keeps its own labelled row.
 */
const PAIRED_PROPERTIES: Record<string, { partner: string; row: string; titles: readonly [string, string] }> = {
  overlay: { partner: "overlayOpacity", row: "Overlay", titles: ["Set color", "Set opacity"] },
  mediaFill: { partner: "mediaAspect", row: "Media", titles: ["Set fill", "Set aspect ratio"] },
  count: { partner: "max", row: "Count", titles: ["Set count", "Set maximum"] },
};

/** Whole pixels of a resolved length ("16px", "1rem"); undefined when it is not a plain length. */
/** "semantic.space.inset.md" reads "inset.md"; primitives keep their path ("space.2"). */
const shortToken = (path: string) => path.replace(/^semantic\.space\./, "");

/** Glyph metadata for a property; empty for properties that do not use icons. Never per component. */
function iconMetadata(def: PropertyDefinition): Partial<StudioArgType> {
  const spec = ICON_PROPERTIES[def.id];
  if (!spec) return {};
  const known = def.kind === "enum" ? new Set(def.options.map((o) => o.value)) : def.kind === "boolean" ? new Set(["false", "true"]) : undefined;
  const options = spec.options && known ? Object.fromEntries(Object.entries(spec.options).filter(([value]) => known.has(value))) : undefined;
  const titles = options && spec.titles ? Object.fromEntries(Object.entries(spec.titles).filter(([value]) => value in options)) : undefined;
  return {
    ...(options && Object.keys(options).length ? { studioOptionIcons: options } : {}),
    ...(options && Object.keys(options).length && spec.axisRole ? { studioIconAxis: { role: spec.axisRole } } : {}),
    ...(spec.field ? { studioFieldIcon: spec.field } : {}),
    ...(titles && Object.keys(titles).length ? { studioOptionTitles: titles } : {}),
  };
}

/** Spacing choices as steps: "16 · inset.md" triggers and the options ordered by resolved pixels. */
function spacingSteps(choices: readonly Choice[], resolved: ResolveResult | undefined, defaultValue: string | undefined): Partial<StudioArgType> {
  const steps = choices.flatMap((choice, index) => {
    const token = choicePreviewToken(choice);
    const px = token && resolved ? cssPixels(resolvedCssValue(resolved, token)) : undefined;
    return token && px !== undefined ? [{ id: choice.id, px, token, index }] : [];
  });
  if (steps.length < 2) return {};
  const ordered = [...steps].sort((a, b) => a.px - b.px || a.index - b.index);
  const defaultPixels = cssPixels(defaultValue);
  return {
    studioStepOrder: ordered.map((step) => step.id),
    ...(defaultPixels !== undefined ? { studioStepDefault: {
      next: ordered.find(step => step.px > defaultPixels)?.id,
      previous: [...ordered].reverse().find(step => step.px < defaultPixels)?.id,
    } } : {}),
    studioOptionTriggerLabels: Object.fromEntries(steps.map((step) => [step.id, `${step.px} · ${shortToken(step.token)}`])),
  };
}

/* Generator ------------------------------------------------------------------------------------ */

function defaultPresentation(design: DesignDefault, options: ReadonlyArray<string | number | boolean>): Partial<StudioArgType> {
  if (design.key !== undefined && options.includes(design.key)) return { studioDefaultValue: design.key };
  if (!design.label) return {};
  return {
    studioDefaultLabel: design.label,
    ...(design.choiceKey !== undefined && options.includes(design.choiceKey) ? { studioDefaultSelection: design.choiceKey } : {}),
    studioDefaultTitle: ["Design value", design.foundation ?? design.token, design.value].filter(Boolean).join(" · "),
    ...(design.swatch ? { studioDefaultSwatch: design.swatch } : {}),
    ...(design.shape ? { studioDefaultShape: design.shape } : {}),
  };
}

function summary(def: PropertyDefinition, defaultValue: unknown, design: DesignDefault): string {
  if (design.label) return design.label;
  const key = design.key ?? (defaultValue === INHERIT ? undefined : defaultValue);
  if (key === undefined) return "—";
  if (def.kind === "enum") return def.options.find((o) => o.value === key)?.label ?? String(key);
  if (def.kind === "boolean") return key === true ? "On" : "Off";
  if (def.kind === "step") return `${String(key)}${def.unit}`;
  return String(key);
}

/**
 * Presentation is chosen by data and declared as argType metadata, so every system's Controls render the same way.
 * Unedited fields show `design` — the effective value the design gives — never an "inherit" option; `resolved`
 * supplies token values for descriptions, swatches and shape glyphs (the profile's default theme when omitted).
 */
export function argTypeForProperty(def: PropertyDefinition, defaultValue: unknown, ctx: StudioContext, design: DesignDefault = {}, resolved: ResolveResult | undefined = defaultThemeResolution(ctx)): StudioArgType {
  const base = {
    name: def.id === "appearance" ? "Component style" : def.label,
    description: `${def.description} — changes ${def.affects}.`,
    table: { category: def.group === "layout" ? "Layout" : def.group, defaultValue: { summary: summary(def, defaultValue, design) } },
    studioProperty: def.id,
    ...(toIf(def.visibleWhen) ? { if: toIf(def.visibleWhen)! } : {}),
  };
  switch (def.kind) {
    case "choice": {
      const choices = ctx.choices.list(def.category as ChoiceCategory);
      const options = choices.map((c) => c.id);
      const presented = choices.map((c) => [c.id, choicePresentation(c, resolved)] as const);
      const pick = <K extends "description" | "title" | "swatch" | "shape" | "value">(key: K) =>
        Object.fromEntries(presented.flatMap(([id, p]) => (p[key] ? [[id, p[key]!]] : []))) as Record<string, NonNullable<(typeof presented)[number][1][K]>>;
      const shapes = pick("shape");
      const values = pick("value");
      const tokenNames = Object.fromEntries(presented.flatMap(([id, presentation]) => presentation.token ? [[id, presentation.token]] : []));
      const swatches = pick("swatch");
      const icons = iconMetadata(def);
      return {
        ...base,
        ...icons,
        ...(ICON_PROPERTIES[def.id]?.stepper ? spacingSteps(choices, resolved, design.value) : {}),
        options,
        control: { type: "select", labels: Object.fromEntries(choices.map((c) => [c.id, c.label])) },
        studioFloatingDropdown: true,
        studioSearchableDropdown: options.length > 6,
        studioOptionDescriptions: pick("description"),
        studioOptionTokenNames: tokenNames,
        studioOptionTitles: pick("title"),
        ...(Object.keys(swatches).length ? { studioSwatches: swatches } : {}),
        ...(Object.keys(shapes).length ? { studioOptionShapes: shapes } : {}),
        ...(Object.keys(customChoiceGroups(choices)).length ? { studioOptionGroups: customChoiceGroups(choices) } : {}),
        ...(Object.keys(values).length ? { studioOptionValues: values } : {}),
        ...defaultPresentation(design, options),
      };
    }
    case "enum": {
      const options = def.options.map((o) => o.value);
      const labels = Object.fromEntries(def.options.map((o) => [o.value, o.label]));
      const full = Object.fromEntries(def.options.filter((o) => o.title || expandedLabel(o.label) !== o.label).map((o) => [o.value, o.title ?? expandedLabel(o.label)]));
      const icons = iconMetadata(def);
      const iconic = Boolean(icons.studioOptionIcons) && Object.keys(icons.studioOptionIcons!).length === options.length;
      const segments = segmentsFit(def.options.map((o) => o.label), iconic);
      return {
        ...base,
        ...icons,
        options,
        control: { type: segments ? "inline-radio" : "select", labels },
        ...(segments ? {} : { studioFloatingDropdown: true, studioSearchableDropdown: options.length > 6 }),
        ...(Object.keys(full).length && !iconic ? { studioOptionDescriptions: full, studioOptionTitles: full } : {}),
        ...defaultPresentation(design, options),
      };
    }
    case "icon": {
      const options = [...(def.allowNone ? ["none"] : []), ...ICON_ALIASES.map((a) => a.alias)];
      return {
        ...iconChoiceArgType(base, def.allowNone),
        ...defaultPresentation(design, options),
      };
    }
    case "step":
      return {
        ...base,
        ...iconMetadata(def),
        control: { type: def.control === "number" ? "number" : "range", min: def.min, max: def.max, step: def.step },
        ...(def.unit ? { studioUnit: def.unit } : {}),
        ...(def.zeroLabel ? { studioZeroLabel: def.zeroLabel } : {}),
        ...(typeof design.key === "number" ? { studioDefaultValue: design.key } : {}),
      };
    case "boolean":
      return { ...base, ...iconMetadata(def), control: { type: "boolean" }, ...(typeof design.key === "boolean" ? { studioDefaultValue: design.key } : {}) };
    case "text":
      return { ...base, control: { type: "text" }, ...(def.media ? { studioMedia: def.media, studioFullRow: true } : {}) };
  }
}

/**
 * The axis a component lays its items out on, for axis-aware alignment icons: the arg of its own `axis` /
 * `orientation` property when it has one (default from the registry), otherwise a row when it distributes items
 * (`justify` exists only on row layouts) and a column when it does not.
 */
export function itemAxisFor(declared: readonly string[], properties: ReadonlyArray<{ property: string; default?: unknown }>): { arg?: string; default: "horizontal" | "vertical" } {
  const arg = ["axis", "orientation"].find((candidate) => declared.includes(candidate));
  const registered = arg ? properties.find((p) => p.property === arg)?.default : undefined;
  if (arg) return { arg, default: registered === "horizontal" ? "horizontal" : "vertical" };
  return { default: declared.includes("justify") ? "horizontal" : "vertical" };
}

/**
 * Native Storybook argTypes for the *instance* layer, generated from the central property schema.
 * Only the component's declared properties are exposed, so stories never show unrelated controls.
 */
export function argTypesFromSchema(componentId: string, ctx: StudioContext, options: { exclude?: string[] } = {}): Record<string, StudioArgType> {
  const component = ctx.components.require(componentId);
  const resolved = defaultThemeResolution(ctx);
  const out: Record<string, StudioArgType> = {};
  const axis = itemAxisFor(component.properties.map((p) => p.property), component.properties);
  for (const prop of component.properties) {
    if (options.exclude?.includes(prop.property)) continue;
    const generated = argTypeForProperty(ctx.properties.require(prop.property), prop.default, ctx, designDefault(componentId, prop.property, ctx, { resolved }), resolved);
    out[prop.property] = generated.studioIconAxis ? { ...generated, studioIconAxis: { ...generated.studioIconAxis, ...axis } } : generated;
  }
  for (const [lead, { partner, row, titles }] of Object.entries(PAIRED_PROPERTIES)) {
    if (!out[lead] || !out[partner]) continue;
    out[lead] = { ...out[lead]!, studioRowLabel: row, studioInlineControl: partner, studioControlTitle: titles[0] };
    out[partner] = { ...out[partner]!, studioControlTitle: titles[1] };
  }
  return out;
}

const PRIMITIVE_STATE_PROPERTIES = new Set([
  "disabled", "readOnly", "required", "optional", "checked", "selected", "indeterminate",
  "status", "loading", "open", "expanded", "pressed", "current", "presence", "initiallyOpen",
  "currentStep", "sortDirection", "dragging", "messageIcon", "selectedCount",
]);

const PRIMITIVE_CONTROL_LABELS: Record<string, string> = {
  iconStart: "Leading icon", iconEnd: "Trailing icon", shape: "Corner radius",
  badgeVariant: "Variant", skeletonShape: "Shape", readOnly: "Read only",
  tabsVariant: "Variant", kvLayout: "Layout", dlColumns: "Columns", initiallyOpen: "Open", collapse: "Collapse",
  maxVisibleActions: "Visible actions",
};

/** Reviewed primitives whose Tone is presented as Intent (Brand first), as on Button and Badge. */
const INTENT_COMPONENTS = new Set(["breadcrumb", "checkbox", "disclosure", "segmented-control", "stat", "calendar", "page-header", "confirm-dialog"]);
const INTENT_ORDER = ["accent", "neutral", "success", "warning", "danger"] as const;
/** Reviewed composite fields: label, helper text and validation copy wrapped around one control. */
const FIELD_COMPOSITES = new Set(["form-field", "search-input", "combobox", "autocomplete", "multi-select", "tag-input", "date-picker", "date-range-picker"]);
/** Reviewed Complex components: visible copy in Content, direct state switches, uniform radii and fixtures hidden. */
const COMPLEX_COMPONENTS = new Set([
  "create-edit-form", "settings-section", "wizard", "calendar", "date-picker", "date-range-picker",
  "activity-feed", "table", "filter-bar", "table-with-filters", "timeline",
  "command-palette", "confirm-dialog", "dialog", "drawer", "page-header", "side-navigation", "top-bar", "main-navigation", "footer",
]);
/** Components whose label is only an aria-label: it stays in Controls as Accessible name instead of Content. */
const ACCESSIBLE_NAME_COMPONENTS = new Set([
  "button-group", "bulk-action-bar", "toolbar",
  "calendar", "side-navigation", "top-bar", "main-navigation", "footer", "social-links", "command-palette", "filter-bar", "timeline", "activity-feed",
]);
/** Reviewed composites whose visible copy (text properties) is edited in the Content panel; switches stay in Controls. */
const TEXT_CONTENT_COMPONENTS = new Set([...FIELD_COMPOSITES, "segmented-control", "stat", "saved-view-selector", "link-group", "contact-details", "news-card", "feature-card", "product-card", "package-card", "user-card", ...COMPLEX_COMPONENTS]);
/** Reviewed components whose Shape is a uniform foundation radius with short labels (Sharp … Pill). */
const RADIUS_COMPONENTS = new Set(["alert", "code-block", "context-menu", "disclosure", "toolbar", "package-card", ...FIELD_COMPOSITES, "segmented-control", "stat", "saved-view-selector", ...COMPLEX_COMPONENTS]);
/** Reviewed primitives whose state switches are the only state controls (no duplicate "Preview state"). */
const DIRECT_STATE_COMPONENTS = new Set(["card", "checkbox", "context-menu", "disclosure", "error-state", ...FIELD_COMPOSITES, "segmented-control", "stat", "saved-view-selector", ...COMPLEX_COMPONENTS]);

const AVATAR_SHAPES = SEMANTIC_RADII.filter(({ name }) => name !== "pill").map(({ name, label }) => ({
  value: `shape.${name === "sharp" ? "none" : name}`, label,
}));
const BADGE_SHAPES = SEMANTIC_RADII.filter(({ name }) => name !== "circle").map(({ name, label }) => ({
  value: `shape.${name === "sharp" ? "none" : name}`, label,
}));

function cornerRadius(argType: StudioArgType, description: string, shapes: readonly { value: string; label: string }[] = BADGE_SHAPES): Partial<StudioArgType> {
  const pick = <T,>(record: Record<string, T> | undefined) =>
    Object.fromEntries(shapes.flatMap(({ value }) => record?.[value] !== undefined ? [[value, record[value]!]] : []));
  return {
    name: "Corner Radius",
    description,
    options: shapes.map(({ value }) => value),
    control: { type: "select", labels: Object.fromEntries(shapes.map(({ value, label }) => [value, label])) },
    studioOptionShapes: pick(argType.studioOptionShapes),
    studioOptionTokenNames: pick(argType.studioOptionTokenNames),
    studioOptionTitles: pick(argType.studioOptionTitles),
    studioFloatingDropdown: true,
    studioSearchableDropdown: shapes.length > 6,
    studioAuthoredPresentation: true,
    studioInheritOption: true,
  };
}

/** Max-width choices show their resolved width (the decision a designer makes), with the token on hover. */
function containerWidth(argType: StudioArgType, ctx: StudioContext): Partial<StudioArgType> {
  const resolved = defaultThemeResolution(ctx);
  const names: Record<string, string> = { sm: "Small", md: "Medium", lg: "Large", xl: "Extra large", full: "Full" };
  const options = (argType.options ?? []).map(String);
  const token = (option: string) => `component.container.max-width.${option}`;
  const width = (option: string) => {
    const px = option === "full" || !resolved ? undefined : cssPixels(resolvedCssValue(resolved, token(option)));
    return px === undefined ? undefined : `${px}px`;
  };
  return {
    control: { type: "select", labels: Object.fromEntries(options.map(option => [option, width(option) ?? names[option] ?? option])) },
    studioOptionTokenNames: Object.fromEntries(options.flatMap(option => width(option) ? [[option, token(option)]] : [])),
    studioOptionTitles: Object.fromEntries(options.map(option => [option, width(option) ? `${names[option]} · ${token(option)} · ${width(option)}` : "Full · no maximum; fills its parent"])),
    studioFloatingDropdown: true,
    studioSearchableDropdown: false,
    studioAuthoredPresentation: true,
  };
}

function intentControl(argType: StudioArgType): Partial<StudioArgType> {
  const options = INTENT_ORDER.map(intent => `tone.${intent}`).filter(option => argType.options?.includes(option));
  const label = (option: string) => option === "tone.accent" ? "Brand" : option[5]!.toUpperCase() + option.slice(6);
  return {
    name: "Intent",
    description: "Semantic color family for the component's fill, text and edge. Brand is the design default; reset restores it.",
    options,
    control: { type: "select", labels: Object.fromEntries(options.map(option => [option, label(option)])) },
    studioOptionTitles: Object.fromEntries(options.map(option => [option, (argType.studioOptionTitles?.[option] ?? "").replace(/^[^·]+/, `${label(option)} `)])),
    studioFloatingDropdown: true,
    studioSearchableDropdown: false,
    studioAuthoredPresentation: true,
  };
}

/** Components whose unset Intent is "System" (their own neutral roles); the swatch reads the given semantic role per Intent. */
const SYSTEM_INTENT: Record<string, { role: string; description: string; system?: string }> = {
  badge: { role: "bg", description: "Selects the semantic color family. System follows the surface, text and border roles; fill, text and edge stay paired for every variant." },
  media: { role: "surface-strong", description: "Colors the placeholder illustration shown without an image. As in Avatar, a light background with darker shapes: System uses the Neutral family; an Intent re-points both at its family. Images are never tinted." },
  card: { role: "surface-strong", system: "component.media.tone.bg", description: "Selects the semantic color family. The media placeholder follows it (a light background with darker shapes; System is Neutral); images are never tinted." },
  "news-card": { role: "surface-strong", system: "component.media.tone.bg", description: "Selects the semantic color family for the media placeholder (System uses Neutral); supplied images are never tinted." },
  "product-card": { role: "surface-strong", system: "component.media.tone.bg", description: "Selects the semantic color family for the media placeholder (System uses Neutral); supplied images are never tinted." },
  "package-card": { role: "surface-strong", system: "component.media.tone.bg", description: "Selects the semantic color family for the media placeholder (System uses Neutral); supplied images are never tinted." },
};

/** Without an image Media shows its illustration (the unset fill) or an approved gradient; shared by Media and Card. */
function mediaFillControl(argType: StudioArgType, color: (token: string) => string): Partial<StudioArgType> {
  return {
    description: "Shown when there is no image: the Intent-colored placeholder illustration, or an approved Foundations gradient.",
    options: ["placeholder", ...(argType.options ?? []).map(String)],
    control: { type: "select", labels: { ...argType.control?.labels, placeholder: "Illustration" } },
    studioSwatches: { ...argType.studioSwatches, placeholder: color("component.media.tone.bg") },
    studioOptionTokenNames: { ...argType.studioOptionTokenNames, placeholder: "component.media.tone" },
    studioDefaultValue: "placeholder", studioUnsetOption: "placeholder",
    studioDefaultLabel: undefined, studioDefaultTitle: undefined,
    studioFloatingDropdown: true, studioSearchableDropdown: false, studioAuthoredPresentation: true,
    table: { ...argType.table, defaultValue: { summary: "Illustration" } },
  };
}

/** Media: the box (Intent, aspect, shape, fill), its image content and one overlay whose type reveals only the fields it uses. */
function mediaControl(property: string, argType: StudioArgType, intent: Partial<StudioArgType>, color: (token: string) => string, ctx: StudioContext, slot?: string): Partial<StudioArgType> {
  // Inside a host (Card) the box fields follow its media slot; overlay fields follow Type, which is hidden with the slot.
  const box = slot ? { arg: slot, truthy: true } : undefined;
  const unpaired = { if: box, studioRowLabel: undefined, studioInlineControl: undefined, studioControlTitle: undefined };
  switch (property) {
    case "tone": return { ...intent, table: { ...argType.table, category: "Media", defaultValue: { summary: "System" } } };
    case "mediaFit": return {
      ...unpaired, name: "Image fit", description: "Cover crops a photograph to fill the box; Contain keeps a complete product image visible.",
      studioAuthoredPresentation: true,
      table: { ...argType.table, category: "Media" },
    };
    case "mediaAspect": return {
      ...unpaired, name: "Aspect ratio", description: "Approved width-to-height ratio of the media box; images are cropped to fill it.",
      table: { ...argType.table, category: "Media" },
    };
    case "shape": return {
      ...cornerRadius(argType, "Uniform foundation radius of the media box. Reset restores the inherited surface radius.", BADGE_SHAPES),
      table: { ...argType.table, category: "Media" },
    };
    case "mediaFill": return { ...unpaired, ...mediaFillControl(argType, color), name: "Fill", table: { ...argType.table, category: "Media", defaultValue: { summary: "Illustration" } } };
    case "mediaReverse": return { ...unpaired, name: "Reverse colors", table: { ...argType.table, category: "Media" } };
    case "mediaSrc": return { name: "Image", table: { ...argType.table, category: "Content" } };
    case "mediaAlt": return { name: "Alternative text", table: { ...argType.table, category: "Content" } };
    case "videoSrc": return {
      name: "Video", table: { ...argType.table, category: "Content" },
      // A host's media region plays its video as an ambient loop.
      ...(slot ? { description: "MP4 or WebM video in the media region: a muted ambient loop with a pause button that waits when motion is reduced. The image is its poster." } : {}),
    };
    case "videoPlayback": return { name: "Playback", if: { arg: "videoSrc", truthy: true }, table: { ...argType.table, category: "Content" } };
    case "captionsSrc": return { name: "Captions", if: { arg: "videoSrc", truthy: true }, table: { ...argType.table, category: "Content" } };
    case "overlayType": return {
      // A host's overlay only backs overlaid content (Card's Overlay placement, itself shown with the media slot).
      name: "Overlay type", if: slot ? { arg: "contentPlacement", eq: "overlay" } : undefined, table: { ...argType.table, category: "Overlay" },
      ...(slot ? { studioDefaultValue: "solid", table: { ...argType.table, category: "Overlay", defaultValue: { summary: "solid" } } } : {}),
    };
    case "overlay": return { ...unpaired, name: "Color", if: { arg: "overlayType", eq: "solid" }, table: { ...argType.table, category: "Overlay" } };
    case "gradientOverlay": return { ...unpaired, ...gradientOverlayControl(argType, color), if: { arg: "overlayType", eq: "gradient" } };
    case "gradientDirection": return {
      ...unpaired, name: "Direction", if: { arg: "overlayType", eq: "gradient" }, table: { ...argType.table, category: "Overlay" },
      description: "Edge the overlay gradient starts from; each arrow points inward and the center dot draws it radially from the center. Unset follows the selected gradient's own direction.",
      studioDirectionGrid: true, studioFloatingDropdown: false, studioAuthoredPresentation: true,
      studioDefaultValue: INTENT_FADE_DIRECTION,
      studioDefaultValueByArg: { arg: "gradientOverlay", unset: INTENT_FADE, values: gradientDirectionDefaults(ctx) },
    };
    case "gradientIntent": return {
      ...unpaired, name: "Gradient intent", if: { arg: "overlayType", eq: "gradient" }, table: { ...argType.table, category: "Overlay" },
      description: "Color family of the Foundations gradients: Gradient keeps the intent it was created in, Inherit follows this component's Intent (System is Neutral), or choose an intent. Shades and opacities stay the same.",
      studioSwatches: Object.fromEntries(GRADIENT_INTENT_OPTIONS.flatMap(option => intent.studioSwatches?.[`tone.${option}`] ? [[option, intent.studioSwatches[`tone.${option}`]!]] : [])),
      studioFloatingDropdown: true, studioSearchableDropdown: false, studioAuthoredPresentation: true,
    };
    case "overlayOpacity": {
      const control = argType.control;
      const design = typeof argType.studioDefaultValue === "number" ? argType.studioDefaultValue : undefined;
      return opacityScaleControl({
        ...unpaired, name: "Opacity", description: "Strength of the solid or gradient overlay, chosen from the Foundations > Color opacity scale.",
        if: { arg: "overlayType", neq: "none" }, table: { ...argType.table, category: "Overlay" },
        studioOpacitySteps: { min: control.min ?? 0, max: control.max ?? 100, step: control.step ?? 10 },
        ...(design !== undefined ? { studioDefaultValue: design, studioDefaultTitle: `Design value · semantic.opacity.overlay · ${design}%` } : {}),
        // Card content over the media uses the 60% step so its light text stays legible (styles.css).
        ...(slot && design !== undefined ? {
          studioDefaultValue: 60,
          studioDefaultTitle: "Design value · opacity.60 · 60% while content is overlaid",
        } : {}),
        studioAuthoredPresentation: true,
      } as Partial<StudioArgType>, [100, 80, 60, 40, 20, 10]);
    }
    default: return {};
  }
}

/** The default gradient overlay: the Intent's Main color fading to transparent, from the bottom. */
const INTENT_FADE = "intent-fade";
const INTENT_FADE_DIRECTION = "up";

/** Gradient overlay menu: the Intent fade, then saved Studio gradients. Built-in gradients are not offered. */
function gradientOverlayControl(argType: StudioArgType, color: (token: string) => string): Partial<StudioArgType> {
  const choices = (argType.options ?? []).map(String);
  const studio = choices.filter(option => option.startsWith("gradient.studio-"));
  const tint = color("component.media.overlay-tint");
  return {
    name: "Gradient",
    description: "Approved Foundations gradient over the media. Intent fade (the default) fades this component's Intent Main color to transparent; saved Studio gradients follow it.",
    options: [INTENT_FADE, ...studio],
    control: { type: "select", labels: { ...argType.control?.labels, [INTENT_FADE]: "Intent fade" } },
    studioSwatches: { ...argType.studioSwatches, [INTENT_FADE]: `linear-gradient(0deg, ${tint}, transparent)` },
    studioOptionTokenNames: { ...argType.studioOptionTokenNames, [INTENT_FADE]: "component.media.overlay-tint" },
    studioOptionTitles: { ...argType.studioOptionTitles, [INTENT_FADE]: "Intent fade · Intent Main color → transparent" },
    studioDefaultValue: INTENT_FADE, studioUnsetOption: INTENT_FADE,
    studioDefaultLabel: undefined, studioDefaultTitle: "Design value · Intent Main color → transparent",
    studioFloatingDropdown: true, studioAuthoredPresentation: true,
    table: { ...argType.table, category: "Overlay", defaultValue: { summary: "Intent fade" } },
  };
}

/** Direction each gradient overlay choice draws in by default: the Intent fade's, then each gradient's own. */
const gradientDirectionDefaults = (ctx: StudioContext) =>
  ({ [INTENT_FADE]: INTENT_FADE_DIRECTION, ...gradientDirections(ctx.choices.list("gradient").map(choice => choice.id), ctx) });

/**
 * Authored overlay fields keep their generated presentation, so the Controls panel re-applies the parts that follow
 * the live registry: gradients saved after the story loaded join the overlay menu and carry their own direction.
 */
export function liveAuthoredPresentation(property: string, declared: StudioArgType, live: StudioArgType, ctx: StudioContext): StudioArgType {
  if (property === "elevation" && declared.control?.labels?.["elevation.none"] === "None") {
    return { ...declared, ...live, ...navigationElevationPresentation(live), name: declared.name, description: declared.description, table: declared.table };
  }
  if (property === "gradientOverlay" && declared.studioUnsetOption === INTENT_FADE) {
    const fade = declared.studioSwatches?.[INTENT_FADE];
    const menu = gradientOverlayControl({ ...declared, options: live.options, control: { ...declared.control, labels: { ...declared.control?.labels, ...live.control?.labels } },
      studioSwatches: { ...declared.studioSwatches, ...live.studioSwatches }, studioOptionTokenNames: { ...declared.studioOptionTokenNames, ...live.studioOptionTokenNames },
      studioOptionTitles: { ...declared.studioOptionTitles, ...live.studioOptionTitles } }, () => "");
    return { ...declared, ...menu, studioSwatches: { ...menu.studioSwatches, ...(fade ? { [INTENT_FADE]: fade } : {}) }, table: declared.table };
  }
  if (property === "gradientDirection" && declared.studioDirectionGrid && declared.studioDefaultValueByArg) {
    return { ...declared, studioDefaultValueByArg: { ...declared.studioDefaultValueByArg, values: gradientDirectionDefaults(ctx) } };
  }
  return declared;
}

/** Each gradient choice's own direction (center for radial): Studio gradients store theirs; built-in Foundations gradients are 135° (down right). */
function gradientDirections(options: readonly unknown[], ctx: StudioContext): Record<string, string> {
  const gradients = ctx.registryExtensions?.source.tokens?.["gradient"];
  const studio = gradients && typeof gradients === "object" && !("$value" in gradients) ? gradients["studio"] as Record<string, { $extensions?: Record<string, { kind?: string; direction?: string }> }> | undefined : undefined;
  return Object.fromEntries(options.map(String).filter(option => option.startsWith("gradient.")).map(option => {
    const token = ctx.choices.get(option)?.tokens["gradient"];
    const id = token?.startsWith("gradient.studio.") ? token.slice("gradient.studio.".length) : undefined;
    const own = id ? studio?.[id]?.$extensions?.["studio.gradient"] : undefined;
    return [option, own?.kind === "radial" ? "center" : own?.direction || "down-right"];
  }));
}

/** Studio intents a gradient can follow, in the Intent menu's order and labels. */
const GRADIENT_INTENT_OPTIONS = ["accent", "neutral", "success", "warning", "danger"] as const;

/**
 * An opacity-step field as a dropdown of the Foundations > Color opacity scale: only steps within its range and on
 * its grid, a retained out-of-scale override kept as its own entry, and a design value missing from the scale shown
 * as a display-only label. The Controls panel re-applies it with the live scale.
 */
export function opacityScaleControl<T extends { options?: Array<string | number | boolean>; control?: unknown; studioOpacitySteps?: { min: number; max: number; step: number }; studioDefaultValue?: string | number | boolean; studioDefaultLabel?: string; studioDefaultTitle?: string; studioOptionTitles?: Record<string, string>; studioOptionTokenNames?: Record<string, string> }>(type: T, scale: readonly number[], current?: unknown): T {
  const range = type.studioOpacitySteps;
  if (!range) return type;
  const steps = scale.filter(n => n >= range.min && n <= range.max && (n - range.min) % range.step === 0);
  const retained = typeof current === "number" && !steps.includes(current) ? [current] : [];
  const options = [...steps, ...retained];
  const design = typeof type.studioDefaultValue === "number" ? type.studioDefaultValue : undefined;
  const labelled = (n: number) => `${n}%`;
  return {
    ...type,
    options,
    control: { type: "select", labels: Object.fromEntries(options.map(n => [n, labelled(n)])) },
    studioOptionTokenNames: Object.fromEntries(steps.map(n => [n, `opacity.${n}`])),
    studioOptionTitles: Object.fromEntries(options.map(n => [n, retained.includes(n) ? `${labelled(n)} · not in the opacity scale` : `${labelled(n)} · opacity.${n}`])),
    studioFloatingDropdown: true,
    studioSearchableDropdown: false,
    ...(design !== undefined && !options.includes(design) ? { studioDefaultValue: undefined, studioDefaultLabel: labelled(design) } : {}),
  };
}

/** Card's own fields: the title level drives its Typography style, overlay placement switches to on-media text and the gradient fill is off until chosen. */
function cardControl(property: string, argType: StudioArgType): Partial<StudioArgType> {
  switch (property) {
    case "titleLevel": return {
      description: "Heading element of the title; its size follows the Typography scale two steps below the page: H2 uses the H4 style, H3 the H5 style and H4 the H6 style. Choose the level that keeps the page outline intact.",
      studioOptionTitles: { h2: "H2 · H4 style", h3: "H3 · H5 style", h4: "H4 · H6 style" },
    };
    case "contentPlacement": return {
      description: "Flow places the content below or beside the media, which shows without an overlay. Overlay places it over the media with light on-media text (semantic.color.text.on-media) and reveals the Overlay controls; keep a Solid or Gradient overlay behind it, at 60% opacity by default.",
    };
    case "gradientFill": return {
      description: "Approved Foundations gradient painted over the card surface. None keeps the plain surface.",
      options: ["none", ...(argType.options ?? []).map(String).filter(option => option !== "none")],
      control: { type: "select", labels: { ...argType.control?.labels, none: "None" } },
      studioDefaultValue: "none", studioUnsetOption: "none",
      studioDefaultLabel: undefined, studioDefaultTitle: undefined,
      studioFloatingDropdown: true, studioAuthoredPresentation: true,
      table: { ...argType.table, defaultValue: { summary: "None" } },
    };
    default: return {};
  }
}

/** Card compositions offering optional display-only Tag chips. */
const CHIP_CARDS = new Set(["news-card", "feature-card", "user-card", "product-card"]);
/** Card compositions whose media region is an optional Media switch. */
const OPTIONAL_MEDIA_CARDS = new Set(["news-card", "feature-card", "product-card", "package-card"]);
/** Card properties that configure its Media; they use Media's categories and conditions. */
const CARD_MEDIA_PROPERTIES = new Set(["tone", "mediaAspect", "mediaFit", "mediaReverse", "mediaFill", "mediaSrc", "mediaAlt", "videoSrc", "overlayType", "overlay", "gradientOverlay", "gradientIntent", "gradientDirection", "overlayOpacity"]);
const NEWS_CARD_CATEGORIES: Record<string, string> = {
  surface: "Appearance", shape: "Appearance", elevation: "Appearance", border: "Appearance", padding: "Appearance",
  media: "Media", tone: "Media", mediaAspect: "Media", mediaFit: "Media", mediaReverse: "Media", mediaFill: "Media",
  titleLevel: "Accessibility",
  showAuthor: "Metadata", showPublishedAt: "Metadata", showReadingTime: "Metadata",
  showAvatar: "Metadata", avatarSrc: "Content",
  showChips: "Chips", chips: "Chips",
};
const FEATURE_CARD_CATEGORIES: Record<string, string> = {
  surface: "Appearance", shape: "Appearance", elevation: "Appearance", border: "Appearance", padding: "Appearance",
  interactive: "Actions", ctaVariant: "Actions", ctaLabel: "Actions", ctaIconStart: "Actions", ctaIconEnd: "Actions",
  titleLevel: "Accessibility",
  featureLayout: "Layout", featureAlign: "Layout",
  showFeatureIcon: "Icon", featureIcon: "Icon", featureIconSize: "Icon", featureIconTile: "Icon",
  featureActionFullWidth: "Actions",
  media: "Media", mediaAspect: "Media", mediaFit: "Media",
  showChips: "Chips", chips: "Chips",
};
const USER_CARD_CATEGORIES: Record<string, string> = {
  surface: "Appearance", shape: "Appearance", elevation: "Appearance", border: "Appearance", padding: "Appearance",
  userOrientation: "Layout", userAlign: "Layout",
  showAvatar: "Avatar", avatarSize: "Avatar", presence: "Avatar",
  showChips: "Chips", chips: "Chips",
  showUserStats: "Stats", showUserStatIcons: "Stats", userStats: "Stats",
  avatarSrc: "Content",
  showUserAction: "Actions", userActionLabel: "Actions", userActionVariant: "Actions", userActionFullWidth: "Actions",
  showUserSave: "Actions", userSaved: "Actions", userSaveLabel: "Actions",
  showUserShare: "Actions", userShareLabel: "Actions",
  interactive: "Actions", profileHref: "Content", ctaVariant: "Actions", ctaLabel: "Content", ctaIconStart: "Actions", ctaIconEnd: "Actions",
  titleLevel: "Accessibility",
};
const PRICE_CATEGORIES: Record<string, string> = {
  amount: "Content", currency: "Content", locale: "Content", originalAmount: "Content", unitAmount: "Content", unitLabel: "Content",
};
const PRODUCT_CARD_CATEGORIES: Record<string, string> = {
  surface: "Appearance", shape: "Appearance", elevation: "Appearance", border: "Appearance", padding: "Appearance",
  media: "Media", tone: "Media", mediaAspect: "Media", mediaFit: "Media",
  titleLevel: "Accessibility",
  amount: "Price", currency: "Price", locale: "Content", showOriginal: "Price", originalAmount: "Price",
  showUnit: "Price", unitAmount: "Price", unitLabel: "Price", productPriceLabel: "Price",
  showBadge: "Badge", badgeLabel: "Badge", badgeIntent: "Badge",
  showRating: "Rating", ratingIntent: "Rating", ratingValue: "Rating", reviewCount: "Rating", reviewLabel: "Content",
  showProductAttributes: "Features", productAttributes: "Features",
  showChips: "Chips", chips: "Chips",
  showProductFavorite: "Favorite", productFavorite: "Favorite", productFavoriteLabel: "Favorite",
  showAction: "Actions", productActionLabel: "Actions", actionVariant: "Actions", productActionFullWidth: "Actions", productAvailable: "Actions", actionLoading: "Actions",
};
const PACKAGE_CARD_CATEGORIES: Record<string, string> = {
  surface: "Appearance", shape: "Appearance", elevation: "Appearance", border: "Appearance", padding: "Appearance", packageDensity: "Appearance",
  media: "Media", tone: "Media", mediaAspect: "Media", mediaFit: "Media", mediaReverse: "Media", mediaFill: "Media",
  titleLevel: "Accessibility",
  title: "Plan", packageDescription: "Plan",
  packageMode: "Price", amount: "Price", currency: "Price", locale: "Price", billingPeriod: "Price", packagePeriodPlacement: "Price",
  packageFreeLabel: "Price", packageContactLabel: "Price", showPackageOriginal: "Price", packageOriginalAmount: "Price", packageClarification: "Price",
  showPackageHighlights: "Highlights", packageHighlights: "Highlights",
  showPackageFeatures: "Features", packageFeaturesHeading: "Features", packageFeatures: "Features",
  packageActionLabel: "Actions", packageActionVariant: "Actions", packageActionIntent: "Actions", packageActionPlacement: "Actions", packageActionHref: "Actions",
  featuredPlan: "States", featuredLabel: "States", packageBadgeVariant: "States", packageFeaturedGlow: "States", packageCurrent: "States", packageCurrentLabel: "States", packageActionLoading: "States",
  showBadge: "States",
};
const RATING_CATEGORIES: Record<string, string> = {
  ratingValue: "Rating", reviewCount: "Rating", reviewLabel: "Content", locale: "Content",
};

const PRIMITIVE_CONTROLS: Record<string, string> = {
  "button-group": "axis attached gap label",
  "bulk-action-bar": "selectedCount maxVisibleActions elevation shape label",
  "link-group": "uppercase showHeadingRule headingLevel title",
  "social-links": "size label socialLinkItems",
  "contact-details": "email phone location divided",
  "action-panel": "title description headingLevel shape elevation dismissible sticky",
  toolbar: "axis size shape label",
  input: "inputType labelStyle size shape leadingIcon iconStart label description descriptionPlacement message status messagePlacement messageIcon disabled readOnly fullWidth",
  checkbox: "size fullWidth tone label description message selected indeterminate status disabled",
  select: "size shape label description message status disabled fullWidth",
  tabs: "tabsVariant size tone shape fullWidth adaptive tabIcons label",
  "news-card": "surface shape elevation border padding media orientation titleLevel tone mediaAspect mediaFit mediaReverse mediaFill mediaSrc mediaAlt videoSrc title href category summary author avatarSrc publishedAt publishedAtDateTime readingTime showAuthor showAvatar showPublishedAt showReadingTime showChips chips",
  "feature-card": "surface shape elevation border padding featureLayout featureAlign interactive featureHref ctaVariant ctaLabel ctaIconStart ctaIconEnd featureActionFullWidth titleLevel featureDescription category title showFeatureIcon featureIcon featureIconSize featureIconTile media mediaAspect mediaFit mediaSrc mediaAlt showChips chips",
  "user-card": "surface shape elevation border padding userOrientation userAlign showAvatar avatarSrc avatarSize presence interactive profileHref ctaVariant ctaLabel ctaIconStart ctaIconEnd showUserAction userActionLabel userActionVariant userActionFullWidth showUserSave userSaved userSaveLabel showUserShare userShareLabel titleLevel name userRole organization showUserBio bio showChips chips showUserStats showUserStatIcons userStats",
  "product-card": "surface shape elevation border padding media tone mediaAspect mediaFit titleLevel name productHref brand productDescription mediaSrc mediaAlt videoSrc productPriceLabel amount currency locale showOriginal originalAmount showUnit unitAmount unitLabel showBadge badgeLabel badgeIntent showRating ratingIntent ratingValue reviewCount reviewLabel showProductAttributes productAttributes showChips chips showProductFavorite productFavorite productFavoriteLabel showAction productActionLabel actionVariant productActionFullWidth productAvailable actionLoading",
  "package-card": "surface shape elevation border padding packageDensity media tone mediaAspect mediaFit mediaReverse mediaFill mediaSrc mediaAlt videoSrc titleLevel title packageDescription packageMode amount currency locale billingPeriod packagePeriodPlacement showPackageOriginal packageOriginalAmount packageClarification packageFreeLabel packageContactLabel showPackageHighlights packageHighlights showPackageFeatures packageFeaturesHeading packageFeatures packageActionLabel packageActionVariant packageActionIntent packageActionPlacement packageActionHref featuredPlan showBadge featuredLabel packageBadgeVariant packageFeaturedGlow packageCurrent packageCurrentLabel packageActionLoading",
  price: "amount currency locale showOriginal originalAmount showUnit unitAmount unitLabel",
  rating: "ratingValue reviewCount reviewLabel locale",
  card: "surface shape elevation border padding gradientFill orientation contentPlacement interactive ctaVariant ctaLabel ctaIconStart ctaIconEnd titleLevel motion media tone mediaAspect mediaFit mediaReverse mediaFill mediaSrc mediaAlt videoSrc overlayType overlay gradientOverlay gradientIntent gradientDirection overlayOpacity selected expandable expanded dragging",
  stack: "gap align",
  inline: "gap align justify wrap",
  cluster: "gap justify align",
  grid: "columns minItemWidth gap",
  container: "containerWidth padding",
  divider: "axis label",
  spacer: "space axis",
  "visually-hidden": "focusable",
  textarea: "size shape rows autoResize maxLength showCount label placeholder description message status required disabled readOnly fullWidth",
  radio: "size fullWidth tone label description selected disabled",
  "radio-group": "size tone axis label description message status required disabled fullWidth",
  switch: "size fullWidth tone shape label description selected disabled",
  slider: "size tone value showValue label description disabled",
  "number-input": "labelPosition size shape label placeholder description descriptionPlacement message status required disabled readOnly fullWidth",
  "file-upload": "shape multiple label description message status disabled fullWidth",
  label: "size label required optional",
  "helper-text": "size iconStart description fullWidth",
  "validation-message": "size message status fullWidth",
  "icon-button": "appearance size tone shape iconStart label toggle selected disabled loading",
  link: "tone underline external iconStart label",
  badge: "tone badgeVariant badgeBorder size shape label count max",
  tag: "size tone shape iconStart removable label selected disabled",
  avatar: "avatarVariant tone avatarSize shape label src presence",
  media: "tone mediaReverse mediaAspect mediaFit shape mediaFill mediaSrc mediaAlt videoSrc videoPlayback captionsSrc overlayType overlay gradientOverlay gradientIntent gradientDirection overlayOpacity",
  spinner: "size tone label",
  "progress-bar": "size tone value showValue label indeterminate status",
  skeleton: "skeletonShape lines",
  list: "ordered divided gap",
  "list-item": "iconStart label description selected disabled",
  "key-value-row": "kvLayout copyable label",
  "description-list": "dlColumns kvLayout",
  "code-block": "shape fullWidth language lineNumbers wrap",
  "simple-table": "shape striped dense stickyHeader captionHidden label fullWidth",
  breadcrumb: "tone underline collapse fullWidth label",
  pagination: "size tone shape siblingCount showEdges label fullWidth",
  "navigation-item": "tone shape iconStart count collapsed label selected disabled",
  "progress-stepper": "tone axis label currentStep fullWidth",
  tooltip: "placement tooltipDensity label open",
  popover: "appearance size shape elevation placement label title open",
  menu: "size shape elevation label",
  "dropdown-menu": "appearance size tone shape elevation iconStart menuAlign label open disabled",
  "context-menu": "size shape elevation label open",
  accordion: "size indicatorIcon indicatorPosition shape headingLevel multiple initiallyOpen",
  disclosure: "tone shape fullWidth label initiallyOpen",
  toast: "shape elevation title description actionLabel toastStatus",
  "sort-control": "size shape label sortDirection disabled fullWidth",
  alert: "alertStatus alertVariant shape title description dismissible live",
  banner: "alertStatus alertVariant title description dismissible sticky",
  "empty-state": "size align iconStart media headingLevel title description",
  "error-state": "size align iconStart headingLevel title description details loading live",
  "success-confirmation": "size align iconStart headingLevel title description autoFocus",
  "empty-table-state": "emptyReason title description live",
  "form-field": "size shape status required optional label description message",
  "search-input": "size shape showSubmit labelHidden loading disabled label description placeholder",
  combobox: "size shape status required disabled label description message placeholder",
  autocomplete: "size shape status required disabled label description message placeholder",
  "multi-select": "size shape maxSelections showSelectAll status required disabled label description message placeholder",
  "tag-input": "size shape maxTags status required disabled label description message placeholder",
  "segmented-control": "tone size shape fullWidth iconOnly labelHidden disabled label",
  stat: "size shape tone trend invertTrend loading label statValue statUnit delta comparison",
  "avatar-group": "size shape maxAvatars label",
  "saved-view-selector": "size shape labelHidden disabled label",
  "create-edit-form": "formMode size headingLevel loading title description",
  "settings-section": "shape headingLevel divided showSaveBar title description",
  wizard: "shape headingLevel currentStep title description",
  calendar: "tone shape firstDayOfWeek disabled label",
  "date-picker": "size shape firstDayOfWeek status required disabled readOnly open label description message placeholder",
  "date-range-picker": "size shape firstDayOfWeek confirmSelection status required disabled open label description message",
  "activity-feed": "shape loading label",
  table: "tableDensity shape pageSize striped stickyHeader sortable selectable loading label",
  "filter-bar": "size shape collapseFilters label placeholder",
  "table-with-filters": "tableDensity pageSize showSavedViews collapseFilters striped stickyHeader sortable selectable loading label placeholder",
  timeline: "compact headingLevel label",
  "command-palette": "shape elevation hotkey open label triggerLabel placeholder",
  "confirm-dialog": "tone open title description confirmText confirmLabel triggerLabel",
  dialog: "size shape elevation motion dismissible label description",
  drawer: "side size elevation dismissible open title description triggerLabel",
  "page-header": "tone headingLevel title description statusLabel",
  footer: "footerAppearance logoSize navigationDensity uppercase showHeadingRule showContact divided email phone location showSocialLinks socialLinkItems showNewsletter showLegalLinks headingLevel label title tagline copyright",
  "side-navigation": "shape elevation collapsed title label",
  "top-bar": "elevation showSearch count sticky title label",
  "main-navigation": "barLayout logoSize navigationDensity linkAlign showSectionIndicator uppercase transparent searchStyle showUtilityLinks utilityLinksInBar showUtilityActions utilityActionItems utilityActionsInBar utilityBarDark sticky hideOnScroll elevation title secondaryActionLabel actionLabel label",
};

/** Field composites, Segmented control, Stat, Avatar group and Saved view selector: one vocabulary for fields and summaries. */
function fieldControl(componentId: string, property: string): Partial<StudioArgType> {
  if (FIELD_COMPOSITES.has(componentId) && property === "status") return {
    name: "Validation",
    description: "Validation state of the field. Error, Warning and Success show the Validation message with its icon and status word; Default hides it.",
  };
  if (FIELD_COMPOSITES.has(componentId) && property === "message") return {
    name: "Validation message",
    description: "Text shown below the field for Error, Warning or Success and linked to the control with aria-describedby. Required for Error.",
    studioAuthoredPresentation: true,
  };
  if (property === "description" && (FIELD_COMPOSITES.has(componentId))) return {
    name: "Helper text",
    description: "Guidance shown below the label and linked to the control with aria-describedby. Leave empty to hide it.",
    studioAuthoredPresentation: true,
  };
  if (property === "placeholder") return {
    description: "Example input shown while the field is empty. Never a replacement for the label or helper text.",
  };
  if (property === "labelHidden") return {
    name: "Hide label",
    description: "Keep the label as the accessible name but hide it on screen; only when a nearby heading or icon already names the control.",
  };
  if (componentId === "form-field" && property === "optional") return {
    description: "Mark the field \"(optional)\" instead of a required indicator. Use either Required or Optional consistently within one form.",
  };
  if (componentId === "segmented-control" && property === "iconOnly") return {
    description: "Show only each option's icon; its label stays the accessible name and tooltip. Use for familiar icons only.",
  };
  if (componentId === "segmented-control" && property === "label") return {
    name: "Group label",
    description: "Visible label naming the choice, also the radio group's accessible name.",
  };
  if (componentId === "stat" && property === "tone") return {
    name: "Sparkline intent",
    description: "Semantic color family for the sparkline line and area. The change arrow always uses the good/bad status colors.",
  };
  if (componentId === "stat" && property === "trend") return {
    description: "Direction of the change: an arrow plus a visually hidden \"increased by\" or \"decreased by\". Colors follow Lower is better.",
  };
  if (componentId === "stat" && property === "label") return { name: "Metric" };
  if (componentId === "avatar-group" && property === "label") return {
    name: "Accessible name",
    description: "Names the group for assistive technology, for example \"Project members\"; it is not displayed.",
    studioAuthoredPresentation: true,
  };
  if (componentId === "saved-view-selector" && property === "label") return {
    description: "Visible label before the selector, also its accessible name.",
  };
  return {};
}

/** Footer Background: None, Light, Dark and the intents in one swatch dropdown, each with its token. */
const FOOTER_BACKGROUND_TOKENS: Record<string, string> = {
  light: "component.footer.bg",
  dark: "component.footer.dark-bg",
  accent: "component.footer.accent-bg",
};
function footerBackground(ctx: StudioContext): Partial<StudioArgType> {
  const resolved = defaultThemeResolution(ctx);
  if (!resolved) throw new Error("Footer controls require a resolved default theme.");
  const swatches: Record<string, string> = { none: "#00000000" };
  for (const [option, token] of Object.entries(FOOTER_BACKGROUND_TOKENS)) {
    const color = resolvedCssValue(resolved, token);
    if (!color) throw new Error(`Footer controls require resolved color ${token}.`);
    swatches[option] = color;
  }
  return {
    studioFloatingDropdown: true,
    studioSearchableDropdown: false,
    studioSwatches: swatches,
    studioOptionTokenNames: FOOTER_BACKGROUND_TOKENS,
    studioOptionTitles: {
      none: "None · No fill · the page shows through",
      light: "Light · component.footer.bg",
      dark: "Dark · component.footer.dark-bg",
      accent: "Brand intent · component.footer.accent-bg",
    },
    studioAuthoredPresentation: true,
  };
}

/** Complex components: one vocabulary for headings, overlays, tables and the remaining behavior switches. */
function navigationElevationPresentation(type: StudioArgType): Partial<StudioArgType> {
  const noneDefault = type.studioDefaultValue === "elevation.none" || type.studioDefaultSelection === "elevation.none"
    || (type.studioDefaultLabel !== undefined && type.studioDefaultLabel === type.control?.labels?.["elevation.none"]);
  return {
    studioAuthoredPresentation: true,
    control: { ...type.control, labels: { ...type.control?.labels, "elevation.none": "None" } },
    studioOptionTitles: { ...type.studioOptionTitles, "elevation.none": "None · No header shadow · shadow.none" },
    studioDefaultValue: type.studioDefaultValue,
    studioDefaultSelection: noneDefault ? "elevation.none" : type.studioDefaultSelection,
    studioDefaultLabel: noneDefault ? "None" : type.studioDefaultLabel,
    studioDefaultTitle: type.studioDefaultTitle,
  };
}

function complexControl(componentId: string, property: string, argType: StudioArgType): Partial<StudioArgType> {
  // Shared by the Footer and its Link group composite, ahead of the generic complex rules.
  if ((componentId === "footer" || componentId === "link-group") && property === "uppercase") return { description: "Set the headings in capitals with wider letter spacing. The headings keep their original case for screen readers." };
  if ((componentId === "footer" || componentId === "link-group") && property === "headingLevel") return {
    description: "Heading element for the column titles; footer headings sit under the page heading, so H2 or lower.",
    studioInfo: "Sets the heading tag (H1–H4) that screen readers and the page outline use. The headings look the same at every level: their size and style come from the design, not the tag. Pick the level that follows the page's last heading.",
  };
  if (componentId === "link-group" && property === "title") return { description: "Heading that names the list of links. Leave empty only when nearby context names the list." };
  if (!COMPLEX_COMPONENTS.has(componentId)) return {};
  if (ACCESSIBLE_NAME_COMPONENTS.has(componentId) && property === "label") return {
    name: "Accessible name",
    description: componentId === "calendar" ? "Names the date grid for assistive technology; the month heading stays visible."
      : "Names the landmark or region for assistive technology; it is not displayed.",
    studioAuthoredPresentation: true,
  };
  if (property === "headingLevel") return {
    description: "Semantic heading element for the title; choose the level that keeps the page outline intact. The visual size is unchanged.",
  };
  if (property === "open") return {
    description: componentId === "date-picker" || componentId === "date-range-picker"
      ? "Show the calendar popup. In use it opens from the calendar button or Alt+Down; focus returns to the field when it closes."
      : "Show the overlay. In use it opens from its trigger, traps focus while open and returns focus to the trigger on close.",
  };
  if (property === "dismissible") return {
    name: "Dismissible",
    description: "Close button, Escape and the backdrop close the overlay. Turn off only when a decision is required; the actions must then close it.",
  };
  if (property === "elevation") return {
    description: componentId === "main-navigation"
      ? "Header shadow from the elevation scale. None removes the header shadow; submenus keep their separate subtle shadow. Reset restores the inherited elevation."
      : "Shadow from the elevation scale; reset restores the inherited elevation.",
    ...(componentId === "main-navigation" ? navigationElevationPresentation(argType) : {}),
  };
  if (property === "triggerLabel") return { description: "Text of the button that opens the overlay." };
  if (componentId === "confirm-dialog" && property === "tone") return {
    description: "Semantic color family of the confirm button. Danger is the design default for destructive confirmations; reset restores it.",
  };
  if (componentId === "confirm-dialog" && property === "confirmText") return {
    name: "Type to confirm",
    description: "Phrase the person must type before Confirm is enabled, for irreversible actions. Leave empty to confirm with one click.",
  };
  if (componentId === "confirm-dialog" && property === "confirmLabel") return { description: "Label of the confirm button; name the action (\"Delete project\"), not \"OK\"." };
  if (componentId === "page-header" && property === "tone") return { description: "Semantic color family of the status badge. Brand is the design default; reset restores it." };
  if (componentId === "page-header" && property === "statusLabel") return { description: "Text of the status badge beside the title. Leave empty to hide the badge." };
  if (componentId === "calendar" && property === "tone") return { description: "Semantic color family of the selected day and today marker. Brand is the design default; reset restores it." };
  if (property === "firstDayOfWeek") return { description: "Column the week starts on; follow the audience's locale." };
  if (property === "confirmSelection") return { description: "Show Apply and Cancel so a range is committed only when confirmed." };
  if (property === "tableDensity") return { description: "Row height: Compact for scanning many rows, Comfortable for reading." };
  if (property === "pageSize") return { description: "Rows shown per page with pagination below the table; All rows turns pagination off." };
  if (property === "selectable") return { description: "Checkbox per row and a select-all header checkbox; selection is announced." };
  if (property === "sortable") return { description: "Sortable column headers announce their direction with aria-sort." };
  if (property === "stickyHeader") return { description: "Keep the header row visible while the table body scrolls." };
  if (property === "collapseFilters") return { description: "Move filters behind a Filters button when the bar is narrow." };
  if (property === "showSavedViews") return { description: "Show the saved view selector before the filters." };
  if (componentId === "table" && property === "label" || componentId === "table-with-filters" && property === "label") return {
    name: "Caption", description: "Visible table caption; it also names the table and its filters.",
  };
  if (componentId === "dialog" && property === "label") return { name: "Title", description: "Dialog heading; it also names the dialog." };
  if (componentId === "dialog" && property === "motion") return { description: "Entrance motion from the Motion foundation; reduced motion removes it." };
  if (componentId === "drawer" && property === "side") return { description: "Edge the drawer slides from. Start and End follow the reading direction." };
  if (componentId === "create-edit-form" && property === "formMode") return { description: "Create starts empty with a Create button; Edit starts from current values with Save changes." };
  if (componentId === "create-edit-form" && property === "loading") return { name: "Saving", description: "Busy state of the submit button while the request runs; repeat submits are blocked." };
  if (componentId === "create-edit-form" && property === "title") return { description: "Form heading. Leave empty to use the mode's title (Create project / Edit project)." };
  if (componentId === "settings-section" && property === "divided") return { description: "Divider lines between rows." };
  if (componentId === "settings-section" && property === "showSaveBar") return { description: "Show the save bar as if a row had changed; in use it appears on the first edit." };
  if (componentId === "wizard" && property === "currentStep") return { description: "Step shown first. In use, Next validates before moving and focus goes to the step heading." };
  if (componentId === "timeline" && property === "compact") return { description: "Tighter spacing and smaller markers for side panels." };
  if (componentId === "activity-feed" && property === "loading") return { description: "Show skeleton rows while the feed loads; announced politely." };
  if (componentId === "command-palette" && property === "hotkey") return { name: "Shortcut", description: "Open with Ctrl+K or ⌘K from anywhere on the page except other text fields." };
  if (componentId === "command-palette" && property === "placeholder") return { description: "Hint in the search field; the palette label stays its accessible name." };
  if (componentId === "side-navigation" && property === "collapsed") return { name: "Collapsed", description: "Icon-only rail; each item keeps its name as a tooltip and accessible name." };
  if (componentId === "side-navigation" && property === "title") return { description: "Product name at the top of the navigation." };
  if (componentId === "top-bar" && property === "title") return { description: "Product name at the start of the bar." };
  if (componentId === "top-bar" && property === "count") return { name: "Notifications", description: "Unread count on the notifications button; 0 hides the badge.", studioZeroLabel: "None" };
  if (componentId === "top-bar" && property === "showSearch") return { name: "Search", description: "Show the search field in the bar." };
  if (componentId === "top-bar" && property === "sticky") return { description: "Keep the bar at the top while the page scrolls." };
  if (componentId === "main-navigation" && property === "title") return { name: "Brand name", description: "Accessible name of the logo link to the home page. The logo itself is the Foundations › Logo placeholder." };
  if (componentId === "main-navigation" && property === "actionLabel") return { name: "Call to action", description: "Primary button at the end of the bar; it never wraps. Leave empty to hide it." };
  if (componentId === "main-navigation" && property === "secondaryActionLabel") return { description: "Secondary button before the call to action, such as Sign in; it moves into the Menu panel on narrow widths. Leave empty to hide it." };
  if (componentId === "main-navigation" && property === "searchStyle") return { description: "Field: a search field in the bar. Icon: a Search button that opens the field below the bar (Escape closes it). On narrow widths the field moves into the Menu panel; the Icon stays in the bar." };
  if (componentId === "main-navigation" && property === "barLayout") return { description: "One row: logo, links and actions share the bar. Two rows: the links get their own row below, for longer menus. Narrow widths always use the Menu button." };
  if (componentId === "main-navigation" && property === "linkAlign") return { description: "Where the links sit in their row. Start keeps them next to the logo, where people scan first." };
  if (componentId === "main-navigation" && property === "showUtilityLinks") return { description: "Secondary links such as Help, Careers and Contact sales. On the main row they sit just before the actions, and links that do not fit move into a More dropdown. On narrow widths they move to the end of the Menu panel." };
  if (componentId === "main-navigation" && property === "utilityLinksInBar") return {
    description: "Move the links into a utility bar above the main row, aligned to the start. Links that do not fit the bar move into More.",
    if: { arg: "showUtilityLinks", truthy: true },
  };
  if (componentId === "main-navigation" && property === "uppercase") return { description: "Set the top-level links in capitals with wider letter spacing. Dropdown and mega menu links keep sentence case; accessible names keep their original case." };
  if (componentId === "main-navigation" && property === "showUtilityActions") return { description: "Named icon buttons such as Cart, Language and Account, placed before the secondary action and call to action. Below 30rem they move into the Menu panel. The application handles each click." };
  if (componentId === "main-navigation" && property === "utilityActionItems") return {
    description: "Each action's name is its accessible name and tooltip; the icon is a semantic alias that follows the icon library. Choose None for a text button.",
    if: { arg: "showUtilityActions", truthy: true },
    studioItemList: {
      itemLabel: "Action name",
      addLabel: "Add action",
      newLabel: "Action",
      maxItems: 6,
      icon: iconChoiceArgType({ name: "Icon", description: "Icon of the action.", table: { category: "Utility actions", defaultValue: { summary: "" } } }, true),
      newIcon: "object.star",
    },
  };
  if (componentId === "main-navigation" && property === "utilityActionsInBar") return {
    description: "Move the actions into a utility bar above the main row, aligned to the end.",
    if: { arg: "showUtilityActions", truthy: true },
  };
  if (componentId === "main-navigation" && property === "utilityBarDark") return { description: "Reverse the utility bar to the dark color mode. Applies when links or actions are added to the utility bar." };
  if (componentId === "main-navigation" && property === "sticky") return { description: "Keep the navigation at the top while the page scrolls.", studioInfo: "Keeps the navigation pinned to the top of its scroll container. On by default. Turn it off for a header that scrolls away with the page." };
  if (componentId === "main-navigation" && property === "hideOnScroll") return { studioInfo: "With Sticky on, the navigation hides when you scroll down beyond 400px and returns as soon as you scroll up. Open menus and keyboard focus keep it visible.", if: { arg: "sticky", truthy: true } };
  if (componentId === "footer" && property === "title") return { name: "Brand name", description: "Accessible name of the logo link to the home page. The logo itself is the Foundations › Logo placeholder." };
  if (componentId === "footer" && property === "label") return { description: "Names the link-group navigation landmark (\"Footer\"). The legal links have their own \"Legal\" navigation." };
  if (componentId === "footer" && property === "footerAppearance") return { studioInfo: "None leaves the footer unfilled so the page shows through. Dark and the intents (Brand) paint a fixed dark background or the intent's deep shade and render the footer's content in the dark color mode, in both light and dark appearance, so text, links, focus and the email field keep their contrast." };
  if (componentId === "footer" && property === "navigationDensity") return { description: "Compact, Default or Relaxed padding and gaps between columns, groups, links and contact rows, using foundation spacing." };
  if ((componentId === "footer" || componentId === "social-links") && property === "socialLinkItems") return {
    description: "Each link's platform sets its glyph and accessible name; enter the full profile URL. Rows without a URL are hidden.",
    ...(componentId === "footer" ? { if: { arg: "showSocialLinks", truthy: true } } : {}),
    studioItemList: {
      itemLabel: "URL",
      addLabel: "Add link",
      newLabel: "Link",
      maxItems: Object.keys(SOCIAL_PLATFORMS).length,
      choice: { key: "platform", type: socialPlatformArgType(), unique: true, newText: SOCIAL_HOME_URLS },
      textKey: "href",
      textType: "url",
    },
  };
  if (componentId === "footer" && property === "showSocialLinks") return { name: "Show links", description: "Icon links to social profiles, each named by its platform." };
  if (componentId === "footer" && property === "showContact") return { name: "Show contact", description: "Email, phone and location under the brand; empty values are omitted." };
  if ((componentId === "footer" || componentId === "contact-details") && property === "divided") return {
    description: "A subtle rule under each contact row, spaced by the density.",
    ...(componentId === "footer" ? { if: { arg: "showContact", truthy: true } } : {}),
  };
  if (componentId === "footer" && (property === "email" || property === "phone" || property === "location")) return { if: { arg: "showContact", truthy: true } };
  if (componentId === "social-links" && property === "label") return { description: "Names the list for screen readers (\"Social media\"); each link is named by its platform." };
  if (componentId === "main-navigation" && property === "transparent") return { studioInfo: "Studio adds a dark background so the white logo and navigation are visible. This background is for preview only; the component stays transparent. In your site, place it over a sufficiently dark background or darkened media." };
  return {};
}

/** Footer: contact and social links get their own categories, like Main navigation's utility actions. */
const FOOTER_CATEGORIES: Record<string, string> = {
  showContact: "Contact", divided: "Contact", email: "Contact", phone: "Contact", location: "Contact",
  showSocialLinks: "Social links", socialLinkItems: "Social links",
  showNewsletter: "Sections", showLegalLinks: "Sections",
};
/** Main navigation: the utility links, the utility actions (icon buttons) and the utility bar each get their own category. */
const MAIN_NAVIGATION_CATEGORIES: Record<string, string> = {
  showUtilityLinks: "Utility links", utilityLinksInBar: "Utility links",
  showUtilityActions: "Utility actions", utilityActionItems: "Utility actions", utilityActionsInBar: "Utility actions",
  utilityBarDark: "Utility bar",
};
/** Reviewed composites whose schema groups stay task categories: Layout and Content keep their own panels. */
const TASK_CATEGORY_COMPONENTS = new Set([
  "button-group", "bulk-action-bar", "action-panel", "toolbar",
  "alert", "banner", "empty-state", "error-state", "success-confirmation", "empty-table-state", "product-card",
  "news-card", "feature-card", "user-card",
]);
const FEEDBACK_STATE_COMPONENTS = new Set(["empty-state", "error-state", "success-confirmation"]);
/** Visible message copy belongs in the Content panel, not repeated as Controls fields. */
const CONTENT_COMPONENTS = new Set(["alert", "banner", "empty-table-state", ...FEEDBACK_STATE_COMPONENTS]);

/** Feedback composites: one designer vocabulary for status, style, closing, announcing and alignment. */
function feedbackControl(componentId: string, property: string, argType: StudioArgType): Partial<StudioArgType> {
  const message = componentId === "alert" || componentId === "banner";
  if (message && property === "alertStatus") return {
    name: "Status",
    description: "Severity of the message. Each status pairs its icon, a visually hidden status word and its semantic color family, so meaning never depends on color alone.",
  };
  if (message && property === "alertVariant") return {
    name: "Style",
    description: "Subtle uses the status's tinted fill, Outline its edge on the page surface and Solid its strong fill with the paired foreground.",
  };
  if (message && property === "dismissible") return {
    name: "Close button",
    description: componentId === "banner"
      ? "Show a Close button. Closing hides the banner and moves focus to the next control; the application decides whether to remember it."
      : "Show a Close button. Closing hides the alert and moves focus to the next control; nothing is remembered unless the application handles it.",
    studioAuthoredPresentation: true,
  };
  if (property === "live") return {
    name: "Announce",
    description: componentId === "empty-table-state"
      ? "Announce the message politely when it replaces the rows, for example after filtering."
      : "Announce the message when it appears after a user action: errors interrupt (role=alert), other statuses wait politely (role=status). Leave off for content present on page load.",
    studioAuthoredPresentation: true,
  };
  if (componentId === "banner" && property === "sticky") return {
    name: "Sticky",
    description: "Pin the banner to the top of its scroll container while the page scrolls.",
  };
  if (componentId === "empty-table-state" && property === "emptyReason") return {
    name: "Reason",
    description: "Why the table has no rows: nothing yet, filters exclude every row, loading failed, or rows are loading. Each reason supplies its own icon, copy and recovery action.",
  };
  if (FEEDBACK_STATE_COMPONENTS.has(componentId) && property === "align") {
    // End alignment has no message-state use; Stretch keeps the full-width actions used in narrow panels and on phones.
    const options = (argType.options ?? []).filter(option => option !== "end");
    return {
      name: "Alignment",
      description: "Center in main content, Start in narrow side panels, Stretch for full-width actions on phones.",
      options,
      control: { type: "inline-radio", labels: { start: "Start", center: "Center", stretch: "Stretch" } },
      studioAuthoredPresentation: true,
    };
  }
  if (FEEDBACK_STATE_COMPONENTS.has(componentId) && property === "iconStart") return {
    name: "Icon",
    description: "Semantic icon alias shown above the title; None hides it. The library and weight follow Foundations > Icons.",
  };
  if (componentId === "empty-state" && property === "media") return {
    name: "Icon frame",
    description: "Place the icon in a larger tinted circle for main content; leave off in compact panels.",
    studioAuthoredPresentation: true,
  };
  if (FEEDBACK_STATE_COMPONENTS.has(componentId) && property === "headingLevel") return {
    description: "Semantic heading element for the title; choose one level below the section heading so the outline stays intact. The visual size follows Size.",
  };
  if (componentId === "error-state" && property === "details") return {
    name: "Technical details",
    description: "Error code, request id or log excerpt, collapsed behind a Technical details disclosure. Leave empty to hide it.",
  };
  if (componentId === "error-state" && property === "loading") return {
    name: "Retrying",
    description: "Busy state of Try again while the request repeats; the button keeps its name and blocks repeat activation.",
  };
  if (componentId === "success-confirmation" && property === "autoFocus") return {
    name: "Focus heading",
    description: "Move keyboard focus to the heading when the confirmation replaces a submitted form, so screen readers announce it.",
  };
  return {};
}

/** Whether a component has a curated Playground (`primitiveControlArgTypes`); others use the schema as generated. */
export function hasCuratedControls(componentId: string): boolean {
  return Object.hasOwn(PRIMITIVE_CONTROLS, componentId);
}

export function primitiveControlArgTypes(componentId: string, ctx: StudioContext, exclude: string[] = []): Record<string, StudioArgType> {
  const component = ctx.components.require(componentId);
  const generated = argTypesFromSchema(componentId, ctx, { exclude });
  const properties = PRIMITIVE_CONTROLS[componentId];
  if (!properties) throw new Error(`No curated Studio primitive controls for ${componentId}.`);
  const systemIntent = SYSTEM_INTENT[componentId];
  const cardComponent = ["card", "news-card", "product-card", "package-card"].includes(componentId);
  const badgeResolved = systemIntent || cardComponent ? defaultThemeResolution(ctx) : undefined;
  if ((systemIntent || cardComponent) && !badgeResolved) throw new Error(`${component.name} controls require a resolved default theme.`);
  const badgeSizeTokens = { sm: "size.icon.md", md: "size.icon.lg", lg: "size.control.28" } as const;
  const badgeSizeLabels = { sm: "Small", md: "Medium", lg: "Large" } as const;
  const badgeSizeTitle = (size: keyof typeof badgeSizeTokens) => {
    if (!badgeResolved) throw new Error("Badge controls require a resolved default theme.");
    const token = badgeSizeTokens[size];
    const value = resolvedCssValue(badgeResolved, token);
    if (!value) throw new Error(`Badge controls require resolved size ${token}.`);
    return `${badgeSizeLabels[size]} · ${token} · ${value}`;
  };
  const badgeIntents = ["accent", "neutral", "success", "warning", "danger"] as const;
  const badgeColor = (token: string) => {
    const swatch = resolvedCssValue(badgeResolved!, token);
    if (!swatch) throw new Error(`Badge controls require resolved color ${token}.`);
    return swatch;
  };
  const badgeIntent = systemIntent ? (() => {
    // System is the component's own semantic roles (unset tone); an explicit Intent re-points them at its family.
    const options = ["system", ...badgeIntents.map(intent => `tone.${intent}`)];
    const toneToken = (option: string) => option === "system" ? systemIntent.system ?? `component.${componentId}.tone.bg` : `semantic.color.${option.slice(5)}.${systemIntent.role}`;
    const labels: Record<string, string> = Object.fromEntries(options.map(option => [option, option === "system" ? "System"
      : option === "tone.accent" ? "Brand" : option[5]!.toUpperCase() + option.slice(6)]));
    const swatches = Object.fromEntries(options.map(option => [option, badgeColor(toneToken(option))]));
    return {
      name: "Intent",
      description: systemIntent.description,
      options,
      control: { type: "select" as const, labels },
      studioFloatingDropdown: true,
      studioSearchableDropdown: false,
      studioSwatches: swatches,
      studioOptionTokens: Object.fromEntries(options.map(option => [option, toneToken(option)])),
      studioOptionTokenNames: Object.fromEntries(options.map(option => [option, toneToken(option)])),
      studioDefaultValue: "system",
      studioUnsetOption: "system",
      studioAuthoredPresentation: true,
    } satisfies Partial<StudioArgType>;
  })() : undefined;
  const badgeBorder = componentId === "badge" ? (() => {
    const strengths = ["none", "subtle", "default", "strong"] as const;
    const borderStrengths = ["subtle", "default", "strong"] as const;
    const role = { subtle: "border-subtle", default: "border", strong: "border-strong" } as const;
    const tokensFor = (family: string) => Object.fromEntries(borderStrengths.map(strength => [strength, `${family}.${role[strength]}`]));
    const system = tokensFor("component.badge.tone");
    return {
      name: "Border",
      description: "Edge emphasis from the selected Intent's border ladder. Unedited, it follows the variant: Subtle → None, Outline → Default, Solid → Strong. Every visible strength keeps a 3:1 edge on supported surfaces.",
      options: [...strengths],
      control: { type: "select" as const, labels: { none: "None", subtle: "Subtle", default: "Default", strong: "Strong" } },
      studioFloatingDropdown: true,
      studioSearchableDropdown: false,
      studioSwatches: { none: "#00000000", ...Object.fromEntries(strengths.filter(strength => strength !== "none").map(strength => [strength, badgeColor(system[strength]!)])) },
      studioOptionTokens: system,
      studioOptionTokenNames: system,
      studioOptionTokensByArg: { arg: "tone", unset: "system", tokens: { system, ...Object.fromEntries(badgeIntents.map(intent => {
        return [`tone.${intent}`, tokensFor(`semantic.color.${intent}`)];
      })) } },
      studioDefaultValue: "none",
      studioDefaultValueByArg: { arg: "badgeVariant", unset: "subtle", values: { subtle: "none", outline: "default", solid: "strong" } },
      studioAuthoredPresentation: true,
    } satisfies Partial<StudioArgType>;
  })() : undefined;

  const controls: Record<string, StudioArgType> = Object.fromEntries(properties.split(" ").flatMap((property, order) => {
    const argType = generated[property];
    if (!argType) return [];
    const schemaCategory = String(argType.table?.category ?? "").toLowerCase();
    const category = componentId === "main-navigation" && MAIN_NAVIGATION_CATEGORIES[property] ? MAIN_NAVIGATION_CATEGORIES[property]!
      : componentId === "footer" && FOOTER_CATEGORIES[property] ? FOOTER_CATEGORIES[property]!
      : componentId === "action-panel" && ["title", "description"].includes(property)
      ? "Content"
      : componentId === "news-card" && NEWS_CARD_CATEGORIES[property] ? NEWS_CARD_CATEGORIES[property]!
      : componentId === "feature-card" && FEATURE_CARD_CATEGORIES[property] ? FEATURE_CARD_CATEGORIES[property]!
      : componentId === "user-card" && USER_CARD_CATEGORIES[property] ? USER_CARD_CATEGORIES[property]!
      : componentId === "price" && PRICE_CATEGORIES[property] ? PRICE_CATEGORIES[property]!
      : componentId === "product-card" && PRODUCT_CARD_CATEGORIES[property] ? PRODUCT_CARD_CATEGORIES[property]!
      : componentId === "package-card" && PACKAGE_CARD_CATEGORIES[property] ? PACKAGE_CARD_CATEGORIES[property]!
      : componentId === "rating" && RATING_CATEGORIES[property] ? RATING_CATEGORIES[property]!
      : CONTENT_COMPONENTS.has(componentId) && schemaCategory === "content" ? "Content"
      : TEXT_CONTENT_COMPONENTS.has(componentId) && schemaCategory === "content" && ctx.properties.require(property).kind === "text"
        && !(property === "label" && ACCESSIBLE_NAME_COMPONENTS.has(componentId)) ? "Content"
      : PRIMITIVE_STATE_PROPERTIES.has(property) || property === "toastStatus"
      ? "States"
      : TASK_CATEGORY_COMPONENTS.has(componentId) && schemaCategory === "layout" ? "Layout"
      : component.name;
    return [[property, {
      ...argType,
      name: property === "selected" && ["checkbox", "radio", "switch"].includes(componentId)
        ? "Checked"
        : property === "selected" && componentId === "icon-button" ? "Pressed"
          : property === "label" && ACCESSIBLE_NAME_COMPONENTS.has(componentId) ? "Accessible name"
        : PRIMITIVE_CONTROL_LABELS[property] ?? ctx.properties.require(property).label,
      studioOrder: order,
      ...(componentId === "icon-button" && property === "selected" ? { if: { arg: "toggle", truthy: true } } : {}),
      ...(componentId === "news-card" && property === "showAvatar" ? { if: { arg: "showAuthor", truthy: true } } : {}),
      ...(componentId === "user-card" && (property === "presence" || property === "avatarSize") ? { if: { arg: "showAvatar", truthy: true } } : {}),
      table: { ...argType.table, category, ...(componentId === "main-navigation" && property === "elevation" ? {
        defaultValue: { summary: navigationElevationPresentation(argType).studioDefaultLabel ?? argType.table?.defaultValue?.summary ?? "—" },
      } : {}) },
      ...(INTENT_COMPONENTS.has(componentId) && property === "tone" ? intentControl(argType) : {}),
      ...(componentId === "feature-card" && property === "featureIconSize" ? {
        studioOptionTitles: { sm: "Small · 16px", md: "Medium · 20px", lg: "Large · 24px", xl: "Extra large · 32px", "2xl": "2× extra large · 40px" },
        studioOptionTokens: { sm: "size.icon.sm", md: "size.icon.md", lg: "size.icon.lg", xl: "size.icon.xl", "2xl": "size.icon.2xl" },
        studioOptionTokenNames: { sm: "size.icon.sm", md: "size.icon.md", lg: "size.icon.lg", xl: "size.icon.xl", "2xl": "size.icon.2xl" },
      } : {}),
      ...(componentId === "product-card" && property === "productAttributes" ? {
        name: "Product attributes",
        description: "Short, factual product details. Add or remove individual rows; no raw JSON editor.",
        studioItemList: { itemLabel: "Attribute", addLabel: "Add attribute", newLabel: "Attribute", maxItems: 8 },
        studioAuthoredPresentation: true,
      } : {}),
      ...(CHIP_CARDS.has(componentId) && property === "chips" ? {
        name: "Chips",
        description: "Short keywords shown as display-only Tag chips. Add or remove individual rows; no raw JSON editor.",
        studioItemList: { itemLabel: "Chip", addLabel: "Add chip", newLabel: "Chip", maxItems: 6 },
        studioAuthoredPresentation: true,
      } : {}),
      ...(componentId === "user-card" && property === "userStats" ? {
        name: "Stats",
        description: "Up to four short profile figures. Each row is a value (4.8, 48, 320) and its label, plus an icon while Show icons is on; no raw JSON editor.",
        studioItemList: {
          itemLabel: "Stat", addLabel: "Add stat", newLabel: "Stat", maxItems: 4, value: { key: "value", label: "Value", newValue: "0" },
          icon: iconChoiceArgType({ name: "Icon", description: "Icon beside the stat's label.", table: { category: "Stats", defaultValue: { summary: "" } } }, true),
          newIcon: "none",
          iconWhen: "showUserStatIcons",
        },
        studioAuthoredPresentation: true,
      } : {}),
      ...(componentId === "package-card" && property === "packageFeatures" ? {
        name: "Included features",
        description: "Concise plan benefits. Add or remove individual rows; no raw JSON editor.",
        studioItemList: { itemLabel: "Feature", addLabel: "Add feature", newLabel: "Feature", maxItems: 12 },
        studioAuthoredPresentation: true,
      } : {}),
      ...(componentId === "package-card" && property === "packageHighlights" ? {
        name: "Highlights",
        description: "Key plan limits such as boards, storage or runs. Each row has a semantic icon that follows the icon library; choose None for text only.",
        studioItemList: {
          itemLabel: "Highlight",
          addLabel: "Add highlight",
          newLabel: "Highlight",
          maxItems: 6,
          icon: iconChoiceArgType({ name: "Icon", description: "Icon of the highlight.", table: { category: "Highlights", defaultValue: { summary: "" } } }, true),
          newIcon: "action.check",
        },
        studioAuthoredPresentation: true,
      } : {}),
      ...(componentId === "package-card" && property === "packageActionIntent" ? {
        description: "Brand or Neutral color family of the plan selection button. Neutral suits the other plans beside a featured one.",
      } : {}),
      ...(componentId === "package-card" && property === "featuredPlan" ? {
        name: "Featured",
        description: "Highlight the recommended plan with an accent border and optional accent glow. Badge visibility is independent.",
      } : {}),
      ...(componentId === "package-card" && property === "showBadge" ? {
        description: "Show the package badge independently of Featured. Normal cards use the Subtle System treatment.",
      } : {}),
      ...(componentId === "package-card" && ["amount", "currency", "locale", "billingPeriod", "showPackageOriginal", "packageClarification"].includes(property)
        ? { if: { arg: "packageMode", eq: "paid" } } : {}),
      ...(componentId === "package-card" && property === "packageFreeLabel" ? { if: { arg: "packageMode", eq: "free" } } : {}),
      ...(componentId === "package-card" && property === "packageContactLabel" ? { if: { arg: "packageMode", eq: "contact-sales" } } : {}),
      ...(RADIUS_COMPONENTS.has(componentId) && property === "shape" ? cornerRadius(argType, "Uniform foundation radius from Foundations > Shapes. Reset restores the inherited radius.") : {}),
      ...(cardComponent && property === "shape" ? { name: "Shape", description: "Foundation shape: a uniform radius or a clipped silhouette (cut corner, notched). Reset restores the inherited surface shape." } : {}),
      ...(componentId === "bulk-action-bar" && property === "shape" ? {
        ...cornerRadius(argType, "Foundation geometry for the toolbar surface; reset restores the matching inherited shape."),
        name: "Shape",
      } : {}),
      ...(componentId === "action-panel" && property === "shape" ? {
        ...cornerRadius(argType, "Foundation surface geometry, including supported clipped shapes. Reset restores the inherited shape.",
          (argType.options ?? []).filter(option => option !== "shape.circle").map(option => {
            const value = String(option);
            return { value, label: BADGE_SHAPES.find(shape => shape.value === value)?.label ?? argType.control?.labels?.[value] ?? value };
          })),
        name: "Shape",
      } : {}),
      ...(componentId === "action-panel" && property === "title" ? {
        description: "Visible heading naming the selected object and the panel's region.",
        studioAuthoredPresentation: true,
      } : {}),
      ...(componentId === "action-panel" && property === "description" ? {
        description: "Optional summary of the selected object, displayed below the title.",
        studioAuthoredPresentation: true,
      } : {}),
      ...(componentId === "action-panel" && property === "dismissible" ? {
        name: "Close button",
        description: "Show the Close button. Closing hides the panel and moves focus, or calls the application's close handler; this is not a modal dialog.",
        studioAuthoredPresentation: true,
      } : {}),
      ...feedbackControl(componentId, property, argType),
      ...fieldControl(componentId, property),
      ...complexControl(componentId, property, argType),
      ...(componentId === "footer" && property === "footerAppearance" ? footerBackground(ctx) : {}),
      // An item list shows its source rows until edited; reset removes the override and shows them again.
      ...(() => {
        const source = component.properties.find((entry) => entry.property === property)?.default;
        const cardList = componentId === "product-card" && property === "productAttributes"
          || componentId === "package-card" && (property === "packageFeatures" || property === "packageHighlights")
          || componentId === "user-card" && property === "userStats"
          || CHIP_CARDS.has(componentId) && property === "chips";
        return (complexControl(componentId, property, argType).studioItemList || cardList) && typeof source === "string" ? { studioDefaultValue: source } : {};
      })(),
      ...(componentId === "container" && property === "containerWidth" ? containerWidth(argType, ctx) : {}),
      ...(componentId === "button-group" && property === "label" ? {
        description: "Accessible name of the related-button group; this label is not displayed as visible text.",
        studioAuthoredPresentation: true,
      } : {}),
      ...(componentId === "bulk-action-bar" && property === "label" ? {
        description: "Accessible name of the selection toolbar; it is not displayed as visible text.",
        studioAuthoredPresentation: true,
      } : {}),
      ...(componentId === "toolbar" && property === "label" ? {
        description: "Accessible name of the tool group; it is not displayed as visible text.",
        studioAuthoredPresentation: true,
      } : {}),
      ...(componentId === "button-group" && property === "gap" ? { if: { arg: "attached", truthy: false } } : {}),
      // Components hug their content by default; filling the container is an explicit choice, worded as on Button.
      ...(property === "fullWidth" ? {
        name: "Width Behavior",
        description: "Hug Content keeps the component as wide as its content (never wider than its container); Fill Container stretches it to the container width.",
        options: [false, true],
        control: { type: "inline-radio", labels: { false: "Hug Content", true: "Fill Container" } },
        studioOptionIcons: undefined,
        studioSegments: true,
        studioFloatingDropdown: false,
        studioDefaultValue: false,
        studioAuthoredPresentation: true,
      } : {}),
      // Product's purchase action fills the footer beside the price by default; Hug keeps it to its label.
      ...((componentId === "product-card" && property === "productActionFullWidth" || componentId === "user-card" && property === "userActionFullWidth" || componentId === "feature-card" && property === "featureActionFullWidth") ? {
        name: "Action width",
        options: [false, true],
        control: { type: "inline-radio", labels: { false: "Hug Content", true: "Fill Container" } },
        studioOptionIcons: undefined,
        studioSegments: true,
        studioFloatingDropdown: false,
        studioDefaultValue: componentId !== "feature-card",
        studioAuthoredPresentation: true,
      } : {}),
      // Rating details only matter when the optional rating is shown.
      ...(componentId === "product-card" && ["ratingValue", "reviewCount", "reviewLabel"].includes(property)
        ? { if: { arg: "showRating", truthy: true } } : {}),
      // Input's icon is optional, as on Button: a switch with its selector inline; "none" is the switch, not a choice.
      ...(componentId === "input" && property === "leadingIcon" ? { name: "Leading icon", studioInlineControl: "iconStart" } : {}),
      ...(componentId === "input" && property === "iconStart" ? {
        name: "Leading Icon Selector",
        options: argType.options?.filter(option => option !== "none"),
        if: { arg: "leadingIcon", truthy: true },
        studioAuthoredPresentation: true,
      } : {}),
      ...(componentId === "description-list" && property === "dlColumns" ? {
        name: "Columns",
        description: "Maximum columns; groups never get narrower than 14rem, so they collapse to fewer columns on small screens.",
        options: [1, 2, 3],
        control: { type: "inline-radio", labels: { 1: "1", 2: "2", 3: "3" } },
        studioSegments: true,
        studioFloatingDropdown: false,
        studioDefaultValue: 1,
        studioAuthoredPresentation: true,
      } : {}),
      ...((componentId === "avatar" || componentId === "user-card") && property === "avatarSize" ? {
        description: "Foundation avatar boxes: S size.control.32, M size.control.40, L size.control.48, XL size.control.64 and 2XL size.control.80 for profile headers. Non-interactive avatars do not impose a touch-target minimum.",
        studioOptionTitles: { sm: "Small · 32px", md: "Medium · 40px", lg: "Large · 48px", xl: "Extra large · 64px", "2xl": "2× extra large · 80px" },
        studioOptionTokenNames: { sm: "size.control.32", md: "size.control.40", lg: "size.control.48", xl: "size.control.64", "2xl": "size.control.80" },
        studioOptionValues: { sm: "32px", md: "40px", lg: "48px", xl: "64px", "2xl": "80px" },
      } : {}),
      ...(componentId === "avatar" ? {
        ...(property === "tone" ? { name: "Intent" } : {}),
        ...(property === "label" ? { name: "Name", description: "Accessible name and source of up to two initials; keep the person named for every variant." } : {}),
        ...(property === "avatarSize" ? { name: "Size" } : {}),
        ...(property === "shape" ? {
          name: "Shape", description: "Uniform radius from Foundations > Shapes. Circle is the avatar's full-round endpoint; reset restores the inherited shape.",
          options: AVATAR_SHAPES.map(({ value }) => value),
          control: { type: "select", labels: { ...argType.control.labels, ...Object.fromEntries(AVATAR_SHAPES.map(({ value, label }) => [value, label])) } },
          studioAuthoredPresentation: true, studioInheritOption: true,
        } : {}),
      } : {}),
      ...(componentId === "avatar-group" && property === "shape" ? {
        name: "Shape",
        description: "Uniform radius for every avatar and the +N button, from Foundations > Shapes. Circle is the default; reset restores the inherited shape.",
        options: AVATAR_SHAPES.map(({ value }) => value),
        control: { type: "select" as const, labels: { ...argType.control?.labels, ...Object.fromEntries(AVATAR_SHAPES.map(({ value, label }) => [value, label])) } },
        studioFloatingDropdown: true,
        studioSearchableDropdown: false,
        studioAuthoredPresentation: true,
        studioInheritOption: true,
      } : {}),
      ...(componentId === "media" ? mediaControl(property, argType, badgeIntent!, badgeColor, ctx) : {}),
      ...(componentId === "card" && property === "media" ? { name: "Media slot", table: { ...argType.table, category: "Media" } } : {}),
      ...(OPTIONAL_MEDIA_CARDS.has(componentId) && property === "media" ? {
        name: "Media", table: { ...argType.table, category: "Media" },
        ...(componentId === "product-card" ? { description: "Show the product image. Keep it on: shoppers rely on the picture to recognize and compare products." } : {}),
        ...(componentId === "feature-card" ? { description: "Show an illustration or screenshot above the content. Off by default because the icon usually carries the visual." } : {}),
        ...(componentId === "package-card" ? { description: "Show the library Media component above the plan content. Optional and off by default." } : {}),
      } : {}),
      ...(cardComponent ? cardControl(property, argType) : {}),
      ...((cardComponent || componentId === "feature-card") && CARD_MEDIA_PROPERTIES.has(property) ? mediaControl(property, argType, badgeIntent!, badgeColor, ctx, "media") : {}),
      // The image fields belong to the optional media region and hide with it.
      ...(OPTIONAL_MEDIA_CARDS.has(componentId) && (property === "mediaSrc" || property === "mediaAlt") ? { if: { arg: "media", truthy: true } } : {}),
      ...(componentId === "package-card" && (property === "tone" || property === "videoSrc") ? { if: { arg: "media", truthy: true } } : {}),
      ...(componentId === "badge" ? {
        ...(property === "tone" ? badgeIntent : {}),
        ...(property === "badgeBorder" ? badgeBorder : {}),
        ...(property === "size" ? {
          name: "Size",
          description: "Foundation heights: Small 20px, Medium 24px, Large 28px. Inline padding follows the density-aware Inset/Squish foundations.",
          options: ["lg", "md", "sm"],
          control: { type: "select" as const, labels: { lg: "Large", md: "Medium", sm: "Small" } },
          studioFloatingDropdown: true,
          studioSearchableDropdown: false,
          studioOptionTokenNames: { lg: "size.control.28", md: "size.icon.lg", sm: "size.icon.md" },
          studioOptionTitles: { lg: badgeSizeTitle("lg"), md: badgeSizeTitle("md"), sm: badgeSizeTitle("sm") },
          studioDefaultValue: "md",
          studioAuthoredPresentation: true,
        } : {}),
        ...(property === "shape" ? {
          name: "Corner Radius",
          description: "Uniform foundation radius. Reset restores the inherited Pill radius.",
          options: BADGE_SHAPES.map(({ value }) => value),
          control: { type: "select" as const, labels: Object.fromEntries(BADGE_SHAPES.map(({ value, label }) => [value, label])) },
          studioOptionShapes: Object.fromEntries(BADGE_SHAPES.flatMap(({ value }) => argType.studioOptionShapes?.[value] ? [[value, argType.studioOptionShapes[value]!]] : [])),
          studioOptionTokenNames: Object.fromEntries(BADGE_SHAPES.flatMap(({ value }) => argType.studioOptionTokenNames?.[value] ? [[value, argType.studioOptionTokenNames[value]!]] : [])),
          studioOptionTitles: Object.fromEntries(BADGE_SHAPES.flatMap(({ value }) => argType.studioOptionTitles?.[value] ? [[value, argType.studioOptionTitles[value]!]] : [])),
          studioFloatingDropdown: true,
          studioSearchableDropdown: BADGE_SHAPES.length > 6,
          studioAuthoredPresentation: true,
          studioInheritOption: true,
        } : {}),
        ...(property === "count" ? { studioZeroLabel: "Label" } : {}),
        ...(property === "max" ? { studioUnit: "" } : {}),
      } : {}),
    } satisfies StudioArgType]];
  }));

  const presets: Record<string, Record<string, unknown>> = { none: {} };
  const labels: Record<string, string> = { none: "No state" };
  const availableFlags = Object.fromEntries(["disabled", "loading", "readOnly"]
    .filter(property => controls[property]).map(property => [property, false]));
  for (const [property, control] of Object.entries(controls)) {
    const definition = ctx.properties.require(property);
    if (definition.kind === "boolean" && ["disabled", "readOnly", "selected", "indeterminate", "loading", "open", "initiallyOpen"].includes(property)) {
      presets[property] = {
        ...availableFlags,
        [property]: true,
        ...(property === "selected" && controls.indeterminate ? { indeterminate: false } : {}),
        ...(property === "indeterminate" && controls.selected ? { selected: false } : {}),
        ...(property === "selected" && componentId === "icon-button" ? { toggle: true } : {}),
      };
      labels[property] = property === "initiallyOpen" ? "Open" : control.name ?? definition.label;
    } else if (definition.kind === "enum" && ["status", "toastStatus", "sortDirection"].includes(property)) {
      for (const option of control.options ?? []) {
        const key = `${property}:${option}`;
        presets[key] = { ...availableFlags, [property]: option };
        labels[key] = control.control && typeof control.control === "object"
          ? control.control.labels?.[String(option)] ?? String(option)
          : String(option);
      }
    }
  }
  const fieldComponent = FIELD_STATE_COMPONENTS.find(id => id === componentId);
  if (fieldComponent) {
    // Button-style States: a preview radio before each fill replaces the generic Preview state selector.
    const resolved = defaultThemeResolution(ctx);
    if (!resolved) throw new Error(`${component.name} controls require a resolved default theme.`);
    const shades = stateShadeArgTypes(fieldStateColorBindings(fieldComponent), resolved,
      state => `Surface role for the ${FIELD_STATE_LABELS[state as FieldPreviewState].toLowerCase()} field fill, scoped to the selected Status; reset reveals its compiled default.`,
      FIELD_STATE_LABELS);
    const borderRow = (binding: SemanticColorBinding, name: string, description: string, extra: Partial<StudioArgType> = {}): StudioArgType => ({
      name, description, control: { type: "select" }, studioFloatingDropdown: true, studioSearchableDropdown: false,
      studioSemanticColor: binding, ...semanticColorPresentation(binding, resolved, {}),
      table: { category: "Borders", defaultValue: { summary: "Compiled state border" } }, ...extra,
    });
    const glow = fieldFocusGlowBinding(fieldComponent);
    const borders: Record<string, StudioArgType> = Object.fromEntries(Object.entries(fieldStateBorderBindings(fieldComponent)).flatMap(([state, binding]): Array<[string, StudioArgType]> => binding ? [
      [`${state}Border`, borderRow(binding, `${FIELD_STATE_LABELS[state as FieldPreviewState]} border`,
        `Border role for the ${FIELD_STATE_LABELS[state as FieldPreviewState].toLowerCase()} field, scoped to the selected Status; reset reveals its compiled default.`)] as [string, StudioArgType],
      ...(state === "focus" && glow ? [["focusGlow" as string, borderRow(glow, "Focus glow",
        "Color of the soft halo around the focused field, scoped to the selected Status; None removes it. Reset reveals its compiled default.", {
          // Advisory: the focus must stay visible, so warn (never block) when neither the border nor the glow shows it.
          studioWarnWhen: { args: { focusGlow: ["none"], focusBorder: ["none", "semantic.color.border.field", "semantic.color.border.default"] },
            message: "Focus is hard to see: with no glow, give the focus border a strong color so keyboard users can find the field." },
        })] as [string, StudioArgType]] : []),
    ] : []));
    const first = properties.split(" ").length;
    for (const [index, [key, type]] of Object.entries({ ...shades, ...borders }).entries()) controls[key] = { ...type, studioOrder: first + index };
    return controls;
  }
  const options = Object.keys(presets);
  if (options.length > 1 && !DIRECT_STATE_COMPONENTS.has(componentId)) {
    controls.studioState = {
      name: "Preview state",
      description: "Preview a supported component state; No state preserves authored properties and native interaction.",
      control: { type: options.length <= 4 ? "inline-radio" : "select", labels },
      options,
      studioDefaultValue: "none",
      studioOrder: properties.split(" ").length,
      studioStateArgs: presets,
      table: { category: "States", defaultValue: { summary: "No state" } },
    };
  }
  registerStatePreviewMetadata(componentId, controls.studioState);
  return controls;
}

export function buttonControlArgTypes(ctx: StudioContext): Record<string, StudioArgType> {
  const source = argTypesFromSchema("button", ctx);
  const resolved = defaultThemeResolution(ctx);
  if (!resolved) throw new Error("Button controls require a resolved default theme.");
  const field = (key: string, overrides: Partial<StudioArgType>): StudioArgType => {
    const type = source[key]!;
    return { ...type, studioAuthoredPresentation: true, table: { ...type.table, category: "Button" }, ...overrides };
  };
  const icon = (key: string, enabled: string, name: string) => field(key, {
    name, options: LUCIDE_ICON_OPTIONS.map(option => option.value),
    control: { type: "select", labels: Object.fromEntries(LUCIDE_ICON_OPTIONS.map(option => [option.value, option.label])) },
    studioDefaultValue: key === "iconEnd" ? "lucide:arrow-right" : "lucide:plus", studioIconPack: "lucide", studioSearchableDropdown: true,
    studioOptionDescriptions: Object.fromEntries(LUCIDE_ICON_OPTIONS.map(option => [option.value, option.value])),
    studioOptionTokenNames: Object.fromEntries(LUCIDE_ICON_OPTIONS.map(option => [option.value, option.value])),
    studioOptionTitles: Object.fromEntries(LUCIDE_ICON_OPTIONS.map(option => [option.value, `${option.label} · ${option.value}`])),
    if: { arg: enabled, truthy: true },
  });
  const toggle = (name: string): StudioArgType => ({
    name, description: `Enable ${name.toLowerCase()}.`, control: { type: "boolean" }, studioDefaultValue: false,
    table: { category: "Button", defaultValue: { summary: "false" } },
  });
  const fields: Record<string, StudioArgType> = {
    intent: field("intent", { options: ["default", "neutral", "destructive"], control: { type: "select", labels: { default: "Brand", neutral: "Neutral", destructive: "Danger" } }, studioFloatingDropdown: true, studioDefaultValue: "default" }),
    variant: field("variant", { options: ["primary", "secondary", "tertiary"], control: { type: "inline-radio", labels: { primary: "Solid", secondary: "Outline", tertiary: "Ghost" } }, studioOptionDescriptions: { primary: "Solid", secondary: "Outline", tertiary: "Ghost" }, studioFloatingDropdown: false, studioSegments: true, studioDefaultValue: "primary" }),
    size: field("size", { description: "Foundation boxes: Large uses size.control.48 (48px default, mobile touch target), Medium size.control.40, Small size.control.32. Padding follows the Global UI Density foundation.", options: ["lg", "md", "sm"], control: { type: "select", labels: { lg: "Large", md: "Medium", sm: "Small" } }, studioFloatingDropdown: true, studioDefaultValue: "md" }),
    fullWidth: field("fullWidth", { name: "Width Behavior", options: [false, true], control: { type: "inline-radio", labels: { false: "Hug Content", true: "Fill Container" } }, studioOptionIcons: undefined, studioSegments: true, studioDefaultValue: false }),
    label: field("label", { name: "Label" }),
    leadingIcon: { ...toggle("Leading Icon"), studioInlineControl: "iconStart" },
    iconStart: icon("iconStart", "leadingIcon", "Leading Icon Selector"),
    trailingIcon: { ...toggle("Trailing Icon"), studioInlineControl: "iconEnd" },
    iconEnd: icon("iconEnd", "trailingIcon", "Trailing Icon Selector"),
    iconOnly: field("iconOnly", { name: "Icon Only", if: undefined, studioDefaultValue: false }),
    shape: field("shape", {
      name: "Corner Radius", options: ["shape.sharp", "shape.sm", "shape.md", "shape.lg", "shape.pill"],
      description: "Uniform corner radius. Inherit follows the foundation default; icon-only defaults to Circle (50%).",
      control: { type: "select", labels: { "shape.sharp": "Sharp", "shape.sm": "Sm", "shape.md": "Md", "shape.lg": "Lg", "shape.pill": "Pill" } },
      studioInheritOption: true, studioDefaultValue: "inherit", studioDefaultLabel: undefined, studioDefaultTitle: undefined,
      studioOptionTriggerLabels: undefined, studioSearchableDropdown: false,
    }),
    ...stateShadeArgTypes(BUTTON_STATE_COLOR_BINDINGS, resolved, state => `Surface role for the ${state} fill, scoped to the selected Intent; the label stays readable and reset reveals its compiled default.`),
  };
  return Object.fromEntries(Object.entries(fields).map(([key, type], studioOrder) => [key, { ...type, studioOrder }]));
}

/** The States category: a hidden `statePreview` arg selected by the radio beside each palette-shade field. */
function stateShadeArgTypes(bindings: Partial<Record<string, PaletteShadeBinding | SemanticColorBinding>>, resolved: ResolveResult, describe: (state: string) => string, labels: Record<string, string> = {}): Record<string, StudioArgType> {
  const states = Object.keys(bindings);
  const title = (state: string) => labels[state] ?? state[0]!.toUpperCase() + state.slice(1);
  return {
    statePreview: {
      name: "Preview", description: "Selected by the radio beside each state color. Default allows natural pointer and keyboard interaction. Saved with this Playground.",
      options: states, control: { type: "inline-radio", labels: Object.fromEntries(states.map(state => [state, title(state)])) },
      studioDefaultValue: "default",
      table: { category: "States", defaultValue: { summary: "default" } },
    },
    ...Object.fromEntries(Object.entries(bindings).flatMap(([state, binding]) => binding === undefined ? [] : [[`${state}Shade`, {
      name: title(state), description: describe(state),
      control: { type: "select" }, studioFloatingDropdown: true, studioSearchableDropdown: false,
      ...(typeof binding === "object" && "scope" in binding
        ? { studioSemanticColor: binding, ...semanticColorPresentation(binding, resolved, {}) }
        : { studioShadeToken: binding, ...paletteShadePresentation(binding, resolved, {}) }),
      studioPreviewState: { arg: "statePreview", value: state, ...(state === "default" ? { aliases: ["none"] } : {}) },
      table: { category: "States", defaultValue: { summary: "Compiled state fill" } },
    } satisfies StudioArgType]])),
  };
}

export type AccordionPreviewState = "default" | "hover" | "pressed" | "focus" | "open" | "disabled";
export const ACCORDION_STATE_COLOR_BINDINGS: Record<AccordionPreviewState, SemanticColorBinding> = {
  default: { scope: "surface", token: "component.accordion.header-bg", defaultToken: "none", allowNoFill: true, intentArg: "colorIntent" },
  hover: { scope: "surface", token: "component.accordion.bg-hover", defaultToken: "semantic.color.surface.page", allowNoFill: true, intentArg: "colorIntent", intentRole: "subtle" },
  pressed: { scope: "surface", token: "component.accordion.bg-active", defaultToken: "semantic.color.surface.sunken", allowNoFill: true, intentArg: "colorIntent", intentRole: "bg" },
  focus: { scope: "surface", token: "component.accordion.bg-focus", defaultToken: "semantic.color.surface.page", allowNoFill: true, intentArg: "colorIntent", intentRole: "subtle" },
  open: { scope: "surface", token: "component.accordion.bg-open", defaultToken: "semantic.color.surface.sunken", allowNoFill: true, intentArg: "colorIntent", intentRole: "subtle" },
  disabled: { scope: "surface", token: "semantic.color.disabled.bg", defaultToken: "semantic.color.disabled.bg", allowNoFill: true, intentArg: "colorIntent" },
};
export const ACCORDION_TEXT_COLOR_BINDINGS = {
  heading: { scope: "text", token: "component.accordion.header-fg", defaultToken: "semantic.color.text.primary", intentArg: "colorIntent", intentRole: "text" },
  paragraph: { scope: "text", token: "component.accordion.content-fg", defaultToken: "semantic.color.text.primary", intentArg: "colorIntent" },
} satisfies Record<string, SemanticColorBinding>;
export const ACCORDION_RULE_COLOR_BINDINGS = {
  border: { scope: "border", token: "component.accordion.border-color", defaultToken: "semantic.color.border.default", allowNoFill: true, intentArg: "colorIntent", intentRole: "border" },
  divider: { scope: "border", token: "component.accordion.divider-color", defaultToken: "semantic.color.border.default", allowNoFill: true, intentArg: "colorIntent", intentRole: "border" },
} satisfies Record<string, SemanticColorBinding>;

const ACCORDION_STATE_DESCRIPTIONS: Record<AccordionPreviewState, string> = {
  default: "Palette shade for the resting header fill; text adjusts for readability, and reset reveals its compiled default.",
  hover: "Palette shade for the hovered header fill; text adjusts for readability, and reset reveals its compiled default.",
  pressed: "Palette shade for the pressed header fill; text adjusts for readability, and reset reveals its compiled default.",
  focus: "Palette shade for the focused header fill; text adjusts for readability while the focus ring follows its foundation, and reset reveals its compiled default.",
  open: "Palette shade for the expanded header fill; text adjusts for readability, and reset reveals its compiled default.",
  disabled: "Palette shade for the disabled header fill; text adjusts for readability, and reset reveals its compiled default.",
};

export function accordionControlArgTypes(ctx: StudioContext): Record<string, StudioArgType> {
  const source = argTypesFromSchema("accordion", ctx);
  const resolved = defaultThemeResolution(ctx);
  if (!resolved) throw new Error("Accordion controls require a resolved default theme.");
  const field = (key: string, overrides: Partial<StudioArgType>): StudioArgType => {
    const type = source[key];
    if (!type) throw new Error(`Accordion has no ${key} property.`);
    return { ...type, studioAuthoredPresentation: true, table: { ...type.table, category: "Accordion" }, ...overrides };
  };
  const fields: Record<string, StudioArgType> = {
    colorIntent: {
      name: "Intent", description: "Selects the color family offered in every color menu. System uses the component's semantic defaults; explicit field choices take precedence.",
      options: [...COLOR_INTENTS], control: { type: "select", labels: { system: "System", accent: "Brand", neutral: "Neutral", success: "Success", warning: "Warning", danger: "Danger" } },
      studioFloatingDropdown: true, studioDefaultValue: "system",
      studioOptionTokens: Object.fromEntries(COLOR_INTENTS.map(intent => [intent, intent === "system" ? "semantic.color.text.primary" : `semantic.color.${intent}.bg`])),
      table: { category: "Accordion", defaultValue: { summary: "System" } },
    },
    size: field("size", {
      description: "Foundation boxes: minimum header height from size.control.32/40/48, vertical padding from inset-sm/md/lg and horizontal padding from squish-sm/md/lg (Global UI Density), type from font.size.sm/md/lg and the indicator from size.icon.sm/md/lg.",
      options: ["lg", "md", "sm"], control: { type: "select", labels: { lg: "Large", md: "Medium", sm: "Small" } },
      studioFloatingDropdown: true, studioDefaultValue: "md",
    }),
    indicatorIcon: field("indicatorIcon", {
      name: "Indicator Icon", description: "Decorative Lucide icon that turns half a revolution when its panel expands; its size follows Size.",
      options: LUCIDE_ICON_OPTIONS.map(option => option.value),
      control: { type: "select", labels: Object.fromEntries(LUCIDE_ICON_OPTIONS.map(option => [option.value, option.label])) },
      studioDefaultValue: "lucide:chevron-down", studioDefaultLabel: undefined, studioIconPack: "lucide", studioSearchableDropdown: true, studioFloatingDropdown: true,
      studioOptionDescriptions: Object.fromEntries(LUCIDE_ICON_OPTIONS.map(option => [option.value, option.value])),
      studioOptionTokenNames: Object.fromEntries(LUCIDE_ICON_OPTIONS.map(option => [option.value, option.value])),
      studioOptionTitles: Object.fromEntries(LUCIDE_ICON_OPTIONS.map(option => [option.value, `${option.label} · ${option.value}`])),
    }),
    indicatorPosition: field("indicatorPosition", {
      name: "Indicator Position", options: ["start", "end"], control: { type: "inline-radio", labels: { start: "Start", end: "End" } },
      studioFloatingDropdown: false, studioSegments: true, studioDefaultValue: "end",
    }),
    shape: field("shape", {
      name: "Corner Radius", options: ["shape.none", "shape.sm", "shape.md", "shape.lg", "shape.pill"],
      description: "Uniform corner radius of the container. Inherit follows the foundation surface radius.",
      control: { type: "select", labels: { "shape.none": "Sharp", "shape.sm": "Sm", "shape.md": "Md", "shape.lg": "Lg", "shape.pill": "Pill" } },
      studioInheritOption: true, studioDefaultValue: "inherit", studioDefaultLabel: undefined, studioDefaultTitle: undefined,
      studioOptionTriggerLabels: undefined, studioSearchableDropdown: false,
    }),
    bordered: field("bordered", { name: "Border", studioDefaultValue: false, studioInlineControl: "borderShade" }),
    borderShade: {
      name: "Border Color", description: "Border tokens for the outer frame.",
      control: { type: "select" }, studioSemanticColor: ACCORDION_RULE_COLOR_BINDINGS.border,
      ...semanticColorPresentation(ACCORDION_RULE_COLOR_BINDINGS.border, resolved, {}),
      if: { arg: "bordered", truthy: true }, table: { category: "Accordion", defaultValue: { summary: "Foundation border" } },
    },
    divided: field("divided", { name: "Dividers", studioDefaultValue: true, studioInlineControl: "dividerShade" }),
    dividerShade: {
      name: "Divider Color", description: "Border tokens for the separators between items.",
      control: { type: "select" }, studioSemanticColor: ACCORDION_RULE_COLOR_BINDINGS.divider,
      ...semanticColorPresentation(ACCORDION_RULE_COLOR_BINDINGS.divider, resolved, {}),
      if: { arg: "divided", truthy: true }, table: { category: "Accordion", defaultValue: { summary: "Foundation border" } },
    },
    multiple: field("multiple", { name: "Allow Multiple", description: "Allow several Accordion panels to remain expanded.", studioDefaultValue: false }),
    initiallyOpen: field("initiallyOpen", { name: "Initially Open", studioDefaultValue: false }),
    ...Object.fromEntries((["heading", "paragraph"] as const).flatMap(part => {
      const styles = TYPOGRAPHY_STYLE_PRESETS.filter(style => part === "heading" ? /^h[1-6]$/.test(style.variant) : ["p", "body", "small", "tiny", "caption"].includes(style.variant));
      const name = part === "heading" ? "Heading" : "Paragraph";
      const binding = ACCORDION_TEXT_COLOR_BINDINGS[part];
      const prefix = `component.accordion.${part === "heading" ? "" : "content-"}`;
      const typography: TypographyStyleBinding = {
        role: part === "heading" ? "heading" : "body", fontSize: `${prefix}font-size`,
        family: `${prefix}font-family`, weight: `${prefix}font-weight`, lineHeight: `${prefix}line-height`,
        size: { arg: "size", default: "md" },
      };
      return [
        [`${part}Style`, {
          name: `${name} Style`, description: `Visual ${part} presets from Foundations > Typography; semantic heading levels remain independent.`,
          options: styles.map(style => style.variant), control: { type: "select", labels: Object.fromEntries(styles.map(style => [style.variant, style.label])) },
          studioFloatingDropdown: true, studioTypography: typography,
          ...typographyStylePresentation(typography, styles.map(style => style.variant), resolved, readStudioGlobals({}), ctx, {}),
          table: { category: "Text style", defaultValue: { summary: "Foundation style" } },
        } satisfies StudioArgType],
        [`${part}Color`, {
          name: `${name} Color`, description: `Semantic text roles for the ${part}.`,
          control: { type: "select" }, studioSemanticColor: binding, ...semanticColorPresentation(binding, resolved, {}),
          studioTextContrast: { selector: part === "heading" ? ".uxms-accordion__trigger" : ".uxms-accordion__content", ...(part === "paragraph" ? { expandedText: true } : {}) },
          table: { category: "Text style", defaultValue: { summary: "Primary" } },
        } satisfies StudioArgType],
      ];
    })),
    ...stateShadeArgTypes(ACCORDION_STATE_COLOR_BINDINGS, resolved, state => ACCORDION_STATE_DESCRIPTIONS[state as AccordionPreviewState]),
  };
  return Object.fromEntries(Object.entries(fields).map(([key, type], studioOrder) => [key, { ...type, studioOrder }]));
}
