import { checkRules, type ComponentDefinition, type ComponentRegistry } from "@uxms/component-registry";
import { normalizeIntentProps, validateComposition, type AuthoredComponentDefinition, type CompositionNode } from "@uxms/composition-engine";
import { validatePropertyValue, stepValues, type IconLookup, type PropertyRegistry, type PropertyValues } from "@uxms/property-registry";
import { resolveComponentProperties, valuesOf, type RecipeRegistry, type ResponsivePropertyOverrides } from "@uxms/recipe-engine";
import { BREAKPOINTS, spacingScaleError, type SpacingOverrides, type ChoiceRegistry, type FoundationField, type FoundationOverrides, type TokenSlot } from "@uxms/token-registry";
import { LETTER_SPACINGS, LINE_HEIGHTS, ROLE_LEADING, TEXT_TRANSFORMS, TYPE_SCALE_BASES, TYPE_SCALE_RATIOS, type FontRegistry } from "@uxms/typography-engine";
import type { LetterSpacingId, LineHeightId, TextTransformId } from "@uxms/token-registry";
import { extendValidationContext, type AppliedRegistryExtensions, type RegistryExtensions } from "./registry.js";
import { isStoryArgs, isStoryDocumentationMap, type StoryArgs, type StoryDocumentationMap } from "./story-args.js";
import { GRADIENT_KEY, validateGradientArguments } from "./gradients.js";
import { validateFoundations } from "./foundations.js";

export * from "./contrast.js";
export * from "./registry.js";
export * from "./story-args.js";
export * from "./gradients.js";
export * from "./foundations.js";

export const CONFIGURATION_SCHEMA_VERSION = 1;

/** Persisted studio configuration: the global token layer plus property layers. */
export interface StudioConfiguration {
  schemaVersion: typeof CONFIGURATION_SCHEMA_VERSION;
  /** Optional on legacy documents; Studio stores stamp new drafts with the active profile. */
  systemId?: string;
  profileVersion?: number;
  id: string;
  name: string;
  /** Incremented on every save. */
  revision: number;
  updatedAt: string;
  /** Global token layer: slot id → approved choice id (choice slots) or step value (step slots). */
  tokens: Record<string, string | number>;
  /**
   * Optional foundation value overrides, nested by token path (`{ space: { "4": 18 } }` ⇔ `space.4`).
   * Only allow-listed paths with bounded values (see `FOUNDATION_FIELDS`); absent paths keep the design value.
   */
  foundations?: FoundationOverrides;
  /** Studio spacing multiplier overrides and added steps; pixel values derive from the base unit. */
  spacing?: SpacingOverrides;
  properties: {
    global: PropertyValues;
    components: Record<string, PropertyValues>;
    /** Optional for compatibility with configurations authored before responsive overrides. */
    breakpoints?: Record<string, ResponsivePropertyOverrides>;
  };
  /** Component id → recipe id applied at the recipe layer. */
  recipes: Record<string, string>;
  /** Optional slot composition authored in the Storybook Studio panel. */
  composition?: CompositionNode;
  /** Optional reusable components authored in Component Builder. */
  authoredComponents?: Record<string, AuthoredComponentDefinition>;
  /** Editable Storybook controls, including content, isolated by exact story id. */
  stories?: Record<string, StoryArgs>;
  /** Editable, story-scoped Markdown documentation, isolated by exact story id. */
  storyDocumentation?: StoryDocumentationMap;
  /** Administrator-registered palettes, shapes, fonts and brand icons. */
  registry?: RegistryExtensions;
  /** Font assignments that replace the theme's role fonts in every theme. */
  typography?: TypographyOverrides;
  /** Shared Storybook typography preview settings, saved with the active design-system revision. */
  previewTypography?: PreviewTypography;
}

export interface PreviewTypography {
  fontExpressive: string;
  fontInformative: string;
  typeScale: number;
  baselineFont: number;
  weights?: Record<string, number>;
}

export const FONT_ROLES = ["display", "heading", "body", "label", "mono"] as const;
export type FontRoleId = (typeof FONT_ROLES)[number];

export interface TypographyRoleOverride {
  latin?: string;
  arabic?: string;
  letterSpacing?: LetterSpacingId;
  lineHeight?: LineHeightId;
  textTransform?: TextTransformId;
}

export interface TypographyOverrides {
  roles?: Partial<Record<FontRoleId, TypographyRoleOverride>>;
  /** Approved base size (px) and ratio; each theme keeps its own value for anything not set. */
  scale?: { base?: number; ratio?: number };
  fluid?: boolean;
}

