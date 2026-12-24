import {
  exposedDefault,
  exposedField,
  exposedFor,
  exposedSlotFor,
  exposeProperty,
  exposeSlot,
  findNode,
  findPattern,
  instanceSlots,
  isUnsafeUrl,
  LINK_COMPONENTS,
  PATTERN_CATEGORIES,
  regionSlots,
  removeExposedSlot,
  resolvePatternNodes,
  setVariantValue,
  TEXT_ALIGNS,
  TEXT_STYLES,
  TEXT_TAGS,
  TEXT_TONES,
  textSlotFields,
  textStyle,
  unexposeBinding,
  URL_PROPERTY,
  VIEWPORTS,
  type EditorNode,
  type ExposedProperty,
  type ItemVariant,
  type NodeOverride,
  type PatternDocument,
  type PatternNode,
  type PropertyBinding,
  type TextNode,
  type TextOverrideField,
} from "@uxms/builder-runtime";
import type { StudioContext } from "@uxms/configuration-compiler";
import type { IconPack, IconWeight } from "@uxms/icon-engine";
import { INHERIT, validatePropertyValue, type PropertyValue } from "@uxms/property-registry";
import {
  argTypeForProperty,
  argTypesFromSchema,
  componentControlArgTypes,
  designDefault,
  GLOBALS,
  liveSchemaArgType,
  liveTokenArgType,
  readStudioGlobals,
  type DesignerArgType,
  type LiveControlsContext,
  type StudioGlobals,
} from "@uxms/storybook-addon-studio/inspector";
import type { ResolveResult } from "@uxms/token-resolver";
import type { StudioConfiguration } from "@uxms/validation-engine";
import type { Selection } from "../protocol.js";
import { resolveInheritance, type SourceId } from "./inheritance.js";
import { documentNodes, setHref, setInstanceProp, setInstanceVariant, setNodeFields, setProperty, setSlotText, setText, setTextField, slotContentUses, updateItem, updatePage, updatePattern, type DocRef } from "./operations.js";
import { recipeOptions } from "./recipes.js";
import type { Workspace } from "./workspace.js";

/**
 * The Builder inspector shows the Studio Controls: a design-system component gets the fields of its Studio
 * Playground, from the same generator and with the same live presentation (design values, swatches, shapes, Auto),
 * rendered by the same `DesignerControls`. Builder keeps only what one element on a page can change — the
 * component's registry properties — and leaves the design system's own values (tokens, state colors, density) to
 * the Studio. What Builder adds (copy slots, links, recipes, layers, text styles, a library item's API) is described
 * the same way, so every field in Builder looks and behaves like a Studio control.
 */
export interface InspectorField {
  type: DesignerArgType;
  /** The shown value; unset shows the design value. */
  value: unknown;
  /** The value without this layer's edit: a different `value` is an edit, with an inline reset. */
  initial: unknown;
  /** Applies a value to the workspace; undefined removes this layer's edit. */
  write(workspace: Workspace, value: unknown): Workspace;
  /** Typing in the field is one undo step. */
  typing?: boolean;
  /** Rejects a value before it is applied, with the reason shown beside the field. */
  validate?(value: unknown): string | undefined;
  /** A problem with the stored value. */
  error?: string;
  /** A choice that only changes the inspector (the link's "Other address"); true when it was handled. */
  local?(value: unknown): boolean;
}

export interface FieldSet {
  fields: Record<string, InspectorField>;
  /** Effective values of properties without a field, for the visibility conditions of those with one. */
  context: Record<string, unknown>;
}

export interface ControlsEnv {
  ctx: StudioContext;
  themeId: string;
  configuration: StudioConfiguration;
  compiled: ResolveResult;
  globals: StudioGlobals;
  workspace: Workspace;
  doc: DocRef;
  selection: Selection;
}

/** What the inspector edits: a node of the open document, or a node inside a use of a section (stored as overrides). */
export interface InspectorTarget {
  node: EditorNode;
  /** The section use the node sits in. */
  instance?: PatternNode;
  pattern?: PatternDocument;
  master?: EditorNode;
  override?: NodeOverride;
}

export const EMPTY_FIELDS: FieldSet = { fields: {}, context: {} };

export interface ControlsInput {
  ctx: StudioContext;
  themeId: string;
  configuration: StudioConfiguration;
  compiled: ResolveResult;
  workspace: Workspace;
  doc: DocRef;
  /** Canvas reading direction and color mode, as the Studio's preview globals. */
  dir: "ltr" | "rtl";
  mode: "light" | "dark";
}

export function controlsEnv(input: ControlsInput, selection: Selection): ControlsEnv {
  return {
    ctx: input.ctx,
    themeId: input.themeId,
    configuration: input.configuration,
    compiled: input.compiled,
    globals: readStudioGlobals({ [GLOBALS.theme]: input.themeId, [GLOBALS.mode]: input.mode, [GLOBALS.dir]: input.dir }),
    workspace: input.workspace,
    doc: input.doc,
    selection,
  };
}

