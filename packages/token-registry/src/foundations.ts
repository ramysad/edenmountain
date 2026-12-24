import { aliasTarget, flattenTokens } from "./flatten.js";
import { RAMP_STEPS } from "./ramp.js";
import { NEAR_BLACK, oklchScaleStep } from "./color-science.js";
import { PRIMITIVE_SET, SEMANTIC_BASE_SET, THEMES } from "./themes.js";
import { DENSITY_HEIGHT_SIZES, DENSITY_SPACE_MAX, DENSITY_SPACE_MIN, DENSITY_STATES, densityHeightOverridePath, densityPaddingOverridePath } from "./padding.js";
import { STUDIO_MOTION_TOKENS } from "./motion.js";
import type { DesignToken, DimensionValue, FlatToken, TokenType, TokenValue } from "./types.js";

/**
 * Foundation value overrides: bounded literal values for an allow-listed set of scale tokens
 * (and a few semantic roles that have no primitive), stored in `configuration.foundations` as a
 * nested map keyed by token path (`{ space: { "4": 18 } }` ⇔ `space.4`). Defaults are never
 * stored; an absent path means "use the design value".
 *
 * Slots stay role re-alias picks (approved choices / step grids); foundations are scale values.
 */
export const FOUNDATION_FAMILIES = ["color", "radius", "chamfer", "slant", "spacing", "size", "border", "opacity", "elevation", "motion", "focus", "layer", "breakpoint"] as const;
export type FoundationFamily = (typeof FOUNDATION_FAMILIES)[number];

interface FoundationFieldBase {
  /** Token path this field writes, e.g. `space.4` or `semantic.focus.width`. */
  path: string;
  family: FoundationFamily;
  /** `scale` edits a primitive step every role aliasing it follows; `role` is a semantic literal (no primitive exists). */
  level: "scale" | "role";
  label: string;
  description?: string;
  /** `false` for values shown read-only in this release (breakpoints). Omitted means editable. */
  editable?: boolean;
  /**
   * The design value a source system gives this field, in field units. Set only by profile-specific copies of the
   * allow-list (native Solid); the Studio allow-list leaves it unset and uses the primitive default.
   */
  design?: FoundationValue;
}

export interface FoundationRange {
  min: number;
  max: number;
}

/** A base value from which every step of a primitive scale is derived: `step = round(stepDesign × value / base)`. */
export interface FoundationGrid {
  prefix: string;
  /** The base value the primitive step designs were authored at. */
  base: number;
  /** Defaults to pixels; percentage grids preserve their ratio when applied to different box sizes. */
  unit?: DimensionValue["unit"];
}

/** Shadow colours are the near-black anchor at a bounded alpha; offsets other than Y are fixed at 0. */
export interface FoundationShadowPolicy {
  color: string;
  alpha: FoundationRange;
}

export type FoundationField = FoundationFieldBase & (
  | { type: "dimension"; unit: DimensionValue["unit"]; min: number; max: number; step: number; options?: readonly number[]; grid?: FoundationGrid }
  | { type: "duration"; unit: "ms"; min: number; max: number; step: number }
  /** `%` is stored as 0–100 and emitted as 0–1 (opacity); `""` is unitless (z-index). */
  | { type: "number"; unit: "%" | ""; min: number; max: number; step: number; options?: readonly number[]; optionLabels?: Readonly<Record<string, string>> }
  | { type: "cubicBezier"; x: FoundationRange; y: FoundationRange }
  | { type: "shadow"; maxLayers: number; unit: "px"; step: number; offset: FoundationRange; blur: FoundationRange; spread: FoundationRange; policy?: FoundationShadowPolicy }
  /** A ramp seed writes 11 shades at `${prefix}.{50…950}` from the OKLCH scale of the seed. */
  | { type: "color"; ramp?: { prefix: string; anchor: 500 } }
);

export interface FoundationShadowLayer {
  x: number;
  y: number;
  blur: number;
  spread: number;
  /** `#rrggbb`, `#rrggbbaa` or an alias to a palette color such as `{color.alpha.ink-16}`. */
  color: string;
  inset?: boolean;
}

export type FoundationValue = number | string | [number, number, number, number] | FoundationShadowLayer[];

export interface FoundationOverrides {
  [segment: string]: FoundationOverrides | FoundationValue;
}

