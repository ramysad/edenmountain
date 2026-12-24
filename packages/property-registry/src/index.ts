export type PropertyValue = string | number | boolean;
export type PropertyValues = Record<string, PropertyValue | undefined>;

/** All listed clauses must hold. */
export interface Condition {
  property: string;
  equals?: PropertyValue;
  notEquals?: PropertyValue;
  in?: PropertyValue[];
  truthy?: boolean;
}

export type PropertyGroup = "appearance" | "color" | "shape" | "layout" | "icon" | "typography" | "behavior" | "state" | "content" | "accessibility";
/** What a property really changes — used to avoid presenting structure/behavior as a token tweak. */
export type PropertyEffect = "token" | "structure" | "behavior" | "content" | "accessibility";

interface Base {
  id: string;
  label: string;
  description: string;
  group: PropertyGroup;
  affects: PropertyEffect;
  visibleWhen?: Condition[];
}
export type ChoiceProperty = Base & { kind: "choice"; category: string; control: "select" | "search-select" };
/** `title` is an option's full name (accessible name and tooltip) when its segment label is shortened. */
export type EnumProperty = Base & { kind: "enum"; options: Array<{ value: string; label: string; title?: string }>; control: "select" | "segmented" };
export type BooleanProperty = Base & { kind: "boolean"; control: "toggle" };
export type StepProperty = Base & {
  kind: "step";
  min: number;
  max: number;
  step: number;
  unit: "%" | "px" | "";
  /** `number` for exact typed quantities whose range is too wide for a precise slider (Badge count). */
  control: "slider" | "number";
  /** Primitive token each step references; `{n}` is replaced by the step value. */
  tokenPattern?: string;
  /** What the value 0 means when it is not a quantity ("All rows"); shown in place of "0" by the Studio. */
  zeroLabel?: string;
};
export type IconProperty = Base & { kind: "icon"; control: "search-select"; allowNone: boolean };
/** The file a media address points at; editors offer a preview and a file picker for that kind. */
export type MediaKind = "image" | "video" | "captions";
export type TextProperty = Base & { kind: "text"; control: "text"; maxLength: number; media?: MediaKind };
export type PropertyDefinition = ChoiceProperty | EnumProperty | BooleanProperty | StepProperty | IconProperty | TextProperty;

export interface ChoiceLookup {
  has(id: string, category?: string): boolean;
}
export interface IconLookup {
  has(alias: string): boolean;
}
export interface ValueLookups {
  choices?: ChoiceLookup;
  icons?: IconLookup;
}

/** Sentinel meaning "use the value inherited from a lower layer". */
export const INHERIT = "inherit";

export function matches(condition: Condition, values: PropertyValues): boolean {
  const v = values[condition.property];
  if (condition.equals !== undefined && v !== condition.equals) return false;
  if (condition.notEquals !== undefined && v === condition.notEquals) return false;
  if (condition.in && (v === undefined || !condition.in.includes(v))) return false;
  if (condition.truthy !== undefined && Boolean(v) !== condition.truthy) return false;
  return true;
}

export function isVisible(def: PropertyDefinition, values: PropertyValues): boolean {
  return (def.visibleWhen ?? []).every((c) => matches(c, values));
}

export function stepValues(def: Pick<StepProperty, "min" | "max" | "step">): number[] {
  const out: number[] = [];
  for (let i = 0; def.min + i * def.step <= def.max + 1e-9; i++) out.push(Math.round((def.min + i * def.step) * 1000) / 1000);
  return out;
}

/** Whether `value` is one of `stepValues(def)`, computed without enumerating the grid (price ranges hold millions of steps). */
export function isOnStepGrid(def: Pick<StepProperty, "min" | "max" | "step">, value: number): boolean {
  if (!Number.isFinite(value) || !(def.step > 0)) return false;
  const index = Math.round((value - def.min) / def.step);
  return [index - 1, index, index + 1].some((i) => i >= 0 && def.min + i * def.step <= def.max + 1e-9
    && Math.round((def.min + i * def.step) * 1000) / 1000 === value);
}