/** The system's icon library and weight, for icon choices. */
export function iconContextOf(configuration: StudioConfiguration): { pack: IconPack; weight: IconWeight } {
  const global = configuration.properties?.global ?? {};
  return {
    pack: (typeof global["iconPack"] === "string" ? global["iconPack"] : "lucide") as IconPack,
    weight: (typeof global["iconWeight"] === "string" ? global["iconWeight"] : "regular") as IconWeight,
  };
}

export function resolveTarget(workspace: Workspace, doc: DocRef, selection: Selection | null): InspectorTarget | undefined {
  if (!selection) return undefined;
  const found = findNode(documentNodes(workspace, doc), selection.nodeId)?.node;
  if (!found) return undefined;
  if (found.type !== "pattern" || !selection.innerId) return { node: found };
  const pattern = findPattern(workspace.patterns, found.patternId);
  // Components keep their inside private: the use is the target.
  if (!pattern || pattern.kind === "component") return { node: found };
  const master = findNode(pattern.nodes, selection.innerId)?.node;
  const resolved = findNode(resolvePatternNodes(pattern, found), selection.innerId)?.node;
  if (!master || !resolved) return { node: found };
  const override = found.overrides[selection.innerId];
  return { node: resolved, instance: found, pattern, master, ...(override ? { override } : {}) };
}

const same = (a: unknown, b: unknown) => a === b || (a !== undefined && b !== undefined && JSON.stringify(a) === JSON.stringify(b));
const unset = (value: unknown) => value === undefined || value === INHERIT;
const controlKind = (type: DesignerArgType) => (typeof type.control === "object" && type.control ? type.control.type : type.control);

function attempt<T>(build: () => T): T | undefined {
  try {
    return build();
  } catch {
    return undefined;
  }
}

function withoutCondition(type: DesignerArgType): DesignerArgType {
  const { if: _condition, ...rest } = type;
  return rest;
}

const controlsCache = new WeakMap<StudioContext, Map<string, Record<string, DesignerArgType>>>();

/**
 * The fields of a component's Studio Playground, from the generator its story uses. When a system lacks a token the
 * curated fields need, the schema as generated, property by property.
 */
export function studioControls(ctx: StudioContext, componentId: string): Record<string, DesignerArgType> {
  let cache = controlsCache.get(ctx);
  if (!cache) controlsCache.set(ctx, (cache = new Map()));
  const known = cache.get(componentId);
  if (known) return known;
  const def = ctx.components.get(componentId);
  const controls: Record<string, DesignerArgType> = !def
    ? {}
    : (attempt(() => componentControlArgTypes(componentId, ctx)) as Record<string, DesignerArgType> | undefined)
      ?? (attempt(() => argTypesFromSchema(componentId, ctx)) as Record<string, DesignerArgType> | undefined)
      ?? Object.fromEntries(def.properties.flatMap(({ property, default: value }) => {
        const propertyDef = ctx.properties.get(property);
        const type = propertyDef ? attempt(() => argTypeForProperty(propertyDef, value, ctx)) : undefined;
        return type ? [[property, type as DesignerArgType]] : [];
      }));
  cache.set(componentId, controls);
  return controls;
}

/**
 * A Studio switch that shows or hides an icon (Button's Leading icon) and edits no property itself: its inline
 * selector is the property, shown only while the switch is on. Builder stores the icon, or "none".
 */
function presenceGate(key: string, type: DesignerArgType, declared: Record<string, DesignerArgType>, properties: ReadonlySet<string>): string | undefined {
  const partner = type.studioInlineControl;
  if (!partner || properties.has(key) || !properties.has(partner) || controlKind(type) !== "boolean") return undefined;
  return declared[partner]?.if?.arg === key ? partner : undefined;
}

/** Live presentation for the current theme, mode and configuration, exactly as the Studio Controls compute it. */
function presentLive(env: ControlsEnv, component: string, fields: Record<string, InspectorField>, context: Record<string, unknown>): void {
  const def = env.ctx.components.get(component);
  const args: Record<string, unknown> = { ...context };
  for (const [key, field] of Object.entries(fields)) args[key] = field.value;
  const live: LiveControlsContext = { ctx: env.ctx, component: def, resolved: env.compiled, themeId: env.themeId, configuration: env.configuration, globals: env.globals, args };
  const declared = Object.fromEntries(Object.entries(fields).map(([key, field]) => [key, field.type]));
  for (const [key, field] of Object.entries(fields)) {
    field.type = attempt(() => liveTokenArgType(key, liveSchemaArgType(key, field.type, live), declared, live)) ?? field.type;
  }
}

/* Design-system components ------------------------------------------------------------------- */

export interface ComponentFieldOptions {
  /** The link field shows "Other address" until an address is typed. */
  customLink?: boolean;
}

