import {
  COLOR_MODES,
  CONTRAST_SETS,
  FOUNDATION_FIELDS,
  MODE_SETS,
  PRIMITIVE_SET,
  SEMANTIC_BASE_SET,
  THEMES,
  aliasTarget,
  flattenFoundations,
  flattenTokens,
  foundationTokens,
  foundationValueAt,
  foundationValueProblem,
  validateTokenDocument,
  withFoundationValue,
  DENSITY_HEIGHT_SIZES,
  DENSITY_PADDING_LADDER,
  DENSITY_STATE_SHIFT,
  densityDefaultPaddingIndices,
  densityHeightOverridePath,
  densityPaddingOverridePath,
  densityStepValues,
  type DensityState,
  type DesignToken,
  type FoundationField,
  type FoundationOverrides,
  type FoundationValue,
  type TokenGroup,
  type TokenSet,
} from "@uxms/token-registry";
import { GRADIENT_KEY, STUDIO_PALETTE_SEEDS } from "./gradients.js";
import type { StoryArgs } from "./story-args.js";

/** Issue shape shared with `ValidationIssue` (kept local to avoid a runtime import cycle). */
interface FoundationIssue {
  severity: "error" | "warning";
  code: string;
  path: string;
  message: string;
}

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value) && [Object.prototype, null].includes(Object.getPrototypeOf(value));

function setLeaf(group: TokenGroup, path: string, token: DesignToken) {
  const parts = path.split(".");
  let node = group as Record<string, unknown>;
  for (const part of parts.slice(0, -1)) node = (node[part] ??= {}) as Record<string, unknown>;
  node[parts.at(-1)!] = token;
}

/**
 * Legality of one foundation value: editability, type, bounds, step grid, bezier and shadow
 * shape, then the DTCG schema of the emitted token(s). Returns a message or `undefined`.
 */
export function checkFoundationValue(field: FoundationField, value: unknown): string | undefined {
  if (field.editable === false) return `${field.label} is read-only in this release`;
  const problem = foundationValueProblem(field, value);
  if (problem) return problem;
  const doc: TokenGroup = {};
  for (const [path, token] of foundationTokens(field, value as FoundationValue)) setLeaf(doc, path, token);
  const schema = validateTokenDocument(doc);
  return schema.length ? `${field.label}: ${schema[0]!.message}` : undefined;
}

/* ------------------------------------------------------------------------------------------ */
/* A tiny theme-independent resolver over Studio's base sets, for cross-token rules            */
/* ------------------------------------------------------------------------------------------ */

type Layer = ReadonlyMap<string, unknown>;
const layerOf = (set: TokenSet): Layer => new Map(flattenTokens(set).map((token) => [token.path, token.value]));
const PRIMITIVE_LAYER = layerOf(PRIMITIVE_SET);
const BASE_LAYERS: readonly Layer[] = [PRIMITIVE_LAYER, layerOf(SEMANTIC_BASE_SET)];
const CONTRAST_LAYER = layerOf(CONTRAST_SETS.light);

function overrideLayer(values: ReadonlyMap<string, FoundationValue>, fields: ReadonlyMap<string, FoundationField>): Layer {
  const layer = new Map<string, unknown>();
  for (const [path, value] of values) for (const [target, token] of foundationTokens(fields.get(path)!, value)) layer.set(target, token.$value);
  return layer;
}

/** Follows `path` through the layers (last wins) and returns the alias chain and final value. */
function resolveChain(layers: readonly Layer[], path: string): { chain: string[]; value: unknown } {
  const chain: string[] = [];
  let current: string | undefined = path;
  let value: unknown;
  while (current !== undefined && !chain.includes(current)) {
    chain.push(current);
    value = undefined;
    for (const layer of layers) if (layer.has(current)) value = layer.get(current);
    current = aliasTarget(value);
  }
  return { chain, value: current === undefined ? value : undefined };
}

