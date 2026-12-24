import type { ComponentDefinition } from "@uxms/component-registry";
import { INHERIT, type PropertyValues } from "@uxms/property-registry";
import { resolveComponentProperties, type EffectiveProperties } from "@uxms/recipe-engine";
import { cssVarName, gradientInwardStopsVarName, gradientStopsVarName } from "@uxms/token-resolver";
import { BREAKPOINTS } from "@uxms/token-registry";
import { GRADIENT_DIRECTIONS, GRADIENT_INTENTS, gradientVariantKey, type GradientDirection, type GradientIntent, type StudioConfiguration } from "@uxms/validation-engine";
import type { StudioContext } from "./context.js";

/** Resolves every property of a component through default < global < theme < component < recipe < instance. */
export function effectiveProperties(
  component: ComponentDefinition,
  themeId: string,
  config: StudioConfiguration | undefined,
  instance: PropertyValues,
  ctx: StudioContext,
  recipeOverride?: string,
  activeBreakpoint?: string,
): EffectiveProperties {
  const theme = ctx.themes.find((t) => t.id === themeId);
  const recipe = recipeOverride ?? config?.recipes[component.id];
  const activeIndex = BREAKPOINTS.findIndex((breakpoint) => breakpoint.id === activeBreakpoint);
  const responsive = activeIndex < 0
    ? []
    : BREAKPOINTS.slice(0, activeIndex + 1).flatMap(({ id }) => {
        const overrides = config?.properties.breakpoints?.[id];
        return overrides ? [{ breakpoint: id, overrides }] : [];
      });
  return resolveComponentProperties(
    component,
    {
      global: config?.properties.global ?? {},
      ...(theme ? { theme: theme.propertyDefaults } : {}),
      component: config?.properties.components[component.id] ?? {},
      ...(responsive.length ? { responsive } : {}),
      ...(recipe ? { recipe } : {}),
      instance,
    },
    ctx.recipes,
  );
}

/**
 * A component's Gradient intent re-points Studio gradients at the registered variant in that intent:
 * "gradient" (default) keeps the gradient's own intent, "component" follows the component's Intent
 * (System is neutral), and an explicit intent selects it. Gradients without variants are unchanged.
 */
function gradientVariantFor(effective: EffectiveProperties, ctx: StudioContext): ((token: string) => string) | undefined {
  const choice = effective["gradientIntent"]?.value;
  if (typeof choice !== "string" || choice === "gradient" || choice === INHERIT) return undefined;
  const tone = effective["tone"]?.value;
  const intent = (choice === "component" ? (typeof tone === "string" && tone.startsWith("tone.") ? tone.slice(5) : "neutral") : choice) as GradientIntent;
  if (!GRADIENT_INTENTS.includes(intent)) return undefined;
  const gradients = ctx.registryExtensions?.source.tokens?.["gradient"];
  const studio = gradients && typeof gradients === "object" && !("$value" in gradients) ? gradients["studio"] : undefined;
  return (token) => {
    const id = token.startsWith("gradient.studio.") ? token.slice("gradient.studio.".length) : undefined;
    const key = id ? gradientVariantKey(id, intent) : undefined;
    return key && studio && typeof studio === "object" && key in studio ? `gradient.studio.${key}` : token;
  };
}

/**
 * Overlay gradient refinements for components with a gradient overlay (Media, Card):
 * - Gradient direction redraws the chosen gradient's stops linearly at that angle (Center: radially inward, the start
 *   color on the edges), and sets the angle of the default Intent fade (`overlay-angle`, or the whole radial fade as `overlay-fade`).
 * - An explicit Gradient intent re-points the default fade's Main color (`overlay-tint`, bound to the tone's bg).
 */