export function componentFieldSet(env: ControlsEnv, target: InspectorTarget, options: ComponentFieldOptions = {}): FieldSet {
  const { ctx, workspace, doc, selection } = env;
  const node = target.node;
  if (node.type !== "component") return EMPTY_FIELDS;
  const def = ctx.components.get(node.component);
  if (!def) return EMPTY_FIELDS;
  const inInstance = Boolean(target.instance);
  const master = target.master?.type === "component" ? target.master : undefined;
  const own = inInstance ? target.override?.props ?? {} : node.props;
  const inheritance = resolveInheritance({
    ctx,
    themeId: env.themeId,
    configuration: env.configuration,
    componentId: node.component,
    ...(node.recipe ? { recipe: node.recipe } : {}),
    ...(inInstance && master && target.pattern ? { pattern: { name: target.pattern.name, props: master.props } } : {}),
    own,
  });
  const properties = new Set(def.properties.map((entry) => entry.property));
  const declared = studioControls(ctx, node.component);
  const fields: Record<string, InspectorField> = {};
  const context: Record<string, unknown> = {};
  for (const property of properties) {
    const value = inheritance.entries[property]?.value;
    if (!unset(value)) context[property] = value;
  }

  for (const [key, type] of Object.entries(declared)) {
    if (properties.has(key)) {
      const entry = inheritance.entries[key];
      const propertyDef = ctx.properties.get(key);
      if (!entry || !propertyDef) continue;
      const inherited = entry.inherited.value;
      const field: InspectorField = {
        type,
        value: entry.value,
        initial: inherited,
        typing: propertyDef.kind === "text" || propertyDef.kind === "step",
        validate: (value) => {
          if (value === undefined || value === INHERIT) return undefined;
          if (URL_PROPERTY.test(key) && typeof value === "string" && isUnsafeUrl(value)) return field.type.studioMedia ? "Use a web address (https://…), a site path or an uploaded file." : "Use a web, mail, phone or relative link.";
          return validatePropertyValue(propertyDef, value, { choices: ctx.choices, icons: ctx.icons });
        },
        // Choosing the value this layer inherits removes the edit instead of repeating it.
        write: (next, value) => setProperty(next, doc, selection, key, value === undefined || same(value, inherited) || (unset(inherited) && same(value, field.type.studioDefaultValue)) ? undefined : (value as PropertyValue)),
      };
      fields[key] = field;
      continue;
    }
    const partner = presenceGate(key, type, declared, properties);
    const entry = partner ? inheritance.entries[partner] : undefined;
    if (!partner || !entry) continue;
    const on = (value: unknown) => typeof value === "string" && value !== "none" && value !== INHERIT;
    const inheritedOn = on(entry.inherited.value);
    const icon = declared[partner]?.studioDefaultValue;
    fields[key] = {
      type,
      value: on(entry.value),
      initial: inheritedOn,
      write: (next, value) => value === undefined || value === inheritedOn
        ? setProperty(next, doc, selection, partner, undefined)
        : setProperty(next, doc, selection, partner, value ? (typeof icon === "string" ? icon : "lucide:plus") : "none"),
    };
  }
  // Conditions on Studio-only args (a preview state) cannot hold in Builder; conditions on properties stay.
  for (const field of Object.values(fields)) {
    const arg = field.type.if?.arg;
    if (arg && !fields[arg] && !properties.has(arg)) field.type = withoutCondition(field.type);
  }
  presentLive(env, node.component, fields, context);

  // What Builder adds: copy that a registry slot holds, and where the element links.
  textSlotFields(def).forEach((slot, index) => {
    const value = node.slotText?.[slot.slot] ?? "";
    const multiline = slot.slot === "body";
    fields[`slotText:${slot.slot}`] = {
      type: { name: slot.label, control: { type: "text", maxLength: slot.maxLength, multiline }, table: { category: "Content" }, studioOrder: -50 + index, ...(multiline ? { studioFullRow: true } : {}) },
      value,
      initial: inInstance ? (master?.slotText?.[slot.slot] ?? "") : value,
      typing: true,
      ...(slot.required && !value.trim() ? { error: `${slot.label} is required.` } : {}),
      write: (next, text) => setSlotText(next, doc, selection, slot.slot, text === undefined ? undefined : String(text)),
    };
  });
  if (LINK_COMPONENTS.has(node.component)) {
    const pages = workspace.pages;
    const mode = (href: string | undefined) => (!href ? "none" : pages.some((page) => page.slug === href) ? href : "custom");
    const href = node.href ?? "";
    const current = mode(href) === "none" && options.customLink ? "custom" : mode(href);
    fields["builder:link"] = {
      type: {
        name: "Link to",
        description: node.component === "card" ? "A page of this site or another address. Cards link when Interactive is on." : "A page of this site or another address.",
        options: ["none", ...pages.map((page) => page.slug), "custom"],
        control: { type: "select", labels: { none: "No link", custom: "Other address", ...Object.fromEntries(pages.map((page) => [page.slug, page.name])) } },
        studioFloatingDropdown: true,
        studioSearchableDropdown: pages.length + 2 > 6,
        studioOptionTokenNames: Object.fromEntries(pages.map((page) => [page.slug, page.slug])),
        studioOptionDescriptions: { custom: "A web, mail or phone link, or an in-page anchor" },
        table: { category: "Content" },
        studioOrder: 900,
      },
      value: current,
      initial: inInstance ? mode(master?.href) : "none",
      local: (value) => value === "custom",
      write: (next, value) => setHref(next, doc, selection, value === undefined || value === "none" || value === "custom" ? undefined : String(value)),
    };
    fields["builder:linkAddress"] = {
      type: {
        name: "Link address",
        description: "A web (https://), mail (mailto:) or phone (tel:) link, a page path or an in-page anchor (#section).",
        control: { type: "text", maxLength: 2000 },
        if: { arg: "builder:link", eq: "custom" },
        table: { category: "Content" },
        studioOrder: 901,
      },
      value: mode(href) === "custom" ? href : "",
      initial: mode(href) === "custom" ? href : "",
      typing: true,
      validate: (value) => (typeof value === "string" && isUnsafeUrl(value) ? "Use a page path, web, mail or phone link." : undefined),
      write: (next, value) => setHref(next, doc, selection, typeof value === "string" && value.trim() ? value.trim() : undefined),
    };
  }
  if (!inInstance) {
    const recipes = recipeOptions(ctx, node.component).filter((option) => option.fits);
    if (recipes.length) {
      fields["builder:recipe"] = {
        type: {
          name: "Recipe",
          description: "A named, approved combination of values applied below this element's own values.",
          options: ["none", ...recipes.map((recipe) => recipe.id)],
          control: { type: "select", labels: { none: "None", ...Object.fromEntries(recipes.map((recipe) => [recipe.id, recipe.label])) } },
          studioFloatingDropdown: true,
          studioOptionDescriptions: Object.fromEntries(recipes.map((recipe) => [recipe.id, recipe.description])),
          studioOptionTokenNames: Object.fromEntries(recipes.map((recipe) => [recipe.id, recipe.id])),
          studioDefaultValue: "none",
          studioUnsetOption: "none",
          table: { category: "Recipe" },
        },
        value: node.recipe ?? "none",
        initial: "none",
        write: (next, value) => setNodeFields(next, doc, node.id, { recipe: value === undefined || value === "none" ? undefined : String(value) }),
      };
    }
  }
  return { fields, context };
}