/* ------------------------------------------------------------------------------------------ */
/* Colour math                                                                                 */
/* ------------------------------------------------------------------------------------------ */

const SEED_HEX = /^#(?:[\da-f]{6}|[\da-f]{8})$/i;

/**
 * One shade of a seed colour: the seed's OKLCH hue and chroma at the step's fixed WCAG luminance (see
 * `color-science.ts`). The Color UI (`colorScale` in `src/showcase/color-scale.js`) and the resolver's
 * `studio.gradientSource` use the same scale. `anchor` names the step the seed is shown at.
 */
export function anchoredShade(seed: string, anchor: number, step: number): string {
  if (typeof seed !== "string" || !SEED_HEX.test(seed)) throw new TypeError(`Expected a six- or eight-digit hex color, received ${String(seed)}`);
  if (!Number.isFinite(anchor) || anchor <= 0 || anchor >= 1000) throw new RangeError(`Unsupported anchor shade: ${anchor}`);
  return oklchScaleStep(seed, step);
}

/** Pure black and white are replaced by the near-black and off-white anchors everywhere. */
export function isForbiddenAnchor(color: string): boolean {
  return /^#(?:000000|ffffff)(?:ff)?$/i.test(color);
}

/* ------------------------------------------------------------------------------------------ */
/* Allow-list                                                                                  */
/* ------------------------------------------------------------------------------------------ */

const PRIMITIVES = flattenTokens(PRIMITIVE_SET);
const SEMANTIC_BASE = flattenTokens(SEMANTIC_BASE_SET);

type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;
type Spec = DistributiveOmit<FoundationField, "path" | "label" | "family" | "level">;

const range = (min: number, max: number) => ({ min, max });
const px = (min: number, max: number, step = 1): Spec => ({ type: "dimension", unit: "px", min, max, step });

/**
 * Endpoints whose names promise their value ("none", "0", "pill", "instant", 0 % and 100 %) are
 * not editable: changing them would make choices such as "Square", "None" or "Flat" lie.
 */
const ENDPOINTS = new Set(["radius.none", "radius.pill", "radius.circle", "chamfer.none", "slant.none", "space.0", "border.width.none", "opacity.0", "opacity.100", "duration.instant", "shadow.none"]);

const FAMILY_LABEL: Record<string, string> = {
  radius: "Radius",
  chamfer: "Chamfer",
  slant: "Slant",
  space: "Space",
  "size.control": "Control size",
  "size.icon": "Icon size",
  "border.width": "Border width",
  opacity: "Opacity",
  shadow: "Shadow",
  duration: "Duration",
  easing: "Easing",
  "z-index": "Layer",
  breakpoint: "Breakpoint",
};

const EXPECTED_TYPE: Record<Spec["type"], TokenType> = {
  dimension: "dimension",
  duration: "duration",
  number: "number",
  cubicBezier: "cubicBezier",
  shadow: "shadow",
  color: "color",
};

/** Direct children of `prefix` in the primitive set, without endpoints, aliases or the excluded paths. */
const scalePaths = (prefix: string, exclude: readonly string[] = []) => {
  const depth = prefix.split(".").length + 1;
  return PRIMITIVES.filter((token) => token.path.startsWith(`${prefix}.`) && token.path.split(".").length === depth && !ENDPOINTS.has(token.path) && !exclude.includes(token.path) && aliasTarget(token.value) === undefined);
};

/** One spec per family, applied to every direct child of `prefix` in the primitive set. */
function scale(prefix: string, family: FoundationFamily, spec: Spec, extra: Partial<FoundationFieldBase> = {}): FoundationField[] {
  return scalePaths(prefix).map((token) => {
    if (token.type !== EXPECTED_TYPE[spec.type]) throw new Error(`Foundation "${token.path}" is ${String(token.type)}, expected ${EXPECTED_TYPE[spec.type]}`);
    return { ...spec, ...extra, path: token.path, family, level: "scale", label: `${FAMILY_LABEL[prefix] ?? prefix} ${token.path.slice(prefix.length + 1)}` } as FoundationField;
  });
}

const seed = (prefix: string, label: string): FoundationField => ({
  path: `${prefix}.500`,
  family: "color",
  level: "scale",
  label,
  description: `Seed for ${prefix}.50–950. The seed sets the OKLCH hue and chroma; each step has a fixed WCAG luminance, so the same step has the same contrast in every family. Replaces the theme's ramp in every theme.`,
  type: "color",
  ramp: { prefix, anchor: 500 },
});

