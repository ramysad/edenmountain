import { resolvePaletteScale } from "@uxms/configuration-compiler";
import { resolvedCssValue, type ResolveResult } from "@uxms/token-resolver";
import type { StudioArgType } from "./argtypes.js";

export const COLOR_INTENTS = ["system", "accent", "neutral", "success", "warning", "danger"] as const;
export type ColorIntent = typeof COLOR_INTENTS[number];
export interface SemanticColorBinding {
  scope: "surface" | "border" | "text";
  token: string;
  defaultToken: string;
  allowNoFill?: boolean;
  intentArg?: string;
  intentRole?: "subtle" | "subtle-hover" | "bg" | "border" | "text";
  /** Maps a component's own intent values (Button: default/neutral/destructive) onto color intents; `intentDefault` applies while the arg is unset. */
  intentValues?: Record<string, ColorIntent>;
  intentDefault?: string;
  /** Per-intent compiled component role used as the default instead of `intentRole` (Button hover/pressed palette steps). */
  intentTokens?: Partial<Record<ColorIntent, string>>;
  /** Variants that paint this role as a translucent tint (Button Outline/Ghost hover and pressed); menus show the painted color. */
  tint?: { arg: string; values: readonly string[]; defaultValue?: string; opacityToken: string };
}

/** Opacity (0..1) applied to the role for the current args, or undefined when the variant paints it solid. */
export function semanticColorTint(binding: SemanticColorBinding, resolved: ResolveResult, args: Record<string, unknown>): number | undefined {
  const tint = binding.tint;
  if (!tint || !tint.values.includes(String(args[tint.arg] ?? tint.defaultValue))) return undefined;
  const opacity = Number.parseFloat(resolvedCssValue(resolved, tint.opacityToken) ?? "");
  if (!Number.isFinite(opacity)) throw new Error(`Missing tint opacity ${tint.opacityToken}.`);
  return opacity;
}

/** "#rrggbb[aa]" with its alpha multiplied by `opacity`. */
export function tintedHex(color: string, opacity: number): string {
  const match = /^#([0-9a-f]{6})([0-9a-f]{2})?$/i.exec(color);
  if (!match) return color;
  const alpha = Math.round((match[2] ? Number.parseInt(match[2], 16) : 255) * opacity);
  return `#${match[1]!.toLowerCase()}${alpha.toString(16).padStart(2, "0")}`;
}

function selectedIntent(binding: SemanticColorBinding, args: Record<string, unknown>): ColorIntent {
  const raw = binding.intentArg ? args[binding.intentArg] ?? binding.intentDefault ?? "system" : "system";
  const intent = binding.intentValues ? binding.intentValues[String(raw)] : raw;
  const selected = COLOR_INTENTS.find(value => value === intent);
  if (!selected) throw new Error(`Unknown color intent: ${String(raw)}.`);
  return selected;
}

export function semanticColorDefault(binding: SemanticColorBinding, args: Record<string, unknown>): string {
  const intent = selectedIntent(binding, args);
  const compiled = binding.intentTokens?.[intent];
  if (compiled) return compiled;
  return intent !== "system" && binding.intentRole ? `semantic.color.${intent}.${binding.intentRole}` : binding.defaultToken;
}

function tokenIntent(path: string): ColorIntent | undefined {
  const parts = path.split(".");
  const intentAt = parts.indexOf("intent");
  if (parts[0] === "component" && intentAt > 0) return COLOR_INTENTS.find(intent => intent === parts[intentAt + 1]);
  const [, , family, role] = parts;
  return COLOR_INTENTS.find(intent => intent !== "system" &&
    (family === intent || role === intent || role?.startsWith(`${intent}-`)));
}

function colorLabel(path: string): string {
  const name = path.split(".").at(-1)!;
  const [namespace, component] = path.split(".");
  if (namespace === "component" && component) {
    const state = name.replace("bg-", "").replace("active", "pressed");
    return `${component[0]!.toUpperCase()}${component.slice(1)} ${state}`;
  }
  if (path === "semantic.color.text.muted") return "Tertiary";
  if (path === "semantic.color.disabled.bg") return "Disabled";
  const intent = COLOR_INTENTS.find(value => path.startsWith(`semantic.color.${value}.`));
  if (intent) {
    const label = intent === "accent" ? "Brand" : intent[0]!.toUpperCase() + intent.slice(1);
    return ["border", "text", "bg"].includes(name) ? label : `${label} ${name.replace("bg-", "").replaceAll("-", " ")}`;
  }
  return name.split("-").map(word => word[0]!.toUpperCase() + word.slice(1)).join(" ");
}