export interface ValidationIssue {
  severity: "error" | "warning";
  code: string;
  path: string;
  message: string;
}

export interface ValidationContext {
  choices: ChoiceRegistry;
  slots: readonly TokenSlot[];
  properties: PropertyRegistry;
  components: ComponentRegistry;
  recipes: RecipeRegistry;
  icons?: IconLookup;
  fonts?: FontRegistry;
  /** Set when the registries already include a configuration's registry extensions. */
  registryExtensions?: AppliedRegistryExtensions;
  /** Foundation fields the design system exposes (profile families). Omitted means every allow-listed field. */
  foundations?: ReadonlyMap<string, FoundationField>;
}

export function validateCompositionConfiguration(root: CompositionNode, ctx: ValidationContext): ValidationIssue[] {
  return validateComposition(root, ctx.components, {
    isSpacingChoice: (id) => ctx.choices.has(id, "spacing"),
    validateProps: (componentId, rawProps) => {
      const props = normalizeIntentProps(rawProps);
      const component = ctx.components.require(componentId);
      const valueIssues = validateValues(component, props, ctx, `composition.${componentId}.props`);
      const effective = { ...ctx.components.defaults(componentId), ...props };
      const ruleIssues = checkRules(component, effective).map((violation) => ({
        severity: violation.severity,
        message: `${component.name}: ${violation.message}`,
      }));
      return [
        ...valueIssues.map((issue) => ({ severity: issue.severity, message: issue.message })),
        ...ruleIssues,
      ];
    },
  }).map((issue) => ({
    severity: issue.severity,
    code: `composition:${issue.code}`,
    path: `composition.${issue.path}`,
    message: issue.message,
  }));
}

function compositionNodeAtPath(root: CompositionNode, path: string[]): CompositionNode | undefined {
  let node = root;
  for (let index = 0; index < path.length;) {
    if (node.kind === "layout" && path[index] === "children") {
      const childIndex = Number(path[index + 1]);
      if (!Number.isInteger(childIndex) || childIndex < 0) return undefined;
      node = node.children[childIndex]!;
      index += 2;
    } else if (node.kind === "component" && path[index] === "slots") {
      const slot = path[index + 1];
      const childIndex = Number(path[index + 2]);
      if (!slot || !Number.isInteger(childIndex) || childIndex < 0) return undefined;
      node = node.slots?.[slot]?.[childIndex]!;
      index += 3;
    } else return undefined;
    if (!node) return undefined;
  }
  return node;
}

