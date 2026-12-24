import { INHERIT, type PropertyDefinition, type PropertyValue } from "@uxms/property-registry";
import { compileTheme, effectiveProperties, type StudioContext } from "@uxms/configuration-compiler";
import { resolvedCssValue, type ResolveResult } from "@uxms/token-resolver";
import { ICON_ALIASES } from "@uxms/icon-engine";
import type { Choice, ChoiceCategory } from "@uxms/token-registry";
import type { StudioConfiguration } from "@uxms/validation-engine";

/*
 * The Studio never shows "inherit". When a layer leaves a property unset, its controls show the value the design
 * gives instead: choice and option labels, colours with their resolved value, steps with their unit, or the
 * resolved value of the token the component property writes to.
 */

const COLOR_CATEGORIES = new Set(["palette", "neutral-palette", "tone", "surface"]);

export function cssPixels(value: string | undefined): number | undefined {
  const match = value && /^(-?\d*\.?\d+)(px|rem)?$/.exec(value.trim());
  if (!match) return undefined;
  const amount = Number(match[1]) * (match[2] === "rem" ? 16 : 1);
  return Number.isFinite(amount) ? Math.round(amount * 100) / 100 : undefined;
}

/** The component token a property writes to (component.<id>.<first bound role>), when it writes one. */
export function boundTokenPath(componentId: string | undefined, property: string, ctx: StudioContext): string | undefined {
  if (!componentId) return undefined;
  const binds = ctx.components.get(componentId)?.properties.find((p) => p.property === property)?.binds;
  const role = binds ? Object.values(binds)[0] : undefined;
  return role ? `component.${componentId}.${role}` : undefined;
}

/** A property value as the design shows it. An unset value resolves through the property's component token. */
export function describeValue(def: PropertyDefinition, value: PropertyValue | undefined, ctx: StudioContext, resolved?: ResolveResult, tokenPath?: string): string | undefined {
  if (value === undefined || value === INHERIT) {
    const css = resolved && tokenPath ? resolvedCssValue(resolved, tokenPath) : undefined;
    return tokenPath ? `${tokenPath}${css ? ` · ${css}` : ""}` : undefined;
  }
  switch (def.kind) {
    case "choice": {
      const choice = ctx.choices.get(String(value));
      if (!choice) return String(value);
      const role = choice.previewRole ?? (choice.tokens["bg"] ? "bg" : Object.keys(choice.tokens)[0]);
      const path = role ? choice.tokens[role] : undefined;
      const css = resolved && path && COLOR_CATEGORIES.has(choice.category) ? resolvedCssValue(resolved, path) : undefined;
      return css ? `${choice.label} (${css})` : choice.label;
    }
    case "enum":
      return def.options.find((o) => o.value === value)?.label ?? String(value);
    case "step":
      return `${String(value)}${def.unit}`;
    case "boolean":
      return value === true ? "On" : "Off";
    case "icon":
      return value === "none" ? "None" : ICON_ALIASES.find((a) => a.alias === value)?.label ?? String(value);
    case "text":
      return String(value);
  }
}

/** Label for "no value at this layer" in the Studio layer editor: the value the design gives. */
export function designValueLabel(real: string | undefined): string {
  return real ? `${real} · design value` : "Design value";
}

/** The value each property of a component shows under the profile's default theme, with nothing authored. */
export function designDefaults(componentId: string, ctx: StudioContext): Record<string, string | undefined> {
  const component = ctx.components.require(componentId);
  const themeId = defaultThemeId(ctx);
  if (!themeId) return {};
  const effective = effectiveProperties(component, themeId, undefined, {}, ctx);
  const resolved = defaultThemeResolution(ctx);
  return Object.fromEntries(component.properties.map((p) => [p.property, describeValue(ctx.properties.require(p.property), effective[p.property]?.value, ctx, resolved, boundTokenPath(componentId, p.property, ctx))]));
}

/* Presentation helpers for the Controls inspector --------------------------------------------- */

/** Choice categories previewed with a colour (or gradient) swatch. */
export const SWATCH_CHOICE_CATEGORIES = new Set(["palette", "neutral-palette", "tone", "surface", "gradient", "overlay"]);

/** A small, scaled preview of a shape choice: corner radius and/or clip path. */
export interface ShapeGlyph {
  borderRadius?: string;
  clipPath?: string;
  /** Drawn in a square box, so a circular crop reads as a circle rather than a pill. */
  square?: boolean;
}

/** The value the design gives a property when no instance value is chosen. */
export interface DesignDefault {
  /** The effective value when it is a concrete choice id / enum value / boolean / number / alias. */
  key?: PropertyValue;
  /** Exact resolved choice match, without turning an inherited value into an authored choice. */
  choiceKey?: string;
  /** Component token the property writes to, when the default is token-only. */
  token?: string;
  /** Resolved value of `token`. */
  value?: string;
  /** Concise trigger label for a token-only default, e.g. "9999px". */
  label?: string;
  /** Foundation token the default resolves through when no choice matches it, e.g. "semantic.padding.inset-md". */
  foundation?: string;
  swatch?: string;
  shape?: ShapeGlyph;
}

