import { presetPlayground } from "../preset-playground.js";
import { PrimitiveDocsPage } from "../primitive-docs.js";
import { StudioDocsContainer } from "../docs-preview.js";

import type { Meta, StoryObj } from "@storybook/react";
import { Switch } from "@uxms/components-react";
import { Specimen, primitiveArgTypes as schemaArgTypes, schemaBooleanArgs } from "../support.js";

const meta: Meta<typeof Switch> = {
  tags: ["autodocs"],
  includeStories: ["Playground"],
  title: "Studio/2 Primitives/Form controls/Switch",
  // Pinned to the original id so links, bookmarks and tests survive the move.
  id: "studio-2-primitives-switch",
  component: Switch,
  parameters: { docs: { page: PrimitiveDocsPage, container: StudioDocsContainer, previewLayout: "rows" }, uxms: { component: "switch" } },
  argTypes: { ...(schemaArgTypes("switch")) },
  args: { ...(({ ...schemaBooleanArgs("switch"), label: "Email notifications", description: "A summary of mentions and replies, once a day." })) }
};
export default meta;
type Story = StoryObj<typeof meta>;

 const __studioPreset_Playground: Story = {};

 const __studioPreset_States: Story = {
  parameters: { controls: { include: ["size", "tone", "shape"] } },
  render: (args) => (
    <Specimen title="States" note="role=&quot;switch&quot; with aria-checked on a native button: Space and Enter toggle it, the visible label names it, and the thumb animates only when motion is allowed.">
      <div className="specimen__grid">
        <Switch {...args} label="Off" description="" />
        <Switch {...args} label="On" description="" selected />
        <Switch {...args} label="Auto-save drafts" description="Saves every 30 seconds while you type." selected />
        <Switch {...args} label="Two-factor sign-in" description="Managed by your administrator." disabled selected />
        <Switch {...args} label="Beta features" description="Not available on the free plan." disabled />
        <Switch {...args} label="Share anonymous usage statistics with the product team to improve onboarding" description="" />
      </div>
    </Specimen>
  ),
};

 const __studioPreset_Sizes: Story = {
  parameters: { controls: { include: ["tone", "shape"] } },
  render: (args) => (
    <Specimen title="Sizes" note="Every size keeps at least a 24 × 24 px target.">
      <div className="specimen__grid">
        {(["sm", "md", "lg"] as const).map((size) => (
          <Switch key={size} {...args} size={size} label={`Size ${size.toUpperCase()}`} description="" selected />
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