/* Text --------------------------------------------------------------------------------------- */

const TONE_LABELS: Record<TextNode["tone"], string> = { primary: "Default", secondary: "Muted", accent: "Accent" };
const ALIGN_LABELS: Record<TextNode["align"], string> = { start: "Start", center: "Center", end: "End" };
const tagLabel = (tag: string) => (tag === "p" ? "Paragraph" : `Heading ${tag.slice(1)}`);

export function textFieldSet(env: ControlsEnv, target: InspectorTarget): FieldSet {
  const { doc, selection } = env;
  const node = target.node;
  if (node.type !== "text") return EMPTY_FIELDS;
  const inInstance = Boolean(target.instance);
  // Inside a section a page sets its own values over the master's, stored on this use.
  const master = inInstance && target.master?.type === "text" ? target.master : undefined;
  const style = textStyle(node.textStyle);
  const fromMaster = master ? " From the section master unless changed here, for this page only." : "";
  const override = <F extends TextOverrideField>(field: F, base: TextNode[F] | undefined) => (next: Workspace, value: unknown) =>
    setTextField(next, doc, selection, field, value === undefined || value === base ? undefined : (value as TextNode[F]));
  const fields: Record<string, InspectorField> = {
    "builder:text": {
      type: { name: "Text", description: "Double-click text on the canvas to edit it in place.", control: { type: "text", maxLength: 2000, multiline: true }, studioFullRow: true, table: { category: "Content" } },
      value: node.text,
      initial: master ? master.text : node.text,
      typing: true,
      write: (next, value) => setText(next, doc, selection, value === undefined ? undefined : String(value)),
    },
  };
  if (inInstance && !master) return { fields, context: {} };
  fields["builder:textStyle"] = {
    type: {
      name: "Text style",
      description: `Size, family, weight and line height come from the system type tokens.${fromMaster}`,
      options: TEXT_STYLES.map((entry) => entry.id),
      control: { type: "select", labels: Object.fromEntries(TEXT_STYLES.map((entry) => [entry.id, entry.label])) },
      studioFloatingDropdown: true,
      studioOptionTokenNames: Object.fromEntries(TEXT_STYLES.map((entry) => [entry.id, `font.size.${entry.size}`])),
      studioOptionDescriptions: Object.fromEntries(TEXT_STYLES.map((entry) => [entry.id, `${entry.family} · ${entry.size.toUpperCase()} · ${entry.weight}`])),
      studioOrder: 0,
      table: { category: "Typography" },
    },
    value: node.textStyle,
    initial: master?.textStyle ?? node.textStyle,
    write: master ? override("textStyle", master.textStyle) : (next, value) => (typeof value === "string" ? setNodeFields(next, doc, node.id, { textStyle: value as TextNode["textStyle"] }) : next),
  };
  fields["builder:tone"] = {
    type: {
      name: "Color",
      ...(master ? { description: fromMaster.trim() } : {}),
      options: [...TEXT_TONES],
      control: { type: "inline-radio", labels: TONE_LABELS },
      studioSegments: true,
      studioOptionTitles: { primary: "Primary text color", secondary: "Secondary text color", accent: "Accent text color" },
      studioOrder: 1,
      table: { category: "Typography" },
    },
    value: node.tone,
    initial: master?.tone ?? "primary",
    write: master ? override("tone", master.tone) : (next, value) => setNodeFields(next, doc, node.id, { tone: (typeof value === "string" ? value : "primary") as TextNode["tone"] }),
  };
  fields["builder:align"] = {
    type: {
      name: "Alignment",
      ...(master ? { description: fromMaster.trim() } : {}),
      options: [...TEXT_ALIGNS],
      control: { type: "inline-radio", labels: ALIGN_LABELS },
      studioOptionIcons: { start: "align-x-start", center: "align-x-center", end: "align-x-end" },
      studioOptionTitles: { start: "Align to the start edge", center: "Center", end: "Align to the end edge" },
      studioOrder: 2,
      table: { category: "Typography" },
    },
    value: node.align,
    initial: master?.align ?? "start",
    write: master ? override("align", master.align) : (next, value) => setNodeFields(next, doc, node.id, { align: (typeof value === "string" ? value : "start") as TextNode["align"] }),
  };
  fields["builder:tag"] = {
    type: {
      name: "HTML element",
      description: `The heading level or paragraph the text is announced as. Keep heading levels in order.${fromMaster}`,
      options: [...TEXT_TAGS],
      control: { type: "select", labels: Object.fromEntries(TEXT_TAGS.map((tag) => [tag, tagLabel(tag)])) },
      studioFloatingDropdown: true,
      studioOptionTokenNames: Object.fromEntries(TEXT_TAGS.map((tag) => [tag, tag])),
      studioDefaultValue: style.tag,
      studioDefaultSelection: style.tag,
      studioUnsetOption: style.tag,
      table: { category: "Accessibility" },
    },
    value: node.tag,
    initial: master ? master.tag : undefined,
    write: master ? override("tag", master.tag ?? style.tag) : (next, value) => setNodeFields(next, doc, node.id, { tag: value === undefined || value === style.tag ? undefined : (value as TextNode["tag"]) }),
  };
  return { fields, context: {} };
}

