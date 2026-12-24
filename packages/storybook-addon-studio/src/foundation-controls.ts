import { DENSITY_HEIGHT_SIZES, FOUNDATION_FIELDS, densityAutoHeight, densityStepValues, foundationDefaultValue, foundationValueAt, gridStepValue, withFoundationValue, type DensityOverrideKind, type DensityShift, type FoundationField, type FoundationFamily, type FoundationOverrides, type FoundationValue } from "@uxms/token-registry";
import { checkFoundationValue, validateFoundations, type ValidationIssue } from "@uxms/validation-engine";
import type { Choice, TokenSlot } from "@uxms/token-registry";
import { resolvedCssValue, type ResolveResult } from "@uxms/token-resolver";
import type { DesignerArgType } from "./designer-controls.js";
import { choicePresentation, customChoiceGroups, shapeGlyph, type ShapeGlyph } from "./design-values.js";
import { segmentsFit } from "./argtypes.js";
import { isBezierValue, isShadowValue, sameFoundationValue } from "./foundation-values.js";

/** Args are keyed by token path with dots flattened (`space.4` becomes `fnd_space_4`); `studioToken` keeps the real path. */
export const foundationArgKey = (path: string): string => `fnd_${path.replace(/[^a-z0-9]+/gi, "_")}`;

export interface FoundationArgTypeOptions {
  /** Panel category for every field (default: the family's heading, e.g. "Spacing scale"). */
  category?: string;
  /** Row labels by token path, for roles that read better than the primitive's name ("Small control height"). */
  labels?: Readonly<Record<string, string>>;
  /** Replaces every field's description (for example why a family is read-only). */
  description?: string;
}

const UNIT_FIELDS = new Set<FoundationField["type"]>(["dimension", "duration", "number"]);

/**
 * argTypes for foundation fields, built from the allow-list so a story never repeats a bound or a step. `select` is a
 * family, or token paths in display order. Fields a design system does not expose (`ctx.foundations`) are skipped.
 * Numeric fields use the shared numeric input with their unit; read-only fields become read-only values.
 */
export function foundationArgTypes(select: FoundationFamily | readonly string[], ctx: { foundations?: ReadonlyMap<string, FoundationField> } = {}, options: FoundationArgTypeOptions = {}): Record<string, DesignerArgType> {
  const available = ctx.foundations ?? FOUNDATION_FIELDS;
  const fields = typeof select === "string"
    ? [...available.values()].filter((field) => field.family === select)
    : select.flatMap((path) => (available.has(path) ? [available.get(path)!] : []));
  const out: Record<string, DesignerArgType> = {};
  for (const field of fields) {
    if (field.type === "shadow" || field.type === "cubicBezier") {
      const label = options.labels?.[field.path] ?? field.label;
      const design = foundationDefaultValue(field);
      const readOnly = field.editable === false;
      out[foundationArgKey(field.path)] = {
        name: label,
        description: options.description ?? field.description ?? (field.type === "shadow" ? `${label}: Y offset, blur and spread; the colour is the near-black anchor at 5–15%.` : `${label} easing curve.`),
        control: { type: "object" },
        studioEditor: field.type === "shadow" ? "shadow" : "bezier",
        ...(field.type === "cubicBezier" ? { studioBezierBounds: { x: field.x, y: field.y } } : {}),
        ...(field.type === "shadow" ? { studioMaxLayers: field.maxLayers, ...(field.policy ? { studioShadowPolicy: field.policy } : {}) } : {}),
        ...(readOnly ? { studioReadOnly: true } : {}),
        studioToken: field.path,
        ...(design !== undefined && typeof design !== "number" && typeof design !== "string" ? { studioDefaultValue: design } : {}),
        table: { category: options.category ?? FAMILY_CATEGORY[field.family] ?? "Foundations" },
      };
      continue;
    }
    if (!UNIT_FIELDS.has(field.type)) continue; // Color editors arrive with the Color migration.
    const numeric = field as Extract<FoundationField, { unit: string }> & { min: number; max: number; step: number; options?: readonly number[]; optionLabels?: Readonly<Record<string, string>> };
    const readOnly = field.editable === false;
    const label = options.labels?.[field.path] ?? field.label;
    const design = foundationDefaultValue(field);
    out[foundationArgKey(field.path)] = {
      name: label,
      description: options.description ?? (readOnly ? field.description ?? `${label} is read-only in this release.` : field.description ?? `${label}, ${numeric.min}–${numeric.max}${numeric.unit}.`),
      ...(numeric.options && !readOnly
        ? optionArgType(numeric.options, (option) => numeric.optionLabels?.[String(option)] ?? `${option}${numeric.unit}`)
        : { control: { type: "number", min: numeric.min, max: numeric.max, step: numeric.step } }),
      studioUnit: numeric.unit,
      ...(FAMILY_GLYPH[field.family] && !readOnly && !numeric.options ? { studioFieldIcon: FAMILY_GLYPH[field.family]! } : {}),
      studioToken: field.path,
      ...(readOnly ? { studioReadOnly: true } : {}),
      ...(typeof design === "number" ? { studioDefaultValue: design } : {}),
      table: { category: options.category ?? FAMILY_CATEGORY[field.family] ?? "Foundations" },
    };
  }
  return out;
}

