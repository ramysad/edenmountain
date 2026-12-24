import { effectiveProperties, type StudioContext } from "@uxms/configuration-compiler";
import { INHERIT, type PropertyValue, type PropertyValues } from "@uxms/property-registry";
import type { EffectiveProperties, LayerId } from "@uxms/recipe-engine";
import type { StudioConfiguration } from "@uxms/validation-engine";

/**
 * Where a value comes from, lowest precedence first: design default → system (global) → theme →
 * component (system-wide component default) → recipe → component master → this element. Following
 * the Controls standard, an unedited field shows the effective value with trailing provenance:
 * **Auto** when the design system decides it, **Inherit** when a Builder component master does.
 */
export type SourceId = LayerId | "pattern";

export interface ValueSource {
  value: PropertyValue;
  source: SourceId;
  /** Where the value comes from, for tooltips and accessible descriptions. */
  origin: string;
}

export interface InheritedValue extends ValueSource {
  property: string;
  /** Set on the edited layer (this element, or the use of a section). */
  authored: boolean;
  /** The value a reset would reveal. */
  inherited: ValueSource;
}

export type ProvenanceTag = "Auto" | "Inherit";

/** Trailing provenance of an unedited value. */
export const provenanceTag = (source: SourceId): ProvenanceTag => (source === "pattern" ? "Inherit" : "Auto");

export interface InheritanceInput {
  ctx: StudioContext;
  themeId: string;
  configuration: StudioConfiguration | undefined;
  componentId: string;
  recipe?: string;
  /** Master values, when the edited node lives inside a use of a library item. */
  pattern?: { name: string; props: PropertyValues };
  /** The edited layer: the node's own props, or the section override props. */
  own: PropertyValues;
}

export interface Inheritance {
  entries: Record<string, InheritedValue>;
  /** Effective values for visibility rules and validation. */
  values: PropertyValues;
}

const isSet = (value: unknown) => value !== undefined && value !== null && value !== INHERIT;

export function resolveInheritance(input: InheritanceInput): Inheritance {
  const { ctx, themeId, configuration, componentId, recipe, pattern, own } = input;
  const def = ctx.components.require(componentId);
  const usableRecipe = recipe && ctx.recipes.get(recipe)?.component === componentId ? recipe : undefined;
  const base = pattern?.props ?? {};
  const resolve = (instance: PropertyValues): EffectiveProperties => effectiveProperties(def, themeId, configuration, instance, ctx, usableRecipe);
  const below = resolve(base);
  const full = resolve({ ...base, ...own });
  const theme = ctx.themes.find((candidate) => candidate.id === themeId);
  const recipeLabel = usableRecipe ? ctx.recipes.get(usableRecipe)?.label ?? usableRecipe : undefined;
  const origin = (source: SourceId): string => {
    switch (source) {
      case "default":
        return "From the design system";
      case "global":
        return "From the system settings";
      case "theme":
        return `From theme ${theme?.label ?? themeId}`;
      case "component":
        return `From the system’s ${def.name} settings`;
      case "recipe":
        return `From recipe ${recipeLabel ?? ""}`.trim();
      case "pattern":
        return `From ${pattern?.name ?? "the component"}`;
      case "instance":
        return pattern ? "Set on this use" : "Set here";
    }
  };
  // The instance layer below the edited one is the master.
  const lower = (layer: LayerId): SourceId => (layer === "instance" && pattern ? "pattern" : layer);
  const entries: Record<string, InheritedValue> = {};
  for (const { property } of def.properties) {
    const winner = full[property];
    const fallback = below[property];
    if (!winner || !fallback) continue;
    const authored = isSet(own[property]);
    // Values derived from another authored property (a Button variant sets its appearance) stay on that layer.
    const source: SourceId = authored ? "instance" : lower(winner.source);
    const inheritedSource = lower(fallback.source);
    entries[property] = {
      property,
      value: winner.value,
      source,
      origin: origin(source),
      authored,
      inherited: { value: fallback.value, source: inheritedSource, origin: origin(inheritedSource) },
    };
  }
  return { entries, values: Object.fromEntries(Object.values(full).map((entry) => [entry.property, entry.value])) };
}
