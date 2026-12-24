import { presetPlayground } from "../preset-playground.js";
import { PrimitiveDocsPage } from "../primitive-docs.js";
import { StudioDocsContainer } from "../docs-preview.js";

import type { Meta, StoryObj } from "@storybook/react";
import { ProgressBar, Stack } from "@uxms/components-react";
import { Specimen, primitiveArgTypes as schemaArgTypes, schemaBooleanArgs } from "../support.js";

const meta: Meta<typeof ProgressBar> = {
  tags: ["autodocs"],
  includeStories: ["Playground"],
  title: "Studio/2 Primitives/Feedback/ProgressBar",
  // Pinned to the original id so links, bookmarks and tests survive the move.
  id: "studio-2-primitives-progressbar",
  component: ProgressBar,
  parameters: { docs: { page: PrimitiveDocsPage, container: StudioDocsContainer, previewLayout: "rows" }, uxms: { component: "progress-bar" } },
  argTypes: { ...(schemaArgTypes("progress-bar")) },
  args: { ...(({ ...schemaBooleanArgs("progress-bar"), label: "Uploading files", value: 40, showValue: true })) }
};
export default meta;
type Story = StoryObj<typeof meta>;

 const __studioPreset_Playground: Story = {
  render: (args) => (
    <div style={{ maxInlineSize: 420 }}>
      <ProgressBar {...args} />
    </div>
  ),
};

 const __studioPreset_States: Story = {
  parameters: { controls: { include: ["size", "tone"] } },
  render: (args) => (
    <Specimen title="Progress bars" note="role=progressbar named by the visible label, with aria-valuenow/min/max (omitted while indeterminate). Status adds an icon and announced text, so it is not conveyed by colour alone. The indeterminate bar follows the reading direction and stops under reduced motion.">
      <div className="specimen__grid specimen__grid--wide">
        <Stack gap="spacing.md">
          <ProgressBar {...args} label="profile-photo.png" value={100} status="success" />
          <ProgressBar {...args} label="quarterly-report.pdf" value={64} />
          <ProgressBar {...args} label="product-tour.mp4" value={12} status="error" formatValue={(value) => `Stopped at ${value}%`} />
          <ProgressBar {...args} label="archive.zip" value={88} status="warning" />
        </Stack>
        <Stack gap="spacing.md">
          <ProgressBar {...args} label="Preparing export" indeterminate showValue={false} />
          <ProgressBar {...args} label="Storage used: 7.2 of 10 GB" value={72} size="sm" />
          <ProgressBar {...args} label="Onboarding checklist" value={3 * 20} size="lg" formatValue={(value) => `${value / 20} of 5 steps`} />
        </Stack>
      </div>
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