/** Returns a human-readable problem, or undefined when the value is allowed. */
export function validatePropertyValue(def: PropertyDefinition, value: unknown, lookups: ValueLookups = {}): string | undefined {
  // "inherit" means "not set at this layer" for every token-backed or enumerated property.
  if (value === INHERIT && def.kind !== "text" && def.kind !== "boolean") return undefined;
  switch (def.kind) {
    case "choice":
      if (typeof value !== "string") return `${def.label}: expected an approved ${def.category} choice id`;
      if (value === INHERIT) return undefined;
      if (/^#|^rgba?\(|^hsla?\(/i.test(value)) return `${def.label}: raw color values are not allowed; choose an approved ${def.category}`;
      if (lookups.choices && !lookups.choices.has(value, def.category)) return `${def.label}: "${value}" is not an approved ${def.category} choice`;
      return undefined;
    case "enum":
      return def.options.some((o) => o.value === value) ? undefined : `${def.label}: "${String(value)}" is not one of ${def.options.map((o) => o.value).join(", ")}`;
    case "boolean":
      return typeof value === "boolean" ? undefined : `${def.label}: expected true or false`;
    case "step":
      if (typeof value !== "number" || Number.isNaN(value)) return `${def.label}: expected a number`;
      if (value < def.min || value > def.max) return `${def.label}: ${value}${def.unit} is outside ${def.min}–${def.max}${def.unit}`;
      return isOnStepGrid(def, value) ? undefined : `${def.label}: ${value}${def.unit} is not on the ${def.step}${def.unit} step grid`;
    case "icon":
      if (value === "none" && def.allowNone) return undefined;
      if (typeof value !== "string") return `${def.label}: expected an icon alias`;
      if (lookups.icons && !lookups.icons.has(value)) return `${def.label}: "${value}" is not a registered icon alias`;
      return undefined;
    case "text":
      if (typeof value !== "string") return `${def.label}: expected text`;
      return value.length > def.maxLength ? `${def.label}: longer than ${def.maxLength} characters` : undefined;
  }
}

export class PropertyRegistry {
  readonly #defs = new Map<string, PropertyDefinition>();
  constructor(defs: readonly PropertyDefinition[] = []) {
    defs.forEach((d) => this.define(d));
  }
  define(def: PropertyDefinition): void {
    if (this.#defs.has(def.id)) throw new Error(`Property "${def.id}" is already defined`);
    for (const c of def.visibleWhen ?? []) {
      if (c.property === def.id) throw new Error(`Property "${def.id}" cannot depend on itself`);
    }
    this.#defs.set(def.id, Object.freeze({ ...def }));
  }
  get(id: string): PropertyDefinition | undefined {
    return this.#defs.get(id);
  }
  require(id: string): PropertyDefinition {
    const def = this.#defs.get(id);
    if (!def) throw new Error(`Unknown property "${id}"`);
    return def;
  }
  list(): PropertyDefinition[] {
    return [...this.#defs.values()];
  }
}

import { seg } from "./options.js";
import { LEVEL_PROPERTIES } from "./levels/index.js";

export { seg };
export * from "./levels/index.js";

/** Shared, reusable property definitions. Components reference these ids; nothing is redefined per component. */
export const CORE_PROPERTIES: readonly PropertyDefinition[] = [
  { id: "variant", kind: "enum", control: "segmented", group: "appearance", affects: "token", label: "Variant", description: "Action priority, independent of intent and size.", options: seg("primary", "secondary", "tertiary") },
  { id: "intent", kind: "enum", control: "select", group: "color", affects: "token", label: "Intent", description: "Brand, neutral or destructive action scale; independent of variant.", options: [{ value: "default", label: "Brand" }, { value: "neutral", label: "Neutral" }, { value: "destructive", label: "Danger" }] },
  { id: "appearance", kind: "enum", control: "segmented", group: "appearance", affects: "token", label: "Appearance", description: "Fill treatment.", options: seg("solid", "outline", "ghost") },
  { id: "size", kind: "enum", control: "segmented", group: "layout", affects: "token", label: "Size", description: "Control height, padding and type step.", options: [{ value: "sm", label: "S" }, { value: "md", label: "M" }, { value: "lg", label: "L" }] },
  { id: "tone", kind: "choice", category: "tone", control: "select", group: "color", affects: "token", label: "Tone", description: "Approved semantic color role." },
  { id: "surface", kind: "choice", category: "surface", control: "select", group: "color", affects: "token", label: "Surface", description: "Approved surface role (background, text, border)." },
  { id: "shape", kind: "choice", category: "shape", control: "select", group: "shape", affects: "token", label: "Shape", description: "Corner radius from the radius scale." },
  { id: "elevation", kind: "choice", category: "elevation", control: "select", group: "shape", affects: "token", label: "Elevation", description: "Shadow from the elevation scale." },
  { id: "border", kind: "choice", category: "border", control: "select", group: "shape", affects: "token", label: "Border", description: "Approved border width, style and color." },
  { id: "padding", kind: "choice", category: "spacing", control: "select", group: "layout", affects: "token", label: "Padding", description: "Inset from the spacing scale." },
  { id: "media", kind: "boolean", control: "toggle", group: "layout", affects: "structure", label: "Media slot", description: "Render the media region." },
  { id: "mediaFill", kind: "choice", category: "gradient", control: "select", group: "color", affects: "token", label: "Media fill", description: "Approved gradient behind media.", visibleWhen: [{ property: "media", truthy: true }] },
  { id: "gradientFill", kind: "choice", category: "gradient", control: "select", group: "color", affects: "token", label: "Gradient fill", description: "Approved gradient over the Card surface." },
  { id: "gradientOverlay", kind: "choice", category: "gradient", control: "select", group: "color", affects: "token", label: "Gradient overlay", description: "Approved gradient replacing the solid media overlay.", visibleWhen: [{ property: "media", truthy: true }] },
  { id: "overlay", kind: "choice", category: "overlay", control: "select", group: "color", affects: "token", label: "Overlay color", description: "Approved overlay color.", visibleWhen: [{ property: "media", truthy: true }] },
  { id: "overlayOpacity", kind: "step", control: "slider", min: 0, max: 100, step: 10, unit: "%", tokenPattern: "opacity.{n}", group: "color", affects: "token", label: "Overlay opacity", description: "Overlay strength in 10% steps.", visibleWhen: [{ property: "media", truthy: true }] },
  { id: "mediaAspect", kind: "enum", control: "select", group: "layout", affects: "structure", label: "Media aspect ratio", description: "Approved aspect ratio of the media region, from wide landscape through square to tall portrait (the landscape ratios mirrored).", options: [{ value: "21:9", label: "21:9" }, { value: "16:9", label: "16:9" }, { value: "3:2", label: "3:2" }, { value: "4:3", label: "4:3" }, { value: "1:1", label: "1:1" }, { value: "3:4", label: "3:4" }, { value: "2:3", label: "2:3" }, { value: "9:16", label: "9:16" }, { value: "9:21", label: "9:21" }], visibleWhen: [{ property: "media", truthy: true }] },
  { id: "mediaFit", kind: "enum", control: "segmented", group: "layout", affects: "structure", label: "Image fit", description: "Cover crops to fill the media box; Contain shows the complete image. Placeholder and gradient fills are unaffected.", options: seg("cover", "contain") },
  { id: "orientation", kind: "enum", control: "segmented", group: "layout", affects: "structure", label: "Orientation", description: "Media above or beside content.", options: seg("vertical", "horizontal"), visibleWhen: [{ property: "media", truthy: true }] },
  { id: "contentPlacement", kind: "enum", control: "segmented", group: "layout", affects: "structure", label: "Content placement", description: "Place content in normal flow or over the media region.", options: seg("flow", "overlay"), visibleWhen: [{ property: "media", truthy: true }] },
  { id: "interactive", kind: "boolean", control: "toggle", group: "behavior", affects: "behavior", label: "Linked card", description: "Whole card navigates via the title link." },
  { id: "ctaVariant", kind: "enum", control: "select", group: "behavior", affects: "structure", label: "Call to action", description: "Visual cue of a linked card: a Primary, Secondary or Tertiary button, or a Link. The whole card stays one link, so the cue is not a separate stop.", options: [{ value: "none", label: "None" }, { value: "primary", label: "Primary" }, { value: "secondary", label: "Secondary" }, { value: "tertiary", label: "Tertiary" }, { value: "link", label: "Link" }], visibleWhen: [{ property: "interactive", truthy: true }] },
  { id: "ctaLabel", kind: "text", control: "text", maxLength: 40, group: "content", affects: "content", label: "Action label", description: "Short call-to-action text; it never wraps.", visibleWhen: [{ property: "ctaVariant", notEquals: "none" }] },
  { id: "ctaIconStart", kind: "icon", control: "search-select", allowNone: true, group: "icon", affects: "structure", label: "Leading icon", description: "Semantic icon alias before the call-to-action text.", visibleWhen: [{ property: "ctaVariant", notEquals: "none" }] },
  { id: "ctaIconEnd", kind: "icon", control: "search-select", allowNone: true, group: "icon", affects: "structure", label: "Trailing icon", description: "Semantic icon alias after the call-to-action text.", visibleWhen: [{ property: "ctaVariant", notEquals: "none" }] },
  { id: "titleLevel", kind: "enum", control: "segmented", group: "accessibility", affects: "accessibility", label: "Heading level", description: "Semantic heading element for the title.", options: [{ value: "h2", label: "H2" }, { value: "h3", label: "H3" }, { value: "h4", label: "H4" }] },
  { id: "iconStart", kind: "icon", control: "search-select", allowNone: true, group: "icon", affects: "structure", label: "Leading icon", description: "Semantic icon alias." },
  { id: "iconEnd", kind: "icon", control: "search-select", allowNone: true, group: "icon", affects: "structure", label: "Trailing icon", description: "Semantic icon alias." },
  { id: "iconOnly", kind: "boolean", control: "toggle", group: "icon", affects: "structure", label: "Icon only", description: "Hide the visible label; requires an accessible label.", visibleWhen: [{ property: "iconStart", notEquals: "none" }] },
  { id: "iconPack", kind: "enum", control: "select", group: "icon", affects: "token", label: "Icon library", description: "Adapter used to render semantic icon aliases.", options: [{ value: "lucide", label: "Lucide" }, { value: "material", label: "Material" }, { value: "phosphor", label: "Phosphor" }, { value: "heroicons", label: "Heroicons" }, { value: "tabler", label: "Tabler" }, { value: "carbon", label: "Carbon" }] },
  { id: "iconWeight", kind: "enum", control: "select", group: "icon", affects: "token", label: "Icon weight", description: "Weight/variant, mapped per library.", options: seg("light", "regular", "bold", "fill") },
  { id: "fullWidth", kind: "boolean", control: "toggle", group: "layout", affects: "structure", label: "Full width", description: "Stretch to the container width." },
  { id: "loading", kind: "boolean", control: "toggle", group: "state", affects: "behavior", label: "Loading", description: "Busy state; blocks repeat activation and keeps the name." },
  { id: "disabled", kind: "boolean", control: "toggle", group: "state", affects: "behavior", label: "Disabled", description: "Not interactive." },
  { id: "readOnly", kind: "boolean", control: "toggle", group: "state", affects: "behavior", label: "Read only", description: "Focusable, not editable." },
  { id: "status", kind: "enum", control: "segmented", group: "state", affects: "token", label: "Status", description: "Validation status.", options: seg("default", "error", "warning", "success") },
  { id: "inputType", kind: "enum", control: "select", group: "behavior", affects: "behavior", label: "Input type", description: "Native input type.", options: seg("text", "email", "url", "tel", "search", "password") },
  { id: "label", kind: "text", control: "text", maxLength: 120, group: "content", affects: "content", label: "Label", description: "Visible label text." },
  { id: "description", kind: "text", control: "text", maxLength: 240, group: "content", affects: "content", label: "Description", description: "Helper text linked with aria-describedby." },
  { id: "message", kind: "text", control: "text", maxLength: 240, group: "content", affects: "content", label: "Status message", description: "Status text; linked to the field." },
  { id: "ariaLabel", kind: "text", control: "text", maxLength: 120, group: "accessibility", affects: "accessibility", label: "Accessible label", description: "Required for icon-only controls.", visibleWhen: [{ property: "iconOnly", truthy: true }] },
  { id: "motion", kind: "choice", category: "motion", control: "select", group: "behavior", affects: "token", label: "Entrance motion", description: "Approved enter animation (fade, slide, scale, flip, expand); removed under reduced motion." },
  { id: "toggle", kind: "boolean", control: "toggle", group: "behavior", affects: "accessibility", label: "Toggle button", description: "Exposes an on/off state with aria-pressed." },
  { id: "selected", kind: "boolean", control: "toggle", group: "state", affects: "behavior", label: "Selected", description: "Selected or pressed state; announced to assistive technology." },
  { id: "expandable", kind: "boolean", control: "toggle", group: "behavior", affects: "structure", label: "Expandable body", description: "Collapse the body behind a disclosure button." },
  { id: "expanded", kind: "boolean", control: "toggle", group: "state", affects: "behavior", label: "Expanded", description: "Initial disclosure state; the button toggles it.", visibleWhen: [{ property: "expandable", truthy: true }] },
  { id: "indeterminate", kind: "boolean", control: "toggle", group: "state", affects: "accessibility", label: "Indeterminate", description: "Mixed state for a parent of partly selected items; announced as mixed." },
  { id: "open", kind: "boolean", control: "toggle", group: "state", affects: "behavior", label: "Open", description: "Whether the overlay is shown." },
  { id: "dismissible", kind: "boolean", control: "toggle", group: "behavior", affects: "behavior", label: "Dismissible", description: "Escape, the close button and the backdrop close the dialog." },
  { id: "tabsVariant", kind: "enum", control: "segmented", group: "appearance", affects: "token", label: "Tab style", description: "Indicator treatment.", options: seg("line", "pill", "enclosed") },
  { id: "adaptive", kind: "boolean", control: "toggle", group: "layout", affects: "structure", label: "Adaptive", description: "Below 24rem of available width, tabs become a native select." },
  { id: "tabIcons", kind: "boolean", control: "toggle", group: "content", affects: "structure", label: "Icons", description: "Show each tab's icon beside its label, and the selected tab's icon in the adaptive select." },
  { id: "striped", kind: "boolean", control: "toggle", group: "appearance", affects: "token", label: "Striped rows", description: "Alternate row backgrounds." },
  { id: "stickyHeader", kind: "boolean", control: "toggle", group: "layout", affects: "structure", label: "Sticky header", description: "Keep column headers visible while scrolling." },
  { id: "sortable", kind: "boolean", control: "toggle", group: "behavior", affects: "behavior", label: "Sortable", description: "Column headers sort rows and expose aria-sort." },
  { id: "firstDayOfWeek", kind: "enum", control: "segmented", group: "behavior", affects: "structure", label: "First day of week", description: "Locale convention for the first calendar column.", options: seg("monday", "sunday", "saturday") },
  { id: "dragging", kind: "boolean", control: "toggle", group: "state", affects: "token", label: "Dragging", description: "Lifted appearance while the item is being moved." },
];

/** Shared, reusable property definitions: the core set plus each level family's additions. */
export const DEFAULT_PROPERTIES: readonly PropertyDefinition[] = [...CORE_PROPERTIES, ...LEVEL_PROPERTIES];

export function createDefaultPropertyRegistry(): PropertyRegistry {
  return new PropertyRegistry(DEFAULT_PROPERTIES);
}