const pxOf = (value: unknown): number | undefined => {
  if (!isPlainObject(value) || typeof value["value"] !== "number") return undefined;
  return value["unit"] === "px" ? value["value"] : value["unit"] === "rem" ? value["value"] * 16 : undefined;
};
/** A group member's comparable number: a dimension, a plain number, or the Y offset of a single-layer shadow. */
const numericOf = (value: unknown): number | undefined => {
  if (typeof value === "number") return value;
  if (isPlainObject(value) && typeof value["value"] === "number") return value["value"];
  const layer = Array.isArray(value) ? value[0] : undefined;
  return isPlainObject(layer) ? pxOf(layer["offsetY"]) ?? (typeof layer["y"] === "number" ? layer["y"] : undefined) : undefined;
};

/* ------------------------------------------------------------------------------------------ */
/* Cross-token rules                                                                           */
/* ------------------------------------------------------------------------------------------ */

interface OrderGroup {
  prefix: string;
  label: string;
  code: "foundation-order" | "foundation-layer-order" | "foundation-breakpoint";
  strict: boolean;
  exclude?: readonly string[];
  /** Minimum distance between neighbours (breakpoints). */
  gap?: number;
  format: (value: number) => string;
}

const px = (value: number) => `${value}px`;
/** Only editable scales need ordering rules; derived (grid) and locked scales are ordered by construction. */
const ORDER_GROUPS: readonly OrderGroup[] = [
  { prefix: "motion.studio.duration", label: "Material duration steps must ascend", code: "foundation-order", strict: true, format: value => `${value}ms` },
  { prefix: "size.control", label: "Control sizes must ascend", code: "foundation-order", strict: true, format: px },
  { prefix: "size.icon", label: "Icon sizes must ascend", code: "foundation-order", strict: true, format: px },
  { prefix: "shadow", label: "Elevation levels must rise in Y offset", code: "foundation-order", strict: false, exclude: ["shadow.none", "shadow.low", "shadow.medium", "shadow.high"], format: px },
  { prefix: "breakpoint", label: "Breakpoints must ascend at least 64px apart", code: "foundation-breakpoint", strict: true, gap: 64, format: px },
];

/** Members of each group in their design order (ascending primitive default). */
const GROUP_MEMBERS = new Map(ORDER_GROUPS.map((group) => {
  const depth = group.prefix.split(".").length + 1;
  const members = [...PRIMITIVE_LAYER]
    .filter(([path]) => path.startsWith(`${group.prefix}.`) && path.split(".").length === depth && !group.exclude?.includes(path))
    .map(([path, value]) => ({ path, value: numericOf(value) }))
    .filter((member): member is { path: string; value: number } => member.value !== undefined)
    .sort((a, b) => a.value - b.value);
  return [group, members] as const;
}));

