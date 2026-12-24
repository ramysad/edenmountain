import type { PropertyValue, PropertyValues } from "@uxms/property-registry";
import { isFoundationFamily, type FoundationFamily } from "@uxms/token-registry";

/** A source owned by a design system. Paths are descriptive and are not read by the engine. */
export interface DesignSystemTokenSource {
  id: string;
  label: string;
  format: "dtcg" | "style-dictionary" | "css-custom-properties";
  path: string;
}

/** Render targets stay framework-neutral so React and custom-element systems use one contract. */
export type ComponentRenderer =
  | { kind: "react"; exportName: string; package: string }
  | { kind: "custom-element"; tagName: string; module?: string }
  | { kind: "composition"; id: string; source: "inline" };

export type PropertyTargetKind = "property" | "attribute" | "text";

/**
 * Maps one canonical Studio property onto a system component API.
 * A mapped value of `null` intentionally omits an unsupported/inherited native value.
 */
export interface ComponentPropertyAdapter {
  target: string;
  targetKind?: PropertyTargetKind;
  values?: Readonly<Record<string, PropertyValue | null>>;
}

/** Maps canonical composition slots to a native slot, property, or text child. */
export interface ComponentSlotAdapter {
  target: string;
  targetKind: "slot" | "property" | "text";
}

/** Binding between a canonical component id and the component exposed by one design system. */
export interface ComponentAdapterDefinition {
  component: string;
  renderer: ComponentRenderer;
  /** Native capabilities supported by this binding. Missing capabilities stay unavailable. */
  capabilities?: readonly string[];
  /** Pass canonical properties through by name unless a mapping overrides them. */
  passthroughProperties?: boolean;
  properties?: Readonly<Record<string, ComponentPropertyAdapter>>;
  slots?: Readonly<Record<string, ComponentSlotAdapter>>;
}

export interface DesignSystemProfile {
  /** Stable, lowercase id used by persistence and system selection. */
  id: string;
  name: string;
  description: string;
  /** Increment when the adapter contract changes incompatibly. */
  profileVersion: number;
  /** Human-readable workspace/package/URL provenance. */
  source?: string;
  defaultTheme?: string;
  supportedThemes?: readonly string[];
  supportedModes?: readonly string[];
  contexts?: readonly string[];
  /** Studio global token slots with an explicit bridge into this source system. Omit for all. */
  supportedTokenSlots?: readonly string[];
  /** Foundation families whose value overrides reach this system's rendering. Omit for all. */
  supportedFoundations?: readonly FoundationFamily[];
  tokenSources?: readonly DesignSystemTokenSource[];
  components: readonly ComponentAdapterDefinition[];
}

export interface AdaptedComponentProperties {
  attributes: Record<string, PropertyValue>;
  properties: Record<string, PropertyValue>;
  text?: string;
}

const PROFILE_ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function assertUnique(values: readonly string[], label: string): void {
  const duplicates = values.filter((value, index) => values.indexOf(value) !== index);
  if (duplicates.length) throw new Error(`${label} contains duplicate "${duplicates[0]}"`);
}

/** Validates the portable part of a profile without importing a renderer. */
export function validateDesignSystemProfile(profile: DesignSystemProfile): void {
  if (!PROFILE_ID.test(profile.id)) throw new Error(`Invalid design-system profile id "${profile.id}"`);
  if (!profile.name.trim()) throw new Error(`Design-system profile "${profile.id}" needs a name`);
  if (!profile.description.trim()) throw new Error(`Design-system profile "${profile.id}" needs a description`);
  if (!Number.isInteger(profile.profileVersion) || profile.profileVersion < 1) {
    throw new Error(`Design-system profile "${profile.id}" needs a positive integer profileVersion`);
  }
  const themes = profile.supportedThemes ?? [];
  assertUnique(themes, `${profile.id}.supportedThemes`);
  assertUnique(profile.supportedModes ?? [], `${profile.id}.supportedModes`);
  assertUnique(profile.contexts ?? [], `${profile.id}.contexts`);
  assertUnique(profile.supportedTokenSlots ?? [], `${profile.id}.supportedTokenSlots`);
  assertUnique(profile.supportedFoundations ?? [], `${profile.id}.supportedFoundations`);
  for (const family of profile.supportedFoundations ?? []) {
    if (!isFoundationFamily(family)) throw new Error(`${profile.id}.supportedFoundations contains unknown family "${String(family)}"`);
  }
  if (profile.defaultTheme && themes.length && !themes.includes(profile.defaultTheme)) {
    throw new Error(`${profile.id}.defaultTheme "${profile.defaultTheme}" is not supported`);
  }
  assertUnique((profile.tokenSources ?? []).map((source) => source.id), `${profile.id}.tokenSources`);
  assertUnique(profile.components.map((binding) => binding.component), `${profile.id}.components`);
  for (const binding of profile.components) {
    if (!binding.component.trim()) throw new Error(`${profile.id} contains a component binding without an id`);
    if (binding.renderer.kind === "react") {
      if (!binding.renderer.package.trim() || !binding.renderer.exportName.trim()) {
        throw new Error(`${profile.id}.${binding.component} has an incomplete React renderer`);
      }
    } else if (binding.renderer.kind === "custom-element" && !binding.renderer.tagName.includes("-")) {
      throw new Error(`${profile.id}.${binding.component} custom-element tag must contain a hyphen`);
    } else if (binding.renderer.kind === "composition" && !binding.renderer.id.trim()) {
      throw new Error(`${profile.id}.${binding.component} composition needs an id`);
    }
    assertUnique(binding.capabilities ?? [], `${profile.id}.${binding.component}.capabilities`);
    for (const [property, mapping] of Object.entries(binding.properties ?? {})) {
      if (!property.trim() || !mapping.target.trim()) {
        throw new Error(`${profile.id}.${binding.component} has an incomplete property mapping`);
      }
    }
  }
}