/** A choice of a few named values is a segment; when the labels do not fit beside the field label it spans the full row. */
function optionArgType(values: readonly number[], label: (value: number) => string): Partial<DesignerArgType> {
  const labels = values.map(label);
  return {
    options: [...values],
    control: { type: "inline-radio", labels: Object.fromEntries(values.map((value, index) => [String(value), labels[index]!])) },
    ...(segmentsFit(labels) ? {} : { studioSegments: true, studioFullRow: true }),
  };
}

/** Leading field glyph (`layout-glyphs.tsx`) by foundation family, as in Figma's corner radius, stroke, opacity and gap fields. */
const FAMILY_GLYPH: Partial<Record<FoundationFamily, string>> = { radius: "radius", chamfer: "radius", slant: "slant", spacing: "gap", border: "stroke", opacity: "opacity", size: "size" };

const FAMILY_CATEGORY: Partial<Record<FoundationFamily, string>> = {
  radius: "Radius scale",
  chamfer: "Chamfer scale",
  slant: "Slant scale",
  spacing: "Spacing scale",
  size: "Control sizes",
  border: "Border widths",
  opacity: "Opacity scale",
  elevation: "Shadows",
  motion: "Motion",
  focus: "Focus ring",
  layer: "Layer order",
  breakpoint: "Breakpoints",
};

/** Arg key to foundation path for every control bound to a token. */
export function boundFoundationPaths(argTypes: Record<string, Pick<DesignerArgType, "studioToken">>): Record<string, string> {
  return Object.fromEntries(Object.entries(argTypes).flatMap(([key, type]) => type.studioToken ? [[key, type.studioToken]] : []));
}

/** The argTypes that belong to the story: bound keys are excluded so nothing leaks into `config.stories`. */
export function storyArgTypes<T extends Pick<DesignerArgType, "studioToken" | "studioTokenSlot" | "studioTokenRole" | "studioSpacingScale">>(argTypes: Record<string, T>): Record<string, T> {
  return Object.fromEntries(Object.entries(argTypes).filter(([, type]) => !type.studioToken && !type.studioTokenSlot && !type.studioTokenRole && !type.studioSpacingScale));
}

/**
 * Values the panel shows for bound keys. An override is the value; otherwise the design value, never "inherit". A
 * field's initial value is its design value while unedited and `undefined` once overridden, so the inline reset
 * icon shows exactly when an override exists.
 */