/** Ordering, layer order, breakpoints, focus width and palette conflicts on primitive defaults ⊕ valid overrides. */
function foundationRuleIssues(values: ReadonlyMap<string, FoundationValue>, fields: ReadonlyMap<string, FoundationField>, tokens: Readonly<Record<string, unknown>> | undefined): FoundationIssue[] {
  const issues: FoundationIssue[] = [];
  const overrides = overrideLayer(values, fields);
  for (const [group, members] of GROUP_MEMBERS) {
    if (!members.some((member) => overrides.has(member.path))) continue;
    const effective = members.map((member) => {
      const design = fields.get(member.path)?.design;
      return { path: member.path, value: numericOf(overrides.get(member.path)) ?? (typeof design === "number" ? design : member.value), edited: overrides.has(member.path) };
    });
    for (let index = 1; index < effective.length; index++) {
      const previous = effective[index - 1]!;
      const next = effective[index]!;
      const distance = next.value - previous.value;
      const ok = group.gap !== undefined ? distance >= group.gap : group.strict ? distance > 0 : distance >= 0;
      if (ok) continue;
      // Report on the step the designer changed (the later one when both changed).
      const at = next.edited || !previous.edited ? next : previous;
      const relation = group.gap !== undefined ? `at least ${group.gap}px above` : group.strict ? "larger than" : "at least";
      issues.push({ severity: "error", code: group.code, path: `foundations.${at.path}`, message: `${group.label}: ${next.path} (${group.format(next.value)}) must be ${relation} ${previous.path} (${group.format(previous.value)}).` });
    }
  }

  const defaultHeights = DENSITY_HEIGHT_SIZES.map(size =>
    numericOf(resolveChain([...BASE_LAYERS, overrides], `semantic.size.control.${size}`).value));
  const controlLadder = [...PRIMITIVE_LAYER.keys()]
    .filter(path => /^size\.control\.\d+$/.test(path))
    .map(path => numericOf(resolveChain([...BASE_LAYERS, overrides], path).value))
    .filter((value): value is number => value !== undefined)
    .sort((a, b) => a - b);
  const densityChecks = [
    { kind: "height" as const, path: densityHeightOverridePath, defaults: defaultHeights, ladder: controlLadder },
    { kind: "padding" as const, path: densityPaddingOverridePath, defaults: [...densityDefaultPaddingIndices()], ladder: DENSITY_PADDING_LADDER },
  ];
  for (const check of densityChecks) {
    if (!check.defaults.every((value): value is number => value !== undefined)) continue;
    const overridesOf = (density: DensityState) => DENSITY_HEIGHT_SIZES.map(size => {
      const value = values.get(check.path(density, size));
      return typeof value === "number" ? value : undefined;
    }) as [number | undefined, number | undefined, number | undefined];
    const defaultResult = densityStepValues(check.kind, 0, check.defaults as [number, number, number], check.ladder, overridesOf("default"));
    const report = (density: DensityState, result: ReturnType<typeof densityStepValues>) => {
      for (const issue of result.issues) issues.push({ severity: "error", code: `foundation-density-${check.kind}`, path: `foundations.${check.path(density, issue.size)}`, message: issue.message });
    };
    report("default", defaultResult);
    for (const density of ["compact", "relaxed"] as const) {
      report(density, densityStepValues(check.kind, DENSITY_STATE_SHIFT[density], defaultResult.values, check.ladder, overridesOf(density)));
    }
  }

  for (const contrast of [false, true]) {
    const layers = [...BASE_LAYERS, overrides, ...(contrast ? [CONTRAST_LAYER] : [])];
    const { chain, value } = resolveChain(layers, "semantic.focus.width");
    const width = pxOf(value);
    const responsible = chain.find((path) => overrides.has(path) && !(contrast && CONTRAST_LAYER.has(path)));
    if (width === undefined || responsible === undefined || width >= 2) continue;
    const ring = contrast ? `High-contrast focus ring (${chain.slice(1).join(" → ")})` : "Focus ring width";
    issues.push(width < 1
      ? { severity: "error", code: "foundation-focus", path: `foundations.${responsible}`, message: `${ring} is ${width}px; below 1px keyboard focus is invisible.` }
      : { severity: "warning", code: "foundation-focus", path: `foundations.${responsible}`, message: `${ring} is ${width}px; WCAG 2.2 focus appearance asks for at least 2px.` });
  }

  for (const [slot, seed, label] of [["accent-palette", "brand.accent.500", "accent"], ["neutral-palette", "brand.neutral.500", "neutral"]] as const) {
    if (tokens?.[slot] !== undefined && values.has(seed)) {
      issues.push({ severity: "warning", code: "foundation-palette-conflict", path: `foundations.${seed}`, message: `The ${seed} seed replaces the "${String(tokens[slot])}" ${label} palette choice in every theme; clear one of them.` });
    }
    for (const path of values.keys()) {
      if (path.startsWith("size.icon.") && tokens?.[`icon-size-${path.slice("size.icon.".length)}`] !== undefined) {
        issues.push({ severity: "error", code: "foundation-icon-size-conflict", path: `foundations.${path}`, message: `${path} has both a pixel override and a semantic spacing choice; reset the pixel override before choosing a spacing token.` });
      }
    }
  }
  return issues;
}

