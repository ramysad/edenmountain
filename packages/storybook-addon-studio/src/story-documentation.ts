import type { StoryDocumentation, StoryDocumentationField } from "@uxms/validation-engine";
import type { ComponentDefinition } from "@uxms/component-registry";

export type DocumentationStory = {
  id: string;
  title?: string;
  name?: string;
  args?: Record<string, unknown>;
  parameters?: Record<string, unknown>;
  argTypes?: Record<string, {
    name?: string;
    description?: string;
    options?: readonly unknown[];
    studioToken?: string;
    studioTokenSlot?: string;
    studioDefaultToken?: string;
    studioDefaultValue?: unknown;
    control?: false | string | { type?: string };
    table?: { category?: string; disable?: boolean; defaultValue?: { summary?: string } };
  }>;
};

export const DOCUMENTATION_FIELDS: Array<{ key: StoryDocumentationField; label: string; rows: number }> = [
  { key: "summary", label: "Summary", rows: 4 },
  { key: "usage", label: "Usage", rows: 4 },
  { key: "accessibility", label: "Accessibility", rows: 3 },
  { key: "notes", label: "Implementation notes", rows: 4 },
];

const FOUNDATION_GUIDANCE: Array<[RegExp, string]> = [
  [/color|palette|gradient/i, "Color roles, palettes and gradients establish the visual hierarchy. Choose named semantic colors rather than copying resolved color values into components."],
  [/typography|font|type scale/i, "Typography defines font families, size relationships, weights and line heights. Use named text styles consistently for headings, body copy and labels."],
  [/spacing|sizes/i, "Spacing and size scales establish repeatable distances and control dimensions. Use named steps for layout gaps, padding and component sizing."],
  [/shape|radius/i, "Shapes and corner radii define component geometry. Choose an approved shape that preserves the component's text and content."],
  [/border|opacity/i, "Borders and opacity establish boundaries and emphasis. Preserve readable text, distinguishable controls and meaningful disabled states."],
  [/elevation|shadow/i, "Elevation and shadows distinguish surfaces and overlays. Use named elevation roles instead of independently styled shadows."],
  [/motion|animation/i, "Motion defines transition durations and easing. Use it to communicate state changes and preserve a reduced-motion alternative."],
  [/breakpoint|layer/i, "Breakpoints and layers describe responsive thresholds and stacking order. Fixed breakpoints are reference values, not editable runtime layout controls."],
  [/accessibility|focus|context/i, "Focus and accessibility foundations support visible keyboard focus and readable interaction states. Validate their effect in the composed interface."],
  [/icon/i, "Icons provide consistent visual symbols. Select named aliases and sizes; give meaningful icons an accessible name and hide decorative icons from assistive technology."],
  [/token/i, "Tokens are named design decisions and their resolved values. Inspect aliases and the active theme context before using a token in a component."],
  [/asset|image|logo/i, "Assets are reusable visual resources. Preserve their aspect ratio, source provenance and licensing requirements when composing an interface."],
];

function documentationValue(value: unknown): string {
  if (typeof value === "string") return value || "Empty";
  return JSON.stringify(value) ?? "Not declared";
}

export function controlSummary(type: NonNullable<DocumentationStory["argTypes"]>[string]): string {
  if (type.control === false || type.table?.disable) return "Read-only";
  if (type.options?.length) return `${type.options.length} choices`;
  if (typeof type.control === "string") return type.control;
  return type.control?.type ?? "Value";
}

