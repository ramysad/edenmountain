import { presetPlayground } from "../preset-playground.js";
import { PrimitiveDocsPage } from "../primitive-docs.js";
import { StudioDocsContainer } from "../docs-preview.js";

import type { Meta, StoryObj } from "@storybook/react";
import { DescriptionList, Disclosure } from "@uxms/components-react";
import { Specimen, primitiveArgTypes as schemaArgTypes, schemaBooleanArgs } from "../support.js";

const meta: Meta<typeof Disclosure> = {
  tags: ["autodocs"],
  includeStories: ["Playground"],
  title: "Studio/2 Primitives/Overlays and behaviour/Disclosure",
  // Pinned to the original id so links, bookmarks and tests survive the move.
  id: "studio-2-primitives-disclosure",
  component: Disclosure,
  parameters: { docs: { page: PrimitiveDocsPage, container: StudioDocsContainer, previewLayout: "rows", relatedNote: "The trigger stays a native text button with aria-expanded: it reads as inline text with a chevron, not as a Button action, and must keep the surrounding text style." }, uxms: { component: "disclosure" } },
  argTypes: { ...(schemaArgTypes("disclosure")) },
  args: { ...(({ ...schemaBooleanArgs("disclosure"), label: "Show order details" })) }
};
export default meta;
type Story = StoryObj<typeof meta>;

 const __studioPreset_Playground: Story = {};

 const __studioPreset_Examples: Story = {
  parameters: { controls: { include: ["tone", "shape"] } },
  render: (args) => (
    <Specimen
      title="Show and hide"
      note="A button with aria-expanded and aria-controls reveals one region. The chevron points toward the reading direction while closed and turns down when open; the turn is instant when reduced motion is preferred."
    >
      <div style={{ display: "grid", gap: "1.5rem", maxInlineSize: "36rem" }}>
        <Disclosure tone={args.tone} shape={args.shape} label="Order summary (3 items)" initiallyOpen>
          <DescriptionList
            items={[
              { term: "Subtotal", details: "$184.00" },
              { term: "Delivery", details: "Free" },
              { term: "VAT (5%)", details: "$9.20" },
            ]}
          />
        </Disclosure>
        <Disclosure tone={args.tone} shape={args.shape} label="Why do we ask for your phone number?">
          <p>The courier uses it only to arrange delivery. We never share it for marketing.</p>
        </Disclosure>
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