const role = (path: string, family: FoundationFamily, label: string, spec: Spec, description: string): FoundationField =>
  ({ ...spec, path, family, level: "role", label, description }) as FoundationField;

const locked = (description: string): Partial<FoundationFieldBase> => ({ editable: false, description });

/** Grid bases: one governed value from which every step of the scale is derived. */
export const SPACE_UNIT_PATH = "grid.space-unit";
export const RADIUS_BASE_PATH = "grid.radius-base";
/** Global UI Density: an index offset applied by the compiler to every semantic padding token, never a pixel value. */
export const DENSITY_SHIFT_PATH = "grid.density-shift";
export const DENSITY_SHIFT_LABELS: Readonly<Record<string, string>> = { "-1": "Compact", "0": "Default", "1": "Relaxed" };

/** The shadow colour policy: the near-black anchor at 5–15% alpha. */
export const SHADOW_POLICY: FoundationShadowPolicy = { color: NEAR_BLACK, alpha: range(5, 15) };

const FIELDS: FoundationField[] = [
  seed("brand.accent", "Accent seed"),
  seed("brand.neutral", "Neutral seed"),
  seed("color.slate", "Slate seed"),
  seed("color.green", "Success seed"),
  seed("color.amber", "Warning seed"),
  seed("color.red", "Danger seed"),
  { path: RADIUS_BASE_PATH, family: "radius", level: "scale", label: "Base radius", description: "Every radius step is derived from this base: XS ½×, Sm 1×, Md 2×, Lg 3×, XL 4×, 2XL 6×. Sharp, Pill and Circle stay fixed.", type: "dimension", unit: "px", min: 2, max: 16, step: 1, grid: { prefix: "radius", base: 8 } },
  ...scale("radius", "radius", px(0, 128), locked("Derived from the base radius.")),
  { path: "grid.chamfer-base", family: "chamfer", level: "scale", label: "Base chamfer", description: "Chamfers use the radius scale multipliers: XS ½×, Sm 1×, Md 2×, Lg 3×, XL 4×, 2XL 6×. Sharp stays fixed.", type: "dimension", unit: "px", min: 2, max: 16, step: 1, grid: { prefix: "chamfer", base: 8 } },
  ...scale("chamfer", "chamfer", px(0, 128), locked("Derived from the base chamfer using the radius scale multipliers.")),
  { path: "grid.slant-base", family: "slant", level: "scale", label: "Base slant", description: "Slant levels are percentages of edge height, derived using the radius multipliers: XS ½×, Sm 1×, Md 2×, Lg 3×, XL 4×, 2XL 6×. This preserves each selected angle across sizes. Sharp stays fixed.", type: "dimension", unit: "%", min: 2, max: 8, step: 1, grid: { prefix: "slant", base: 5, unit: "%" } },
  ...scale("slant", "slant", { type: "dimension", unit: "%", min: 0, max: 100, step: 0.1 }, locked("Derived from the base slant using the radius scale multipliers.")),
  { path: SPACE_UNIT_PATH, family: "spacing", level: "scale", label: "Base unit", description: "The spatial grid. Every spacing step is a multiple of this unit (3XS 1× to 4XL 24× by default).", type: "dimension", unit: "px", min: 4, max: 8, step: 4, options: [4, 8], grid: { prefix: "space", base: 4 } },
  ...scale("space", "spacing", px(0, 256), locked("Derived from the base unit.")),
  { path: DENSITY_SHIFT_PATH, family: "spacing", level: "scale", label: "Global UI Density", description: "Shifts semantic padding and inset one Space index and Small, Medium and Large control heights one size.control step. Each state's Small, Medium and Large height and horizontal padding follow Auto and can be overridden (Compact below Default, Relaxed above); below 768px Compact keeps Buttons, Inputs and Checkboxes at least 48px tall.", type: "number", unit: "", min: -1, max: 1, step: 1, options: [-1, 0, 1], optionLabels: DENSITY_SHIFT_LABELS },
  ...DENSITY_STATES.flatMap(density => DENSITY_HEIGHT_SIZES.flatMap(size => {
    const name = size === "sm" ? "Small" : size === "md" ? "Medium" : "Large";
    const auto = density === "default" ? "Auto uses the system Default" : `Auto moves the Default value one step ${density === "compact" ? "down" : "up"}`;
    return [{
      path: densityHeightOverridePath(density, size),
      family: "size" as const,
      level: "role" as const,
      label: `${name} height`,
      description: `Optional ${density} height override on the size.control scale. ${auto}.`,
      type: "dimension" as const,
      unit: "px" as const,
      min: 16,
      max: 128,
      step: 4,
    }, {
      path: densityPaddingOverridePath(density, size),
      family: "spacing" as const,
      level: "role" as const,
      label: `${name} padding`,
      description: `Optional ${density} horizontal padding override, as a Space index (Space n = n × base unit). ${auto}.`,
      type: "number" as const,
      unit: "" as const,
      min: DENSITY_SPACE_MIN,
      max: DENSITY_SPACE_MAX,
      step: 1,
    }];
  })),
  ...scale("size.control", "size", px(16, 128, 4)),
  ...scale("size.icon", "size", px(8, 128, 4)),
  ...scale("border.width", "border", px(0, 16, 0.5), locked("Static scale: Hairline 1px for most components, Thin 2px, Thick 4px for focus rings and active states.")),
  ...scale("opacity", "opacity", { type: "number", unit: "%", min: 0, max: 100, step: 1 }, locked("Locked: opacity is for scrims, skeletons and media overlays. Interaction states use solid colours.")),
  ...scale("shadow", "elevation", { type: "shadow", maxLayers: 1, unit: "px", step: 1, offset: range(0, 48), blur: range(0, 96), spread: range(-32, 32), policy: SHADOW_POLICY }),
  ...scale("duration", "motion", { type: "duration", unit: "ms", min: 0, max: 2000, step: 10 }, locked("Fixed: Fast 150ms for micro-interactions, Base 200ms for component entries, Slow 300ms for page transitions.")),
  ...scale("easing", "motion", { type: "cubicBezier", x: range(0, 1), y: range(0, 1) }, locked("Fixed: ease-in for exiting items, ease-out for entering items, linear for loaders and spinners.")),
  ...STUDIO_MOTION_TOKENS.map(({ path, label, token, bounds }): FoundationField => {
    const base = { path, label, family: "motion" as const, level: "scale" as const, description: token.$description };
    if ("x" in bounds) return { ...base, type: "cubicBezier", ...bounds };
    return token.$type === "duration"
      ? { ...base, type: "duration", unit: "ms", ...bounds }
      : { ...base, type: "number", unit: "", ...bounds };
  }),
  role("semantic.motion.distance", "motion", "Motion distance", { type: "dimension", unit: "rem", min: 0, max: 4, step: 0.125 }, "How far slide entrances travel."),
  role("semantic.focus.width", "focus", "Focus ring width", px(0, 12, 0.5), "Keyboard focus ring thickness. High contrast keeps its own thicker ring."),
  role("semantic.focus.offset", "focus", "Focus ring offset", px(0, 12, 0.5), "Gap between a control and its focus ring."),
  role("semantic.focus.inset", "focus", "Focus ring inset", px(-16, 0, 0.5), "Inset ring offset for clipped shapes, where an outside ring would be cropped."),
  role("semantic.color.focus.ring", "focus", "Focus ring color", { type: "color" }, "The System Focus colour, used by every focus ring in every theme and mode. High contrast keeps its own ring color."),
  ...scale("z-index", "layer", { type: "number", unit: "", min: 0, max: 10000, step: 1 }, locked("Named tiers only: Z-0 canvas, Z-100 surfaces, Z-200 navigation, Z-300 overlays and modals, Z-400 toasts.")),
  ...scale("breakpoint", "breakpoint", px(320, 2560), { editable: false, description: "Read-only: component media queries do not read breakpoint tokens yet." }),
];

