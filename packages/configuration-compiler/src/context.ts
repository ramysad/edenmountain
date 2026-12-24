import { createDefaultComponentRegistry, type ComponentRegistry } from "@uxms/component-registry";
import { createDefaultPropertyRegistry, type IconLookup, type PropertyRegistry } from "@uxms/property-registry";
import { createDefaultRecipeRegistry, type RecipeRegistry } from "@uxms/recipe-engine";
import { choiceRegistryForThemes, foundationFieldsFor, GLOBAL_TOKEN_SLOTS, THEMES, type ChoiceRegistry, type FontDefinition, type FoundationField, type ThemeDefinition, type TokenSlot } from "@uxms/token-registry";
import { DEFAULT_FONTS, FontRegistry } from "@uxms/typography-engine";
import type { AppliedRegistryExtensions } from "@uxms/validation-engine";
import { DEFAULT_DESIGN_SYSTEM_PROFILE, validateDesignSystemProfile, type DesignSystemProfile } from "./profile.js";

/** Every registry the studio needs, created once and passed explicitly (no hidden globals). */
export interface StudioContext {
  /** Selected system and its renderer/token adapter contract. */
  profile: DesignSystemProfile;
  choices: ChoiceRegistry;
  slots: readonly TokenSlot[];
  properties: PropertyRegistry;
  components: ComponentRegistry;
  recipes: RecipeRegistry;
  fonts: FontRegistry;
  themes: readonly ThemeDefinition[];
  icons?: IconLookup;
  /** Present when the registries include a configuration's registrations (see extendStudioContext). */
  registryExtensions?: AppliedRegistryExtensions;
  /**
   * Foundation fields filtered by `profile.supportedFoundations`. Always set by `createStudioContext`;
   * hand-built contexts without it expose every allow-listed field.
   */
  foundations?: ReadonlyMap<string, FoundationField>;
}

export interface CreateStudioContextOptions {
  profile?: DesignSystemProfile;
  choices?: ChoiceRegistry;
  slots?: readonly TokenSlot[];
  properties?: PropertyRegistry;
  components?: ComponentRegistry;
  recipes?: RecipeRegistry;
  fonts?: FontRegistry;
  themes?: readonly ThemeDefinition[];
  icons?: IconLookup;
}

/**
 * The font registry a context's themes need: the injected one (or the defaults) plus every font a theme declares that it
 * lacks. A theme font may not reuse the id of a different font.
 */
export function fontRegistryForThemes(themes: readonly ThemeDefinition[], fonts?: FontRegistry): FontRegistry {
  const known = fonts ? fonts.list() : [...DEFAULT_FONTS];
  const missing = new Map<string, FontDefinition>();
  for (const theme of themes) {
    for (const font of theme.fonts ?? []) {
      const existing = known.find((f) => f.id === font.id) ?? missing.get(font.id);
      if (existing && JSON.stringify(existing) !== JSON.stringify(font)) throw new Error(`Theme "${theme.id}" declares font "${font.id}", which is already registered with different metadata`);
      if (!existing) missing.set(font.id, font);
    }
  }
  if (fonts && missing.size === 0) return fonts;
  return new FontRegistry([...known, ...missing.values()]);
}

/** Creates an explicitly injected context; omitted registries keep the canonical Studio defaults. */
export function createStudioContext(options: CreateStudioContextOptions = {}): StudioContext {
  const profile = options.profile ?? DEFAULT_DESIGN_SYSTEM_PROFILE;
  validateDesignSystemProfile(profile);
  const properties = options.properties ?? options.components?.properties ?? createDefaultPropertyRegistry();
  if (options.components && options.properties && options.components.properties !== options.properties) {
    throw new Error("The injected component registry was created with a different property registry");
  }
  const components = options.components ?? createDefaultComponentRegistry(properties);
  return {
    profile,
    choices: choiceRegistryForThemes(options.themes ?? THEMES, options.choices),
    slots: options.slots ?? GLOBAL_TOKEN_SLOTS,
    properties,
    components,
    recipes: options.recipes ?? createDefaultRecipeRegistry(components),
    fonts: fontRegistryForThemes(options.themes ?? THEMES, options.fonts),
    themes: options.themes ?? THEMES,
    foundations: foundationFieldsFor(profile.supportedFoundations),
    ...(options.icons ? { icons: options.icons } : {}),
  };
}

/** Backward-compatible shorthand used by existing package and Storybook consumers. */
export function createDefaultStudioContext(icons?: IconLookup): StudioContext {
  return createStudioContext(icons ? { icons } : {});
}
