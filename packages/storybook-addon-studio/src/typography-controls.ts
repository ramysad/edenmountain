import { typographyStyle } from "@uxms/components-react";
import { nearestWeight, scaleSizePx } from "@uxms/typography-engine";
import type { StudioContext } from "@uxms/configuration-compiler";
import { cssVarName, resolvedCssValue, type ResolveResult } from "@uxms/token-resolver";
import { TYPOGRAPHY_STYLE_PRESETS } from "./constants.js";
import { cssPixels } from "./design-values.js";
import type { StudioGlobals } from "./globals.js";

export interface TypographyStyleBinding {
  role: "heading" | "body";
  fontSize: string;
  family: string;
  weight: string;
  lineHeight: string;
  size?: { arg: string; default: string };
}

export function strongTypographyWeight(globals: StudioGlobals, ctx: StudioContext): number {
  const theme = ctx.themes.find(theme => theme.id === globals.theme) ?? ctx.themes[0]!;
  const selection = globals.fontInformative === "auto"
    ? theme.typography.roles.body[globals.dir === "rtl" ? "arabic" : "latin"]
    : globals.fontInformative;
  const font = ctx.fonts.list().find(font => font.id === selection || font.family === selection || font.label === selection);
  return font ? nearestWeight(font, 600) : 600;
}

function typographyReader(resolved: ResolveResult, globals: StudioGlobals, ctx: StudioContext) {
  const variables = typographyStyle({ ...globals, weights: globals.fontWeights }, globals.theme, ctx);
  return (path: string): string => {
    const token = resolved.tokens.get(path);
    if (!token) throw new Error(`Missing typography token ${path}.`);
    const override = token.aliasChain.map(alias => variables[cssVarName(alias)]).find(value => value !== undefined);
    const value = override ?? resolvedCssValue(resolved, path);
    if (value === undefined) throw new Error(`Unresolved typography token ${path}.`);
    return value;
  };
}

function presetValues(style: (typeof TYPOGRAPHY_STYLE_PRESETS)[number], globals: StudioGlobals, read: (path: string) => string, ctx: StudioContext) {
  const family = globals.theme === "eden-mountain" && /^h[1-6]$/.test(style.variant) ? "heading" : style.fontKind === "expressive" ? "display" : style.fontKind === "mono" ? "mono" : "body";
  const role = style.fontKind === "expressive" ? "display" : style.fontKind === "mono" ? "code" : /^h[1-6]$/.test(style.variant) ? "heading" : style.variant === "label" ? "label" : "body";
  return {
    size: `${Math.min(128, scaleSizePx(globals.baselineFont, globals.typeScale, style.exponent))}px`,
    family: read(`semantic.font.family.${family}`),
    weight: String(globals.fontWeights[style.variant] ?? (style.variant.endsWith("-strong") ? strongTypographyWeight(globals, ctx) : style.weight)),
    lineHeight: globals.dir === "rtl" ? read("semantic.font.line-height.arabic") : String(style.lineHeight),
    letterSpacing: read(`semantic.font.role.${role}.letter-spacing`),
    textTransform: read(`semantic.font.role.${role}.text-transform`),
  };
}

export function typographyPresetValues(style: (typeof TYPOGRAPHY_STYLE_PRESETS)[number], globals: StudioGlobals, resolved: ResolveResult, ctx: StudioContext) {
  return presetValues(style, globals, typographyReader(resolved, globals, ctx), ctx);
}

export function typographyStylePresentation(binding: TypographyStyleBinding, options: readonly unknown[], resolved: ResolveResult, globals: StudioGlobals, ctx: StudioContext, args: Record<string, unknown>) {
  const read = typographyReader(resolved, globals, ctx);
  const size = binding.size ? args[binding.size.arg] ?? binding.size.default : undefined;
  if (binding.size && typeof size !== "string") throw new Error(`Invalid typography size for ${binding.size.arg}.`);
  const fontSize = `${binding.fontSize}${size === undefined ? "" : `.${size}`}`;
  const sizeValue = read(fontSize);
  const px = cssPixels(sizeValue);
  if (px === undefined) throw new Error(`Unsupported typography size ${sizeValue}.`);
  const current = {
    size: `${px}px`,
    family: read(binding.family),
    weight: read(binding.weight),
    lineHeight: globals.dir === "rtl" ? read("semantic.font.line-height.arabic") : read(binding.lineHeight),
    letterSpacing: read(`semantic.font.role.${binding.role}.letter-spacing`),
    textTransform: read(`semantic.font.role.${binding.role}.text-transform`),
  };
  const matches = TYPOGRAPHY_STYLE_PRESETS.filter(style => options.includes(style.variant)).filter(style => {
    const preset = presetValues(style, globals, read, ctx);
    return (Object.keys(current) as Array<keyof typeof current>).every(key => current[key] === preset[key]);
  });
  const match = matches.find(style => style.variant === binding.role) ?? matches[0];
  return {
    studioDefaultSelection: match?.variant,
    studioDefaultLabel: `${binding.role === "heading" ? "Heading" : "Body"} · ${current.size}`,
    studioDefaultTitle: `Foundation ${binding.role} · ${fontSize} · ${current.size} · ${current.family} · ${current.weight} · line-height ${current.lineHeight}`,
  };
}
