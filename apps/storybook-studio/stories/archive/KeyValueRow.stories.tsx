import { presetPlayground } from "../preset-playground.js";
import { PrimitiveDocsPage } from "../primitive-docs.js";
import { StudioDocsContainer } from "../docs-preview.js";

import type { Meta, StoryObj } from "@storybook/react";
import { Badge, KeyValueRow, Stack } from "@uxms/components-react";
import { Specimen, primitiveArgTypes as schemaArgTypes, schemaBooleanArgs } from "../support.js";

const meta: Meta<typeof KeyValueRow> = {
  tags: ["autodocs"],
  includeStories: ["Playground"],
  title: "Studio/Archive/Display/Key-value row",
  // Pinned to the original id so links, bookmarks and tests survive the move.
  id: "studio-2-primitives-keyvaluerow",
  component: KeyValueRow,
  parameters: { docs: { page: PrimitiveDocsPage, container: StudioDocsContainer, previewLayout: "rows" }, uxms: { component: "key-value-row" } },
  argTypes: { ...(schemaArgTypes("key-value-row")) },
  args: { ...(({ ...schemaBooleanArgs("key-value-row"), label: "Order number", value: "UX-2024-08817" })) }
};
export default meta;
type Story = StoryObj<typeof meta>;

 const __studioPreset_Playground: Story = {
  render: (args) => (
    <div style={{ maxInlineSize: 480 }}>
      <KeyValueRow {...args} />
    </div>
  ),
};

 const __studioPreset_Examples: Story = {
  parameters: { controls: { include: ["kvLayout"] } },
  render: (args) => (
    <Specimen title="Key–value rows" note="Each row is a one-group description list. Copy buttons are named “Copy <label>”, write to the clipboard when available and announce “Copied” in a polite live region. Inline rows wrap to stacked at narrow widths.">
      <div className="specimen__grid specimen__grid--wide">
        <Stack gap="spacing.sm" as="section" aria-labelledby="kv-order-title">
          <h2 id="kv-order-title" style={{ margin: 0, fontSize: "var(--uxms-semantic-font-size-lg)" }}>Order summary</h2>
          <KeyValueRow {...args} label="Order number" value="UX-2024-08817" copyable />
          <KeyValueRow {...args} label="Status" value={<Badge label="Shipped" tone="tone.success" size="sm" />} />
          <KeyValueRow {...args} label="Delivery address" value="Floor 3, 14 Rue Gouraud, Gemmayzeh, Beirut" />
          <KeyValueRow {...args} label="Total" value="$1,284.00" />
        </Stack>
        <Stack gap="spacing.sm" as="section" aria-labelledby="kv-api-title">
          <h2 id="kv-api-title" style={{ margin: 0, fontSize: "var(--uxms-semantic-font-size-lg)" }}>API access</h2>
          <KeyValueRow {...args} kvLayout="stacked" label="Client ID" value="cli_8f2a61c94e0b4d7f" copyable />
          <KeyValueRow {...args} kvLayout="stacked" label="Webhook URL" value="https://hooks.example.com/uxms/releases/9b1f6e2a-long-path-segment" copyable />
        </Stack>
      </div>
    </Specimen>
  ),
};



// Studio catalog: fixtures are selected through Playground Controls.
const __studioStoryPresets = {
  "Playground": __studioPreset_Playground,
  "Examples": __studioPreset_Examples,
};

export const Playground = presetPlayground<Parameters<NonNullable<Story["render"]>>[0]>(
  meta,
  __studioStoryPresets,
  "Playground",
);
