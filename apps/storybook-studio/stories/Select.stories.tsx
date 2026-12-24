import { presetPlayground } from "./preset-playground.js";
import { fieldStateHiddenArgTypes, withFieldStates } from "./field-states.js";
import { PrimitiveDocsPage } from "./primitive-docs.js";
import { StudioDocsContainer } from "./docs-preview.js";
import type { Meta, StoryObj } from "@storybook/react";
import { Select } from "@uxms/components-react";
import { Specimen, primitiveArgTypes as schemaArgTypes, schemaBooleanArgs } from "./support.js";

const COUNTRIES = [
  { value: "lb", label: "Lebanon" },
  { value: "ae", label: "United Arab Emirates" },
  { value: "sa", label: "Saudi Arabia" },
  { value: "fr", label: "France" },
];

const meta = {
  tags: ["autodocs"],
  includeStories: ["Playground"],
  title: "Studio/2 Primitives/Form controls/Select",
  // Pinned to the original id so links, bookmarks and tests survive the move.
  id: "studio-2-primitives-select",
  component: Select,
  parameters: { docs: { page: PrimitiveDocsPage, container: StudioDocsContainer, previewLayout: "rows" }, uxms: { component: "select" } },
  argTypes: { ...schemaArgTypes("select"), ...fieldStateHiddenArgTypes() },
  args: { ...schemaBooleanArgs("select"), label: "Country", description: "Used for shipping estimates.", options: COUNTRIES, placeholder: "Choose a country" },
} satisfies Meta<typeof Select>;
export default meta;
type Story = StoryObj<typeof meta>;

 const __studioPreset_Playground: Story = { render: (args) => <Select {...args} /> };

 const __studioPreset_States: Story = {
  parameters: { controls: { include: ["size", "shape"] } },
  render: (args) => (
    <Specimen title="States" note="The platform picker keeps keyboard, touch and screen-reader behaviour.">
      <div className="specimen__grid">
        <Select {...args} />
        <Select {...args} status="error" message="Choose a country to continue." />
        <Select {...args} status="success" message="Ships in 2 days." defaultValue="lb" />
        <Select {...args} disabled />
      </div>
    </Specimen>
  ),
};


// Studio catalog: fixtures are selected through Playground Controls.
const __studioStoryPresets = withFieldStates("select", {
  "Playground": __studioPreset_Playground,
  "States": __studioPreset_States,
});

export const Playground = presetPlayground<Parameters<NonNullable<Story["render"]>>[0]>(
  meta,
  __studioStoryPresets,
  "Playground",
);
