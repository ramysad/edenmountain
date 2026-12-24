import { presetPlayground } from "../preset-playground.js";
import { PrimitiveDocsPage } from "../primitive-docs.js";
import { StudioDocsContainer } from "../docs-preview.js";

import type { Meta, StoryObj } from "@storybook/react";
import { Button, Checkbox, Link, Popover } from "@uxms/components-react";
import { Specimen, primitiveArgTypes as schemaArgTypes, schemaBooleanArgs } from "../support.js";

const meta: Meta<typeof Popover> = {
  tags: ["autodocs"],
  includeStories: ["Playground"],
  title: "Studio/2 Primitives/Overlays and behaviour/Popover",
  // Pinned to the original id so links, bookmarks and tests survive the move.
  id: "studio-2-primitives-popover",
  component: Popover,
  parameters: { docs: { page: PrimitiveDocsPage, container: StudioDocsContainer }, uxms: { component: "popover" } },
  argTypes: { ...(schemaArgTypes("popover")) },
  args: { ...(({ ...schemaBooleanArgs("popover"), label: "Delivery details", title: "Estimated delivery" })) }
};
export default meta;
type Story = StoryObj<typeof meta>;

 const __studioPreset_Playground: Story = {
  render: (args) => (
    <div style={{ minBlockSize: "16rem", padding: "1rem" }}>
      <Popover {...args} />
    </div>
  ),
};

 const __studioPreset_Open: Story = {
  parameters: { controls: { include: ["appearance", "size", "shape", "elevation", "placement"] } },
  render: (args) => (
    <Specimen
      title="Non-modal popovers"
      note="The button exposes aria-expanded and controls a dialog named by its title. Opening moves focus into the panel; Escape or the close button return focus to the button, and a press outside closes it. The rest of the page stays usable."
    >
      <div style={{ display: "flex", flexWrap: "wrap", gap: "1.5rem", alignItems: "flex-start", minBlockSize: "18rem" }}>
        <Popover appearance={args.appearance} size={args.size} shape={args.shape} elevation={args.elevation} placement={args.placement} label="Delivery details" title="Estimated delivery" defaultOpen>
          <p>Arrives Thursday 14 November. Orders placed before 2 pm ship the same day from our Dubai warehouse.</p>
          <p>
            <Link href="#delivery-policy" label="Read the delivery policy" />
          </p>
        </Popover>
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: "1.5rem", alignItems: "flex-start", minBlockSize: "18rem" }}>
        <Popover appearance="ghost" size={args.size} shape={args.shape} elevation={args.elevation} placement={args.placement} label="Filters" title="Filter projects" iconStart="action.filter">
          <div style={{ display: "grid", gap: "0.5rem" }}>
            <Checkbox label="Active" defaultChecked />
            <Checkbox label="Archived" />
            <Checkbox label="Shared with me" />
            <div style={{ display: "flex", justifyContent: "flex-end" }}>
              <Button label="Apply filters" size="sm" />
            </div>
          </div>
        </Popover>
      </div>
    </Specimen>
  ),
};



// Studio catalog: fixtures are selected through Playground Controls.
const __studioStoryPresets = {
  "Playground": __studioPreset_Playground,
  "Open": __studioPreset_Open,
};

export const Playground = presetPlayground<Parameters<NonNullable<Story["render"]>>[0]>(
  meta,
  __studioStoryPresets,
  "Playground",
);
