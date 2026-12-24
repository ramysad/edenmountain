import { presetPlayground } from "../preset-playground.js";
import { PrimitiveDocsPage } from "../primitive-docs.js";
import { StudioDocsContainer } from "../docs-preview.js";

import type { Meta, StoryObj } from "@storybook/react";
import { HelperText } from "@uxms/components-react";
import { Row, Specimen, primitiveArgTypes as schemaArgTypes } from "../support.js";

const meta: Meta<typeof HelperText> = {
  tags: ["autodocs"],
  includeStories: ["Playground"],
  title: "Studio/2 Primitives/Form text/Helper text",
  // Pinned to the original id so links, bookmarks and tests survive the move.
  id: "studio-2-primitives-helper-text",
  component: HelperText,
  parameters: { docs: { page: PrimitiveDocsPage, container: StudioDocsContainer, previewLayout: "rows" }, uxms: { component: "helper-text" } },
  argTypes: { ...(schemaArgTypes("helper-text")) },
  args: { ...(({ description: "Use 8 or more characters with a mix of letters and numbers.", iconStart: "none" })) }
};
export default meta;
type Story = StoryObj<typeof meta>;

 const __studioPreset_Playground: Story = {};

 const __studioPreset_States: Story = {
  parameters: { controls: { include: ["iconStart"] } },
  render: (args) => (
    <Specimen title="Variants" note="Muted hint text; give it an id and reference it from the field's aria-describedby. The optional icon is decorative.">
      <Row label="sm">
        <HelperText {...args} size="sm" />
      </Row>
      <Row label="md">
        <HelperText {...args} size="md" />
      </Row>
      <Row label="with icon">
        <HelperText {...args} iconStart="status.info" description="We never share your phone number." />
      </Row>
      <Row label="long">
        <HelperText
          {...args}
          iconStart="object.lock"
          description="Your recovery key is shown once. Store it somewhere safe, such as a password manager, because support cannot recover it for you."
        />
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