function validateAuthoredComponent(definition: AuthoredComponentDefinition, key: string, ctx: ValidationContext): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const base = `authoredComponents.${key}`;
  const add = (code: string, path: string, message: string) => issues.push({ severity: "error", code, path, message });
  if (!/^[a-z][a-z0-9-]{0,62}$/.test(key) || definition.id !== key) {
    add("authored-component-id", `${base}.id`, "Component ids must be lowercase kebab-case and match their configuration key.");
  }
  if (definition.schemaVersion !== 1) add("authored-component-version", `${base}.schemaVersion`, "Unsupported authored component schema version.");
  if (typeof definition.name !== "string" || !definition.name.trim() || definition.name.length > 80) {
    add("authored-component-name", `${base}.name`, "Component names must contain 1 to 80 characters.");
  }
  if (typeof definition.description !== "string" || definition.description.length > 1000) {
    add("authored-component-description", `${base}.description`, "Component descriptions must be text no longer than 1000 characters.");
  }
  if (!Array.isArray(definition.runtimes) || definition.runtimes.length === 0 ||
    new Set(definition.runtimes).size !== definition.runtimes.length ||
    definition.runtimes.some(runtime => runtime !== "react" && runtime !== "custom-element")) {
    add("authored-component-runtimes", `${base}.runtimes`, "Choose one or more supported runtimes without duplicates.");
  }
  if (!Array.isArray(definition.properties) || !Array.isArray(definition.slots)) {
    add("authored-component-interface", base, "Component properties and slots must be arrays.");
    return issues;
  }
  if (definition.root && typeof definition.root === "object" && ["component", "layout", "text", "icon", "media"].includes(definition.root.kind)) {
    try {
      issues.push(...validateCompositionConfiguration(definition.root, ctx).map(issue => ({ ...issue, path: `${base}.${issue.path}` })));
    } catch (error) {
      add("authored-component-root", `${base}.root`, `Invalid composition: ${(error as Error).message}`);
    }
  } else add("authored-component-root", `${base}.root`, "A component requires a valid composition root.");

  const propertyIds = new Set<string>();
  definition.properties.forEach((property, index) => {
    const path = `${base}.properties.${index}`;
    if (!/^[a-z][a-zA-Z0-9-]{0,63}$/.test(property.id) || propertyIds.has(property.id)) {
      add("authored-component-property-id", `${path}.id`, "Property ids must be unique and use a lowercase letter followed by letters, numbers or hyphens.");
    }
    propertyIds.add(property.id);
    if (!property.label.trim()) add("authored-component-property-label", `${path}.label`, "Property labels cannot be empty.");
    if (!Array.isArray(property.binding?.nodePath) || typeof property.binding.property !== "string") {
      add("authored-component-property-binding", `${path}.binding`, "Each public property needs a valid node path and property name.");
      return;
    }
    const node = compositionNodeAtPath(definition.root, property.binding.nodePath);
    if (!node) {
      add("authored-component-property-binding", `${path}.binding.nodePath`, "Property binding does not point to a node in the component composition.");
      return;
    }
    const target = node.kind === "component" ? ctx.properties.get(property.binding.property) : undefined;
    const kind = node.kind === "text" && property.binding.property === "text" ? "text" : target?.kind;
    const compatible = property.type === "text" ? kind === "text"
      : property.type === "boolean" ? kind === "boolean"
      : property.type === "number" ? kind === "step"
      : property.type === "choice" ? kind === "choice" || kind === "enum"
      : property.type === "token" ? kind === "choice" && property.tokenCategory === (target?.kind === "choice" ? target.category : undefined)
      : false;
    if (!compatible) {
      add("authored-component-property-type", `${path}.binding.property`, `The ${property.type} control is incompatible with its bound property.`);
      return;
    }
    if (property.type === "choice" && (!Array.isArray(property.choices) || property.choices.length === 0 ||
      new Set(property.choices.map(choice => choice.value)).size !== property.choices.length)) {
      add("authored-component-property-choices", `${path}.choices`, "Choice properties need unique, labelled options.");
    }
    if (property.type === "token" && property.tokenCategory && !ctx.choices.list().some(choice => choice.category === property.tokenCategory)) {
      add("authored-component-token-category", `${path}.tokenCategory`, `Unknown token category "${property.tokenCategory}".`);
    }
  });

  const slotIds = new Set<string>();
  definition.slots.forEach((slot, index) => {
    const path = `${base}.slots.${index}`;
    if (!/^[a-z][a-zA-Z0-9-]{0,63}$/.test(slot.id) || slotIds.has(slot.id)) {
      add("authored-component-slot-id", `${path}.id`, "Slot ids must be unique and use a lowercase letter followed by letters, numbers or hyphens.");
    }
    slotIds.add(slot.id);
    if (!Number.isInteger(slot.min) || !Number.isInteger(slot.max) || slot.min < 0 || slot.max < slot.min || !slot.accepts.length) {
      add("authored-component-slot-contract", path, "Slots need accepted content and a valid minimum and maximum.");
    }
    if (!Array.isArray(slot.binding?.nodePath) || typeof slot.binding.slot !== "string") {
      add("authored-component-slot-binding", `${path}.binding`, "Each public slot needs a valid node path and source slot name.");
      return;
    }
    const node = compositionNodeAtPath(definition.root, slot.binding.nodePath);
    const source = node?.kind === "component" ? ctx.components.get(node.component)?.slots.find(candidate => candidate.name === slot.binding.slot) : undefined;
    if (!source || slot.min < source.min || slot.max > source.max || slot.accepts.some(type => !source.accepts.includes(type))) {
      add("authored-component-slot-binding", `${path}.binding`, "Public slot must map to a compatible registered component slot and stay within its limits.");
    }
  });
  return issues;
}

export function createEmptyConfiguration(id = "default", name = "Untitled configuration"): StudioConfiguration {
  return {
    schemaVersion: CONFIGURATION_SCHEMA_VERSION,
    id,
    name,
    revision: 0,
    updatedAt: new Date(0).toISOString(),
    tokens: {},
    properties: { global: {}, components: {}, breakpoints: {} },
    recipes: {},
  };
}

