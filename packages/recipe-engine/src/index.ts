import { BUTTON_INTENT_TONES, BUTTON_VARIANT_APPEARANCES, type ComponentDefinition, type ComponentRegistry } from "@uxms/component-registry";
import { INHERIT, type PropertyValue, type PropertyValues } from "@uxms/property-registry";

/** Lowest precedence first. */
export const LAYER_ORDER = ["default", "global", "theme", "component", "recipe", "instance"] as const;
export type LayerId = (typeof LAYER_ORDER)[number];

export interface Recipe {
  id: string;
  component: string;
  label: string;
  description: string;
  values: PropertyValues;
}

export interface ResponsivePropertyOverrides {
  /** Responsive values at the global layer; only inheritable properties are applied. */
  global?: PropertyValues;
  /** Responsive component-layer values, keyed by component id. */
  components?: Record<string, PropertyValues>;
}

export interface ResponsivePropertyLayer {
  breakpoint: string;
  overrides: ResponsivePropertyOverrides;
}

export interface LayerInput {
  /** Studio-wide values; only applied to properties marked `inheritable`. */
  global?: PropertyValues;
  /** Theme contributions: `global` (inheritable only) and per-component values. */
  theme?: { global?: Record<string, unknown>; components?: Record<string, Record<string, unknown>> };
  /** Configuration values for this component. */
  component?: PropertyValues;
  recipe?: string;
  /** Per-instance values (e.g. Storybook args or JSX props). */
  instance?: PropertyValues;
  /** Matching viewport layers in ascending breakpoint order. Later entries override earlier ones. */
  responsive?: readonly ResponsivePropertyLayer[];
}

export interface Provenance {
  layer: LayerId;
  value: PropertyValue;
  detail?: string;
}

export interface EffectiveProperty {
  property: string;
  value: PropertyValue;
  source: LayerId;
  /** Every layer that set a value, lowest precedence first. The last entry won. */
  chain: Provenance[];
}

export type EffectiveProperties = Record<string, EffectiveProperty>;