/* Layer ---------------------------------------------------------------------------------------- */

/** The layer name and responsive visibility of a node of the open document (nodes inside a use follow its master). */
export function layerFieldSet(env: ControlsEnv, target: InspectorTarget): FieldSet {
  if (target.instance) return EMPTY_FIELDS;
  const { doc } = env;
  const node = target.node;
  const hidden = new Set(node.hideOn ?? []);
  const fields: Record<string, InspectorField> = {
    "builder:label": {
      type: { name: "Layer name", description: "Shown in Layers; does not change the page.", control: { type: "text", maxLength: 120 }, table: { category: "Layer" } },
      value: node.label ?? "",
      initial: "",
      typing: true,
      write: (next, value) => setNodeFields(next, doc, node.id, { label: typeof value === "string" && value.trim() ? value : undefined }),
    },
  };
  for (const viewport of VIEWPORTS) {
    fields[`builder:hide:${viewport}`] = {
      type: {
        name: `Hide on ${viewport}`,
        description: "Uses the system breakpoints. Hidden elements stay editable and are dimmed on the canvas.",
        control: { type: "boolean" },
        table: { category: "Responsive visibility" },
      },
      value: hidden.has(viewport),
      initial: false,
      write: (next, value) => {
        const set = new Set(hidden);
        if (value === true) set.add(viewport);
        else set.delete(viewport);
        return setNodeFields(next, doc, node.id, { hideOn: VIEWPORTS.filter((entry) => set.has(entry)) });
      },
    };
  }
  return { fields, context: {} };
}

/* Library items: the component API ------------------------------------------------------------- */

export interface ValueLayer {
  value: PropertyValue | undefined;
  source: SourceId;
  origin: string;
}

export interface ApiContext {
  ctx: StudioContext;
  themeId: string;
  configuration: StudioConfiguration;
  compiled: ResolveResult;
}

/**
 * The value an exposed property has when this layer leaves it unset: the variant's value, the master's own value, or
 * what the design system gives the bound component property.
 */