/** Every editable (and read-only) foundation path, keyed by token path. */
export const FOUNDATION_FIELDS: ReadonlyMap<string, FoundationField> = new Map(FIELDS.map((field) => [field.path, Object.freeze(field)]));

const FIELDS_BY_FAMILIES = new Map<string, ReadonlyMap<string, FoundationField>>();

/** The allow-list restricted to a profile's families; omitted families mean all. */
export function foundationFieldsFor(families?: readonly FoundationFamily[]): ReadonlyMap<string, FoundationField> {
  if (!families) return FOUNDATION_FIELDS;
  const key = [...new Set(families)].sort().join(",");
  let fields = FIELDS_BY_FAMILIES.get(key);
  if (!fields) FIELDS_BY_FAMILIES.set(key, (fields = new Map([...FOUNDATION_FIELDS].filter(([, field]) => families.includes(field.family)))));
  return fields;
}

export function isFoundationFamily(value: unknown): value is FoundationFamily {
  return typeof value === "string" && (FOUNDATION_FAMILIES as readonly string[]).includes(value);
}

/* ------------------------------------------------------------------------------------------ */
/* Values                                                                                      */
/* ------------------------------------------------------------------------------------------ */

const HEX6 = /^#[\da-f]{6}$/i;
const HEX6_8 = /^#(?:[\da-f]{6}|[\da-f]{8})$/i;