const defaultResolutions = new WeakMap<StudioContext, ResolveResult | null>();

function defaultThemeId(ctx: StudioContext): string | undefined {
  return ctx.themes.some((t) => t.id === ctx.profile.defaultTheme) ? ctx.profile.defaultTheme! : ctx.themes[0]?.id;
}

/** The profile's default theme in light mode, compiled once per context for static presentation. */
export function defaultThemeResolution(ctx: StudioContext): ResolveResult | undefined {
  if (!defaultResolutions.has(ctx)) {
    const themeId = defaultThemeId(ctx);
    let resolved: ResolveResult | null = null;
    try {
      resolved = themeId ? compileTheme({ themeId, mode: "light", density: "comfortable" }, undefined, ctx) : null;
    } catch {
      resolved = null;
    }
    defaultResolutions.set(ctx, resolved);
  }
  return defaultResolutions.get(ctx) ?? undefined;
}

/** The token a choice is previewed with (its preview role, its background, or its first token). */
export function choicePreviewToken(choice: Choice): string | undefined {
  const role = choice.previewRole ?? (choice.tokens["bg"] ? "bg" : Object.keys(choice.tokens)[0]);
  return role ? choice.tokens[role] : undefined;
}

/** Lengths shrink so a 22×16px glyph still tells shapes apart; percentages and `none` stay as they are. */
function scaleLengths(value: string, factor = 0.4): string {
  return value.replace(/(-?\d*\.?\d+)(px|rem)\b/g, (_, amount: string, unit: string) => {
    const px = Number(amount) * (unit === "rem" ? 16 : 1);
    return `${Math.min(Math.round(px * factor * 10) / 10, 999)}px`;
  });
}

export function shapeGlyph(radius: string | undefined, corners: string | undefined, clip: string | undefined): ShapeGlyph | undefined {
  const corner = corners && corners !== "none" ? corners : radius;
  const glyph: ShapeGlyph = {
    ...(corner ? { borderRadius: scaleLengths(corner) } : {}),
    ...(clip && clip !== "none" ? { clipPath: scaleLengths(clip) } : {}),
    ...(clip?.startsWith("circle(") ? { square: true } : {}),
  };
  return glyph.borderRadius || glyph.clipPath ? glyph : undefined;
}

export interface ChoicePresentation {
  token?: string;
  description?: string;
  title?: string;
  swatch?: string;
  shape?: ShapeGlyph;
  /** Short resolved corner value shown beside a shape's name ("8px", "50%"). */
  value?: string;
}

/** Token name first, resolved value second, for a choice option's description, tooltip and preview. */
/** Menu sections for choices added in the Studio: custom shapes are listed after the built-in ones under "Custom shapes". */
export function customChoiceGroups(choices: readonly Choice[]): Record<string, string> {
  return Object.fromEntries(choices.flatMap(choice => choice.category === "shape" && choice.tags?.includes("custom") ? [[choice.id, "Custom shapes"]] : []));
}

export function choicePresentation(choice: Choice, resolved?: ResolveResult): ChoicePresentation {
  const css = (path: string | undefined) => (resolved && path ? resolvedCssValue(resolved, path) : undefined);
  const line = (path: string | undefined) => (path ? `${path}${css(path) ? ` · ${css(path)}` : ""}` : undefined);
  if (choice.category === "shape") {
    const { radius, corners, clip } = choice.tokens;
    const clipped = clip && css(clip) && css(clip) !== "none";
    const circular = Boolean(clipped && css(clip)!.startsWith("circle("));
    const shaped = corners && corners !== radius;
    const description = circular ? `${line(radius)} · ${clip}` : clipped ? clip : shaped ? line(corners) : line(radius);
    const corner = clipped ? (circular ? css(radius) : undefined) : css(shaped ? corners : radius);
    return {
      ...(corner && corner.length <= 12 ? { value: corner } : {}),
      ...(circular || !clipped && !shaped ? (radius ? { token: radius } : {}) : clipped ? { token: clip } : { token: corners }),
      ...(description ? { description } : {}),
      title: [`${choice.label}${description ? ` · ${description}` : ""}`, choice.description].filter(Boolean).join("\n"),
      ...(shapeGlyph(css(radius), css(corners), css(clip)) ? { shape: shapeGlyph(css(radius), css(corners), css(clip))! } : {}),
    };
  }
  const token = choicePreviewToken(choice);
  const description = line(token);
  const value = css(token);
  return {
    ...(token ? { token } : {}),
    ...(description ? { description } : {}),
    title: [`${choice.label}${description ? ` · ${description}` : ""}`, choice.description].filter(Boolean).join("\n"),
    ...(value && SWATCH_CHOICE_CATEGORIES.has(choice.category) ? { swatch: value } : {}),
    // Spacing steps keep their short label and show the resolved value beside it ("SM · 12px").
    ...(value && choice.category === "spacing" && value.length <= 12 ? { value } : {}),
  };
}

