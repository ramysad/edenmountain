import { useContext, type ComponentType } from "react";
import { ArgTypes, DocsContext, Markdown } from "@storybook/addon-docs/blocks";
import type { Args, ReactRenderer } from "@storybook/react";
import type { PreparedStory, StoryContext } from "storybook/internal/types";
import { useStudioRuntime } from "@uxms/components-react";
import { withStudio } from "@uxms/storybook-addon-studio/preview";
import { ComponentTokenCount, ShowcaseHeader, catalogEyebrow } from "./showcase.js";
import { DocsMeasuredPreview, DocsPreviewWindow } from "./docs-preview.js";
import { storyGlobals } from "./support.js";
import { RelatedComponents } from "./related-components.js";

/** A comparison grid stays scannable only up to two rows of three windows. */
const MAX_OPTIONS = 6;

interface OptionArgType {
  name?: string;
  options?: readonly unknown[];
  control?: false | { type?: string; labels?: Record<string, string> };
  table?: { disable?: boolean };
  studioOptionTitles?: Record<string, string>;
  studioOptionTokenNames?: Record<string, string>;
  studioOptionValues?: Record<string, string>;
  studioDefaultValue?: unknown;
}
interface MeasurementParameters { component?: string; measurementCanvas?: false | { target: string; parts?: Array<{ selector: string; label: string }> } }
type Story = PreparedStory<ReactRenderer>;
type Context = StoryContext<ReactRenderer>;

const humanize = (value: string) => value.replace(/^[a-z]+\./, "").replace(/[-_.]/g, " ").replace(/^./, c => c.toUpperCase());
/** Registry prose may contain angle brackets ("Remove <label>"); Markdown would read them as HTML. */
const escape = (text: string) => text.replace(/</g, "&lt;").replace(/>/g, "&gt;");
const jsxValue = (value: unknown) => typeof value === "string" ? `"${value}"` : `{${JSON.stringify(value)}}`;

/**
 * Token-backed choices carry "Label · token · HEX" titles, so they use the short label; enums expand abbreviations ("M" → "Medium").
 * Spacing steps keep their label and add the resolved value ("SM · 12px").
 */
function optionLabel(type: OptionArgType, option: unknown): string {
  const key = String(option);
  const label = type.control ? type.control.labels?.[key] : undefined;
  const name = (type.studioOptionTokenNames ? label : type.studioOptionTitles?.[key] ?? label) ?? humanize(key);
  const value = type.studioOptionValues?.[key];
  return value ? `${name} · ${value}` : name;
}

function Preview({ story, context, args, label, description, code }: {
  story: Story; context: Context; args: Args; label: string; description: string; code: string;
}) {
  const studio = context.parameters.uxms as MeasurementParameters | undefined;
  const canvas = studio?.measurementCanvas;
  const target = canvas === false ? ":not(*)" : canvas?.target ?? `.uxms-${studio?.component}`;
  return <DocsPreviewWindow label={label} description={description} code={code}>
    {view => withStudio(
      (({ args: frameArgs }: { args: Args }) => <DocsMeasuredPreview target={target} parts={canvas ? canvas.parts : undefined}
        direction={storyGlobals(context.globals).dir} view={view}>
        {story.undecoratedStoryFn({ ...context, args: frameArgs, viewMode: "docs" })}
      </DocsMeasuredPreview>) as ComponentType,
      { ...context, args, viewMode: "docs" },
    )}
  </DocsPreviewWindow>;
}

/**
 * Shared Docs page for Level 2 Primitives (owner decision 2026-11-19): the title lockup, one Default window, then one
 * window per option of each short variant property in a three-column grid, followed by registry anatomy, states,
 * usage rules and the properties table. Every window renders the component's own Playground with that option applied.
 */