/** Palette colors a non-seed color (focus ring, shadow layer) may alias instead of a hex. */
const COLOR_REFERENCES: ReadonlySet<string> = new Set(
  [...PRIMITIVES, ...flattenTokens(THEMES[0]!.base)]
    .filter((token) => (token.type === "color" || token.type === "alphaColor") && (token.path.startsWith("color.") || token.path.startsWith("brand.")))
    .map((token) => token.path),
);

/** True for `{color.*}` / `{brand.*}` aliases to an existing palette color. */
export function isFoundationColorReference(value: unknown): boolean {
  const target = aliasTarget(value);
  return target !== undefined && COLOR_REFERENCES.has(target);
}

const SHADOW_KEYS = new Set(["x", "y", "blur", "spread", "color", "inset"]);
const onGrid = (value: number, min: number, step: number) => Math.abs((value - min) / step - Math.round((value - min) / step)) < 1e-9;
const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value) && [Object.prototype, null].includes(Object.getPrototypeOf(value));
const unitLabel = (unit: string) => (unit === "%" ? "%" : unit);

function rangeProblem(label: string, value: unknown, min: number, max: number, step: number | undefined, unit: string): string | undefined {
  if (typeof value !== "number" || !Number.isFinite(value)) return `${label}: expected a number`;
  if (value < min || value > max) return `${label}: ${value}${unitLabel(unit)} is outside ${min}–${max}${unitLabel(unit)}`;
  if (step !== undefined && !onGrid(value, min, step)) return `${label}: ${value}${unitLabel(unit)} is not on the ${step}${unitLabel(unit)} step grid`;
  return undefined;
}

const alphaPercent = (color: string) => (color.length === 9 ? Math.round((parseInt(color.slice(7), 16) / 255) * 100) : 100);

/** Alpha hex for a whole percentage, matching the rounding of `alphaPercent`. */
export function alphaHex(percent: number): string {
  return Math.round((percent / 100) * 255).toString(16).padStart(2, "0");
}

/**
 * Shape, bounds and step check for one value (no editability or cross-token rules; see the
 * validation engine). Returns a message, or `undefined` when the value can be emitted.
 */