export function boundFoundationArgs(bound: Record<string, string>, overrides: FoundationOverrides | undefined, design: ReadonlyMap<string, FoundationValue>): { args: Record<string, unknown>; initialArgs: Record<string, unknown> } {
  const args: Record<string, unknown> = {};
  const initialArgs: Record<string, unknown> = {};
  for (const [key, path] of Object.entries(bound)) {
    const override = foundationValueAt(overrides, path);
    let effective = design.get(path);
    for (const field of FOUNDATION_FIELDS.values()) {
      if (field.type !== "dimension" || !field.grid || !path.startsWith(`${field.grid.prefix}.`)) continue;
      const base = design.get(field.path);
      const editedBase = foundationValueAt(overrides, field.path);
      if (typeof effective === "number" && typeof base === "number" && typeof editedBase === "number") {
        effective = gridStepValue(effective, { ...field.grid, base }, editedBase);
      }
    }
    args[key] = override ?? effective;
    initialArgs[key] = override === undefined ? effective : undefined;
  }
  return { args, initialArgs };
}

/** Errors in the stored draft (for example an imported order violation), keyed by arg key, shown beside the field. */
export function foundationFieldErrors(bound: Record<string, string>, issues: readonly Pick<ValidationIssue, "severity" | "path" | "message">[]): Record<string, string> {
  return Object.fromEntries(Object.entries(bound).flatMap(([key, path]) => {
    const issue = issues.find((candidate) => candidate.severity === "error" && candidate.path === `foundations.${path}`);
    return issue ? [[key, issue.message]] : [];
  }));
}

/** Warnings on stored foundations (for example a focus ring under 2px), keyed by arg key. They never block an edit or a save. */
export function foundationFieldWarnings(bound: Record<string, string>, issues: readonly Pick<ValidationIssue, "severity" | "path" | "message">[]): Record<string, string> {
  return Object.fromEntries(Object.entries(bound).flatMap(([key, path]) => {
    const issue = issues.find((candidate) => candidate.severity === "warning" && candidate.path === `foundations.${path}`);
    return issue ? [[key, issue.message]] : [];
  }));
}

const issueKey = (issue: { code: string; path: string }) => `${issue.code}|${issue.path}`;

/**
 * Checks an edit before it is applied: shape, bounds and step, then the cross-token rules against the foundations as
 * they stand. Errors on the edited field, and errors the edit would introduce elsewhere, reject it; problems already
 * present on other fields never block fixing this one.
 * Returns a message, or `undefined` when the value may be applied.
 */
export function checkFoundationEdit(path: string, value: unknown, context: {
  fields?: ReadonlyMap<string, FoundationField>;
  foundations: FoundationOverrides | undefined;
  tokens?: Readonly<Record<string, unknown>>;
  design?: ReadonlyMap<string, FoundationValue>;
}): string | undefined {
  const fields = context.fields ?? FOUNDATION_FIELDS;
  const field = fields.get(path);
  if (!field) return `"${path}" is not an editable foundation.`;
  if (field.type === "shadow" ? !isShadowValue(value) : field.type === "cubicBezier" ? !isBezierValue(value) : field.type === "color" ? typeof value !== "string" : typeof value !== "number" || !Number.isFinite(value)) {
    return field.type === "shadow" ? `${field.label}: expected 1–${field.maxLayers} shadow layers.` : field.type === "cubicBezier" ? `${field.label}: expected four numbers.` : field.type === "color" ? `${field.label}: enter a six-digit hex color.` : `${field.label}: enter a number.`;
  }
  const problem = checkFoundationValue(field, value);
  if (problem) return problem;
  const tokens = context.tokens ?? {};
  const known = new Set(validateFoundations({ foundations: context.foundations, tokens }, { foundations: fields }).map(issueKey));
  const candidate = withFoundationValue(context.foundations, path, sameFoundationValue(context.design?.get(path), value) ? undefined : (value as FoundationValue));
  return validateFoundations({ foundations: candidate, tokens }, { foundations: fields }).find((issue) => issue.severity === "error" && (issue.path === `foundations.${path}` || !known.has(issueKey(issue))))?.message;
}