export function exposedBase(api: ApiContext, item: PatternDocument, prop: ExposedProperty, layers: { values?: PropertyValue | undefined; valuesOrigin?: string; variant?: ItemVariant | undefined }): ValueLayer {
  if (layers.values !== undefined) return { value: layers.values, source: "pattern", origin: layers.valuesOrigin ?? `From ${item.name}` };
  const fromVariant = layers.variant?.values[prop.id];
  if (fromVariant !== undefined) return { value: fromVariant, source: "pattern", origin: `From variant ${layers.variant!.name}` };
  const field = exposedField(api.ctx, item, prop);
  if (field.kind === "property") {
    const own = field.node.props[field.property];
    if (own !== undefined && own !== INHERIT) return { value: own, source: "pattern", origin: `From ${item.name}` };
    const entry = resolveInheritance({ ctx: api.ctx, themeId: api.themeId, configuration: api.configuration, componentId: field.node.component, ...(field.node.recipe ? { recipe: field.node.recipe } : {}), own: {} }).entries[field.property];
    return { value: entry?.value, source: entry?.source ?? "default", origin: entry?.origin ?? "From the design system" };
  }
  const value = exposedDefault(item, prop);
  return { value: field.kind === "boolean" ? value !== false : value ?? "", source: "pattern", origin: `From ${item.name}` };
}

/** The Studio field of the component property an exposed property is bound to, named after the exposed property. */
function boundPropertyType(env: ControlsEnv, component: string, property: string): DesignerArgType | undefined {
  const declared = studioControls(env.ctx, component)[property];
  if (declared) return declared;
  const def = env.ctx.properties.get(property);
  const binding = env.ctx.components.get(component)?.properties.find((entry) => entry.property === property);
  if (!def || !binding) return undefined;
  const design = designDefault(component, property, env.ctx, { resolved: env.compiled, themeId: env.themeId, configuration: env.configuration });
  return attempt(() => argTypeForProperty(def, binding.default, env.ctx, design, env.compiled)) as DesignerArgType | undefined;
}

/** One exposed property as a Studio field, over `base` (what a reset reveals). */
export function exposedPropertyField(env: ControlsEnv, item: PatternDocument, prop: ExposedProperty, own: PropertyValue | undefined, base: ValueLayer, order: number, write: (workspace: Workspace, value: PropertyValue | undefined) => Workspace): InspectorField {
  const field = exposedField(env.ctx, item, prop);
  const value = own !== undefined ? own : base.value;
  const reset = (next: Workspace, given: unknown) => write(next, given === undefined || same(given, base.value) ? undefined : (given as PropertyValue));
  switch (field.kind) {
    case "property": {
      const declared = boundPropertyType(env, field.node.component, field.property);
      const fields: Record<string, InspectorField> = {
        [field.property]: { type: declared ?? { name: prop.label, control: { type: "text" } }, value, initial: base.value, write: reset },
      };
      presentLive(env, field.node.component, fields, {});
      const live = withoutCondition(fields[field.property]!.type);
      const propertyDef = field.def;
      return {
        type: { ...live, name: prop.label, studioOrder: order, table: { ...live.table, category: live.table?.category ?? "Properties" } },
        value,
        initial: base.value,
        typing: propertyDef.kind === "text" || propertyDef.kind === "step",
        validate: (next) => (next === undefined || next === INHERIT ? undefined : validatePropertyValue(propertyDef, next, { choices: env.ctx.choices, icons: env.ctx.icons })),
        write: reset,
      };
    }
    case "boolean":
      return { type: { name: prop.label, description: "Whether this use shows the element.", control: { type: "boolean" }, studioOrder: order, table: { category: "Content" } }, value: value !== false, initial: base.value !== false, write: reset };
    case "link":
      return {
        type: { name: prop.label, description: "A page path, or a web, mail or phone link.", control: { type: "text", maxLength: 2000 }, studioOrder: order, table: { category: "Content" } },
        value: typeof value === "string" ? value : "",
        initial: typeof base.value === "string" ? base.value : "",
        typing: true,
        validate: (next) => (typeof next === "string" && isUnsafeUrl(next) ? "Use a page path, web, mail or phone link." : undefined),
        write: reset,
      };
    case "text": {
      const text = typeof value === "string" ? value : String(value ?? "");
      const multiline = field.multiline || text.length > 60;
      return {
        type: { name: prop.label, control: { type: "text", maxLength: 2000, multiline }, ...(multiline ? { studioFullRow: true } : {}), studioOrder: order, table: { category: "Content" } },
        value: text,
        initial: typeof base.value === "string" ? base.value : String(base.value ?? ""),
        typing: true,
        write: reset,
      };
    }
    case "missing":
      return { type: { name: prop.label, description: "The element it controlled was removed from the master.", control: { type: "text" }, studioReadOnly: true, studioOrder: order, table: { category: "Content" } }, value: "Removed from the master", initial: "Removed from the master", write: (next) => next };
  }
}

/** The nested use inside a section master that a selection points at. */
export function nestedMaster(item: PatternDocument | undefined, innerId: string | undefined): PatternNode | undefined {
  const node = item && innerId ? findNode(item.nodes, innerId)?.node : undefined;
  return node?.type === "pattern" ? node : undefined;
}