export function validateTokenSlotValue(slot: TokenSlot, value: unknown, choices: ChoiceRegistry): string | undefined {
  if (slot.kind === "choice") {
    if (typeof value !== "string") return `${slot.label}: expected an approved ${slot.category} choice id`;
    if (!choices.has(value, slot.category)) return `${slot.label}: "${value}" is not an approved ${slot.category} choice`;
    return undefined;
  }
  if (typeof value !== "number") return `${slot.label}: expected a number`;
  return stepValues(slot).includes(value) ? undefined : `${slot.label}: ${value}${slot.unit} is not one of ${stepValues(slot).join(", ")}`;
}

/** Validates value legality, then illegal combinations on the effective (configuration-level) values. */
export function validateConfiguration(config: StudioConfiguration, baseCtx: ValidationContext): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const spacingError = spacingScaleError(config.spacing);
  if (spacingError) issues.push({ severity: "error", code: "invalid-spacing-scale", path: "spacing", message: spacingError });
  if (config.previewTypography !== undefined) {
    const preview = config.previewTypography;
    if (!preview || typeof preview !== "object" || Array.isArray(preview) ||
      typeof preview.fontExpressive !== "string" || !preview.fontExpressive.trim() || preview.fontExpressive.length > 120 ||
      typeof preview.fontInformative !== "string" || !preview.fontInformative.trim() || preview.fontInformative.length > 120 ||
      ![1.2, 1.25, 1.333, 1.414, 1.5, 1.618].includes(preview.typeScale) ||
      !Number.isInteger(preview.baselineFont) || preview.baselineFont < 12 || preview.baselineFont > 32 ||
      (preview.weights !== undefined && (!preview.weights || typeof preview.weights !== "object" || Array.isArray(preview.weights) ||
        Object.entries(preview.weights).some(([style, weight]) => !/^[a-z0-9-]{1,32}$/.test(style) || !Number.isInteger(weight) || weight < 100 || weight > 1000)))) {
      issues.push({ severity: "error", code: "invalid-preview-typography", path: "previewTypography", message: "Preview typography requires font names, an approved scale ratio and an integer baseline from 12 to 32px." });
    }
  }
  if (config.stories !== undefined && (!config.stories || typeof config.stories !== "object" || Array.isArray(config.stories) ||
    Object.entries(config.stories).some(([id, args]) => !/^[a-z0-9][a-z0-9-]*--[a-z0-9-]+$/.test(id) || !isStoryArgs(args)))) {
    issues.push({ severity: "error", code: "invalid-story-args", path: "stories", message: "Story controls must use valid story ids and bounded JSON content." });
  }
  if (config.storyDocumentation !== undefined && !isStoryDocumentationMap(config.storyDocumentation)) {
    issues.push({ severity: "error", code: "invalid-story-documentation", path: "storyDocumentation", message: "Story documentation must use valid story ids and contain only bounded Markdown text fields." });
  }
  const ctx = baseCtx.registryExtensions?.source === config.registry ? baseCtx : extendValidationContext(baseCtx, config.registry);
  for (const [id, args] of Object.entries(config.stories ?? {})) {
    if (args && typeof args === "object" && GRADIENT_KEY in args) {
      try { validateGradientArguments(args); }
      catch (cause) { issues.push({ severity: "error", code: "invalid-gradients", path: `stories.${id}.${GRADIENT_KEY}`, message: (cause as Error).message }); }
    }
  }
  issues.push(...(ctx.registryExtensions?.issues ?? []));
  const lookups = { choices: ctx.choices, ...(ctx.icons ? { icons: ctx.icons } : {}) };
  if (config.schemaVersion !== CONFIGURATION_SCHEMA_VERSION) {
    issues.push({ severity: "error", code: "schema-version", path: "schemaVersion", message: `Unsupported schema version ${String(config.schemaVersion)}` });
    return issues;
  }
  for (const [slotId, value] of Object.entries(config.tokens)) {
    const slot = ctx.slots.find((s) => s.id === slotId);
    if (!slot) {
      issues.push({ severity: "error", code: "unknown-slot", path: `tokens.${slotId}`, message: `Unknown global token slot "${slotId}"` });
      continue;
    }
    const problem = validateTokenSlotValue(slot, value, ctx.choices);
    if (problem) issues.push({ severity: "error", code: "invalid-token-choice", path: `tokens.${slotId}`, message: problem });
  }
  issues.push(...validateFoundations(config, ctx));
  const inheritable = new Set(ctx.components.list().flatMap((c) => c.properties.filter((p) => p.inheritable).map((p) => p.property)));
  for (const [prop, value] of Object.entries(config.properties.global)) {
    const def = ctx.properties.get(prop);
    if (!def) {
      issues.push({ severity: "error", code: "unknown-property", path: `properties.global.${prop}`, message: `Unknown property "${prop}"` });
      continue;
    }
    if (!inheritable.has(prop)) issues.push({ severity: "warning", code: "not-inheritable", path: `properties.global.${prop}`, message: `"${def.label}" is not inheritable by any component; the global value has no effect` });
    const problem = value === undefined ? undefined : validatePropertyValue(def, value, lookups);
    if (problem) issues.push({ severity: "error", code: "invalid-value", path: `properties.global.${prop}`, message: problem });
  }
  for (const [componentId, values] of Object.entries(config.properties.components)) {
    const component = ctx.components.get(componentId);
    if (!component) {
      issues.push({ severity: "error", code: "unknown-component", path: `properties.components.${componentId}`, message: `Unknown component "${componentId}"` });
      continue;
    }
    issues.push(...validateValues(component, values, ctx, `properties.components.${componentId}`));
  }
  for (const [breakpoint, overrides] of Object.entries(config.properties.breakpoints ?? {})) {
    if (!BREAKPOINTS.some((candidate) => candidate.id === breakpoint)) {
      issues.push({ severity: "error", code: "unknown-breakpoint", path: `properties.breakpoints.${breakpoint}`, message: `Unknown breakpoint "${breakpoint}"` });
      continue;
    }
    for (const [property, value] of Object.entries(overrides.global ?? {})) {
      const def = ctx.properties.get(property);
      if (!def) {
        issues.push({ severity: "error", code: "unknown-property", path: `properties.breakpoints.${breakpoint}.global.${property}`, message: `Unknown property "${property}"` });
        continue;
      }
      if (!inheritable.has(property)) {
        issues.push({ severity: "warning", code: "not-inheritable", path: `properties.breakpoints.${breakpoint}.global.${property}`, message: `"${def.label}" is not inheritable; the responsive global value has no effect` });
      }
      const problem = value === undefined ? undefined : validatePropertyValue(def, value, lookups);
      if (problem) issues.push({ severity: "error", code: "invalid-value", path: `properties.breakpoints.${breakpoint}.global.${property}`, message: problem });
    }
    for (const [componentId, values] of Object.entries(overrides.components ?? {})) {
      const component = ctx.components.get(componentId);
      if (!component) {
        issues.push({ severity: "error", code: "unknown-component", path: `properties.breakpoints.${breakpoint}.components.${componentId}`, message: `Unknown component "${componentId}"` });
        continue;
      }
      issues.push(...validateValues(component, values, ctx, `properties.breakpoints.${breakpoint}.components.${componentId}`));
    }
  }
  for (const [componentId, recipeId] of Object.entries(config.recipes)) {
    const recipe = ctx.recipes.get(recipeId);
    if (!recipe) issues.push({ severity: "error", code: "unknown-recipe", path: `recipes.${componentId}`, message: `Unknown recipe "${recipeId}"` });
    else if (recipe.component !== componentId) issues.push({ severity: "error", code: "recipe-mismatch", path: `recipes.${componentId}`, message: `Recipe "${recipeId}" belongs to ${recipe.component}` });
  }
  if (config.composition) {
    issues.push(...validateCompositionConfiguration(config.composition, ctx));
  }
  if (config.authoredComponents !== undefined) {
    if (!config.authoredComponents || typeof config.authoredComponents !== "object" || Array.isArray(config.authoredComponents)) {
      issues.push({ severity: "error", code: "authored-components", path: "authoredComponents", message: "Authored components must be an object keyed by component id." });
    } else {
      for (const [id, definition] of Object.entries(config.authoredComponents)) {
        if (!definition || typeof definition !== "object" || Array.isArray(definition)) {
          issues.push({ severity: "error", code: "authored-component", path: `authoredComponents.${id}`, message: "Authored component definition must be an object." });
          continue;
        }
        issues.push(...validateAuthoredComponent(definition, id, ctx));
      }
    }
  }
  for (const [role, scripts] of Object.entries(config.typography?.roles ?? {})) {
    if (!(FONT_ROLES as readonly string[]).includes(role)) {
      issues.push({ severity: "error", code: "unknown-font-role", path: `typography.roles.${role}`, message: `Unknown typography role "${role}"` });
      continue;
    }
    for (const script of ["latin", "arabic"] as const) {
      const fontId = scripts?.[script];
      if (fontId === undefined || !ctx.fonts) continue;
      const font = ctx.fonts.get(fontId);
      if (!font) issues.push({ severity: "error", code: "unknown-font", path: `typography.roles.${role}.${script}`, message: `Font "${fontId}" is not registered` });
      else if (!font.scripts.includes(script)) issues.push({ severity: "error", code: "font-script", path: `typography.roles.${role}.${script}`, message: `${font.label} does not support ${script} text` });
    }
    const approved: Array<[keyof TypographyRoleOverride, readonly string[]]> = [
      ["letterSpacing", Object.keys(LETTER_SPACINGS)],
      ["lineHeight", ROLE_LEADING[role as FontRoleId] ?? Object.keys(LINE_HEIGHTS)],
      ["textTransform", TEXT_TRANSFORMS],
    ];
    for (const [key, allowed] of approved) {
      const value = scripts?.[key];
      if (value !== undefined && !allowed.includes(value)) issues.push({ severity: "error", code: "typography-style", path: `typography.roles.${role}.${key}`, message: `"${value}" is not an approved ${key}; choose ${allowed.join(", ")}` });
    }
  }
  const scale = config.typography?.scale;
  if (scale?.base !== undefined && !(TYPE_SCALE_BASES as readonly number[]).includes(scale.base)) issues.push({ severity: "error", code: "typography-scale", path: "typography.scale.base", message: `Base size must be one of ${TYPE_SCALE_BASES.join(", ")}px` });
  if (scale?.ratio !== undefined && !(TYPE_SCALE_RATIOS as readonly number[]).includes(scale.ratio)) issues.push({ severity: "error", code: "typography-scale", path: "typography.scale.ratio", message: `Scale ratio must be one of ${TYPE_SCALE_RATIOS.join(", ")}` });
  if (issues.some((i) => i.severity === "error")) return issues;
  const configuredBreakpoints = config.properties.breakpoints ?? {};
  const validationBreakpoints = [
    undefined,
    ...BREAKPOINTS.filter(({ id }) => configuredBreakpoints[id]).map(({ id }) => id),
  ];
  for (const breakpoint of validationBreakpoints) {
    const activeIndex = BREAKPOINTS.findIndex((candidate) => candidate.id === breakpoint);
    const responsive = activeIndex < 0
      ? []
      : BREAKPOINTS.slice(0, activeIndex + 1).flatMap(({ id }) => {
          const overrides = configuredBreakpoints[id];
          return overrides ? [{ breakpoint: id, overrides }] : [];
        });
    for (const component of ctx.components.list()) {
      const effective = resolveComponentProperties(
        component,
        {
          global: config.properties.global,
          component: config.properties.components[component.id] ?? {},
          ...(responsive.length ? { responsive } : {}),
          ...(config.recipes[component.id] ? { recipe: config.recipes[component.id]! } : {}),
        },
        ctx.recipes,
      );
      for (const v of checkRules(component, valuesOf(effective))) {
        const path = breakpoint ? `properties.breakpoints.${breakpoint}.components.${component.id}` : `properties.components.${component.id}`;
        issues.push({ severity: v.severity, code: `rule:${v.rule}`, path, message: `${component.name}: ${v.message}` });
      }
    }
  }
  return issues;
}

