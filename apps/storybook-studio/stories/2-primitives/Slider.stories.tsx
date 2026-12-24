import { presetPlayground } from "../preset-playground.js";
import { PrimitiveDocsPage } from "../primitive-docs.js";
import { StudioDocsContainer } from "../docs-preview.js";

import type { Meta, StoryObj } from "@storybook/react";
import { Slider } from "@uxms/components-react";
import { Specimen, primitiveArgTypes as schemaArgTypes, schemaBooleanArgs } from "../support.js";

const price = new Intl.NumberFormat("en", { style: "currency", currency: "USD", maximumFractionDigits: 0 });

const meta: Meta<typeof Slider> = {
  tags: ["autodocs"],
  includeStories: ["Playground"],
  title: "Studio/2 Primitives/Form controls/Slider",
  // Pinned to the original id so links, bookmarks and tests survive the move.
  id: "studio-2-primitives-slider",
  component: Slider,
  parameters: { docs: { page: PrimitiveDocsPage, container: StudioDocsContainer, previewLayout: "rows" }, uxms: { component: "slider" } },
  argTypes: { ...(schemaArgTypes("slider")) },
  args: { ...(({ ...schemaBooleanArgs("slider"), label: "Volume", value: 40, formatValue: (value: number) => `${value}%` })) }
};
export default meta;
type Story = StoryObj<typeof meta>;

 const __studioPreset_Playground: Story = {};

 const __studioPreset_States: Story = {
  parameters: { controls: { include: ["size", "tone"] } },
  render: (args) => (
    <Specimen title="States" note="Native range input: arrows, Page Up/Down and Home/End work everywhere; formatted values are announced through aria-valuetext. Switch Direction to RTL and the fill follows.">
      <div className="specimen__grid specimen__grid--wide">
        <Slider {...args} />
        <Slider {...args} label="Maximum price" description="Per night, before taxes." min={0} max={500} step={10} value={180} formatValue={(value) => price.format(value)} />
        <Slider {...args} label="Text size" description="" min={12} max={24} step={1} value={16} formatValue={(value) => `${value} px`} />
        <Slider {...args} label="Brightness" description="Without a visible value." showValue={false} value={70} />
        <Slider {...args} label="Bitrate" description="Locked by your workspace policy." disabled value={64} />
      </div>
    </Specimen>
  ),
};

 const __studioPreset_Sizes: Story = {
  parameters: { controls: { include: ["tone"] } },
  render: (args) => (
    <Specimen title="Sizes" note="Track and thumb grow with size; the hit area stays at least 28 px tall.">
      <div className="specimen__grid specimen__grid--wide">
        {(["sm", "md", "lg"] as const).map((size) => (
          <Slider key={size} {...args} size={size} label={`Size ${size.toUpperCase()}`} />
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