/* Slot-bound controls ------------------------------------------------------------------------- */

/** Args are keyed by slot id (`control-shape` becomes `slot_control_shape`); `studioTokenSlot` keeps the real id. */
export const slotArgKey = (slotId: string): string => `slot_${slotId.replace(/[^a-z0-9]+/gi, "_")}`;

/**
 * argTypes for global token slots (approved shape choices, 10% opacity steps). A choice slot is a floating dropdown over
 * the slot's category (the manager adds glyphs and the real current choice); a step slot is the shared numeric input
 * with the slot's own bounds and step. Slots a design system does not expose are skipped.
 */
export function slotArgTypes(slotIds: readonly string[], ctx: { slots?: readonly TokenSlot[]; choices: { list(category: Choice["category"]): readonly Choice[] } }, options: { category: string; labels?: Readonly<Record<string, string>> }): Record<string, DesignerArgType> {
  const out: Record<string, DesignerArgType> = {};
  for (const id of slotIds) {
    const slot = ctx.slots?.find((candidate) => candidate.id === id);
    if (!slot) continue;
    const name = options.labels?.[id] ?? slot.label;
    if (slot.kind === "choice") {
      const choices = ctx.choices.list(slot.category);
      out[slotArgKey(id)] = {
        name,
        description: slot.description,
        options: choices.map((choice) => choice.id),
        control: { type: "select", labels: Object.fromEntries(choices.map((choice) => [choice.id, choice.label])) },
        studioFloatingDropdown: true,
        ...(slot.category === "spacing-scale" ? {
          studioSearchableDropdown: true,
          studioFieldIcon: "size",
          studioStepOrder: choices.map(choice => choice.id),
          studioOptionTokens: Object.fromEntries(choices.map(choice => [choice.id, choice.tokens["space"]!])),
        } : {}),
        studioTokenSlot: id,
        table: { category: options.category },
      };
    } else {
      out[slotArgKey(id)] = {
        name,
        description: slot.description,
        control: { type: "number", min: slot.min, max: slot.max, step: slot.step },
        studioUnit: slot.unit,
        ...(/opacity/.test(id) ? { studioFieldIcon: "opacity" } : {}),
        studioTokenSlot: id,
        table: { category: options.category },
      };
    }
  }
  return out;
}

/** Arg key to slot id for every control bound to a slot. */
export function boundSlotIds(argTypes: Record<string, Pick<DesignerArgType, "studioTokenSlot">>): Record<string, string> {
  return Object.fromEntries(Object.entries(argTypes).flatMap(([key, type]) => type.studioTokenSlot ? [[key, type.studioTokenSlot]] : []));
}

/** Same contract as `boundFoundationArgs`: the stored slot value, else the design value; initial value only while unedited. */
export function boundSlotArgs(bound: Record<string, string>, tokens: Readonly<Record<string, unknown>>, design: ReadonlyMap<string, string | number>): { args: Record<string, unknown>; initialArgs: Record<string, unknown> } {
  const args: Record<string, unknown> = {};
  const initialArgs: Record<string, unknown> = {};
  for (const [key, id] of Object.entries(bound)) {
    const stored = tokens[id];
    args[key] = stored ?? design.get(id);
    initialArgs[key] = stored === undefined ? design.get(id) : undefined;
  }
  return { args, initialArgs };
}

export interface SlotDesign {
  /** CSS box-shadow of a token-only elevation design value. */
  shadow?: string;
  /** The choice id or step the design gives; absent when no approved choice matches (then `label` is shown). */
  key?: string | number;
  label?: string;
  shape?: ShapeGlyph;
}

/**
 * What a slot shows while unedited: the approved choice whose roles resolve to the slot's targets, or the step the
 * target resolves to. `resolved` must be compiled without the slot's own value.
 */
