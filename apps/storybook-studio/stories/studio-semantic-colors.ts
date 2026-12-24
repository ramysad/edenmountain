import { wcagContrast } from "@uxms/token-registry";

type SemanticColorKind = "fill" | "text" | "border" | "focus" | "overlay";

type SemanticColorDefinition = {
  label: string;
  path: string;
  kind: SemanticColorKind;
  foregroundPath?: string;
  surfacePath?: string;
  /** Inactive UI is exempt from text contrast: its Aa keeps the real pairing and the role label uses `labelPath`. */
  labelPath?: string;
};

export type SemanticContrastLevel = "AAA" | "AA" | "AA Large" | "Fail";

/** WCAG 2.2 rating of what the tile shows: Aa text on its fill, text on its surface, or a border/ring (3:1 non-text). */
export type SemanticContrast = {
  ratio: number;
  level: SemanticContrastLevel;
  target: "text" | "non-text";
  /** Inactive UI is exempt from contrast requirements (WCAG 1.4.3 / 1.4.11). */
  exempt?: boolean;
  label: string;
};

export type SemanticColorSpecimen = SemanticColorDefinition & {
  value: string;
  foreground?: string;
  surface?: string;
  labelColor?: string;
  contrast?: SemanticContrast;
  /** Where the value sits on a palette scale ("Neutral 900", "Red 500 · 80%"), when it matches a compiled shade. */
  step?: string;
  foregroundStep?: string;
};

export type SemanticColorGroup = {
  label: string;
  specimens: SemanticColorSpecimen[];
};

type SemanticGroupDefinition = { label: string; definitions: SemanticColorDefinition[] };

const PAGE = "semantic.color.surface.page";
const TEXT = "semantic.color.text.primary";

// Under its palette colour a swatch only needs its role (bg, page...); the full path stays in its name.
const intent = (name: string): SemanticGroupDefinition => ({
  label: "Intent",
  definitions: [
    ...["bg", "bg-hover", "bg-active"].map((state) => ({ label: state, path: `semantic.color.${name}.${state}`, kind: "fill" as const, foregroundPath: `semantic.color.${name}.fg` })),
    ...["subtle", "subtle-hover"].map((state) => ({ label: state, path: `semantic.color.${name}.${state}`, kind: "fill" as const, foregroundPath: `semantic.color.${name}.text` })),
    ...["border-subtle", "border"].map((role) => ({ label: role, path: `semantic.color.${name}.${role}`, kind: "border" as const, surfacePath: PAGE, foregroundPath: TEXT })),
  ],
});
const surface = (name: string, foregroundPath = TEXT): SemanticColorDefinition => ({ label: name, path: `semantic.color.surface.${name}`, kind: "fill", foregroundPath });
const text = (name: string, surfacePath = PAGE): SemanticColorDefinition => ({ label: name, path: `semantic.color.text.${name}`, kind: "text", surfacePath });
const border = (name: string): SemanticColorDefinition => ({ label: name, path: `semantic.color.border.${name}`, kind: "border", surfacePath: "semantic.color.surface.raised", foregroundPath: TEXT });
const overlay = (name: string): SemanticColorDefinition => ({ label: name, path: `semantic.color.overlay.${name}`, kind: "overlay", surfacePath: PAGE });

/**
 * The semantic roles each palette seed feeds, keyed by the seed token. Roles follow the primitive their theme aliases
 * (`surface.accent-subtle` → `brand.accent`, `text.primary` → `brand.neutral`, `overlay.scrim` → `color.slate`), so
 * each previews beneath the shades and opacities it is built from.
 */
const SEED_SEMANTICS: Record<string, SemanticGroupDefinition[]> = {
  "brand.accent.500": [
    intent("accent"),
    { label: "Surfaces", definitions: [surface("accent-subtle")] },
    { label: "Text & icons", definitions: [text("accent")] },
    { label: "Overlay", definitions: [overlay("tint")] },
  ],
  "brand.neutral.500": [
    intent("neutral"),
    { label: "Surfaces", definitions: [...["page", "raised", "sunken", "sunken-hover", "glass", "level-1", "level-2", "level-3", "level-4", "level-5"].map((name) => surface(name)), surface("inverse", "semantic.color.text.inverse")] },
    { label: "Text & icons", definitions: [...["primary", "secondary", "muted", "placeholder"].map((name) => text(name)), text("inverse", "semantic.color.surface.inverse")] },
    { label: "Borders", definitions: ["default", "strong", "input", "field", "field-hover"].map(border) },
    { label: "Disabled", definitions: [
      { label: "bg", path: "semantic.color.disabled.bg", kind: "fill", foregroundPath: "semantic.color.disabled.fg", labelPath: TEXT },
      { label: "border", path: "semantic.color.disabled.border", kind: "border", surfacePath: "semantic.color.disabled.bg", foregroundPath: "semantic.color.disabled.fg", labelPath: TEXT },
    ] },
  ],
  "color.slate.500": [{ label: "Overlay", definitions: [overlay("scrim")] }],
  "color.green.500": [intent("success")],
  "color.amber.500": [intent("warning")],
  "color.red.500": [intent("danger")],
  "semantic.color.focus.ring": [{ label: "Focus", definitions: [{ label: "ring", path: "semantic.color.focus.ring", kind: "focus", surfacePath: "semantic.color.surface.raised", foregroundPath: TEXT }] }],
};

