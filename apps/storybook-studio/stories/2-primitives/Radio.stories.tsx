import { presetPlayground } from "../preset-playground.js";
import { PrimitiveDocsPage } from "../primitive-docs.js";
import { StudioDocsContainer } from "../docs-preview.js";

import type { Meta, StoryObj } from "@storybook/react";
import { Radio } from "@uxms/components-react";
import { Specimen, primitiveArgTypes as schemaArgTypes, schemaBooleanArgs } from "../support.js";

const meta: Meta<typeof Radio> = {
  tags: ["autodocs"],
  includeStories: ["Playground"],
  title: "Studio/2 Primitives/Form controls/Radio",
  // Pinned to the original id so links, bookmarks and tests survive the move.
  id: "studio-2-primitives-radio",
  component: Radio,
  parameters: { docs: { page: PrimitiveDocsPage, container: StudioDocsContainer }, uxms: { component: "radio" } },
  argTypes: { ...(schemaArgTypes("radio")) },
  args: { ...(({ ...schemaBooleanArgs("radio"), label: "Standard delivery", description: "3–5 working days, free", name: "radio-playground" })) }
};
export default meta;
type Story = StoryObj<typeof meta>;

 const __studioPreset_Playground: Story = {};

 const __studioPreset_States: Story = {
  parameters: { controls: { include: ["size", "tone"] } },
  render: (args) => (
    <Specimen title="States" note="Native radios: the label is clickable, the description is linked with aria-describedby, and radios sharing a name move with the arrow keys. Use Radio group for a labelled set.">
      <div className="specimen__grid">
        <Radio {...args} name="radio-state-1" label="Unselected" description="" />
        <Radio {...args} name="radio-state-2" label="Selected" description="" selected />
        <Radio {...args} name="radio-state-3" label="Express delivery" description="Next working day, $9" selected />
        <Radio {...args} name="radio-state-4" label="Same-day courier" description="Not available for your postcode." disabled />
        <Radio {...args} name="radio-state-5" label="Locked choice" description="Set by your organisation." disabled selected />
        <Radio {...args} name="radio-state-6" label="Collect from the Al Quoz warehouse between 8 am and 6 pm on weekdays" description="" />
      </div>
    </Specimen>
  ),
};

 const __studioPreset_Sizes: Story = {
  parameters: { controls: { include: ["tone"] } },
  render: (args) => (
    <Specimen title="Sizes" note="Control size and label type step follow size.">
      <div className="specimen__grid">
        {(["sm", "md", "lg"] as const).map((size) => (
          <Radio key={size} {...args} name={`radio-size-${size}`} size={size} label={`Size ${size.toUpperCase()}`} description="" selected />
        ))}
      </div>
    </Specimen>
  ),
};



// Studio catalog: fixtures are selected through Playground Controls.
const __studioStoryPresets = {
  "Playground": __studioPreset_Playground,
  "States": __studioPreset_States,
  "Sizes": __studioPreset_Sizes,
};

export const Playground = presetPlayground<Parameters<NonNullable<Story["render"]>>[0]>(
  meta,
  __studioStoryPresets,
  "Playground",
);