/** A use of a Builder component or section: its variant, exposed properties and slots, as Studio fields. */
export function instanceFieldSet(env: ControlsEnv, instance: PatternNode, target: InspectorTarget): FieldSet {
  const { ctx, workspace, doc, selection } = env;
  const item = findPattern(workspace.patterns, instance.patternId);
  if (!item) return EMPTY_FIELDS;
  const nested = Boolean(target.instance);
  const own = nested ? { props: target.override?.props, variant: target.override?.variant } : { props: instance.props, variant: instance.variant };
  const masterUse = nested ? nestedMaster(target.pattern, selection.innerId) : undefined;
  const variantId = own.variant ?? masterUse?.variant;
  const variant = variantId ? item.api.variants.find((entry) => entry.id === variantId) : undefined;
  const api: ApiContext = { ctx, themeId: env.themeId, configuration: env.configuration, compiled: env.compiled };
  const fields: Record<string, InspectorField> = {};
  if (item.api.variants.length) {
    const initial = masterUse?.variant ?? "base";
    fields["api:variant"] = {
      type: {
        name: "Variant",
        description: "A named set of property values defined on the master.",
        options: ["base", ...item.api.variants.map((entry) => entry.id)],
        control: { type: "select", labels: { base: "Base", ...Object.fromEntries(item.api.variants.map((entry) => [entry.id, entry.name])) } },
        studioOptionDescriptions: { base: "The master as designed" },
        studioOrder: -1,
        table: { category: "Variant" },
      },
      value: variantId ?? "base",
      initial,
      write: (next, value) => setInstanceVariant(next, doc, selection, value === undefined || value === initial || value === "base" ? undefined : String(value)),
    };
  }
  item.api.props.forEach((prop, index) => {
    const masterValue = masterUse?.props?.[prop.id];
    const base = exposedBase(api, item, prop, { ...(masterValue !== undefined ? { values: masterValue, valuesOrigin: "From the section" } : {}), variant });
    fields[`api:${prop.id}`] = exposedPropertyField(env, item, prop, own.props?.[prop.id], base, index, (next, value) => setInstanceProp(next, doc, selection, prop.id, value));
  });
  instanceSlots(ctx, workspace.patterns, instance).forEach((slot, index) => {
    const count = instance.slots?.[slot.name]?.length ?? 0;
    const text = count ? `${count} element${count === 1 ? "" : "s"} placed` : "Empty · drop content on the canvas";
    fields[`slot:${slot.name}`] = {
      type: { name: slot.label, description: "A slot: content you place in it belongs to this page.", control: { type: "text" }, studioReadOnly: true, studioOrder: 1000 + index, table: { category: "Content" } },
      value: text,
      initial: text,
      write: (next) => next,
    };
  });
  return { fields, context: {} };
}

/** A variant's values, as Studio fields over the master's values. */
export function variantFieldSet(env: ControlsEnv, item: PatternDocument, variant: ItemVariant): FieldSet {
  const api: ApiContext = { ctx: env.ctx, themeId: env.themeId, configuration: env.configuration, compiled: env.compiled };
  const fields: Record<string, InspectorField> = {};
  item.api.props.forEach((prop, index) => {
    fields[`api:${prop.id}`] = exposedPropertyField(env, item, prop, variant.values[prop.id], exposedBase(api, item, prop, {}), index, (next, value) => updateItem(next, item.id, (current) => setVariantValue(current, variant.id, prop.id, value)));
  });
  return { fields, context: {} };
}

/* Pages and library items ------------------------------------------------------------------------ */

export function pageFieldSet(workspace: Workspace, pageId: string): FieldSet {
  const page = workspace.pages.find((entry) => entry.id === pageId);
  if (!page) return EMPTY_FIELDS;
  return {
    context: {},
    fields: {
      "page:name": {
        type: { name: "Name", control: { type: "text", maxLength: 80 }, table: { category: "Page" } },
        value: page.name,
        initial: page.name,
        typing: true,
        write: (next, value) => (typeof value === "string" ? updatePage(next, page.id, { name: value }) : next),
      },
      "page:slug": {
        type: { name: "Path", description: "The page's address on the published site. Links use it.", control: { type: "text", maxLength: 120 }, table: { category: "Page" } },
        value: page.slug,
        initial: page.slug,
        typing: true,
        write: (next, value) => (typeof value === "string" ? updatePage(next, page.id, { slug: value }) : next),
      },
    },
  };
}

