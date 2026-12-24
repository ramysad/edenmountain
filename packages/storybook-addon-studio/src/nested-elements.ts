import type { StudioContext } from "@uxms/configuration-compiler";
import { ICON_ALIASES } from "@uxms/icon-engine";
import { argTypesFromSchema, buttonControlArgTypes, primitiveControlArgTypes, type StudioArgType } from "./argtypes.js";

export const ELEMENT_OVERRIDES_ARG = "studioElementOverrides";

export interface NestedElement {
  id: string;
  component: string;
  parent: string;
  label: string;
  values: Record<string, unknown>;
  editable: boolean;
  locked?: string[];
}

export interface ElementOverrides {
  instances: Record<string, Record<string, unknown>>;
  matching: Record<string, Record<string, unknown>>;
}

export type ElementScenes = Record<string, ElementOverrides>;

const safeKey = (key: string) => !["__proto__", "prototype", "constructor"].includes(key);
const plainObject = (value: unknown): value is Record<string, unknown> => Boolean(value) && typeof value === "object" && !Array.isArray(value)
  && [Object.prototype, null].includes(Object.getPrototypeOf(value));

/** Controls for a selected child use the same curated primitive presentation as its standalone Playground. */
export function nestedElementControlArgTypes(componentId: string, ctx: StudioContext): Record<string, StudioArgType> {
  const component = ctx.components.require(componentId);
  const schema = argTypesFromSchema(componentId, ctx);
  let controls: Record<string, StudioArgType>;
  if (componentId === "button") {
    const curated = buttonControlArgTypes(ctx);
    const actual = new Set(component.properties.map(property => property.property));
    controls = Object.fromEntries(Object.entries(curated).filter(([key]) => actual.has(key)).map(([key, type]) => {
      if (key !== "iconStart" && key !== "iconEnd") return [key, type];
      const source = schema[key]!;
      return [key, {
        ...type,
        ...source,
        name: key === "iconStart" ? "Leading icon" : "Trailing icon",
        options: ["none", ...ICON_ALIASES.map(alias => alias.alias)],
        control: { type: "select", labels: { none: "None", ...Object.fromEntries(ICON_ALIASES.map(alias => [alias.alias, alias.label])) } },
        studioDefaultValue: source.studioDefaultValue ?? "none",
        studioFloatingDropdown: true,
        studioSearchableDropdown: true,
        studioIconAliasOptions: true,
        studioOptionDescriptions: Object.fromEntries(ICON_ALIASES.map(alias => [alias.alias, alias.alias])),
        studioOptionTitles: Object.fromEntries(ICON_ALIASES.map(alias => [alias.alias, `${alias.label} · ${alias.alias}`])),
        if: undefined,
        table: { ...source.table, category: "Icons" },
      } satisfies StudioArgType];
    }));
    for (const key of ["disabled", "loading", "toggle", "selected"]) {
      if (!schema[key]) continue;
      controls[key] = {
        ...schema[key]!,
        name: key === "disabled" ? "Disabled" : key === "loading" ? "Loading" : key === "toggle" ? "Toggle button" : "Checked",
        ...(key === "selected" ? { if: { arg: "toggle", truthy: true } } : {}),
        table: { ...schema[key]!.table, category: "States" },
      };
    }
  } else {
    try { controls = primitiveControlArgTypes(componentId, ctx); }
    catch (cause) {
      if (!(cause instanceof Error) || !cause.message.startsWith("No curated Studio primitive controls for ")) throw cause;
      controls = schema;
    }
  }
  const declared = new Set(component.properties.map(property => property.property));
  return Object.fromEntries(Object.entries(controls).filter(([key]) => declared.has(key) && key !== "studioState"));
}

export function readElementScenes(serialized: unknown): ElementScenes {
  if (serialized === undefined || serialized === "") return {};
  if (typeof serialized !== "string" || serialized.length > 20_000) throw new Error("Invalid nested element overrides.");
  const parsed: unknown = JSON.parse(serialized);
  if (!plainObject(parsed)) throw new Error("Nested element overrides must be an object.");
  for (const [scene, overrides] of Object.entries(parsed)) {
    if (!safeKey(scene) || !plainObject(overrides)) throw new Error("Invalid nested element scene.");
    for (const layer of ["instances", "matching"]) {
      const entries = overrides[layer];
      if (!plainObject(entries)) throw new Error("Invalid nested element layer.");
      for (const [target, props] of Object.entries(entries)) {
        if (!safeKey(target) || !plainObject(props) || Object.entries(props).some(([key, value]) => !safeKey(key)
          || !(typeof value === "string" || typeof value === "boolean" || typeof value === "number" && Number.isFinite(value)))) {
          throw new Error("Invalid nested element property.");
        }
      }
    }
  }
  return parsed as unknown as ElementScenes;
}

export function elementProperties(element: NestedElement, overrides: ElementOverrides | undefined): Record<string, unknown> {
  return { ...overrides?.matching[`${element.parent}|${element.component}`], ...overrides?.instances[element.id] };
}

export function patchElementScene(scenes: ElementScenes, scene: string, element: NestedElement, elements: NestedElement[],
  scope: "selected" | "matching", patch: Record<string, unknown>): ElementScenes {
  if (!element.editable) throw new Error("This element is read-only.");
  if (Object.entries(patch).some(([property, value]) => value !== undefined && element.locked?.includes(property))) throw new Error("This property is controlled by its parent.");
  const previous = scenes[scene] ?? { instances: {}, matching: {} };
  const instances = Object.fromEntries(Object.entries(previous.instances).map(([key, value]) => [key, { ...value }]));
  const matching = Object.fromEntries(Object.entries(previous.matching).map(([key, value]) => [key, { ...value }]));
  const target = scope === "selected" ? element.id : `${element.parent}|${element.component}`;
  const layer = scope === "selected" ? instances : matching;
  const next = { ...layer[target] };
  for (const [property, value] of Object.entries(patch)) {
    if (value === undefined) delete next[property];
    else next[property] = value;
    if (scope === "matching") for (const sibling of elements.filter(candidate => candidate.parent === element.parent && candidate.component === element.component)) {
      if (instances[sibling.id]) delete instances[sibling.id]![property];
    }
  }
  if (Object.keys(next).length) layer[target] = next;
  else delete layer[target];
  const result = { ...scenes, [scene]: { instances, matching } };
  readElementScenes(JSON.stringify(result));
  return result;
}