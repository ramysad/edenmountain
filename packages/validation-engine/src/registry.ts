import {
  COMPONENT_SET,
  MODE_SETS,
  PRIMITIVE_SET,
  RAMP_STEPS,
  SEMANTIC_BASE_SET,
  flattenTokens,
  generateColorRamp,
  isHexColor,
  validateTokenDocument,
  type Choice,
  type ChoiceRegistry,
  type TokenGroup,
  type TokenSet,
} from "@uxms/token-registry";
import { FontRegistry, type FontDefinition } from "@uxms/typography-engine";
import { validateBrandIcon, type BrandIconDefinition } from "@uxms/icon-engine";
import type { IconLookup } from "@uxms/property-registry";
import { gradientRegistration, type GradientSnapshot } from "./gradients.js";

/**
 * Administrator-approved additions stored with a configuration. They extend the built-in
 * registries; built-in tokens, choices, fonts and icons can never be replaced.
 */
export interface RegistryExtensions {
  gradientSnapshot?: GradientSnapshot;
  /** New tokens under the `color`, `radius`, `geometry` or `gradient` roots. */
  tokens?: TokenGroup;
  choices?: Choice[];
  fonts?: FontDefinition[];
  icons?: BrandIconDefinition[];
}

export interface RegistryIssue {
  severity: "error" | "warning";
  code: string;
  path: string;
  message: string;
}

export interface AppliedRegistryExtensions {
  /** The extensions object these registries were built from (identity is used to skip re-applying). */
  source: RegistryExtensions;
  issues: RegistryIssue[];
  /** Token set inserted directly above the primitives when compiling. */
  tokens: TokenSet | undefined;
  /** Context before any extension was applied. */
  base: ExtensibleContext;
}

export interface ExtensibleContext {
  choices: ChoiceRegistry;
  fonts?: FontRegistry;
  icons?: IconLookup;
  registryExtensions?: AppliedRegistryExtensions;
}

export const EXTENSION_TOKEN_ROOTS = ["color", "radius", "geometry", "gradient"] as const;

const CONFIGURATION_ADMIN = { id: "approved-configuration", role: "admin" } as const;

const BUILT_IN_PATHS = new Set(
  [PRIMITIVE_SET, SEMANTIC_BASE_SET, MODE_SETS.light, MODE_SETS.dark, COMPONENT_SET].flatMap((set) => flattenTokens(set).map((t) => t.path)),
);

/** True when a token path is defined by the built-in token sets. */
export function isBuiltInTokenPath(path: string): boolean {
  return BUILT_IN_PATHS.has(path);
}

function extensionTokenPaths(tokens: TokenGroup | undefined): string[] {
  if (!tokens) return [];
  return flattenTokens({ id: "registry", layer: "primitive", label: "Registry", tokens }).map((t) => t.path);
}

/**
 * Applies extensions on top of the *unextended* context and reports every rejected entry.
 * Rejected entries are skipped so one bad registration never hides the rest.
 */
export function extendValidationContext<T extends ExtensibleContext>(ctx: T, extensions: RegistryExtensions | undefined): T {
  const base = (ctx.registryExtensions?.base ?? ctx) as T;
  if (!extensions) {
    const { registryExtensions: _applied, ...rest } = base;
    return rest as T;
  }
  const issues: RegistryIssue[] = [];
  if (extensions.gradientSnapshot) {
    try { gradientRegistration(extensions.gradientSnapshot); }
    catch (cause) { issues.push({ severity: "error", code: "registry:gradient", path: "registry.gradientSnapshot", message: (cause as Error).message }); }
  }

  let tokenSet: TokenSet | undefined;
  const tokenPaths = extensionTokenPaths(extensions.tokens);
  if (extensions.tokens) {
    for (const key of Object.keys(extensions.tokens)) {
      if (!key.startsWith("$") && !(EXTENSION_TOKEN_ROOTS as readonly string[]).includes(key)) {
        issues.push({ severity: "error", code: "registry:token-root", path: `registry.tokens.${key}`, message: `Registered tokens must live under ${EXTENSION_TOKEN_ROOTS.join(", ")}; "${key}" is not allowed` });
      }
    }
    for (const issue of validateTokenDocument(extensions.tokens)) {
      issues.push({ severity: issue.severity, code: `registry:${issue.code}`, path: `registry.tokens.${issue.path}`, message: issue.message });
    }
    for (const path of tokenPaths) {
      if (BUILT_IN_PATHS.has(path)) issues.push({ severity: "error", code: "registry:token-collision", path: `registry.tokens.${path}`, message: `"${path}" is a built-in token and cannot be redefined` });
    }
    if (!issues.some((i) => i.path.startsWith("registry.tokens") && i.severity === "error")) {
      tokenSet = { id: "registry.extensions", layer: "primitive", label: "Registered tokens", tokens: extensions.tokens };
    }
  }

  const known = new Set([...BUILT_IN_PATHS, ...(tokenSet ? tokenPaths : [])]);
  const choices = base.choices.clone();
  (extensions.choices ?? []).forEach((choice, index) => {
    try {
      choices.register(choice, CONFIGURATION_ADMIN, known);
    } catch (error) {
      issues.push({ severity: "error", code: "registry:choice", path: `registry.choices[${index}]`, message: (error as Error).message });
    }
  });

  let fonts = base.fonts;
  if (extensions.fonts?.length) {
    fonts = new FontRegistry(base.fonts?.list() ?? []);
    extensions.fonts.forEach((font, index) => {
      try {
        fonts!.register(font, CONFIGURATION_ADMIN);
      } catch (error) {
        issues.push({ severity: "error", code: "registry:font", path: `registry.fonts[${index}]`, message: (error as Error).message });
      }
    });
  }

  const brandAliases = new Set<string>();
  (extensions.icons ?? []).forEach((icon, index) => {
    const problems = validateBrandIcon(icon, { ignoreRegisteredBrandIcons: true });
    if (brandAliases.has(icon.alias)) problems.push(`Icon alias "${icon.alias}" is registered twice`);
    if (problems.length) issues.push({ severity: "error", code: "registry:icon", path: `registry.icons[${index}]`, message: problems.join("; ") });
    else brandAliases.add(icon.alias);
  });
  const baseIcons = base.icons;
  const icons: IconLookup | undefined = baseIcons
    ? { has: (alias) => brandAliases.has(alias) || baseIcons.has(alias) }
    : undefined;

  return {
    ...base,
    choices,
    ...(fonts ? { fonts } : {}),
    ...(icons ? { icons } : {}),
    registryExtensions: { source: extensions, issues, tokens: tokenSet, base },
  };
}