/**
 * Validates `configuration.foundations` against the allow-list (optionally restricted by the
 * design-system profile) and the cross-token rules. Issue paths are `foundations.<tokenPath>`.
 */
export function validateFoundations(
  config: { foundations?: unknown; tokens?: Readonly<Record<string, unknown>> },
  ctx: { foundations?: ReadonlyMap<string, FoundationField> } = {},
): FoundationIssue[] {
  if (config.foundations === undefined) return [];
  if (!isPlainObject(config.foundations)) {
    return [{ severity: "error", code: "invalid-foundation-value", path: "foundations", message: "Foundations must be an object keyed by token path." }];
  }
  const fields = ctx.foundations ?? FOUNDATION_FIELDS;
  const issues: FoundationIssue[] = [];
  const values = new Map<string, FoundationValue>();
  for (const [path, value] of flattenFoundations(config.foundations, fields)) {
    const field = fields.get(path);
    if (!field) {
      const known = FOUNDATION_FIELDS.has(path);
      issues.push({ severity: "error", code: "unknown-foundation", path: `foundations.${path}`, message: known ? `"${path}" is not a foundation this design system exposes.` : `"${path}" is not an editable foundation token.` });
      continue;
    }
    const problem = checkFoundationValue(field, value);
    if (problem) issues.push({ severity: "error", code: "invalid-foundation-value", path: `foundations.${path}`, message: problem });
    // Cross-token rules see every well-formed value, including read-only ones, so each rule is reported.
    if (!foundationValueProblem(field, value)) values.set(path, value as FoundationValue);
  }
  issues.push(...foundationRuleIssues(values, fields, config.tokens));
  return issues;
}

/* ------------------------------------------------------------------------------------------ */
/* Palette migration (wired from persistence in Phase 4)                                       */
/* ------------------------------------------------------------------------------------------ */

/** Story whose palette seed args move into `foundations`. */
export const STUDIO_COLOR_STORY_ID = "studio-1-foundations--color";

/** The Color story arg key for a palette seed (`color_brand_primary_brand`, `color_system_slate`, …). */
export function studioPaletteSeedKey(seed: { category: string; name: string }): string {
  return `color_${seed.category === "Brand colors" ? "brand" : "system"}_${seed.name.toLowerCase().replace(/[^a-z0-9]+/g, "_")}`;
}

const HEX6 = /^#[\da-f]{6}$/i;
const THEME_LAYERS = THEMES.flatMap((theme) => COLOR_MODES.map((mode) => {
  const modeSet = theme.modes[mode];
  return [...BASE_LAYERS, layerOf(MODE_SETS[mode]), layerOf(theme.base), ...(modeSet ? [layerOf(modeSet)] : [])];
}));

/** True when `hex` is the design value of `token` in any Studio theme and mode (an unedited Color story seed). */
export function isStudioPaletteDesignValue(token: string, hex: string): boolean {
  const wanted = hex.toLowerCase();
  return THEME_LAYERS.some((layers) => {
    const { value } = resolveChain(layers, token);
    return typeof value === "string" && value.toLowerCase() === wanted;
  });
}

/**
 * Moves valid `#rrggbb` palette seeds from the Studio Color story's args into
 * `foundations[seed.token]` (unless that foundation is already set) and removes the seed args.
 * Seeds still equal to a Studio design value carry no edit and are dropped without creating a
 * foundation, so unedited stored args never replace hand-tuned ramps with generated ones.
 * Labels, collections, opacity scales and gradients stay story args. Idempotent; returns the
 * input object unchanged when there is nothing to move.
 */