export function itemFieldSet(workspace: Workspace, itemId: string): FieldSet {
  const item = findPattern(workspace.patterns, itemId);
  if (!item) return EMPTY_FIELDS;
  const kindLabels = { component: "Component", section: "Section" };
  return {
    context: {},
    fields: {
      "item:name": {
        type: { name: "Name", control: { type: "text", maxLength: 80 }, studioOrder: 0, table: { category: "Library item" } },
        value: item.name,
        initial: item.name,
        typing: true,
        write: (next, value) => (typeof value === "string" ? updatePattern(next, item.id, { name: value }) : next),
      },
      "item:kind": {
        type: {
          name: "Type",
          description: "A component keeps its inside private and is configured through its properties. A section is a page block whose copy and values each page can also change.",
          options: ["component", "section"],
          control: { type: "inline-radio", labels: kindLabels },
          studioSegments: true,
          studioOptionTitles: { component: "Configured only through its properties, slots and variants", section: "Each page can also change any copy or value inside" },
          studioOrder: 1,
          table: { category: "Library item" },
        },
        value: item.kind,
        initial: item.kind,
        write: (next, value) => (value === "component" || value === "section" ? updatePattern(next, item.id, { kind: value }) : next),
      },
      "item:category": {
        type: { name: "Category", options: [...PATTERN_CATEGORIES], control: { type: "select" }, studioFloatingDropdown: true, studioOrder: 2, table: { category: "Library item" } },
        value: item.category,
        initial: item.category,
        write: (next, value) => (typeof value === "string" ? updatePattern(next, item.id, { category: value }) : next),
      },
      "item:description": {
        type: { name: "Description", control: { type: "text", maxLength: 240, multiline: true }, studioFullRow: true, studioOrder: 3, table: { category: "Library item" } },
        value: item.description,
        initial: item.description,
        typing: true,
        write: (next, value) => (typeof value === "string" ? updatePattern(next, item.id, { description: value }) : next),
      },
    },
  };
}

/* Exposing master values ------------------------------------------------------------------------- */

export interface ExposeOptions {
  /** Asked before removing a slot that uses placed content in; the edit waits for the answer. */
  confirmSlotRemoval(slotId: string, uses: number): void;
}

/**
 * While a component master is open, which of the selected element's values each use can set: one switch per value,
 * grouped like its Controls. Turning one on adds a property to the item's API.
 */
export function exposeFieldSet(env: ControlsEnv, target: InspectorTarget, item: PatternDocument, values: FieldSet, options: ExposeOptions): FieldSet {
  if (target.instance) return EMPTY_FIELDS;
  const { ctx } = env;
  const node = target.node;
  const fields: Record<string, InspectorField> = {};
  const add = (key: string, binding: PropertyBinding, label: string, category: string, order: number) => {
    const exposed = exposedFor(item, binding);
    fields[`expose:${key}`] = {
      type: {
        name: label,
        description: exposed ? `Each use of ${item.name} sets this through its “${exposed.label}” property.` : `Fixed in the ${item.name} master. Turn on to let each use set it.`,
        control: { type: "boolean" },
        studioOrder: order,
        table: { category },
      },
      value: Boolean(exposed),
      initial: Boolean(exposed),
      write: (next, on) => updateItem(next, item.id, (current) => (on === true ? exposeProperty(current, binding, label) : unexposeBinding(current, binding))),
    };
  };
  if (node.type === "component") {
    for (const [key, field] of Object.entries(values.fields)) {
      const category = String(field.type.table?.category ?? "Properties");
      const label = String(field.type.name ?? key);
      const order = Number(field.type.studioOrder ?? 0);
      if (ctx.properties.get(key) && ctx.components.get(node.component)?.properties.some((entry) => entry.property === key)) add(key, { nodeId: node.id, target: "prop", property: key }, label, category, order);
      else if (key.startsWith("slotText:")) add(key, { nodeId: node.id, target: "slotText", slot: key.slice("slotText:".length) }, label, category, order);
      else if (key === "builder:link") add(key, { nodeId: node.id, target: "href" }, "Link", category, order);
    }
    regionSlots(ctx, node.component).forEach((region, index) => {
      const slot = exposedSlotFor(item, node.id, region.name);
      fields[`expose:slot:${region.name}`] = {
        type: {
          name: `${region.label} slot`,
          description: slot ? `Each use places its own content in “${slot.label}”; the master's content shows until it does.` : `${region.label} holds the master's content. Turn on to let each use fill it.`,
          control: { type: "boolean" },
          studioOrder: index,
          table: { category: "Slots" },
        },
        value: Boolean(slot),
        initial: Boolean(slot),
        write: (next, on) => {
          if (on === true) return slot ? next : updateItem(next, item.id, (current) => exposeSlot(current, node.id, region.name, region.label));
          if (!slot) return next;
          const uses = slotContentUses(next, item.id, slot.id);
          if (uses) {
            options.confirmSlotRemoval(slot.id, uses);
            return next;
          }
          return updateItem(next, item.id, (current) => removeExposedSlot(current, slot.id));
        },
      };
    });
  }
  if (node.type === "text") add("text", { nodeId: node.id, target: "text" }, "Text", "Content", 0);
  if (node.type !== "pattern") add("visible", { nodeId: node.id, target: "visible" }, "Shown", "Visibility", 0);
  return { fields, context: {} };
}