export function PrimitiveDocsPage() {
  const docs = useContext(DocsContext);
  const { context: studio } = useStudioRuntime();
  const story = docs.componentStories()[0] as Story;
  const context = docs.getStoryContext(story) as Context;
  const componentId = (context.parameters.uxms as MeasurementParameters | undefined)?.component;
  if (!componentId) throw new Error(`${story.title} needs parameters.uxms.component for its Docs page.`);
  const definition = studio.components.require(componentId);
  const argTypes = (story.moduleExport as { argTypes?: Record<string, OptionArgType> }).argTypes ?? {};
  const baseArgs = context.initialArgs;
  const element = definition.reactExport;
  const importLine = `import { ${element} } from "@uxms/components-react";\n\n`;

  // Options that render nothing on their own (ValidationMessage's "default" status) are listed in parameters.docs.hiddenOptions.
  // Width-based components (fields, accordions, lists) declare parameters.docs.previewLayout "rows" to stack full-width windows.
  // parameters.docs.relatedNote explains parts deliberately kept native instead of reusing a registry component.
  const docsParameters = context.parameters.docs as { hiddenOptions?: Record<string, readonly unknown[]>; previewLayout?: "rows"; relatedNote?: string } | undefined;
  const hidden = docsParameters?.hiddenOptions ?? {};
  const variants = definition.variants
    .map(property => [property, argTypes[property]] as const)
    .filter((entry): entry is readonly [string, OptionArgType] => {
      const type = entry[1];
      return Boolean(type?.options && type.options.length > 1 && type.options.length <= MAX_OPTIONS && type.control !== false && !type.table?.disable);
    })
    .sort(([a], [b]) => Number(b === "size") - Number(a === "size"));
  const current = (property: string, type: OptionArgType) => baseArgs[property] ?? type.studioDefaultValue
    ?? definition.properties.find(entry => entry.property === property)?.default;
  const defaultDescription = variants
    .map(([property, type]) => optionLabel(type, current(property, type)))
    .filter(label => label.toLocaleLowerCase() !== "default")
    .join(" · ") || (variants.length ? "" : definition.name);

  const anatomy = definition.slots.map(slot => `- **${humanize(slot.name)}**: ${escape(slot.description)}`).join("\n");
  const rules = definition.rules.map(rule => `- ${escape(rule.message)}${rule.severity === "error" ? " *(enforced)*" : ""}`).join("\n");

  return <div className="component-documentation">
    <div className="button-docs-title">
      <div className="showcase-page foundation-specimen">
        <ShowcaseHeader eyebrow={catalogEyebrow(context.title)} title={definition.name}
          headerMeta={<ComponentTokenCount componentId={componentId} />} description={definition.description} />
      </div>
    </div>
    <Preview story={story} context={context} args={baseArgs} label="Default" description={defaultDescription}
      code={`${importLine}<${element} />`} />
    {anatomy ? <Markdown>{`## Anatomy\n\n${anatomy}`}</Markdown> : null}
    {variants.map(([property, type]) => {
      const heading = property === "size" ? "Sizes" : type.name ?? humanize(property);
      const selected = current(property, type);
      return <div key={property}>
        <Markdown>{`## ${escape(heading)}`}</Markdown>
        <div className="component-docs-preview-grid" data-layout={docsParameters?.previewLayout}>
          {type.options!.filter(option => !hidden[property]?.includes(option)).map(option => {
            const label = optionLabel(type, option);
            const description = option === selected && label.toLocaleLowerCase() !== "default" ? "default" : "";
            return <Preview key={String(option)} story={story} context={context} args={{ ...baseArgs, [property]: option }}
              label={label} description={description} code={`${importLine}<${element} ${property}=${jsxValue(option)} />`} />;
          })}
        </div>
      </div>;
    })}
    <Markdown>{`
## States

${definition.states.map(state => humanize(state)).join(", ")}. ${definition.interactive
    ? "Keyboard focus shows the shared Focus foundation ring; disabled controls are not operable."
    : (definition.composes ?? []).some(id => studio.components.get(id)?.interactive)
      ? "The container itself takes no focus; its controls keep their own keyboard behavior and the shared Focus foundation ring."
      : "This component is not interactive and must not be the only way to reach an action."}
${rules ? `\n## Usage rules\n\n${rules}\n` : ""}`}</Markdown>
    <Markdown>{`
## Properties

The table describes the restricted Playground schema. Choices are token-backed; use the Playground to try every combination.
`}</Markdown>
    <div className="component-docs-reference" role="region" aria-label={`${definition.name} properties reference`} tabIndex={0}>
      <ArgTypes of={story.moduleExport} />
    </div>
    <RelatedComponents componentId={componentId} note={docsParameters?.relatedNote} />
  </div>;
}