/* Builders used by administration tooling ------------------------------------------------- */

const ID = /^[a-z][a-z0-9-]{1,31}$/;

export class RegistrationError extends Error {
  override name = "RegistrationError";
}

function requireId(id: string, what: string) {
  if (!ID.test(id)) throw new RegistrationError(`${what} ids use 2–32 lowercase letters, digits or hyphens and start with a letter`);
}

/** A palette registration: an 11-step generated ramp plus its palette (or neutral) choice. */
export function paletteExtension(input: { id: string; label: string; base: string; neutral?: boolean }): RegistryExtensions {
  requireId(input.id, "Palette");
  if (!input.label.trim()) throw new RegistrationError("A palette needs a label");
  if (!isHexColor(input.base)) throw new RegistrationError("Base color must be a 6-digit hex value such as #1d4ed8");
  if (BUILT_IN_PATHS.has(`color.${input.id}.600`)) throw new RegistrationError(`"${input.id}" is a built-in palette`);
  const ramp = generateColorRamp(input.base);
  return {
    tokens: { color: { [input.id]: { $type: "color", ...Object.fromEntries(RAMP_STEPS.map((step) => [step, { $value: ramp[step] }])) } } },
    choices: [
      {
        id: input.neutral ? `neutral.${input.id}` : `palette.${input.id}`,
        category: input.neutral ? "neutral-palette" : "palette",
        label: input.label.trim(),
        description: `Registered ramp generated from ${input.base.toLowerCase()}.`,
        tokens: Object.fromEntries(RAMP_STEPS.map((step) => [step, `color.${input.id}.${step}`])),
        previewRole: input.neutral ? "500" : "600",
        tags: ["registered"],
      },
    ],
  };
}

export type ShapeRegistration = (
  | { id: string; label: string; kind: "radius"; px: number }
  | { id: string; label: string; kind: "corners"; corners: string; approximateRadius?: string }
  | { id: string; label: string; kind: "clip"; clip: string }
) & {
  /** Added from the Foundations > Shapes factors; menus list it under "Custom shapes". */
  custom?: boolean;
};

export const CUSTOM_SHAPE_TAG = "custom";

/** A shape registration: geometry tokens plus a shape choice that maps all four geometry roles. */
export function shapeExtension(input: ShapeRegistration): RegistryExtensions {
  requireId(input.id, "Shape");
  if (!input.label.trim()) throw new RegistrationError("A shape needs a label");
  let tokens: TokenGroup;
  let roles: Record<string, string>;
  let tags = ["geometry", "registered"];
  if (input.kind === "radius") {
    if (!Number.isFinite(input.px) || input.px < 0 || input.px > 64) throw new RegistrationError("Radius must be between 0 and 64px");
    tokens = { radius: { [input.id]: { $type: "dimension", $value: { value: input.px, unit: "px" } } } };
    roles = { radius: `radius.${input.id}`, corners: `radius.${input.id}`, clip: "geometry.clip.none", focusOffset: "semantic.focus.offset" };
    tags = ["registered"];
  } else if (input.kind === "corners") {
    tokens = { geometry: { corners: { [input.id]: { $type: "cornerRadius", $value: input.corners.trim() } } } };
    roles = { radius: input.approximateRadius ?? "radius.md", corners: `geometry.corners.${input.id}`, clip: "geometry.clip.none", focusOffset: "semantic.focus.offset" };
  } else {
    tokens = { geometry: { clip: { [input.id]: { $type: "clipPath", $value: input.clip.trim() } } } };
    roles = { radius: "radius.none", corners: "radius.none", clip: `geometry.clip.${input.id}`, focusOffset: "semantic.focus.inset" };
    tags = ["geometry", "clipped", "registered"];
  }
  const problems = validateTokenDocument(tokens);
  if (problems.length) throw new RegistrationError(problems.map((p) => p.message).join("; "));
  if (input.custom) tags = [...tags, CUSTOM_SHAPE_TAG];
  return {
    tokens,
    choices: [{ id: `shape.${input.id}`, category: "shape", label: input.label.trim(), description: input.custom ? "Custom shape from Foundations > Shapes." : "Registered shape.", tokens: roles, tags }],
  };
}

