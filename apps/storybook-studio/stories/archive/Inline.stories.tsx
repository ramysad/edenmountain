import { presetPlayground } from "../preset-playground.js";
import { PrimitiveDocsPage } from "../primitive-docs.js";
import { StudioDocsContainer } from "../docs-preview.js";

import type { Meta, StoryObj } from "@storybook/react";
import { Badge, Button, Inline, Link } from "@uxms/components-react";
import { Row, Specimen, copyFor, primitiveArgTypes as schemaArgTypes, schemaBooleanArgs } from "../support.js";

const meta: Meta<typeof Inline> = {
  tags: ["autodocs"],
  includeStories: ["Playground"],
  title: "Studio/Archive/Layout/Inline",
  // Pinned to the original id so links, bookmarks and tests survive the move.
  id: "studio-2-primitives-inline",
  component: Inline,
  parameters: { docs: { page: PrimitiveDocsPage, container: StudioDocsContainer, previewLayout: "rows" }, uxms: { component: "inline" } },
  argTypes: { ...(schemaArgTypes("inline")) },
  args: { ...(({ ...schemaBooleanArgs("inline") })) }
};
export default meta;
type Story = StoryObj<typeof meta>;

 const __studioPreset_Playground: Story = {
  render: (args, { globals }) => {
    const copy = copyFor(globals);
    return (
      <Inline {...args}>
        <Button label={copy.save} />
        <Button label={copy.continue} appearance="outline" />
        <Button label={copy.delete} appearance="ghost" tone="tone.danger" iconStart="action.delete" />
      </Inline>
    );
  },
};

 const __studioPreset_Compositions: Story = {
  parameters: { controls: { include: ["gap", "align", "wrap"] } },
  render: (args, { globals }) => {
    const copy = copyFor(globals);
    return (
      <Specimen title="Inline compositions" note="A flex row in the inline direction: switch the Direction toolbar to RTL and the order and justification mirror without extra CSS. Wrapping is on by default so rows never overflow at 320px.">
        <Inline {...args} justify="between" style={{ paddingBlockEnd: 12, borderBlockEnd: "1px solid var(--uxms-semantic-color-border-default)" }}>
          <Inline gap="spacing.xs">
            <h2 style={{ margin: 0, fontSize: "var(--uxms-semantic-font-size-lg)" }}>Invoices</h2>
            <Badge label="3 overdue" tone="tone.danger" size="sm" />
          </Inline>
          <Inline {...args} gap="spacing.xs">
            <Button size="sm" appearance="outline" iconStart="action.download" label="Export" />
            <Button size="sm" iconStart="action.add" label="New invoice" />
          </Inline>
        </Inline>
        <Row label="justify">
          {(["start", "center", "end", "between"] as const).map((justify) => (
            <Inline key={justify} {...args} justify={justify} style={{ boxSizing: "border-box", inlineSize: "100%", padding: 8, border: "1px dashed var(--uxms-semantic-color-border-strong)" }}>
              <Button size="sm" label={copy.save} />
              <Button size="sm" appearance="outline" label={justify} />
            </Inline>
          ))}
        </Row>
        <Row label="align (block axis)">
          {(["start", "center", "end"] as const).map((align) => (
            <Inline key={align} {...args} align={align} style={{ minBlockSize: 72, padding: 8, border: "1px dashed var(--uxms-semantic-color-border-strong)" }}>
              <Button size="lg" label="Large" />
              <Link label={align} href="#inline-align" />
            </Inline>
          ))}
        </Row>
      </Specimen>
    );
  },
};



// Studio catalog: fixtures are selected through Playground Controls.
const __studioStoryPresets = {
  "Playground": __studioPreset_Playground,
  "Compositions": __studioPreset_Compositions,
};

export const Playground = presetPlayground<Parameters<NonNullable<Story["render"]>>[0]>(
  meta,
  __studioStoryPresets,
  "Playground",
);