export function migrateStoryPalette<T extends { stories?: Record<string, StoryArgs>; foundations?: FoundationOverrides }>(
  doc: T,
  options: { isDesignValue?: (token: string, hex: string) => boolean } = {},
): T {
  const args = doc.stories?.[STUDIO_COLOR_STORY_ID];
  if (!isPlainObject(args)) return doc;
  const isDesignValue = options.isDesignValue ?? isStudioPaletteDesignValue;
  const nextArgs: StoryArgs = { ...args };
  let foundations = doc.foundations;
  let changed = false;
  for (const seed of STUDIO_PALETTE_SEEDS) {
    const key = studioPaletteSeedKey(seed);
    const value = nextArgs[key];
    if (typeof value !== "string" || !HEX6.test(value)) continue;
    if (foundationValueAt(foundations, seed.token) === undefined && !isDesignValue(seed.token, value)) {
      foundations = withFoundationValue(foundations, seed.token, value.toLowerCase());
    }
    delete nextArgs[key];
    changed = true;
  }
  if (!changed) return doc;
  const stories = { ...doc.stories };
  if (Object.keys(nextArgs).length) stories[STUDIO_COLOR_STORY_ID] = nextArgs;
  else delete stories[STUDIO_COLOR_STORY_ID];
  const next = { ...doc } as T;
  const out = next as { stories?: Record<string, StoryArgs>; foundations?: FoundationOverrides };
  if (Object.keys(stories).length) out.stories = stories;
  else delete out.stories;
  if (foundations) out.foundations = foundations;
  else delete out.foundations;
  return next;
}

/** Black basic color id: the value the retired Studio shade 1000 had. */
export const STUDIO_BLACK_SOURCE = "basic-black";

/* ------------------------------------------------------------------------------------------ */
/* Governed foundations migration                                                              */
/* ------------------------------------------------------------------------------------------ */

/** Prefixes whose steps are now derived from a grid base or locked to a fixed scale. */
const LOCKED_PREFIXES = ["space.", "radius.", "border.width.", "opacity.", "duration.", "easing.", "z-index.", "shadow.low", "shadow.medium", "shadow.high"];
const SPACE_UNIT = "grid.space-unit";
const RADIUS_BASE = "grid.radius-base";
const GOVERNED_LEADING: Readonly<Record<string, readonly string[]>> = { display: ["tight"], heading: ["tight"], body: ["normal"], mono: ["normal"] };
const ANCHORS: Readonly<Record<string, string>> = { "#000000": "#121212", "#ffffff": "#fafafa" };

/**
 * Moves a saved configuration onto the governed foundations: a per-step spacing or radius edit becomes the grid base
 * it implies (space.1 of 8px → an 8px unit; radius.sm → the radius base) and every other edit of a derived or locked
 * scale is dropped; the retired disabled-opacity slot is removed; pure black or white seeds move to the near-black and
 * off-white anchors; leading outside the governed range for display, heading, body and mono is dropped. Earlier motion
 * edits and preview selections move to the Studio namespace without overwriting newer edits. Idempotent;
 * returns the input object unchanged when there is nothing to move.
 */