export function slotDesign(slot: TokenSlot, resolved: ResolveResult, choices: readonly Choice[]): SlotDesign {
  const css = (path: string | undefined) => (path ? resolvedCssValue(resolved, path) : undefined);
  if (slot.kind === "step") {
    const value = Number(css(slot.target));
    const percent = Number.isFinite(value) ? Math.round(value * 100) : undefined;
    return percent === undefined ? {} : { key: percent };
  }
  const roles = Object.keys(slot.targets);
  const match = choices.find((choice) => roles.every((role) => choice.tokens[role] === undefined || css(choice.tokens[role]) === css(slot.targets[role])));
  if (match) return { key: match.id };
  if (slot.category === "elevation") {
    const shadow = css(slot.targets["shadow"]);
    return { label: "Custom", ...(shadow ? { shadow } : {}) };
  }
  if (slot.category === "spacing-scale") return { label: css(slot.targets["space"]) };
  const glyph = shapeGlyph(css(slot.targets["radius"]), css(slot.targets["corners"]), css(slot.targets["clip"]));
  return { label: css(slot.targets["radius"]) ?? "Custom", ...(glyph ? { shape: glyph } : {}) };
}

/** Option presentation for a choice slot: the live choices (registered shapes included), glyphs, descriptions and tooltips. */
export function slotChoicePresentation(choices: readonly Choice[], resolved: ResolveResult): Partial<DesignerArgType> {
  const presented = choices.map((choice) => [choice.id, choicePresentation(choice, resolved)] as const);
  const pick = <K extends "description" | "title" | "shape">(key: K) => Object.fromEntries(presented.flatMap(([id, p]) => (p[key] ? [[id, p[key]!]] : [])));
  const shapes = pick("shape") as Record<string, ShapeGlyph>;
  const shadows = Object.fromEntries(choices.flatMap(choice => {
    const path = choice.category === "elevation" ? choice.tokens["shadow"] : undefined;
    const value = path ? resolvedCssValue(resolved, path) : undefined;
    return value ? [[choice.id, value]] : [];
  }));
  return {
    ...(choices[0]?.category === "spacing-scale" ? {
      studioStepOrder: [...choices].sort((a, b) => parseFloat(resolvedCssValue(resolved, a.tokens["space"]!)!) - parseFloat(resolvedCssValue(resolved, b.tokens["space"]!)!)).map(choice => choice.id),
    } : {
      options: choices.map((choice) => choice.id),
      control: { type: "select", labels: Object.fromEntries(choices.map((choice) => [choice.id, choice.label])) },
    }),
    ...(Object.keys(shadows).length ? { studioOptionShadows: shadows } : {}),
    studioOptionDescriptions: pick("description") as Record<string, string>,
    studioOptionTokenNames: Object.fromEntries(presented.flatMap(([id, presentation]) => presentation.token ? [[id, presentation.token]] : [])),
    studioOptionTitles: pick("title") as Record<string, string>,
    ...(Object.keys(shapes).length ? { studioOptionShapes: shapes } : {}),
    ...(Object.keys(customChoiceGroups(choices)).length ? { studioOptionGroups: customChoiceGroups(choices) } : {}),
  };
}

/** Rejects a step outside the slot's bounds or off its step grid; choices must be approved for the slot's category. */
export function checkSlotEdit(slot: TokenSlot, value: unknown, choices: { get(id: string): Choice | undefined }): string | undefined {
  if (slot.kind === "choice") {
    const choice = typeof value === "string" ? choices.get(value) : undefined;
    return choice && choice.category === slot.category ? undefined : `${slot.label}: choose an approved ${slot.category}.`;
  }
  if (typeof value !== "number" || !Number.isFinite(value)) return `${slot.label}: enter a number.`;
  if (value < slot.min || value > slot.max) return `${slot.label}: ${value}${slot.unit} is outside ${slot.min}–${slot.max}${slot.unit}.`;
  if ((value - slot.min) % slot.step !== 0) return `${slot.label}: use steps of ${slot.step}${slot.unit} (${slot.min}–${slot.max}${slot.unit}).`;
  return undefined;
}