export function semanticColorValue(value: string | number, binding: SemanticColorBinding, resolved: ResolveResult, args: Record<string, unknown>): string {
  if (value === "none" && binding.allowNoFill) return "#00000000";
  if (typeof value === "number") {
    // Palette shades saved before a field became a semantic menu still render on their original scale.
    const scale = binding.intentValues ? semanticColorDefault(binding, args) : binding.defaultToken === "none" ? "semantic.color.surface.page" : binding.token;
    const { family, steps } = resolvePaletteScale(resolved, scale);
    if (!steps.includes(value)) throw new Error(`Invalid saved shade ${value} for ${binding.token}.`);
    const color = resolvedCssValue(resolved, `${family}.${value}`);
    if (!color) throw new Error(`Missing saved shade ${family}.${value}.`);
    return color;
  }
  const options = semanticColorChoices(binding, resolved, args);
  if (!options.includes(value)) throw new Error(`Color ${value} is outside the ${binding.scope} scope.`);
  const color = resolvedCssValue(resolved, value);
  if (!color) throw new Error(`Missing semantic color ${value}.`);
  return color;
}

function semanticColorChoices(binding: SemanticColorBinding, resolved: ResolveResult, args: Record<string, unknown>): string[] {
  const roles = binding.scope === "surface" ? ["subtle", "subtle-hover", "bg", "bg-hover", "bg-active"]
    : binding.scope === "border" ? ["border-subtle", "border"] : [binding.scope];
  const paths = [...resolved.tokens.values()].filter(token => token.type === "color" && (
    token.path.startsWith(`semantic.color.${binding.scope}.`) ||
    COLOR_INTENTS.some(intent => intent !== "system" && roles.some(role => token.path === `semantic.color.${intent}.${role}`))
  )).map(token => token.path);
  const defaultToken = semanticColorDefault(binding, args);
  return [...new Set([...(binding.allowNoFill ? ["none"] : []), ...paths, ...(defaultToken === "none" ? [] : [defaultToken])])];
}

export function semanticColorPresentation(binding: SemanticColorBinding, resolved: ResolveResult, args: Record<string, unknown>, saved?: unknown): Partial<StudioArgType> {
  const intent = selectedIntent(binding, args);
  const options = semanticColorChoices(binding, resolved, args).filter(path => {
    const family = tokenIntent(path);
    return family === undefined || family === intent;
  });
  const names = Object.fromEntries(options.filter(path => path !== "none").map(path => [path, path]));
  const noneLabel = binding.scope === "border" ? "None" : "No fill";
  const labels = Object.fromEntries(options.map(path => [path, path === "none" ? noneLabel : colorLabel(path)]));
  const tint = semanticColorTint(binding, resolved, args);
  const tintNote = tint !== undefined ? ` at ${binding.tint!.opacityToken} (${Math.round(tint * 100)}%)` : "";
  const swatches = Object.fromEntries(options.map(path => {
    const color = path === "none" ? "#00000000" : resolvedCssValue(resolved, path);
    if (!color) throw new Error(`Missing semantic color ${path}.`);
    return [path, tint !== undefined ? tintedHex(color, tint) : color];
  }));
  const retained = typeof saved === "number" || typeof saved === "string" && !options.includes(saved) ? saved : undefined;
  const retainedColor = retained !== undefined ? semanticColorValue(retained, binding, resolved, args) : undefined;
  const shownRetained = retainedColor && tint !== undefined ? tintedHex(retainedColor, tint) : retainedColor;
  return {
    options, control: { type: "select", labels }, studioFloatingDropdown: true, studioSearchableDropdown: options.length > 6,
    studioDefaultValue: semanticColorDefault(binding, args), studioOptionTokenNames: names, studioSwatches: swatches,
    studioOptionTitles: Object.fromEntries(options.map(path => [path, path === "none" ? noneLabel : `${path}${tintNote} · ${swatches[path]}`])),
    ...(shownRetained ? {
      studioDefaultLabel: typeof retained === "string" ? colorLabel(retained) : String(retained),
      studioDefaultSwatch: shownRetained,
      studioDefaultTitle: typeof retained === "string" ? `${retained}${tintNote} · ${shownRetained}` : `Saved palette shade · ${retained}`,
    } : {}),
  };
}
