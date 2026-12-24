import { presetPlayground } from "../preset-playground.js";
import { PrimitiveDocsPage } from "../primitive-docs.js";
import { StudioDocsContainer } from "../docs-preview.js";

import type { Meta, StoryObj } from "@storybook/react";
import { HelperText, Label, ValidationMessage } from "@uxms/components-react";
import { Row, Specimen, primitiveArgTypes as schemaArgTypes, schemaBooleanArgs } from "../support.js";

const meta: Meta<typeof Label> = {
  tags: ["autodocs"],
  includeStories: ["Playground"],
  title: "Studio/2 Primitives/Form text/Label",
  // Pinned to the original id so links, bookmarks and tests survive the move.
  id: "studio-2-primitives-label",
  component: Label,
  parameters: { docs: { page: PrimitiveDocsPage, container: StudioDocsContainer, relatedNote: "The composed-field example keeps a native input to show how Label, HelperText and ValidationMessage assemble a field independently; use Input for the standard field component." }, uxms: { component: "label" } },
  argTypes: { ...(schemaArgTypes("label")) },
  args: { ...(({ ...schemaBooleanArgs("label"), label: "Email address" })) }
};
export default meta;
type Story = StoryObj<typeof meta>;

 const __studioPreset_Playground: Story = {};

 const __studioPreset_States: Story = {
  parameters: { controls: { include: ["size"] } },
  render: (args) => (
    <Specimen title="States" note="Required labels show an asterisk that is hidden from screen readers and add a spoken &quot;(required)&quot;; optional labels say so in text.">
      <Row label="default">
        <Label {...args} />
      </Row>
      <Row label="required">
        <Label {...args} label="Full name" required />
      </Row>
      <Row label="optional">
        <Label {...args} label="Company" optional />
      </Row>
      <Row label="long">
        <Label {...args} label="Emergency contact who can collect your child from school" optional />
      </Row>
    </Specimen>
  ),
};

 const __studioPreset_ComposedField: Story = {
  name: "Composed field",
  parameters: { controls: { include: ["size"] } },
  render: (args) => (
    <Specimen title="Composed field" note="Label, HelperText and ValidationMessage assemble a custom field: htmlFor names the control, and the hint and message ids are listed in its aria-describedby.">
      <div style={{ display: "grid", gap: "0.5rem", maxInlineSize: "min(100%, 360px)" }}>
        <Label {...args} htmlFor="composed-postcode" label="Postcode" required />
        <HelperText id="composed-postcode-hint" description="For example SW1A 1AA." />
        <input
          id="composed-postcode"
          name="postcode"
          defaultValue="SW1A"
          required
          aria-invalid="true"
          aria-describedby="composed-postcode-hint composed-postcode-error"
          style={{ font: "inherit", padding: "0.5rem 0.75rem", minBlockSize: "2.5rem", boxSizing: "border-box", inlineSize: "100%" }}
        />
        <ValidationMessage id="composed-postcode-error" status="error" message="Enter a full postcode, like SW1A 1AA." />
      </div>
    </Specimen>
  ),
};



// Studio catalog: fixtures are selected through Playground Controls.
const __studioStoryPresets = {
  "Playground": __studioPreset_Playground,
  "States": __studioPreset_States,
  "Composed field": __studioPreset_ComposedField,
};

export const Playground = presetPlayground<Parameters<NonNullable<Story["render"]>>[0]>(
  meta,
  __studioStoryPresets,
  "Playground",
);
