import { presetPlayground } from "../preset-playground.js";
import { PrimitiveDocsPage } from "../primitive-docs.js";
import { StudioDocsContainer } from "../docs-preview.js";

import type { Meta, StoryObj } from "@storybook/react";
import { Button, Inline, Spacer } from "@uxms/components-react";
import { Row, Specimen, primitiveArgTypes as schemaArgTypes, schemaBooleanArgs, studio } from "../support.js";

const meta: Meta<typeof Spacer> = {
  tags: ["autodocs"],
  includeStories: ["Playground"],
  title: "Studio/Archive/Layout/Spacer",
  // Pinned to the original id so links, bookmarks and tests survive the move.
  id: "studio-2-primitives-spacer",
  component: Spacer,
  parameters: { docs: { page: PrimitiveDocsPage, container: StudioDocsContainer }, uxms: { component: "spacer" } },
  argTypes: { ...(schemaArgTypes("spacer")) },
  args: { ...(({ ...schemaBooleanArgs("spacer") })) }
};
export default meta;
type Story = StoryObj<typeof meta>;

const marker = { outline: "1px dashed var(--uxms-semantic-color-border-strong)", background: "var(--uxms-semantic-color-surface-accent-subtle)" };

 const __studioPreset_Playground: Story = {
  render: (args) =>
    args.axis === "horizontal" ? (
      <Inline gap="spacing.none" wrap={false}>
        <Button label="Back" appearance="outline" />
        <Spacer {...args} style={marker} />
        <Button label="Next" />
      </Inline>
    ) : (
      <div style={{ maxInlineSize: 420 }}>
        <p style={{ margin: 0 }}>Your changes were saved.</p>
        <Spacer {...args} style={marker} />
        <Button label="View document" />
      </div>
    ),
};

 const __studioPreset_Scale: Story = {
  parameters: { controls: { include: ["axis"] } },
  render: (args) => (
    <Specimen title="Spacing scale" note="Spacers are aria-hidden and only take values from the approved spacing scale. Prefer a layout gap; use a spacer for a one-off break inside flowing content.">
      {studio.choices.list("spacing").map((choice) => (
        <Row key={choice.id} label={choice.id}>
          <Inline gap="spacing.none" wrap={false} align="center">
            <Button size="sm" appearance="outline" label="Before" />
            <Spacer {...args} axis="horizontal" space={choice.id} style={marker} />
            <Button size="sm" appearance="outline" label="After" />
          </Inline>
        </Row>
      ))}
    </Specimen>
  ),
};



// Studio catalog: fixtures are selected through Playground Controls.
const __studioStoryPresets = {
  "Playground": __studioPreset_Playground,
  "Scale": __studioPreset_Scale,
};

export const Playground = presetPlayground<Parameters<NonNullable<Story["render"]>>[0]>(
  meta,
  __studioStoryPresets,
  "Playground",
);