export function storySourceDocumentation(story: DocumentationStory, component?: ComponentDefinition): StoryDocumentation {
  const docs = story.parameters?.docs as {
    description?: { component?: unknown; story?: unknown };
    documentation?: StoryDocumentation;
  } | undefined;
  const parts = (story.title ?? story.id).split("/").map(part => part.trim());
  const catalogSubject = parts.at(-1) ?? story.id;
  const subject = /foundations$/i.test(catalogSubject) && story.name ? story.name : catalogSubject;
  const reference = /quality|coverage|inventory|audit/i.test(`${story.title ?? ""} ${story.name ?? ""}`);
  const foundation = /foundation/i.test(story.title ?? "") && !reference;
  const kind = reference ? "reference" : foundation ? "foundation" : /pattern/i.test(story.title ?? "") ? "pattern"
    : /template|website|page/i.test(story.title ?? "") ? "composition"
    : "specimen";
  const properties = Object.entries(story.argTypes ?? {}).filter(([, type]) => !type.table?.disable);
  const propertyGuidance = properties.map(([key, type]) => {
    const defaultValue = type.studioDefaultValue ?? story.args?.[key];
    const defaultText = type.table?.defaultValue?.summary ?? (defaultValue === undefined ? undefined : documentationValue(defaultValue));
    const token = type.studioToken ?? type.studioTokenSlot ?? type.studioDefaultToken;
    return `- ${type.name ?? key}: ${type.description || controlSummary(type)}${defaultText === undefined ? "" : ` Default: ${defaultText}.`}${type.options?.length ? ` Choices: ${type.options.map(documentationValue).join(", ")}.` : ""}${token ? ` Token: ${token}.` : ""}`;
  });
  const slots = component?.slots.map(slot => `- ${slot.name}: ${slot.description}. Accepts ${slot.accepts.join(", ")}; ${slot.min ? "required" : "optional"}, maximum ${slot.max}.`) ?? [];
  const rules = component?.rules.map(rule => `- ${rule.severity === "error" ? "Requirement" : "Warning"}: ${rule.message}`) ?? [];
  const bindings = component?.properties.flatMap(property => Object.values(property.binds ?? {}).map(token => `- ${property.property}: component.${component.id}.${token}`)) ?? [];
  const generated: StoryDocumentation = {
    summary: component?.description || (foundation
      ? `${subject}. ${FOUNDATION_GUIDANCE.find(([pattern]) => pattern.test(`${subject} ${story.name ?? ""}`))?.[1] ?? "Shared design values establish consistent styling across components and compositions. Inspect named tokens and their active context before making changes."}`
      : `${subject} is a ${kind} in ${story.title ?? story.id}${story.name ? ` (${story.name})` : ""}. ${kind === "composition" || kind === "pattern" ? "Use this composition as a reference for arranging existing components and their content; it is not an additional registry component." : "Its declared properties and source metadata are documented below."}`),
    usage: [
      `Open ${story.title ?? story.id}${story.name ? ` / ${story.name}` : ""} to inspect this ${kind}.`,
      component?.variants.length ? `Variants: ${component.variants.join(", ")}.` : "",
      component?.states.length ? `Declared states: ${component.states.join(", ")}.` : "",
      slots.length ? `Content slots:\n${slots.join("\n")}` : "",
      propertyGuidance.length ? `Declared properties:\n${propertyGuidance.join("\n")}` : "No editable story properties are declared. Inspect the rendered reference and source documentation.",
      foundation ? "Foundation-bound fields edit the active design system's shared values; they are not component instance props. Reset removes an override and restores the design value. Read-only fields remain reference values." : "Change only declared properties and approved choices. Compare meaningful states and content in the same Playground.",
    ].filter(Boolean).join("\n\n"),
    accessibility: [
      rules.length ? `Source-declared rules:\n${rules.join("\n")}` : "No component accessibility rules are supplied in this story's metadata. Review the rendered interface rather than treating this documentation as certification.",
      component?.interactive ? "Keep interactive regions keyboard-operable, visibly focused and accessibly named. Do not nest this interactive component inside another interactive region." : "Preserve semantic reading order, meaningful headings and text alternatives for informative media.",
      "Verify readable contrast, long content, narrow layouts and right-to-left content. Respect reduced motion and high-contrast preferences. Automated accessibility results do not replace keyboard and assistive-technology testing.",
    ].join("\n\n"),
    notes: [
      `Story ID: ${story.id}. Catalog: ${story.title ?? story.id}.`,
      component ? `Registry: ${component.id}; level: ${component.level}; family: ${component.family}; status: ${component.status}. React export: ${component.reactExport} from @uxms/components-react. Source element: ${component.element}.` : "No matching component registry definition is attached. This entry documents the story's own metadata without assuming a component API or verified design parity.",
      component?.capabilities.length ? `Declared capabilities: ${component.capabilities.join(", ")}.` : "",
      bindings.length ? `Declared component token bindings:\n${[...new Set(bindings)].join("\n")}` : "",
      "Documentation defaults come from authored descriptions and declared metadata. Saved documentation overrides are story-scoped and isolated per design system; they never become component props. Save, reload, history, export and import use the Studio configuration lifecycle.",
    ].filter(Boolean).join("\n\n"),
  };
  return Object.fromEntries(DOCUMENTATION_FIELDS.map(({ key }) => {
    const authored = docs?.documentation?.[key];
    const legacy = key === "summary" ? docs?.description?.component : key === "usage" ? docs?.description?.story : undefined;
    return [key, [authored, legacy].find(value => typeof value === "string" && value.trim()) ?? generated[key]];
  })) as StoryDocumentation;
}