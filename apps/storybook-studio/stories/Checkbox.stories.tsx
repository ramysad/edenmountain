import { presetPlayground } from "./preset-playground.js";
import { PrimitiveDocsPage } from "./primitive-docs.js";
import { StudioDocsContainer } from "./docs-preview.js";
import type { Meta, StoryObj } from "@storybook/react";
import { Checkbox } from "@uxms/components-react";
import { Specimen, densityArgTypes, primitiveArgTypes as schemaArgTypes, schemaBooleanArgs } from "./support.js";

const meta = {
  tags: ["autodocs"],
  includeStories: ["Playground"],
  title: "Studio/2 Primitives/Form controls/Checkbox",
  // Pinned to the original id so links, bookmarks and tests survive the move.
  id: "studio-2-primitives-checkbox",
  component: Checkbox,
  parameters: { docs: { page: PrimitiveDocsPage, container: StudioDocsContainer }, uxms: { component: "checkbox" } },
  argTypes: { ...schemaArgTypes("checkbox"), ...densityArgTypes() },
  args: { ...schemaBooleanArgs("checkbox"), label: "Email me product updates", description: "At most once a month." },
} satisfies Meta<typeof Checkbox>;
export default meta;
type Story = StoryObj<typeof meta>;

 const __studioPreset_Playground: Story = {};

 const __studioPreset_States: Story = {
  parameters: { controls: { include: ["size", "tone"] } },
  render: (args) => (
    <Specimen title="States" note="Native checkboxes: Space toggles, the label is clickable, mixed state is announced, errors are linked and announced.">
      <div className="specimen__grid">
        <Checkbox {...args} label="Unchecked" description="" />
        <Checkbox {...args} label="Checked" selected description="" />
        <Checkbox {...args} label="Select all (some selected)" indeterminate description="" />
        <Checkbox {...args} label="Accept the terms" status="error" message="You need to accept the terms to continue." description="" />
        <Checkbox {...args} label="Disabled" disabled description="Not available on this plan." />
      </div>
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