/** Validates a set of values for one component (e.g. instance props) without combination rules. */
export function validateValues(component: ComponentDefinition, values: PropertyValues, ctx: Pick<ValidationContext, "choices" | "properties" | "icons">, path = component.id): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const declared = new Set(component.properties.map((p) => p.property));
  for (const [prop, value] of Object.entries(values)) {
    if (value === undefined) continue;
    if (!declared.has(prop)) {
      issues.push({ severity: "error", code: "undeclared-property", path: `${path}.${prop}`, message: `${component.name} does not declare "${prop}"` });
      continue;
    }
    const problem = validatePropertyValue(ctx.properties.require(prop), value, { choices: ctx.choices, ...(ctx.icons ? { icons: ctx.icons } : {}) });
    if (problem) issues.push({ severity: "error", code: "invalid-value", path: `${path}.${prop}`, message: problem });
  }
  return issues;
}

/** Full instance check: legal values plus illegal-combination rules on effective values. */
export function validateInstance(component: ComponentDefinition, effective: PropertyValues, ctx: Pick<ValidationContext, "choices" | "properties" | "icons">): ValidationIssue[] {
  return [
    ...validateValues(component, effective, ctx),
    ...checkRules(component, effective).map((v) => ({ severity: v.severity, code: `rule:${v.rule}`, path: component.id, message: v.message })),
  ];
}
