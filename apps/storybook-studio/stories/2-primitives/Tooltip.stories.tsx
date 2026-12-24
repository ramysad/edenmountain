import { presetPlayground } from "../preset-playground.js";
import { PrimitiveDocsPage } from "../primitive-docs.js";
import { StudioDocsContainer } from "../docs-preview.js";

import type { Meta, StoryObj } from "@storybook/react";
import { Cluster, IconButton, Inline, Stack, Tooltip } from "@uxms/components-react";
import { Row, Specimen, primitiveArgTypes as schemaArgTypes, schemaBooleanArgs } from "../support.js";

const meta: Meta<typeof Tooltip> = {
  tags: ["autodocs"],
  includeStories: ["Playground"],
  title: "Studio/2 Primitives/Overlays and behaviour/Tooltip",
  // Pinned to the original id so links, bookmarks and tests survive the move.
  id: "studio-2-primitives-tooltip",
  component: Tooltip,
  parameters: { docs: { page: PrimitiveDocsPage, container: StudioDocsContainer, relatedNote: "Examples use the existing IconButton as the tooltip trigger; Tooltip only adds the text description and never owns the trigger action." }, uxms: { component: "tooltip" } },
  argTypes: { ...(schemaArgTypes("tooltip")) },
  args: { ...(({ ...schemaBooleanArgs("tooltip"), label: "Copy link" })) }
};
export default meta;
type Story = StoryObj<typeof meta>;

 const __studioPreset_Playground: Story = {
  render: (args) => (
    <Inline justify="center" style={{ padding: "4rem 2rem" }}>
      <Tooltip {...args}>
        <IconButton iconStart="object.link" label="Share" appearance="outline" />
      </Tooltip>
    </Inline>
  ),
};

 const __studioPreset_Toolbar: Story = {
  parameters: { controls: { include: ["placement", "tooltipDensity"] } },
  render: (args) => (
    <Specimen
      title="Toolbar with tooltips"
      note="Tooltips describe their button (aria-describedby) and show on hover after a short delay or immediately on keyboard focus. They stay open while the pointer is over them, close with Escape without moving focus, and never contain links or buttons."
    >
      <div style={{ paddingBlockStart: "2.5rem" }}>
        <Cluster as="div" role="group" aria-label="Text formatting" gap="spacing.xs">
          <Tooltip placement={args.placement} tooltipDensity={args.tooltipDensity} label="Undo (Ctrl+Z)" open>
            <IconButton iconStart="action.undo" label="Undo" appearance="ghost" />
          </Tooltip>
          <Tooltip placement={args.placement} tooltipDensity={args.tooltipDensity} label="Duplicate the selection (Ctrl+D)">
            <IconButton iconStart="action.copy" label="Duplicate" appearance="ghost" />
          </Tooltip>
          <Tooltip placement={args.placement} tooltipDensity={args.tooltipDensity} label="Download as PDF">
            <IconButton iconStart="action.download" label="Download" appearance="ghost" />
          </Tooltip>
          <Tooltip placement={args.placement} tooltipDensity={args.tooltipDensity} label="Document settings">
            <IconButton iconStart="action.settings" label="Settings" appearance="ghost" />
          </Tooltip>
          <Tooltip placement={args.placement} tooltipDensity={args.tooltipDensity} label="Moves the document to the bin for 30 days">
            <IconButton iconStart="action.delete" label="Delete" appearance="ghost" tone="tone.danger" />
          </Tooltip>
        </Cluster>
      </div>
    </Specimen>
  ),
};

const __studioPreset_Placements: Story = {
  parameters: { controls: { include: [] } },
  render: () => (
    <Specimen title="Placements" note="Start and end follow the reading direction. A tooltip that would leave the viewport flips to the opposite side, and long text wraps within 20rem (or the screen width).">
      <Row label="Top and bottom">
        <Cluster gap="spacing.2xl" style={{ paddingBlock: "2.5rem" }}>
          <Tooltip placement="top" label="Shown above" open>
            <IconButton iconStart="status.info" label="Top example" appearance="outline" />
          </Tooltip>
          <Tooltip placement="bottom" label="Shown below, with a longer description that wraps onto a second line" open>
            <IconButton iconStart="status.help" label="Bottom example" appearance="outline" />
          </Tooltip>
        </Cluster>
      </Row>
      <Row label="Start and end">
        <Stack gap="spacing.md" style={{ paddingBlock: "0.5rem" }}>
          <div style={{ paddingInlineStart: "8rem" }}>
            <Tooltip placement="start" label="Before" open>
              <IconButton iconStart="nav.chevron-back" label="Start example" appearance="outline" />
            </Tooltip>
          </div>
          <div>
            <Tooltip placement="end" label="After" open>
              <IconButton iconStart="nav.chevron-forward" label="End example" appearance="outline" />
            </Tooltip>
          </div>
        </Stack>
      </Row>
    </Specimen>
  ),
};



// Studio catalog: fixtures are selected through Playground Controls.
const __studioStoryPresets = {
  "Playground": __studioPreset_Playground,
  "Toolbar": __studioPreset_Toolbar,
  "Placements": __studioPreset_Placements,
};

export const Playground = presetPlayground<Parameters<NonNullable<Story["render"]>>[0]>(
  meta,
  __studioStoryPresets,
  "Playground",
);