export class RecipeRegistry {
  readonly #recipes = new Map<string, Recipe>();
  constructor(
    private readonly components: ComponentRegistry,
    recipes: readonly Recipe[] = [],
  ) {
    recipes.forEach((r) => this.register(r));
  }
  register(recipe: Recipe): void {
    if (this.#recipes.has(recipe.id)) throw new Error(`Recipe "${recipe.id}" already registered`);
    const def = this.components.require(recipe.component);
    const allowed = new Set(def.properties.map((p) => p.property));
    for (const key of Object.keys(recipe.values)) {
      if (!allowed.has(key)) throw new Error(`Recipe "${recipe.id}" sets "${key}", which ${def.name} does not declare`);
    }
    this.#recipes.set(recipe.id, recipe);
  }
  get(id: string): Recipe | undefined {
    return this.#recipes.get(id);
  }
  list(component?: string): Recipe[] {
    const all = [...this.#recipes.values()];
    return component ? all.filter((r) => r.component === component) : all;
  }
}

const isSet = (v: unknown): v is PropertyValue => v !== undefined && v !== null && v !== INHERIT;

/**
 * Resolves effective property values through the layer stack:
 * default < global < theme < component < recipe < instance.
 * A layer value of `undefined` or "inherit" means "no opinion" (reset-to-inherit).
 */
export function resolveComponentProperties(def: ComponentDefinition, input: LayerInput, recipes?: RecipeRegistry): EffectiveProperties {
  const recipe = input.recipe ? recipes?.get(input.recipe) : undefined;
  if (input.recipe && recipe && recipe.component !== def.id) {
    throw new Error(`Recipe "${recipe.id}" belongs to ${recipe.component}, not ${def.id}`);
  }
  const out: EffectiveProperties = {};
  const valueAt = (values: Record<string, unknown> | undefined, property: string) => {
    if (def.id === "button") {
      const variant = values?.variant;
      const intent = values?.intent;
      if (property === "appearance" && (variant === "primary" || variant === "secondary" || variant === "tertiary")) {
        return BUTTON_VARIANT_APPEARANCES[variant];
      }
      if (property === "tone" && (intent === "default" || intent === "neutral" || intent === "destructive")) return BUTTON_INTENT_TONES[intent];
    }
    return values?.[property];
  };
  for (const prop of def.properties) {
    const chain: Provenance[] = [{ layer: "default", value: prop.default }];
    const push = (layer: LayerId, value: unknown, detail?: string) => {
      if (isSet(value)) chain.push(detail ? { layer, value, detail } : { layer, value });
    };
    if (prop.inheritable) {
      push("global", valueAt(input.global, prop.property));
      for (const layer of input.responsive ?? []) {
        push("global", valueAt(layer.overrides.global, prop.property), `Responsive (${layer.breakpoint})`);
      }
      push("theme", valueAt(input.theme?.global, prop.property));
    }
    push("theme", valueAt(input.theme?.components?.[def.id], prop.property));
    push("component", valueAt(input.component, prop.property));
    for (const layer of input.responsive ?? []) {
      push("component", valueAt(layer.overrides.components?.[def.id], prop.property), `Responsive (${layer.breakpoint})`);
    }
    if (recipe) push("recipe", valueAt(recipe.values, prop.property), recipe.id);
    push("instance", valueAt(input.instance, prop.property));
    const winner = chain[chain.length - 1]!;
    out[prop.property] = { property: prop.property, value: winner.value, source: winner.layer, chain };
  }
  return out;
}

export function valuesOf(effective: EffectiveProperties): PropertyValues {
  return Object.fromEntries(Object.values(effective).map((e) => [e.property, e.value]));
}

/** Returns a copy of `layer` with `property` removed so the value inherits from lower layers. */
export function resetToInherit<T extends PropertyValues>(layer: T | undefined, property: string): T {
  const next = { ...(layer ?? {}) } as T;
  delete next[property];
  return next;
}

export const DEFAULT_RECIPES: readonly Recipe[] = [
  { id: "button.primary-cta", component: "button", label: "Primary call to action", description: "Large solid accent button with a forward arrow.", values: { appearance: "solid", tone: "tone.accent", size: "lg", iconEnd: "action.arrow-forward" } },
  { id: "button.quiet", component: "button", label: "Quiet action", description: "Small neutral ghost button for low-emphasis actions.", values: { appearance: "ghost", tone: "tone.neutral", size: "sm" } },
  { id: "button.destructive", component: "button", label: "Destructive", description: "Solid danger button with a delete icon.", values: { appearance: "solid", tone: "tone.danger", iconStart: "action.delete" } },
  { id: "card.corporate", component: "card", label: "Corporate", description: "Restrained, precise and trustworthy: hairline border, low elevation, small radius.", values: { media: false, surface: "surface.raised", border: "border.hairline", elevation: "elevation.low", shape: "shape.sm", padding: "spacing.md" } },
  { id: "card.minimal", component: "card", label: "Minimal", description: "Compact content with no border, media or elevation.", values: { media: false, elevation: "elevation.none", border: "border.none", padding: "spacing.sm" } },
  { id: "card.flat", component: "card", label: "Flat", description: "Quiet sunken surface for low-emphasis groups.", values: { media: false, surface: "surface.sunken", elevation: "elevation.none", border: "border.none" } },
  { id: "card.elevated", component: "card", label: "Elevated", description: "Raised surface with strong elevation and no visible border.", values: { media: false, elevation: "elevation.high", border: "border.none" } },
  { id: "card.outlined", component: "card", label: "Outlined", description: "Flat surface separated by a strong registered border.", values: { media: false, elevation: "elevation.none", border: "border.strong" } },
  { id: "card.glass", component: "card", label: "Glass", description: "Translucent, blurred surface using registered glass tokens.", values: { media: false, surface: "surface.glass", elevation: "elevation.low", border: "border.hairline" } },
  { id: "card.gradient", component: "card", label: "Gradient", description: "Brand-gradient surface with inverse content colors.", values: { media: false, surface: "surface.gradient", elevation: "elevation.medium", border: "border.none" } },
  { id: "card.media", component: "card", label: "Media", description: "Editorial content with a distinct media region.", values: { media: true, mediaFill: "gradient.mist", overlayOpacity: 0, elevation: "elevation.low" } },
  { id: "card.image-overlay", component: "card", label: "Image overlay", description: "Readable content layered over scrim-protected media.", values: { media: true, contentPlacement: "overlay", surface: "surface.image-overlay", mediaFill: "gradient.dusk", overlay: "overlay.scrim", overlayOpacity: 60, border: "border.none" } },
  { id: "card.product", component: "card", label: "Product", description: "Prominent media and a crisp commercial surface.", values: { media: true, mediaFill: "gradient.mist", overlayOpacity: 10, shape: "shape.lg", border: "border.hairline", elevation: "elevation.low" } },
  { id: "card.profile", component: "card", label: "Profile", description: "Horizontal profile summary with compact spacing.", values: { media: true, orientation: "horizontal", mediaFill: "gradient.dusk", overlayOpacity: 10, padding: "spacing.sm", elevation: "elevation.none" } },
  { id: "card.analytics", component: "card", label: "Analytics", description: "Accent-wash metric surface with a strong boundary.", values: { media: false, surface: "surface.accent-subtle", border: "border.accent", elevation: "elevation.none", padding: "spacing.lg" } },
  { id: "card.pricing", component: "card", label: "Pricing", description: "High-emphasis offer surface with accent border and elevation.", values: { media: false, border: "border.accent", elevation: "elevation.high", padding: "spacing.lg" } },
  { id: "card.testimonial", component: "card", label: "Testimonial", description: "Spacious, quiet surface for long-form quotations.", values: { media: false, surface: "surface.sunken", border: "border.none", elevation: "elevation.none", padding: "spacing.lg" } },
  { id: "card.feature", component: "card", label: "Feature", description: "Media card with medium elevation and generous padding.", values: { media: true, elevation: "elevation.medium", padding: "spacing.lg", overlayOpacity: 30, border: "border.none" } },
  { id: "card.interactive", component: "card", label: "Interactive", description: "Whole-card link with focus, hover and nested-action protection.", values: { media: true, interactive: true, elevation: "elevation.low", border: "border.hairline" } },
  { id: "input.search", component: "input", label: "Search field", description: "Large search input with a leading search icon.", values: { inputType: "search", iconStart: "action.search", size: "lg" } },
];

export function createDefaultRecipeRegistry(components: ComponentRegistry): RecipeRegistry {
  return new RecipeRegistry(components, DEFAULT_RECIPES);
}