/** Registry used by a Studio host to select a profile without hidden global state. */
export class DesignSystemRegistry {
  readonly #profiles = new Map<string, DesignSystemProfile>();

  constructor(profiles: readonly DesignSystemProfile[] = []) {
    profiles.forEach((profile) => this.register(profile));
  }

  register(profile: DesignSystemProfile): void {
    validateDesignSystemProfile(profile);
    if (this.#profiles.has(profile.id)) throw new Error(`Design-system profile "${profile.id}" is already registered`);
    this.#profiles.set(profile.id, profile);
  }

  get(id: string): DesignSystemProfile | undefined {
    return this.#profiles.get(id);
  }

  require(id: string): DesignSystemProfile {
    const profile = this.get(id);
    if (!profile) throw new Error(`Unknown design-system profile "${id}"`);
    return profile;
  }

  list(): DesignSystemProfile[] {
    return [...this.#profiles.values()];
  }
}

export function componentAdapter(profile: DesignSystemProfile, componentId: string): ComponentAdapterDefinition | undefined {
  return profile.components.find((binding) => binding.component === componentId);
}

/**
 * Converts canonical effective properties into a renderer-neutral native payload.
 * Only declared mappings are emitted unless `passthroughProperties` is enabled.
 */
export function adaptComponentProperties(binding: ComponentAdapterDefinition, values: PropertyValues): AdaptedComponentProperties {
  const result: AdaptedComponentProperties = { attributes: {}, properties: {} };
  for (const [property, value] of Object.entries(values)) {
    if (value === undefined) continue;
    const mapping = binding.properties?.[property];
    if (!mapping && !binding.passthroughProperties) continue;
    const target = mapping?.target ?? property;
    const targetKind = mapping?.targetKind ?? "property";
    const mapped = mapping?.values && Object.prototype.hasOwnProperty.call(mapping.values, String(value))
      ? mapping.values[String(value)]
      : value;
    if (mapped === null || mapped === undefined) continue;
    if (targetKind === "text") result.text = String(mapped);
    else if (targetKind === "attribute") result.attributes[target] = mapped;
    else result.properties[target] = mapped;
  }
  return result;
}

/** Default React implementation retained for all existing Studio consumers. */
export const DEFAULT_DESIGN_SYSTEM_PROFILE: DesignSystemProfile = {
  id: "studio",
  name: "UX/UI Master Studio",
  description: "Canonical token, property, component and recipe registries rendered by the Studio React components.",
  profileVersion: 1,
  source: "packages/components-react",
  defaultTheme: "eden-mountain",
  supportedThemes: ["corporate", "luxury", "playful", "eden-mountain"],
  supportedModes: ["light", "dark"],
  tokenSources: [{ id: "studio", label: "Studio DTCG tokens", format: "dtcg", path: "packages/token-registry" }],
  components: ["Button", "Input", "Card"].map((exportName) => ({
    component: exportName.toLowerCase(),
    renderer: { kind: "react" as const, package: "@uxms/components-react", exportName },
    passthroughProperties: true,
  })),
};

validateDesignSystemProfile(DEFAULT_DESIGN_SYSTEM_PROFILE);
