import { presetPlayground } from "../preset-playground.js";
import { PrimitiveDocsPage } from "../primitive-docs.js";
import { StudioDocsContainer } from "../docs-preview.js";

import type { Meta, StoryObj } from "@storybook/react";
import { IconButton, Inline } from "@uxms/components-react";
import { Row, Specimen, primitiveArgTypes as schemaArgTypes, schemaBooleanArgs } from "../support.js";

const meta: Meta<typeof IconButton> = {
  tags: ["autodocs"],
  includeStories: ["Playground"],
  title: "Studio/Archive/Actions/Icon button",
  // Pinned to the original id so links, bookmarks and tests survive the move.
  id: "studio-2-primitives-icon-button",
  component: IconButton,
  parameters: { docs: { page: PrimitiveDocsPage, container: StudioDocsContainer }, uxms: { component: "icon-button" } },
  argTypes: { ...(schemaArgTypes("icon-button")) },
  args: { ...(({ ...schemaBooleanArgs("icon-button"), iconStart: "action.settings", label: "Settings" })) }
};
export default meta;
type Story = StoryObj<typeof meta>;

 const __studioPreset_Playground: Story = {};

 const __studioPreset_States: Story = {
  parameters: { controls: { include: ["size", "tone", "shape"] } },
  render: (args) => (
    <Specimen title="Appearances and states" note="The label is the accessible name; toggles expose aria-pressed and loading keeps the name while announcing busy. Every size keeps at least a 24 × 24 px target.">
      {(["solid", "outline", "ghost"] as const).map((appearance) => (
        <Row key={appearance} label={appearance}>
          <IconButton {...args} appearance={appearance} iconStart="action.edit" label={`Edit (${appearance})`} />
          <IconButton {...args} appearance={appearance} iconStart="object.star" label={`Favourite (${appearance})`} toggle selected />
          <IconButton {...args} appearance={appearance} iconStart="action.download" label={`Download (${appearance})`} loading />
          <IconButton {...args} appearance={appearance} iconStart="action.delete" label={`Delete (${appearance})`} disabled />
        </Row>
      ))}
    </Specimen>
  ),
};

 const __studioPreset_Toolbar: Story = {
  parameters: { controls: { include: ["size", "appearance", "shape"] } },
  render: (args) => (
    <Specimen title="Document actions" note="A labelled group of icon buttons. Pair each with a tooltip so sighted pointer users can read the name too.">
      <Inline role="group" aria-label="Document actions" gap="spacing.xs" align="center">
        <IconButton {...args} iconStart="action.undo" label="Undo" />
        <IconButton {...args} iconStart="action.copy" label="Duplicate" />
        <IconButton {...args} iconStart="object.star" label="Add to favourites" toggle />
        <IconButton {...args} iconStart="action.download" label="Download" />
        <IconButton {...args} iconStart="action.delete" label="Delete" tone="tone.danger" />
      </Inline>
    </Specimen>
  ),
};



// Studio catalog: fixtures are selected through Playground Controls.
const __studioStoryPresets = {
  "Playground": __studioPreset_Playground,
  "States": __studioPreset_States,
  "Toolbar": __studioPreset_Toolbar,
};

export const Playground = presetPlayground<Parameters<NonNullable<Story["render"]>>[0]>(
  meta,
  __studioStoryPresets,
  "Playground",
);