/**
 * A concise label for a token-only value. A short value that an approved choice resolves to names that choice
 * ("Pill · 9999px"); a long one shows the choice name alone, or the gradient kind and angle; otherwise the raw value.
 */
export function conciseValue(value: string, matches: string | undefined): string {
  if (value.length <= 18) return matches ? `${matches} · ${value}` : value;
  if (matches) return matches;
  const gradient = /^(linear|radial|conic)-gradient\(\s*([^,]*deg)?/i.exec(value);
  if (gradient) return [gradient[1]![0]!.toUpperCase() + gradient[1]!.slice(1).toLowerCase(), gradient[2]].filter(Boolean).join(" · ");
  return `${value.slice(0, 17).trimEnd()}…`;
}

/**
 * The effective design default of one component property under a theme and the Studio configuration. A concrete
 * value is returned as its option key; a token-only default (the property writes a component token that the theme
 * resolves) is returned with that token, its resolved value and a concise label, so the Controls show real values.
 */
export function designDefault(componentId: string, property: string, ctx: StudioContext, options: {
  resolved?: ResolveResult; themeId?: string; configuration?: StudioConfiguration;
} = {}): DesignDefault {
  const component = ctx.components.get(componentId);
  const def = ctx.properties.get(property);
  const themeId = options.themeId ?? defaultThemeId(ctx);
  if (!component || !def || !themeId) return {};
  const value = effectiveProperties(component, themeId, options.configuration, {}, ctx)[property]?.value;
  if (value !== undefined && value !== INHERIT) return { key: value };
  const resolved = options.resolved ?? defaultThemeResolution(ctx);
  const token = boundTokenPath(componentId, property, ctx);
  const css = resolved && token ? resolvedCssValue(resolved, token) : undefined;
  if (!token || !css) return token ? { token } : {};
  if (def.kind === "step") {
    const number = Number(css);
    const key = Number.isFinite(number) ? (def.unit === "%" && number >= 0 && number <= 1 ? Math.round(number * 100) : number) : undefined;
    return { token, value: css, ...(key !== undefined ? { key } : {}), label: css };
  }
  if (def.kind !== "choice") return { token, value: css, label: conciseValue(css, undefined) };
  const binding = component.properties.find((p) => p.property === property)?.binds ?? {};
  const roles = Object.keys(binding);
  const resolve = (path: string | undefined) => (resolved && path ? resolvedCssValue(resolved, path) : undefined);
  const boundValue = (role: string) => resolve(`component.${componentId}.${binding[role]}`);
  const match = ctx.choices.list(def.category as ChoiceCategory).find((choice) => roles.length > 0
    && roles.every((role) => choice.tokens[role] === undefined || resolve(choice.tokens[role]) === boundValue(role)))
    // A 50% radius without a clip draws the same circle as the Circle shape (50% radius plus a circle() clip), so it
    // is that choice rather than an unnamed "50%" entry beside it.
    ?? (def.category === "shape" && boundValue("radius") === "50%" && [undefined, "none"].includes(boundValue("clip"))
      ? ctx.choices.list("shape").find((choice) => resolve(choice.tokens.radius) === "50%" && resolve(choice.tokens.clip)?.startsWith("circle("))
      : undefined);
  if (def.category === "shape") {
    const glyph = shapeGlyph(boundValue("radius"), boundValue("corners"), boundValue("clip"));
    return { token, value: css, label: conciseValue(css, match?.label), ...(match ? { choiceKey: match.id } : {}), ...(glyph ? { shape: glyph } : {}) };
  }
  const pattern = !match && def.category === "spacing" && resolved ? structuralPadding(resolved, token) : undefined;
  if (pattern) return { token, value: css, label: conciseValue(css, pattern.name), foundation: pattern.token };
  return { token, value: css, label: conciseValue(css, match?.label), ...(SWATCH_CHOICE_CATEGORIES.has(def.category) ? { swatch: css } : {}) };
}

/**
 * The Structural padding pattern a spacing token aliases ("semantic.padding.inset-md.block" → Inset MD), so a default
 * between the uniform spacing choices is named by its foundation instead of a bare pixel value.
 */
function structuralPadding(resolved: ResolveResult, path: string): { token: string; name: string } | undefined {
  for (const alias of resolved.tokens.get(path)?.aliasChain ?? []) {
    const found = /^(semantic\.padding\.(inset|squish|stretch)-([a-z0-9]+))\.[a-z-]+$/.exec(alias);
    if (found) return { token: found[1]!, name: `${found[2]![0]!.toUpperCase()}${found[2]!.slice(1)} ${found[3]!.toUpperCase()}` };
  }
  return undefined;
}