const hex = (value: string) => /^#([\da-f]{6}|[\da-f]{8})$/i.test(value) ? value.toLowerCase() : undefined;

/** Flattens a translucent colour (`#ffffffcc`) onto an opaque backdrop so its contrast reflects what is seen. */
function composite(value: string, backdrop?: string): string | undefined {
  const color = hex(value);
  if (!color || color.length === 7) return color;
  const base = backdrop && hex(backdrop);
  if (!base || base.length !== 7) return undefined;
  const alpha = parseInt(color.slice(7), 16) / 255;
  return `#${[1, 3, 5].map((i) => Math.round(parseInt(color.slice(i, i + 2), 16) * alpha + parseInt(base.slice(i, i + 2), 16) * (1 - alpha)).toString(16).padStart(2, "0")).join("")}`;
}

function rate(foreground: string | undefined, background: string | undefined, target: SemanticContrast["target"], exempt: boolean): SemanticContrast | undefined {
  if (!foreground || !background) return undefined;
  // WCAG thresholds apply to the exact ratio; only the displayed value is rounded.
  const exact = wcagContrast(foreground, background);
  const ratio = Math.floor(exact * 100) / 100;
  const level: SemanticContrastLevel = target === "non-text"
    ? (exact >= 3 ? "AA" : "Fail")
    : exact >= 7 ? "AAA" : exact >= 4.5 ? "AA" : exact >= 3 ? "AA Large" : "Fail";
  const label = `${level}${target === "non-text" ? " non-text" : ""} · ${ratio.toFixed(2)}:1${exempt ? " · exempt when disabled" : ""}`;
  return { ratio, level, target, ...(exempt ? { exempt } : {}), label };
}

function contrastOf(specimen: SemanticColorSpecimen, page: string | undefined): SemanticContrast | undefined {
  const exempt = Boolean(specimen.labelPath);
  const surface = specimen.surface && composite(specimen.surface, page);
  if (specimen.kind === "fill") {
    const fill = composite(specimen.value, page);
    return rate(specimen.foreground && composite(specimen.foreground, fill), fill, "text", exempt);
  }
  if (specimen.kind === "text") return rate(composite(specimen.value, surface), surface, "text", exempt);
  if (specimen.kind === "border" || specimen.kind === "focus") return rate(composite(specimen.value, surface), surface, "non-text", exempt);
  return undefined;
}

const resolveDefinitions = (definitions: SemanticColorDefinition[], resolve: (path: string) => string | undefined): SemanticColorSpecimen[] =>
  definitions.flatMap((definition) => {
    const value = resolve(definition.path);
    const foreground = definition.foregroundPath && resolve(definition.foregroundPath);
    const surface = definition.surfacePath && resolve(definition.surfacePath);
    const labelColor = definition.labelPath && resolve(definition.labelPath);
    if (!value || (definition.foregroundPath && !foreground) || (definition.surfacePath && !surface)) return [];
    const specimen: SemanticColorSpecimen = { ...definition, value, ...(foreground ? { foreground } : {}), ...(surface ? { surface } : {}), ...(labelColor ? { labelColor } : {}) };
    const contrast = contrastOf(specimen, resolve(PAGE));
    return [contrast ? { ...specimen, contrast } : specimen];
  });

type ScaleColor = { token?: string; name?: string; value?: string; shades?: Record<string, string> };

/** Names a value by its place on the palette scales, preferring the colour the role is built from. */
function scaleStepNamer(colors: ScaleColor[]) {
  const entries = (color: ScaleColor): [string, string][] => color.shades
    ? Object.entries(color.shades).map(([step, value]) => [value.toLowerCase(), `${color.name} ${step}`])
    : color.value && color.name ? [[color.value.toLowerCase(), color.name]] : [];
  const all = new Map<string, string>();
  for (const color of colors) for (const [value, name] of entries(color)) if (!all.has(value)) all.set(value, name);
  return (value: string | undefined, own: ScaleColor) => {
    const color = value && hex(value);
    if (!color) return undefined;
    const base = color.slice(0, 7);
    const name = new Map(entries(own)).get(base) ?? all.get(base);
    if (!name) return undefined;
    return color.length === 9 ? `${name} · ${Math.round(parseInt(color.slice(7), 16) / 2.55)}%` : name;
  };
}

/** Adds the resolved semantic roles (`semantics`) a palette seed feeds; colours without roles are unchanged. */
export function withSemanticRoles<T extends ScaleColor>(colors: T[], resolve: (path: string) => string | undefined): (T & { semantics?: SemanticColorGroup[] })[] {
  const stepOf = scaleStepNamer(colors);
  return colors.map((color) => {
    const groups = (color.token ? SEED_SEMANTICS[color.token] ?? [] : []).flatMap(({ label, definitions }) => {
      const specimens = resolveDefinitions(definitions, resolve).map((specimen) => {
        const step = stepOf(specimen.value, color);
        const foregroundStep = stepOf(specimen.foreground, color);
        return { ...specimen, ...(step ? { step } : {}), ...(foregroundStep ? { foregroundStep } : {}) };
      });
      return specimens.length ? [{ label, specimens }] : [];
    });
    return groups.length ? { ...color, semantics: groups } : color;
  });
}