/** Live values for options bound to tokens: short values extend the label ("Base · 200ms"); every value joins the option description. */
export function optionTokenPresentation(type: DesignerArgType, resolved: ResolveResult): Partial<DesignerArgType> {
  const control = typeof type.control === "object" ? type.control : {};
  const labels: Record<string, string> = { ...control.labels };
  const descriptions: Record<string, string> = { ...type.studioOptionDescriptions };
  const triggerLabels: Record<string, string> = { ...type.studioOptionTriggerLabels };
  const swatches = { ...type.studioSwatches };
  for (const [option, path] of Object.entries(type.studioOptionTokens ?? {})) {
    const value = resolvedCssValue(resolved, path);
    if (type.studioCorner) {
      if (!value || !/^\d+(?:\.\d+)?px$/.test(value)) throw new Error(`Corner fields require a pixel dimension for ${path}.`);
      triggerLabels[option] = `${value.slice(0, -2)} · ${labels[option] ?? option}`;
    }
    if (!value) continue;
    descriptions[option] = `${path} · ${value}`;
    if (resolved.tokens.get(path)?.type === "color") swatches[option] = value;
    else if (value.length <= 10) labels[option] = `${labels[option] ?? option} · ${value}`;
  }
  return { studioOptionDescriptions: descriptions, studioOptionTokenNames: type.studioOptionTokens, studioSwatches: swatches, control: { ...control, labels }, ...(type.studioCorner ? { studioOptionTriggerLabels: triggerLabels } : {}) };
}

/* Control height roles ------------------------------------------------------------------------ */

/** Default semantic control heights remain editable through the existing Small/Medium/Large role controls. */
export const CONTROL_SIZE_ROLES = [
  { role: "semantic.size.control.sm", label: "Small height" },
  { role: "semantic.size.control.md", label: "Medium height" },
  { role: "semantic.size.control.lg", label: "Large height" },
] as const;
const DENSITY_LABEL: Record<string, string> = { compact: "Compact", comfortable: "Default", spacious: "Relaxed" };

/** Role-bound argTypes: `studioToken` is filled in by `resolveTokenRoles` from the default size tokens. */
export function controlSizeRoleArgTypes(ctx: { foundations?: ReadonlyMap<string, FoundationField> } = {}, options: { category?: string } = {}): Record<string, DesignerArgType> {
  const available = ctx.foundations ?? FOUNDATION_FIELDS;
  const sample = [...available.values()].find((field): field is Extract<FoundationField, { min: number }> => field.path.startsWith("size.control.") && "min" in field);
  if (!sample) return {};
  return Object.fromEntries(CONTROL_SIZE_ROLES.map(({ role, label }) => [foundationArgKey(role), {
    name: label,
    description: `${label}: the primitive control height this role uses in the current density.`,
    control: { type: "number", min: sample.min, max: sample.max, step: sample.step },
    studioUnit: sample.unit,
    studioFieldIcon: "size",
    studioTokenRole: role,
    table: { category: options.category ?? "Control sizes" },
  } satisfies DesignerArgType]));
}

/** `semantic.size.control.md` resolved to the primitive path it points at (`size.control.40`). */
const roleTarget = (result: ResolveResult | undefined, role: string): string | undefined => result?.tokens.get(role)?.aliasChain[1];

/**
 * Binds every `studioTokenRole` control to the default primitive its semantic token aliases. Roles that do not alias
 * an exposed foundation are dropped.
 */