export function foundationValueProblem(field: FoundationField, value: unknown): string | undefined {
  switch (field.type) {
    case "dimension":
      if (field.options && !field.options.includes(value as number)) return `${field.label}: choose ${field.options.map((option) => `${option}${field.unit}`).join(" or ")}`;
      return rangeProblem(field.label, value, field.min, field.max, field.step, field.unit);
    case "number":
      if (field.options && !field.options.includes(value as number)) return `${field.label}: choose ${field.options.map((option) => field.optionLabels?.[String(option)] ?? `${option}${unitLabel(field.unit)}`).join(", ")}`;
      return rangeProblem(field.label, value, field.min, field.max, field.step, field.unit);
    case "duration":
      return rangeProblem(field.label, value, field.min, field.max, field.step, field.unit);
    case "cubicBezier": {
      if (!Array.isArray(value) || value.length !== 4 || !value.every((n) => typeof n === "number" && Number.isFinite(n))) return `${field.label}: expected [x1, y1, x2, y2]`;
      const [x1, y1, x2, y2] = value as number[];
      if ([x1!, x2!].some((x) => x < field.x.min || x > field.x.max)) return `${field.label}: x values must be within ${field.x.min}–${field.x.max}`;
      if ([y1!, y2!].some((y) => y < field.y.min || y > field.y.max)) return `${field.label}: y values must be within ${field.y.min}–${field.y.max}`;
      return undefined;
    }
    case "shadow": {
      if (!Array.isArray(value) || value.length < 1 || value.length > field.maxLayers) return `${field.label}: expected 1–${field.maxLayers} shadow layers`;
      for (const [index, layer] of value.entries()) {
        const name = `${field.label} layer ${index + 1}`;
        if (!isPlainObject(layer)) return `${name}: expected { x, y, blur, spread, color }`;
        const extra = Object.keys(layer).filter((key) => !SHADOW_KEYS.has(key));
        if (extra.length) return `${name}: unknown ${extra.join(", ")}`;
        const problem = rangeProblem(`${name} x`, layer["x"], field.offset.min, field.offset.max, field.step, field.unit)
          ?? rangeProblem(`${name} y`, layer["y"], field.offset.min, field.offset.max, field.step, field.unit)
          ?? rangeProblem(`${name} blur`, layer["blur"], field.blur.min, field.blur.max, field.step, field.unit)
          ?? rangeProblem(`${name} spread`, layer["spread"], field.spread.min, field.spread.max, field.step, field.unit);
        if (problem) return problem;
        if (!(typeof layer["color"] === "string" && HEX6_8.test(layer["color"])) && !isFoundationColorReference(layer["color"])) return `${name}: color must be #rrggbb, #rrggbbaa or a palette color alias`;
        if (layer["inset"] !== undefined && typeof layer["inset"] !== "boolean") return `${name}: inset must be true or false`;
        if (field.policy) {
          if (layer["x"] !== 0) return `${name}: the horizontal offset is fixed at 0px; elevation is set by Y offset, blur and spread`;
          const color = String(layer["color"]).toLowerCase();
          if (color.slice(0, 7) !== field.policy.color) return `${name}: shadow colour must be the near-black anchor ${field.policy.color}`;
          const alpha = alphaPercent(color);
          if (alpha < field.policy.alpha.min || alpha > field.policy.alpha.max) return `${name}: shadow opacity ${alpha}% is outside ${field.policy.alpha.min}–${field.policy.alpha.max}%`;
          if (layer["inset"]) return `${name}: elevation shadows cannot be inset`;
        }
      }
      return undefined;
    }
    case "color":
      if (typeof value === "string" && isForbiddenAnchor(value)) return `${field.label}: pure black and white are not allowed; use the near-black #121212 or off-white #fafafa anchor`;
      if (field.ramp) return typeof value === "string" && HEX6.test(value) ? undefined : `${field.label}: expected a six-digit hex color such as #1d4ed8`;
      return (typeof value === "string" && HEX6.test(value)) || isFoundationColorReference(value) ? undefined : `${field.label}: expected #rrggbb or a palette color alias`;
  }
}

const dimension = (value: number, unit: DimensionValue["unit"]): DimensionValue => ({ value, unit });

/**
 * DTCG tokens (with `$type`) for one valid value. A ramp seed yields 11 shades; everything else
 * yields one token at `field.path`. Throws on invalid values: validate first.
 */
export function foundationTokens(field: FoundationField, value: FoundationValue): Array<[path: string, token: DesignToken]> {
  const problem = foundationValueProblem(field, value);
  if (problem) throw new RangeError(problem);
  switch (field.type) {
    case "dimension":
      if (field.grid) return [[field.path, { $type: "dimension", $value: dimension(value as number, field.unit) }], ...gridTokens(field.grid, value as number)];
      return [[field.path, { $type: "dimension", $value: dimension(value as number, field.unit) }]];
    case "duration":
      return [[field.path, { $type: "duration", $value: { value: value as number, unit: "ms" } }]];
    case "number":
      return [[field.path, { $type: "number", $value: field.unit === "%" ? (value as number) / 100 : (value as number) }]];
    case "cubicBezier":
      return [[field.path, { $type: "cubicBezier", $value: [...(value as number[])] }]];
    case "shadow":
      return [[field.path, {
        $type: "shadow",
        $value: (value as FoundationShadowLayer[]).map((layer) => ({
          color: HEX6_8.test(layer.color) ? layer.color.toLowerCase() : layer.color,
          offsetX: dimension(layer.x, "px"),
          offsetY: dimension(layer.y, "px"),
          blur: dimension(layer.blur, "px"),
          spread: dimension(layer.spread, "px"),
          ...(layer.inset ? { inset: true } : {}),
        })),
      }]];
    case "color": {
      const color = value as string;
      if (!field.ramp) return [[field.path, { $type: "color", $value: HEX6.test(color) ? color.toLowerCase() : color }]];
      const { prefix, anchor } = field.ramp;
      return RAMP_STEPS.map((step) => [`${prefix}.${step}`, { $type: "color", $value: anchoredShade(color, anchor, Number(step)) }]);
    }
  }
}

