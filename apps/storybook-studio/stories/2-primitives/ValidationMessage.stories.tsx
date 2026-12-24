import { presetPlayground } from "../preset-playground.js";
import { PrimitiveDocsPage } from "../primitive-docs.js";
import { StudioDocsContainer } from "../docs-preview.js";

import type { Meta, StoryObj } from "@storybook/react";
import { ValidationMessage } from "@uxms/components-react";
import { Row, Specimen, primitiveArgTypes as schemaArgTypes } from "../support.js";

const meta: Meta<typeof ValidationMessage> = {
  tags: ["autodocs"],
  includeStories: ["Playground"],
  title: "Studio/2 Primitives/Form text/Validation message",
  // Pinned to the original id so links, bookmarks and tests survive the move.
  id: "studio-2-primitives-validation-message",
  component: ValidationMessage,
  parameters: { docs: { page: PrimitiveDocsPage, container: StudioDocsContainer, previewLayout: "rows", hiddenOptions: { status: ["default"] } }, uxms: { component: "validation-message" } },
  argTypes: { ...(schemaArgTypes("validation-message")) },
  args: { ...(({ status: "error", message: "Enter an email address in the format name@example.com." })) }
};
export default meta;
type Story = StoryObj<typeof meta>;

 const __studioPreset_Playground: Story = {};

 const __studioPreset_States: Story = {
  parameters: { controls: { include: ["size"] } },
  render: (args) => (
    <Specimen title="Statuses" note="Errors use role=&quot;alert&quot; and are announced immediately; warnings and successes use role=&quot;status&quot; and are announced politely. Colour is never the only cue: each status has its own icon.">
      <Row label="error">
        <ValidationMessage {...args} status="error" message="Enter an email address in the format name@example.com." />
      </Row>
      <Row label="warning">
        <ValidationMessage {...args} status="warning" message="This address belongs to a shared mailbox." />
      </Row>
      <Row label="success">
        <ValidationMessage {...args} status="success" message="Address format looks right." />
      </Row>
      <Row label="long">
        <ValidationMessage {...args} status="error" message="Your password must include at least one number and one symbol, and it cannot reuse any of your last five passwords." />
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
