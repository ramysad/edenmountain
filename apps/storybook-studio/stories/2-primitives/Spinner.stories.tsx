import { presetPlayground } from "../preset-playground.js";
import { PrimitiveDocsPage } from "../primitive-docs.js";
import { StudioDocsContainer } from "../docs-preview.js";

import type { Meta, StoryObj } from "@storybook/react";
import { Inline, Spinner } from "@uxms/components-react";
import { Row, Specimen, primitiveArgTypes as schemaArgTypes, schemaBooleanArgs } from "../support.js";

const meta: Meta<typeof Spinner> = {
  tags: ["autodocs"],
  includeStories: ["Playground"],
  title: "Studio/2 Primitives/Feedback/Spinner",
  // Pinned to the original id so links, bookmarks and tests survive the move.
  id: "studio-2-primitives-spinner",
  component: Spinner,
  parameters: { docs: { page: PrimitiveDocsPage, container: StudioDocsContainer }, uxms: { component: "spinner" } },
  argTypes: { ...(schemaArgTypes("spinner")) },
  args: { ...(({ ...schemaBooleanArgs("spinner"), label: "Loading" })) }
};
export default meta;
type Story = StoryObj<typeof meta>;

 const __studioPreset_Playground: Story = {};

 const __studioPreset_States: Story = {
  parameters: { controls: { include: ["tone"] } },
  render: (args) => (
    <Specimen title="Spinners" note='role="status" with a visually hidden label. Under reduced motion (toolbar or OS) the ring stops rotating and shows a static three-quarter ring.'>
      <Row label="sizes">
        <Spinner {...args} size="sm" label="Loading comments" />
        <Spinner {...args} size="md" label="Loading files" />
        <Spinner {...args} size="lg" label="Loading dashboard" />
      </Row>
      <Row label="tones">
        {["tone.accent", "tone.neutral", "tone.success", "tone.danger"].map((tone) => (
          <Spinner key={tone} {...args} tone={tone} label={`Loading (${tone.replace("tone.", "")})`} />
        ))}
      </Row>
      <Row label="in context">
        <Inline gap="spacing.xs">
          <Spinner {...args} size="sm" label="Saving draft" />
          <span aria-hidden="true">Saving draft…</span>
        </Inline>
      </Row>
    </Specimen>
  ),
};



// Studio catalog: fixtures are selected through Playground Controls.
const __studioStoryPresets = {
  "Playground": __studioPreset_Playground,
  "States": __studioPreset_States,
};

export const Playground = presetPlayground<Parameters<NonNullable<Story["render"]>>[0]>(
  meta,
  __studioStoryPresets,
  "Playground",
);
