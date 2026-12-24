import type { ComponentDefinition } from "@uxms/component-registry";
import type { StudioContext } from "@uxms/configuration-compiler";
import { resolvedCssValue, type ResolveResult } from "@uxms/token-resolver";
import type { StudioConfiguration } from "@uxms/validation-engine";
import {
  accordionControlArgTypes,
  argDependentPresentation,
  argTypeForProperty,
  argTypesFromSchema,
  buttonControlArgTypes,
  hasCuratedControls,
  liveAuthoredPresentation,
  paletteShadePresentation,
  primitiveControlArgTypes,
  type StudioArgType,
} from "./argtypes.js";
import { designDefault } from "./design-values.js";
import type { DesignerArgType } from "./designer-controls.js";
import { optionTokenPresentation } from "./foundation-controls.js";
import type { StudioGlobals } from "./globals.js";
import { semanticColorPresentation } from "./semantic-color-controls.js";
import { textContrast, type TextBackdrop } from "./text-contrast.js";
import { typographyStylePresentation } from "./typography-controls.js";

/**
 * The Controls a component's Studio Playground declares, from the generator its story uses: Button and Accordion
 * have their own, curated components `primitiveControlArgTypes`, and the rest (templates) the schema as generated.
 */
export function componentControlArgTypes(componentId: string, ctx: StudioContext): Record<string, StudioArgType> {
  if (componentId === "button") return buttonControlArgTypes(ctx);
  if (componentId === "accordion") return accordionControlArgTypes(ctx);
  return hasCuratedControls(componentId) ? primitiveControlArgTypes(componentId, ctx) : argTypesFromSchema(componentId, ctx);
}

/** What a field's live presentation depends on: the theme, mode and configuration in use, and the current args. */
export interface LiveControlsContext {
  ctx: StudioContext;
  /** The component whose registry properties schema-generated fields re-resolve against. */
  component: ComponentDefinition | undefined;
  resolved: ResolveResult;
  themeId: string;
  configuration: StudioConfiguration;
  globals: StudioGlobals;
  args: Record<string, unknown>;
}

/**
 * Schema-generated fields re-resolve live: the theme, mode and configuration decide the design default, token values
 * and swatches, while curated (authored) presentation keeps its names, options and conditions.
 */
export function liveSchemaArgType(key: string, declared: DesignerArgType, live: LiveControlsContext): DesignerArgType {
  const { ctx, component, resolved, themeId, configuration, globals, args } = live;
  const binding = component && declared.studioProperty === key ? component.properties.find(candidate => candidate.property === key) : undefined;
  const property = binding ? ctx.properties.get(key) : undefined;
  let type: DesignerArgType = declared;
  if (component && property && binding) {
    const design = designDefault(component.id, key, ctx, { resolved, themeId, configuration });
    const generated = argTypeForProperty(property, binding.default, ctx, design, resolved);
    const { name: _name, description: _description, table: _table, if: _if, ...presentation } = generated;
    // The item axis (arg and default) is component-specific and authored at generation; the live part is the glyph set.
    const authored = declared.studioAuthoredPresentation ? liveAuthoredPresentation(key, declared as StudioArgType, generated, ctx) as DesignerArgType : declared;
    const customOptions = authored.options ? Object.keys(presentation.studioOptionGroups ?? {}).filter(option => !authored.options!.includes(option)) : [];
    type = declared.studioAuthoredPresentation
      ? { ...presentation, ...authored, ...(presentation.studioOptionShapes ? {
        studioOptionShapes: presentation.studioOptionShapes,
        studioOptionDescriptions: presentation.studioOptionDescriptions,
        studioOptionTokenNames: presentation.studioOptionTokenNames,
        studioOptionTitles: presentation.studioOptionTitles,
      } : {}), ...(customOptions.length ? {
        options: [...authored.options!, ...customOptions],
        control: { ...(typeof authored.control === "object" ? authored.control : {}), labels: {
          ...(typeof authored.control === "object" ? authored.control.labels : {}),
          ...Object.fromEntries(customOptions.map(option => [option, (typeof presentation.control === "object" ? presentation.control.labels?.[option] : undefined) ?? option])),
        } },
        studioOptionGroups: presentation.studioOptionGroups,
        studioSearchableDropdown: authored.options!.length + customOptions.length > 6,
      } : {}) }
      : { ...declared, ...presentation, ...(declared.studioIconAxis && presentation.studioIconAxis ? { studioIconAxis: { ...presentation.studioIconAxis, ...declared.studioIconAxis } } : {}) } as DesignerArgType;
    const radiusBinding = binding.binds?.["radius"];
    if (type.studioInheritOption && radiusBinding) {
      const token = `component.${component.id}.${radiusBinding}`;
      const radius = resolvedCssValue(resolved, token);
      if (!radius) throw new Error(`Missing inherited radius ${token}.`);
      const choiceKey = design.choiceKey ?? design.key;
      type = { ...type,
        studioDefaultSelection: typeof choiceKey === "string" && type.options?.includes(choiceKey) ? choiceKey : undefined,
        studioDefaultLabel: design.label ?? radius, studioDefaultShape: design.shape,
        studioDefaultTitle: `Inherit · ${token} · ${radius}`,
      };
    }
  }
  if (type.studioTypography) {
    type = { ...type, ...typographyStylePresentation(type.studioTypography, type.options ?? [], resolved, globals, ctx, args) };
  }
  return type;
}

