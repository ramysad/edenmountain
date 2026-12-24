import { presetPlayground } from "../preset-playground.js";
import { PrimitiveDocsPage } from "../primitive-docs.js";
import { StudioDocsContainer } from "../docs-preview.js";

import type { Meta, StoryObj } from "@storybook/react";
import { Button, Divider, Inline, Stack } from "@uxms/components-react";
import { Specimen, primitiveArgTypes as schemaArgTypes, schemaBooleanArgs } from "../support.js";

const meta: Meta<typeof Divider> = {
  tags: ["autodocs"],
  includeStories: ["Playground"],
  title: "Studio/2 Primitives/Display/Divider",
  // Pinned to the original id so links, bookmarks and tests survive the move.
  id: "studio-2-primitives-divider",
  component: Divider,
  parameters: { docs: { page: PrimitiveDocsPage, container: StudioDocsContainer, previewLayout: "rows" }, uxms: { component: "divider" } },
  argTypes: { ...(schemaArgTypes("divider")) },
  args: { ...(({ ...schemaBooleanArgs("divider") })) }
};
export default meta;
type Story = StoryObj<typeof meta>;

 const __studioPreset_Playground: Story = {
  render: (args) => (
    <div style={{ display: "flex", flexDirection: args.axis === "vertical" ? "row" : "column", alignItems: "stretch", maxInlineSize: 420, minBlockSize: 96 }}>
      <p style={{ margin: 0 }}>Billing details</p>
      <Divider {...args} />
      <p style={{ margin: 0 }}>Shipping details</p>
    </div>
  ),
};

 const __studioPreset_Examples: Story = {
  parameters: { controls: { include: ["label"] } },
  render: () => (
    <Specimen title="Divider examples" note='Horizontal dividers are native <hr> elements; vertical and labelled dividers use role="separator" with aria-orientation, and a label becomes the separator name. Lines are borders, so they survive forced-colours mode.'>
      <div className="specimen__grid specimen__grid--wide">
        <Stack gap="spacing.sm" as="section" aria-labelledby="divider-signin-title">
          <h2 id="divider-signin-title" style={{ margin: 0, fontSize: "var(--uxms-semantic-font-size-lg)" }}>Sign in</h2>
          <Button label="Continue with SSO" appearance="outline" fullWidth />
          <Divider label="or" />
          <Button label="Email me a sign-in link" fullWidth />
        </Stack>
        <Stack gap="spacing.xs">
          <p style={{ margin: 0 }}>Plan: Team, 12 seats</p>
          <Divider />
          <p style={{ margin: 0 }}>Next invoice: 1 December</p>
          <Divider />
          <p style={{ margin: 0 }}>Payment method: Visa ending 4242</p>
        </Stack>
        <Inline gap="spacing.xs" role="group" aria-label="Document actions" align="stretch">
          <Button size="sm" appearance="ghost" iconStart="action.undo" label="Undo" />
          <Divider axis="vertical" />
          <Button size="sm" appearance="ghost" iconStart="action.copy" label="Copy" />
          <Button size="sm" appearance="ghost" iconStart="action.download" label="Download" />
        </Inline>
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