export function resolveTokenRoles<T extends DesignerArgType>(types: Record<string, T>, byDensity: Readonly<Record<string, ResolveResult | undefined>>, density: string, fields: ReadonlyMap<string, FoundationField> = FOUNDATION_FIELDS): Record<string, T> {
  const out: Record<string, T> = {};
  for (const [key, type] of Object.entries(types)) {
    const role = type.studioTokenRole;
    if (!role) { out[key] = type; continue; }
    const target = roleTarget(byDensity[density], role);
    if (!target || !fields.has(target)) continue;
    const label = CONTROL_SIZE_ROLES.find((entry) => entry.role === role)?.label ?? type.name ?? role;
    const value = foundationDefaultValue(fields.get(target)!);
    const px = typeof value === "number" ? `${value}px` : target;
    const shared = Object.keys(byDensity).flatMap((other) => CONTROL_SIZE_ROLES
      .filter((entry) => roleTarget(byDensity[other], entry.role) === target && !(other === density && entry.role === role))
      .map((entry) => `${entry.label} in ${DENSITY_LABEL[other] ?? other} density`));
    out[key] = {
      ...type,
      studioToken: target,
      description: `${label} at Default density uses the ${px} step (${target}, through ${role}).`
        + (shared.length ? ` The same step is also used by ${shared.join(" and ")}.` : "")
        + ` Editing it changes ${target}${shared.length ? ", so those follow" : ""}.`,
    };
  }
  return out;
}

/**
 * Runtime dropdown values for one optional density override (a control height or horizontal padding Space index).
 * Default may pick any ladder value; Compact only values below its Default, Relaxed only values above. Options never
 * break Small < Medium < Large against the sibling values.
 */
export function densityOverridePresentation(
  meta: { kind: DensityOverrideKind; shift: DensityShift; size: "sm" | "md" | "lg" },
  systemDefaults: readonly [number, number, number],
  ladder: readonly number[],
  overrides: { default: readonly [number | undefined, number | undefined, number | undefined]; state: readonly [number | undefined, number | undefined, number | undefined] },
  current: unknown,
  format: (value: number) => { label: string; trigger: string; description: string },
): Partial<DesignerArgType> {
  const index = DENSITY_HEIGHT_SIZES.indexOf(meta.size);
  const defaults = meta.shift ? densityStepValues(meta.kind, 0, systemDefaults, ladder, overrides.default).values : systemDefaults;
  const peers = [...(meta.shift ? overrides.state : overrides.default)] as [number | undefined, number | undefined, number | undefined];
  peers[index] = undefined;
  const siblingValues = densityStepValues(meta.kind, meta.shift, defaults, ladder, peers).values;
  const options = [...new Set(ladder)].sort((a, b) => a - b).filter(value => {
    if (meta.shift < 0 ? value >= defaults[index]! : meta.shift > 0 ? value <= defaults[index]! : false) return false;
    if (index > 0 && value <= siblingValues[index - 1]!) return false;
    if (index < DENSITY_HEIGHT_SIZES.length - 1 && value >= siblingValues[index + 1]!) return false;
    return true;
  });
  const auto = densityAutoHeight(defaults[index]!, meta.shift, ladder);
  const autoText = format(auto).trigger;
  const autoRule = meta.shift ? `one step ${meta.shift < 0 ? "below" : "above"} Default` : "system Default";
  const currentIsValid = typeof current === "number" && options.includes(current);
  return {
    options,
    control: { type: "select", labels: Object.fromEntries(options.map(value => [String(value), format(value).label])) },
    studioDropdown: true,
    studioFloatingDropdown: true,
    studioSegments: false,
    studioFullRow: false,
    studioOptionDescriptions: Object.fromEntries(options.map(value => [String(value), format(value).description])),
    studioOptionTokenNames: Object.fromEntries(options.map(value => [String(value), `${meta.kind === "height" ? "size.control" : "space"}.${value}`])),
    studioOptionTriggerLabels: Object.fromEntries(options.map(value => [String(value), format(value).trigger])),
    studioDefaultPlaceholder: current === undefined,
    studioDefaultLabel: current === undefined ? autoText : currentIsValid ? undefined : `Invalid · ${typeof current === "number" ? format(current).trigger : String(current)}`,
    studioDefaultTitle: current === undefined
      ? `Auto · ${format(auto).label} · ${autoRule}`
      : currentIsValid ? undefined : `Invalid override · Auto is ${autoText}`,
  };
}