function overlayGradientStyle(component: ComponentDefinition, effective: EffectiveProperties, ctx: StudioContext, variant: ((token: string) => string) | undefined): Record<string, string> {
  const style: Record<string, string> = {};
  const overlayToken = component.properties.find((prop) => prop.property === "gradientOverlay")?.binds?.["gradient"];
  const direction = effective["gradientDirection"]?.value;
  const radial = direction === "center";
  if (overlayToken && typeof direction === "string" && (radial || GRADIENT_DIRECTIONS.includes(direction as GradientDirection))) {
    const shape = radial ? "radial-gradient(ellipse farthest-corner at center, " : `linear-gradient(${GRADIENT_DIRECTIONS.indexOf(direction as GradientDirection) * 45}deg, `;
    if (radial) style[cssVarName(`component.${component.id}.overlay-fade`)] = `${shape}transparent 0%, var(${cssVarName("component.media.overlay-tint")}) 100%)`;
    else style[cssVarName(`component.${component.id}.overlay-angle`)] = `${GRADIENT_DIRECTIONS.indexOf(direction as GradientDirection) * 45}deg`;
    const chosen = effective["gradientOverlay"]?.value;
    const choice = typeof chosen === "string" ? ctx.choices.get(chosen) : undefined;
    const token = choice?.tokens["gradient"];
    if (token) {
      const source = variant && choice.tags?.includes("studio-gradient") ? variant(token) : token;
      style[cssVarName(`component.${component.id}.${overlayToken}`)] = `${shape}var(${(radial ? gradientInwardStopsVarName : gradientStopsVarName)(source)}))`;
    }
  }
  const tintRole = Object.entries(component.properties.find((prop) => prop.property === "tone")?.binds ?? {}).find(([, token]) => token === "overlay-tint")?.[0];
  const intent = effective["gradientIntent"]?.value;
  if (tintRole && typeof intent === "string" && GRADIENT_INTENTS.includes(intent as GradientIntent)) {
    const tint = ctx.choices.get(`tone.${intent}`)?.tokens[tintRole];
    if (tint) style[cssVarName(`component.${component.id}.overlay-tint`)] = `var(${cssVarName(tint)})`;
  }
  return style;
}

/**
 * Maps effective choice/step values onto component-level custom properties.
 * Component tokens are set directly on the element so they win over the theme defaults
 * while still referencing semantic/primitive variables (global edits keep propagating).
 */
export function compileInstanceStyle(component: ComponentDefinition, effective: EffectiveProperties, ctx: StudioContext): Record<string, string> {
  const style: Record<string, string> = {};
  const variant = gradientVariantFor(effective, ctx);
  for (const prop of component.properties) {
    if (!prop.binds) continue;
    const entry = effective[prop.property];
    // Registry defaults are already encoded in the component tokens; emitting them inline would
    // mask global token edits, so only values set by a higher layer become inline variables.
    if (!entry || entry.source === "default") continue;
    const value = entry.value;
    if (value === undefined || value === INHERIT) continue;
    const def = ctx.properties.get(prop.property);
    if (!def) continue;
    if (def.kind === "choice" && typeof value === "string") {
      const choice = ctx.choices.get(value);
      if (!choice) continue;
      for (const [role, tokenSuffix] of Object.entries(prop.binds)) {
        const token = choice.tokens[role];
        const source = token && variant && choice.tags?.includes("studio-gradient") ? variant(token) : token;
        if (source) style[cssVarName(`component.${component.id}.${tokenSuffix}`)] = `var(${cssVarName(source)})`;
      }
    } else if (def.kind === "step" && typeof value === "number" && def.tokenPattern) {
      const target = prop.binds["value"];
      if (target) style[cssVarName(`component.${component.id}.${target}`)] = `var(${cssVarName(def.tokenPattern.replace("{n}", String(value)))})`;
    }
  }
  Object.assign(style, overlayGradientStyle(component, effective, ctx, variant));
  const tone = effective["tone"]?.value;
  if (component.id === "button") {
    for (const state of ["hover", "active"]) style[cssVarName(`component.button.tone.fg-${state}`)] = `var(${cssVarName("component.button.tone.fg")})`;
  }
  if (ctx.profile.id === "studio" && component.id === "button" && (tone === "tone.accent" || tone === "tone.neutral" || tone === "tone.danger")) {
    for (const state of ["hover", "active"]) {
      for (const role of ["bg", "fg"]) {
        style[cssVarName(`component.button.tone.${role}-${state}`)] = `var(${cssVarName(`component.button.intent.${tone.slice(5)}.${role}-${state}`)})`;
      }
    }
  }
  return style;
}
