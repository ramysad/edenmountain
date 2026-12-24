import { FOUNDATION_FIELDS, RADIUS_BASE_PATH, SPACE_UNIT_PATH, flattenFoundations, foundationValueProblem, gridStepValue, type FoundationField, type FoundationFamily, type FoundationShadowLayer, type FoundationValue } from "@uxms/token-registry";

export type NativeFoundationSystem = "solid";

/**
 * One row of the declarative foundation to native-variable table. `path` is the allow-list token path the Studio
 * foundation inspector edits; `vars` are the real CSS custom properties of the source system that receive the value;
 * `source` is the value the source token files give (the design value, also checked against the token JSON by a test).
 * Anything not listed here has no real native target: it is unsupported and hidden for that system.
 */
export interface NativeFoundationEntry {
  path: string;
  vars: readonly string[];
  source: string;
  /** Row label when the native token name reads better than the Studio one. */
  label?: string;
}

const solid = (path: string, vars: string | readonly string[], source: string, label?: string): NativeFoundationEntry =>
  ({ path, vars: typeof vars === "string" ? [vars] : vars, source, ...(label ? { label } : {}) });

const SOLID_SPACE: ReadonlyArray<[string, string, string]> = [
  ["1", "4px", "half"], ["2", "8px", "1x"], ["3", "12px", "1-5x"], ["4", "16px", "2x"], ["5", "20px", ""], ["6", "24px", "3x"],
  ["8", "32px", "4x"], ["10", "40px", "5x"], ["12", "48px", "6x"], ["16", "64px", "8x"],
];

export const NATIVE_FOUNDATION_TABLE: Record<NativeFoundationSystem, readonly NativeFoundationEntry[]> = {
  solid: [
    solid(RADIUS_BASE_PATH, [], "4px", "Base radius"),
    solid("radius.sm", "--radius-sm", "4px"),
    solid("radius.md", "--radius-md", "8px"),
    solid("radius.lg", "--radius-lg", "12px"),
    solid("radius.xl", "--radius-xl", "16px"),
    solid(SPACE_UNIT_PATH, [], "4px", "Base unit"),
    ...SOLID_SPACE.map(([step, source, alias]) => solid(`space.${step}`, alias ? [`--space-${step}`, `--space-${alias}`] : `--space-${step}`, source)),
    solid("border.width.thin", "--border-width-thin", "1px"),
    solid("border.width.thick", "--border-width-thick", "2px"),
    solid("shadow.level-1", "--effect-shadow-sm", "0 1px 2px 0 rgba(0, 0, 0, 0.05)", "Small shadow (level 1)"),
    solid("shadow.level-3", "--effect-shadow-md", "0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)", "Medium shadow (level 3)"),
    solid("shadow.level-5", "--effect-shadow-lg", "0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -2px rgba(0, 0, 0, 0.05)", "Large shadow (level 5)"),
    solid("semantic.focus.width", "--focus-ring-width", "2px"),
    solid("semantic.focus.offset", "--focus-ring-offset", "4px"),
  ],
};

export type NativeFontRole = "expressive" | "informative";

/**
 * The family Solid renders when no font is chosen: the first family of its `font.family.*` stack, per script.
 * The Typography panel shows these as the unedited value instead of Studio's theme fonts.
 */
export const NATIVE_SOURCE_FONTS: Record<NativeFoundationSystem, Record<"latin" | "arabic", Record<NativeFontRole, string>>> = {
  solid: { latin: { expressive: "Playfair Display", informative: "system-ui" }, arabic: { expressive: "Amiri", informative: "Cairo" } },
};

/** Source variables that the preview may set although they are not generated from a token file. */
export const NATIVE_EXTRA_VARIABLES: Record<NativeFoundationSystem, readonly string[]> = {
  solid: ["--focus-ring-width", "--focus-ring-offset"],
};

/* Value conversion ---------------------------------------------------------------------------- */

const round = (n: number) => Math.round(n * 1e4) / 1e4;
const hex2 = (n: number) => Math.round(Math.min(255, Math.max(0, n))).toString(16).padStart(2, "0");

function parseColor(text: string): string | undefined {
  const hex = /^#([\da-f]{6})([\da-f]{2})?$/i.exec(text);
  if (hex) return text.toLowerCase();
  const rgba = /^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*(?:,\s*([\d.]+)\s*)?\)$/i.exec(text);
  if (!rgba) return undefined;
  const alpha = rgba[4] === undefined ? 1 : Number(rgba[4]);
  return `#${hex2(Number(rgba[1]))}${hex2(Number(rgba[2]))}${hex2(Number(rgba[3]))}${alpha < 1 ? hex2(alpha * 255) : ""}`;
}

const splitTop = (text: string, separator: string): string[] => {
  const parts: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < text.length; i++) {
    if (text[i] === "(") depth++;
    else if (text[i] === ")") depth--;
    else if (text[i] === separator && depth === 0) { parts.push(text.slice(start, i).trim()); start = i + 1; }
  }
  parts.push(text.slice(start).trim());
  return parts.filter(Boolean);
};