/** Steps of a gridded scale and their authored design values (px). */
export function gridSteps(grid: FoundationGrid): Array<[path: string, design: number]> {
  const unit = grid.unit ?? "px";
  return scalePaths(grid.prefix).flatMap((token) => {
    const value = token.value as { value?: unknown; unit?: unknown } | undefined;
    return typeof value?.value === "number" && value.unit === unit ? [[token.path, value.value] as [string, number]] : [];
  });
}

/** A derived step: its design value scaled from the grid's base to `base`, preserving fractional percentages. */
export function gridStepValue(design: number, grid: FoundationGrid, base: number): number {
  const value = (design * base) / grid.base;
  return (grid.unit ?? "px") === "px" ? Math.round(value) : round(value);
}

function gridTokens(grid: FoundationGrid, base: number): Array<[string, DesignToken]> {
  const unit = grid.unit ?? "px";
  return gridSteps(grid).map(([path, design]) => [path, { $type: "dimension", $value: dimension(gridStepValue(design, grid, base), unit) }]);
}

/** Every token path a field writes (11 for ramp seeds, every derived step for a grid base). */
export function foundationTargetPaths(field: FoundationField): string[] {
  if (field.type === "color" && field.ramp) return RAMP_STEPS.map((step) => `${field.ramp!.prefix}.${step}`);
  if (field.type === "dimension" && field.grid) return [field.path, ...gridSteps(field.grid).map(([path]) => path)];
  return [field.path];
}

const round = (value: number) => Math.round(value * 1e6) / 1e6;

function toUnit(value: unknown, unit: DimensionValue["unit"]): number | undefined {
  if (!isPlainObject(value) || typeof value["value"] !== "number") return undefined;
  if (value["unit"] === unit) return value["value"];
  if (value["unit"] === "px" && unit === "rem") return round(value["value"] / 16);
  if (value["unit"] === "rem" && unit === "px") return round(value["value"] * 16);
  return undefined;
}

/**
 * Converts a resolved token value into the field's units (px, rem, ms, %, hex, layers), e.g. to
 * show the design value of an unedited field. Returns `undefined` when it cannot be represented.
 */
export function foundationValueFromToken(field: FoundationField, value: TokenValue | undefined): FoundationValue | undefined {
  switch (field.type) {
    case "dimension":
      return toUnit(value, field.unit);
    case "duration": {
      if (!isPlainObject(value) || typeof value["value"] !== "number") return undefined;
      return value["unit"] === "ms" ? value["value"] : value["unit"] === "s" ? round(value["value"] * 1000) : undefined;
    }
    case "number":
      return typeof value === "number" ? (field.unit === "%" ? round(value * 100) : value) : undefined;
    case "cubicBezier":
      return Array.isArray(value) && value.length === 4 && value.every((n) => typeof n === "number") ? ([...value] as [number, number, number, number]) : undefined;
    case "shadow": {
      const layers = Array.isArray(value) ? value : value === undefined ? [] : [value];
      if (!layers.length) return undefined;
      const out: FoundationShadowLayer[] = [];
      for (const layer of layers) {
        if (!isPlainObject(layer) || typeof layer["color"] !== "string") return undefined;
        const [x, y, blur, spread] = ["offsetX", "offsetY", "blur", "spread"].map((key) => toUnit(layer[key], "px"));
        if ([x, y, blur, spread].some((n) => n === undefined)) return undefined;
        out.push({ x: x!, y: y!, blur: blur!, spread: spread!, color: layer["color"].toLowerCase(), ...(layer["inset"] === true ? { inset: true } : {}) });
      }
      return out;
    }
    case "color":
      return typeof value === "string" && HEX6_8.test(value) ? value.toLowerCase() : undefined;
  }
}