export function migrateGovernedFoundations<T extends { foundations?: FoundationOverrides; tokens?: Record<string, string | number>; typography?: { roles?: Record<string, { lineHeight?: string } | undefined> }; stories?: Record<string, StoryArgs> }>(doc: T): T {
  let foundations = doc.foundations;
  let changed = false;
  const leaves = flattenFoundations(foundations);
  const at = (path: string) => leaves.find(([candidate]) => candidate === path)?.[1];
  const set = (path: string, value: FoundationValue | undefined) => { foundations = withFoundationValue(foundations, path, value); changed = true; };
  const spaceOne = at("space.1");
  if (spaceOne === 8 && at(SPACE_UNIT) === undefined) set(SPACE_UNIT, 8);
  const radiusSmall = at("radius.sm");
  if (typeof radiusSmall === "number" && Number.isInteger(radiusSmall) && radiusSmall >= 2 && radiusSmall <= 8 && radiusSmall !== 4 && at(RADIUS_BASE) === undefined) set(RADIUS_BASE, radiusSmall);
  for (const [path, value] of leaves) {
    if (path.startsWith("motion.material.")) {
      const target = path.replace("motion.material.", "motion.studio.");
      const field = FOUNDATION_FIELDS.get(target);
      if (field && !foundationValueProblem(field, value)) {
        if (at(target) === undefined) set(target, value as FoundationValue);
        set(path, undefined);
      }
    } else if (LOCKED_PREFIXES.some((prefix) => path.startsWith(prefix))) set(path, undefined);
    else if (typeof value === "string" && ANCHORS[value.toLowerCase()]) set(path, ANCHORS[value.toLowerCase()]);
  }
  let stories = doc.stories;
  const motionId = "studio-1-foundations--motion";
  for (const key of ["springPreview", "durationPreview", "easingPreview"]) {
    const value = stories?.[motionId]?.[key];
    if (typeof value !== "string" || !value.startsWith("motion.material.")) continue;
    stories = { ...stories, [motionId]: { ...stories![motionId], [key]: value.replace("motion.material.", "motion.studio.") } };
    changed = true;
  }
  let tokens = doc.tokens;
  if (tokens && "disabled-opacity" in tokens) {
    tokens = { ...tokens };
    delete tokens["disabled-opacity"];
    changed = true;
  }
  let typography = doc.typography;
  for (const [role, override] of Object.entries(typography?.roles ?? {})) {
    const allowed = GOVERNED_LEADING[role];
    if (!allowed || override?.lineHeight === undefined || allowed.includes(override.lineHeight)) continue;
    const { lineHeight: _dropped, ...rest } = override;
    typography = { ...typography, roles: { ...typography!.roles, [role]: rest } };
    changed = true;
  }
  if (!changed) return doc;
  const next = { ...doc } as T;
  if (foundations) next.foundations = foundations;
  else delete next.foundations;
  if (tokens) next.tokens = tokens;
  if (typography) next.typography = typography;
  if (stories) next.stories = stories;
  return next;
}

/**
 * Studio's Color page shows shades 50–950. A saved Studio gradient whose endpoint used a `shade-1000` (pure black)
 * is moved to the Black basic color, which has the identical value, so it keeps resolving and looks the same.
 * The endpoint's opacity and position are kept. Only the Studio Color story's gradients change; Solid keeps shade
 * 1000. Idempotent; returns the input object unchanged when there is nothing to move.
 */
export function migrateStudioGradientShades<T extends { stories?: Record<string, StoryArgs> }>(doc: T): T {
  const args = doc.stories?.[STUDIO_COLOR_STORY_ID];
  const raw = isPlainObject(args) ? args[GRADIENT_KEY] : undefined;
  if (typeof raw !== "string") return doc;
  let definitions: unknown;
  try { definitions = JSON.parse(raw); } catch { return doc; }
  if (!Array.isArray(definitions)) return doc;
  let changed = false;
  const moved = definitions.map((gradient: unknown) => {
    if (!isPlainObject(gradient)) return gradient;
    const next: Record<string, unknown> = { ...gradient };
    for (const end of ["start", "end"] as const) {
      const endpoint = gradient[end];
      if (isPlainObject(endpoint) && typeof endpoint["source"] === "string" && /\.shade-1000$/.test(endpoint["source"])) {
        next[end] = { ...endpoint, source: STUDIO_BLACK_SOURCE };
        changed = true;
      }
    }
    return next;
  });
  if (!changed) return doc;
  return { ...doc, stories: { ...doc.stories, [STUDIO_COLOR_STORY_ID]: { ...args, [GRADIENT_KEY]: JSON.stringify(moved) } } };
}