/**
 * Token-backed presentation for the current args: palette shades, arg-dependent tokens and defaults, gradient
 * direction previews, semantic colors, option swatches and text contrast against the preview backdrop.
 */
export function liveTokenArgType(key: string, given: DesignerArgType, declaredTypes: Record<string, DesignerArgType>, live: LiveControlsContext, backdrop?: TextBackdrop): DesignerArgType {
  const { ctx, resolved, args } = live;
  let type = given;
  if (type.studioShadeToken) return { ...type, ...paletteShadePresentation(type.studioShadeToken, resolved, args) };
  if (type.studioOptionTokensByArg || type.studioDefaultValueByArg) type = { ...type, ...argDependentPresentation(type, args) };
  if (type.studioDirectionGrid && type.studioDefaultValueByArg) {
    const by = type.studioDefaultValueByArg;
    const chosen = args[by.arg] === undefined || args[by.arg] === "inherit" ? by.unset : String(args[by.arg]);
    const path = ctx.choices.get(chosen)?.tokens["gradient"];
    const css = path ? resolvedCssValue(resolved, path) : declaredTypes[by.arg]?.studioSwatches?.[chosen];
    if (css) type = { ...type, studioDirectionPreview: css };
  }
  if (type.studioSemanticColor) type = { ...type, ...semanticColorPresentation(type.studioSemanticColor, resolved, args, args[key]) };
  const swatches = Object.fromEntries((type.options ?? []).flatMap(option => {
    const choice = typeof option === "string" ? ctx.choices.get(option) : undefined;
    if (!choice || !["palette", "neutral-palette", "tone", "surface", "gradient"].includes(choice.category)) return [];
    const path = choice.tokens[choice.previewRole ?? "bg"] ?? Object.values(choice.tokens)[0];
    const value = path ? resolvedCssValue(resolved, path) : undefined;
    return value ? [[String(option), value]] : [];
  }));
  // A palette default follows the theme through its token; every other declared default is kept as authored.
  const studioDefaultValue = type.studioDefaultToken ? resolvedCssValue(resolved, type.studioDefaultToken) ?? type.studioDefaultValue : type.studioDefaultValue;
  const optionTokens = type.studioOptionTokens ? optionTokenPresentation(type, resolved) : {};
  const allSwatches = { ...type.studioSwatches, ...optionTokens.studioSwatches, ...swatches };
  const contrasts = type.studioTextContrast ? {
    studioOptionContrast: Object.fromEntries(Object.entries(allSwatches).map(([option, color]) => [option, textContrast(color, backdrop)])),
    studioSelectedContrast: textContrast(allSwatches[String(args[key] ?? studioDefaultValue)] ?? type.studioDefaultSwatch ?? "", backdrop),
  } : {};
  return { ...type, ...optionTokens, studioSwatches: allSwatches, studioDefaultValue, ...contrasts };
}