function deepMerge(a: TokenGroup, b: TokenGroup): TokenGroup {
  const out: TokenGroup = { ...a };
  for (const [key, value] of Object.entries(b)) {
    const existing = out[key];
    out[key] =
      existing && typeof existing === "object" && value && typeof value === "object" && !("$value" in value) && !("$value" in existing)
        ? deepMerge(existing as TokenGroup, value as TokenGroup)
        : value;
  }
  return out;
}

/** Adds `addition` to `current`; entries with the same id replace earlier ones. */
export function mergeRegistryExtensions(current: RegistryExtensions | undefined, addition: RegistryExtensions): RegistryExtensions {
  const byId = <T>(list: T[] | undefined, next: T[] | undefined, key: (item: T) => string) => {
    const map = new Map((list ?? []).map((item) => [key(item), item]));
    for (const item of next ?? []) map.set(key(item), item);
    return [...map.values()];
  };
  const merged: RegistryExtensions = {};
  if (addition.gradientSnapshot ?? current?.gradientSnapshot) merged.gradientSnapshot = addition.gradientSnapshot ?? current?.gradientSnapshot;
  const tokens = current?.tokens && addition.tokens ? deepMerge(current.tokens, addition.tokens) : (addition.tokens ?? current?.tokens);
  if (tokens) merged.tokens = tokens;
  const choices = byId(current?.choices, addition.choices, (c) => c.id);
  if (choices.length) merged.choices = choices;
  const fonts = byId(current?.fonts, addition.fonts, (f) => f.id);
  if (fonts.length) merged.fonts = fonts;
  const icons = byId(current?.icons, addition.icons, (i) => i.alias);
  if (icons.length) merged.icons = icons;
  return merged;
}

function removeTokenPaths(tokens: TokenGroup, paths: readonly string[]): TokenGroup | undefined {
  const clone = JSON.parse(JSON.stringify(tokens)) as TokenGroup;
  for (const path of paths) {
    const parts = path.split(".");
    const trail: TokenGroup[] = [clone];
    let node: TokenGroup | undefined = clone;
    for (const part of parts.slice(0, -1)) {
      node = node?.[part] as TokenGroup | undefined;
      if (!node) break;
      trail.push(node);
    }
    if (!node) continue;
    delete node[parts.at(-1)!];
    for (let i = trail.length - 1; i > 0; i--) {
      if (Object.keys(trail[i]!).every((k) => k.startsWith("$"))) delete trail[i - 1]![parts[i - 1]!];
    }
  }
  return Object.keys(clone).some((k) => !k.startsWith("$")) ? clone : undefined;
}

/** Removes a registered choice, font or icon, including tokens that only that choice used. */
export function removeRegistration(current: RegistryExtensions | undefined, kind: "choice" | "font" | "icon", id: string): RegistryExtensions | undefined {
  if (!current) return undefined;
  const next: RegistryExtensions = { ...current };
  if (kind === "choice") {
    const removed = current.choices?.find((c) => c.id === id);
    const choices = (current.choices ?? []).filter((c) => c.id !== id);
    if (choices.length) next.choices = choices;
    else delete next.choices;
    if (removed && current.tokens) {
      const stillUsed = new Set(choices.flatMap((c) => Object.values(c.tokens)));
      const own = new Set(extensionTokenPaths(current.tokens));
      const orphaned = Object.values(removed.tokens).filter((path) => own.has(path) && !stillUsed.has(path));
      const tokens = removeTokenPaths(current.tokens, orphaned);
      if (tokens) next.tokens = tokens;
      else delete next.tokens;
    }
  } else if (kind === "font") {
    const fonts = (current.fonts ?? []).filter((f) => f.id !== id);
    if (fonts.length) next.fonts = fonts;
    else delete next.fonts;
  } else {
    const icons = (current.icons ?? []).filter((i) => i.alias !== id);
    if (icons.length) next.icons = icons;
    else delete next.icons;
  }
  return Object.keys(next).length ? next : undefined;
}