/** `0 4px 6px -1px rgba(0, 0, 0, 0.1), …` as editable layers; `undefined` when the source uses a form the editor cannot hold. */
export function parseBoxShadow(text: string): FoundationShadowLayer[] | undefined {
  const layers: FoundationShadowLayer[] = [];
  for (const part of splitTop(text, ",")) {
    const words = splitTop(part, " ");
    const inset = words[0] === "inset";
    const rest = inset ? words.slice(1) : words;
    const color = parseColor(rest.at(-1) ?? "");
    const lengths = rest.slice(0, -1).map((word) => /^-?[\d.]+(?:px)?$/.test(word) ? parseFloat(word) : NaN);
    if (!color || lengths.length < 2 || lengths.length > 4 || lengths.some(Number.isNaN)) return undefined;
    layers.push({ x: lengths[0]!, y: lengths[1]!, blur: lengths[2] ?? 0, spread: lengths[3] ?? 0, color, ...(inset ? { inset: true } : {}) });
  }
  return layers.length ? layers : undefined;
}

const cssShadow = (layers: readonly FoundationShadowLayer[]) =>
  layers.map((l) => `${l.inset ? "inset " : ""}${l.x}px ${l.y}px ${l.blur}px ${l.spread}px ${l.color}`).join(", ");

/** The source value in the field's units (px, ms, layers, bezier), or `undefined` when it cannot be represented. */
export function nativeDesignValue(field: FoundationField, source: string): FoundationValue | undefined {
  switch (field.type) {
    case "dimension": {
      const match = /^(-?[\d.]+)(px|rem)$/.exec(source);
      if (!match) return undefined;
      const value = Number(match[1]);
      return field.unit === match[2] ? value : match[2] === "rem" ? round(value * 16) : round(value / 16);
    }
    case "duration": {
      const match = /^([\d.]+)(ms|s)$/.exec(source);
      return match ? (match[2] === "s" ? round(Number(match[1]) * 1000) : Number(match[1])) : undefined;
    }
    case "cubicBezier": {
      const match = /^cubic-bezier\(([^)]+)\)$/.exec(source);
      const numbers = match?.[1]?.split(",").map(Number);
      return numbers?.length === 4 && numbers.every(Number.isFinite) ? (numbers as [number, number, number, number]) : undefined;
    }
    case "shadow":
      return parseBoxShadow(source);
    default:
      return undefined;
  }
}

/** CSS text for a foundation value, in the unit the source token uses (rem stays rem). */
export function nativeCssValue(field: FoundationField, value: FoundationValue, source: string): string | undefined {
  switch (field.type) {
    case "dimension": return /rem$/.test(source) ? `${round((value as number) / 16)}rem` : `${value}px`;
    case "duration": return `${value}ms`;
    case "cubicBezier": return `cubic-bezier(${(value as number[]).join(", ")})`;
    case "shadow": return cssShadow(value as FoundationShadowLayer[]);
    default: return undefined;
  }
}

/* Per-system views ---------------------------------------------------------------------------- */

const cache = new Map<NativeFoundationSystem, ReadonlyMap<string, FoundationField>>();

/** The allow-list restricted to fields with a real native variable, each carrying the source's design value. */
export function nativeFoundationFields(system: NativeFoundationSystem): ReadonlyMap<string, FoundationField> {
  let fields = cache.get(system);
  if (!fields) {
    const entries: Array<[string, FoundationField]> = [];
    for (const entry of NATIVE_FOUNDATION_TABLE[system]) {
      const base = FOUNDATION_FIELDS.get(entry.path);
      if (!base) throw new Error(`${system}: "${entry.path}" is not an allow-listed foundation`);
      const design = nativeDesignValue(base, entry.source);
      if (design === undefined) throw new Error(`${system}: cannot read the source value "${entry.source}" of ${entry.path}`);
      entries.push([entry.path, Object.freeze({ ...base, ...(entry.label ? { label: entry.label } : {}), design } as FoundationField)]);
    }
    cache.set(system, (fields = new Map(entries)));
  }
  return fields;
}

export function nativeFoundationFamilies(system: NativeFoundationSystem): FoundationFamily[] {
  return [...new Set([...nativeFoundationFields(system).values()].map((field) => field.family))];
}

/** Source variable to CSS value for every valid saved foundation this system maps; invalid or read-only values are skipped. */
export function nativeFoundationOverrides(system: NativeFoundationSystem, foundations: unknown): Record<string, string> {
  const fields = nativeFoundationFields(system);
  const table = NATIVE_FOUNDATION_TABLE[system];
  const out: Record<string, string> = {};
  for (const [path, value] of flattenFoundations(foundations, fields)) {
    const field = fields.get(path);
    const entry = table.find((candidate) => candidate.path === path);
    if (!field || !entry || field.editable === false || foundationValueProblem(field, value) !== undefined) continue;
    if (field.type === "dimension" && field.grid && typeof field.design === "number") {
      // A grid base re-derives every native step of its scale from the source design ratio.
      const grid = { prefix: field.grid.prefix, base: field.design };
      for (const step of table) {
        const stepField = fields.get(step.path);
        if (!stepField || !step.path.startsWith(`${grid.prefix}.`) || typeof stepField.design !== "number") continue;
        const css = nativeCssValue(stepField, gridStepValue(stepField.design, grid, value as number), step.source);
        if (css) for (const name of step.vars) out[name] = css;
      }
      continue;
    }
    const css = nativeCssValue(field, value as FoundationValue, entry.source);
    if (css) for (const name of entry.vars) out[name] = css;
  }
  return out;
}
