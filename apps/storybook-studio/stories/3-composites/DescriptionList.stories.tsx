import { presetPlayground } from "../preset-playground.js";
import { PrimitiveDocsPage } from "../primitive-docs.js";
import { StudioDocsContainer } from "../docs-preview.js";

import type { Meta, StoryObj } from "@storybook/react";
import { Badge, DescriptionList, Link } from "@uxms/components-react";
import { Specimen, primitiveArgTypes as schemaArgTypes, schemaBooleanArgs } from "../support.js";

const ACCOUNT = [
  { term: "Plan", details: "Team (12 seats)" },
  { term: "Status", details: <Badge label="Active" tone="tone.success" size="sm" /> },
  { term: "Renews", details: "1 March 2027" },
  { term: "Billing contact", details: <Link href="#billing" label="finance@example.com" /> },
];

const SPECS = [
  { term: "Dimensions", details: "32 × 21 × 1.4 cm" },
  { term: "Weight", details: "1.2 kg" },
  { term: "Battery", details: ["Up to 18 hours video", "Fast charge to 50% in 30 min"] },
  { term: "Display", details: "14-inch, 3024 × 1964" },
  { term: "Ports", details: "2 × USB-C, HDMI, headphone jack" },
  { term: "Warranty", details: "2 years, parts and labour" },
];

const meta: Meta<typeof DescriptionList> = {
  tags: ["autodocs"],
  includeStories: ["Playground"],
  title: "Studio/3 Composites/Display/Description list",
  // Pinned to the original id so links, bookmarks and tests survive the move.
  id: "studio-2-primitives-descriptionlist",
  component: DescriptionList,
  parameters: { docs: { page: PrimitiveDocsPage, container: StudioDocsContainer, previewLayout: "rows" }, uxms: { component: "description-list" } },
  // Items are fixture data (they include components); choose them with Example rather than a JSON editor.
  argTypes: { ...schemaArgTypes("description-list"), items: { table: { disable: true }, control: false } },
  args: { ...(({ ...schemaBooleanArgs("description-list"), items: ACCOUNT })) }
};
export default meta;
type Story = StoryObj<typeof meta>;

 const __studioPreset_Playground: Story = {};

 const __studioPreset_Layouts: Story = {
  parameters: { controls: { include: [] } },
  render: () => (
    <Specimen title="Description lists" note="A native <dl> with div-wrapped groups. Columns are a maximum: groups never get narrower than 14rem, so three columns become two or one on smaller screens. A term may have several details. With no items nothing is rendered.">
      <section aria-labelledby="dl-account-title">
        <h2 id="dl-account-title" style={{ marginBlock: "0 8px", fontSize: "var(--uxms-semantic-font-size-lg)" }}>Subscription</h2>
        <DescriptionList items={ACCOUNT} kvLayout="inline" dlColumns={1} style={{ maxInlineSize: 560 }} />
      </section>
      <section aria-labelledby="dl-specs-title">
        <h2 id="dl-specs-title" style={{ marginBlock: "0 8px", fontSize: "var(--uxms-semantic-font-size-lg)" }}>Technical specifications</h2>
        <DescriptionList items={SPECS} kvLayout="stacked" dlColumns={3} />
      </section>
    </Specimen>
  ),
};



// Studio catalog: fixtures are selected through Playground Controls.
const __studioStoryPresets = {
  "Playground": __studioPreset_Playground,
  "Layouts": __studioPreset_Layouts,
};

export const Playground = presetPlayground<Parameters<NonNullable<Story["render"]>>[0]>(
  meta,
  __studioStoryPresets,
  "Playground",
);