const BASE_VALUES = new Map<string, FlatToken>([...PRIMITIVES, ...SEMANTIC_BASE].map((token) => [token.path, token]));

function resolveBase(value: unknown, stack: readonly string[] = []): unknown {
  const target = aliasTarget(value);
  if (target !== undefined) return stack.includes(target) ? undefined : resolveBase(BASE_VALUES.get(target)?.value, [...stack, target]);
  if (Array.isArray(value)) return value.map((item) => resolveBase(item, stack));
  if (isPlainObject(value)) return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, resolveBase(item, stack)]));
  return value;
}

/** Studio's theme-independent default (primitive / semantic base); `undefined` when a theme decides it. */
export function foundationDefaultValue(field: FoundationField): FoundationValue | undefined {
  if (field.design !== undefined) return field.design;
  const token = BASE_VALUES.get(field.path);
  return token ? foundationValueFromToken(field, resolveBase(token.value, [field.path]) as TokenValue | undefined) : undefined;
}

/* ------------------------------------------------------------------------------------------ */
/* Nested map helpers                                                                          */
/* ------------------------------------------------------------------------------------------ */

const UNSAFE_KEYS = new Set(["__proto__", "prototype", "constructor"]);

/**
 * Flattens a nested override map into `[tokenPath, value]` leaves. A node is a leaf when its path
 * is allow-listed or its value is not a plain object, so unknown leaves are returned for reporting.
 */
export function flattenFoundations(overrides: unknown, fields: ReadonlyMap<string, FoundationField> = FOUNDATION_FIELDS): Array<[path: string, value: unknown]> {
  const out: Array<[string, unknown]> = [];
  const walk = (node: Record<string, unknown>, prefix: string) => {
    for (const [key, value] of Object.entries(node)) {
      if (value === undefined) continue;
      const path = prefix ? `${prefix}.${key}` : key;
      if (!fields.has(path) && !FOUNDATION_FIELDS.has(path) && isPlainObject(value) && !UNSAFE_KEYS.has(key)) walk(value, path);
      else out.push([path, value]);
    }
  };
  if (isPlainObject(overrides)) walk(overrides, "");
  return out;
}

/** The override stored at a token path, or `undefined`. */
export function foundationValueAt(overrides: FoundationOverrides | undefined, path: string): unknown {
  let node: unknown = overrides;
  for (const part of path.split(".")) {
    if (!isPlainObject(node) || UNSAFE_KEYS.has(part) || !Object.prototype.hasOwnProperty.call(node, part)) return undefined;
    node = node[part];
  }
  return node;
}

/** Drops `undefined` leaves, unsafe keys and empty containers; `undefined` when nothing is left. Values are copied, never validated. */
export function pruneFoundations(overrides: unknown): FoundationOverrides | undefined {
  if (!isPlainObject(overrides)) return overrides === undefined ? undefined : (overrides as FoundationOverrides);
  const prune = (node: Record<string, unknown>, prefix: string): Record<string, unknown> | undefined => {
    const out: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(node)) {
      if (value === undefined || UNSAFE_KEYS.has(key)) continue;
      const path = prefix ? `${prefix}.${key}` : key;
      if (isPlainObject(value) && !FOUNDATION_FIELDS.has(path)) {
        const child = prune(value, path);
        if (child) out[key] = child;
      } else out[key] = structuredClone(value);
    }
    return Object.keys(out).length ? out : undefined;
  };
  return prune(overrides, "") as FoundationOverrides | undefined;
}

/** Returns a copy with `path` set (or removed when `value` is `undefined`), empty containers dropped. */
export function withFoundationValue(overrides: FoundationOverrides | undefined, path: string, value: FoundationValue | undefined): FoundationOverrides | undefined {
  const parts = path.split(".");
  if (parts.some((part) => !part || UNSAFE_KEYS.has(part))) throw new Error(`Invalid foundation path "${path}"`);
  const root: Record<string, unknown> = structuredClone(pruneFoundations(overrides) ?? {}) as Record<string, unknown>;
  let node = root;
  for (const part of parts.slice(0, -1)) {
    if (!isPlainObject(node[part])) node[part] = {};
    node = node[part] as Record<string, unknown>;
  }
  if (value === undefined) delete node[parts.at(-1)!];
  else node[parts.at(-1)!] = structuredClone(value);
  return pruneFoundations(root);
}
