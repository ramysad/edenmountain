import { presetPlayground } from "../preset-playground.js";
import { PrimitiveDocsPage } from "../primitive-docs.js";
import { StudioDocsContainer } from "../docs-preview.js";

import type { Meta, StoryObj } from "@storybook/react";
import { RadioGroup } from "@uxms/components-react";
import { Specimen, primitiveArgTypes as schemaArgTypes, schemaBooleanArgs } from "../support.js";

const PLANS = [
  { value: "starter", label: "Starter", description: "Up to 3 editors" },
  { value: "team", label: "Team", description: "Up to 25 editors and shared libraries" },
  { value: "enterprise", label: "Enterprise", description: "SSO and audit logs", disabled: true },
];
const CONTACT = [
  { value: "email", label: "Email" },
  { value: "phone", label: "Phone" },
  { value: "sms", label: "Text message" },
];

const meta: Meta<typeof RadioGroup> = {
  tags: ["autodocs"],
  includeStories: ["Playground"],
  title: "Studio/3 Composites/Form controls/Radio group",
  // Pinned to the original id so links, bookmarks and tests survive the move.
  id: "studio-2-primitives-radio-group",
  component: RadioGroup,
  parameters: { docs: { page: PrimitiveDocsPage, container: StudioDocsContainer }, uxms: { component: "radio-group" } },
  argTypes: { ...(schemaArgTypes("radio-group")) },
  args: { ...(({ ...schemaBooleanArgs("radio-group"), label: "Delivery speed", description: "Prices include tax." })) }
};
export default meta;
type Story = StoryObj<typeof meta>;

 const __studioPreset_Playground: Story = {};

 const __studioPreset_States: Story = {
  parameters: { controls: { include: ["size", "tone"] } },
  render: (args) => (
    <Specimen title="States" note="A fieldset with a legend names the group; Tab enters the group, arrow keys move the selection, and the group's help and status text are linked to it.">
      <div className="specimen__grid specimen__grid--wide">
        <RadioGroup {...args} />
        <RadioGroup {...args} label="Plan" description="" options={PLANS} defaultValue="team" />
        <RadioGroup {...args} label="Preferred contact" description="" options={CONTACT} required status="error" message="Choose how we should contact you." />
        <RadioGroup {...args} label="Preferred contact" description="" options={CONTACT} defaultValue="email" status="success" message="We will email you within one working day." />
        <RadioGroup {...args} label="Billing cycle" description="Change it after the trial ends." options={[{ value: "monthly", label: "Monthly" }, { value: "yearly", label: "Yearly" }]} defaultValue="monthly" disabled />
      </div>
    </Specimen>
  ),
};

 const __studioPreset_Horizontal: Story = {
  parameters: { controls: { include: ["size", "tone"] } },
  render: (args) => (
    <Specimen title="Horizontal" note="Short options can sit in a row; they wrap on narrow screens instead of overflowing.">
      <RadioGroup {...args} axis="horizontal" label="Preferred contact" description="" options={CONTACT} defaultValue="phone" />
    </Specimen>
  ),
};



// Studio catalog: fixtures are selected through Playground Controls.
const __studioStoryPresets = {
  "Playground": __studioPreset_Playground,
  "States": __studioPreset_States,
  "Horizontal": __studioPreset_Horizontal,
};

export const Playground = presetPlayground<Parameters<NonNullable<Story["render"]>>[0]>(
  meta,
  __studioStoryPresets,
  "Playground",
);
