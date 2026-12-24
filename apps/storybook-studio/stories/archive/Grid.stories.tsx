import { presetPlayground } from "../preset-playground.js";
import { PrimitiveDocsPage } from "../primitive-docs.js";
import { StudioDocsContainer } from "../docs-preview.js";

import type { Meta, StoryObj } from "@storybook/react";
import { Badge, Card, Grid } from "@uxms/components-react";
import { Specimen, primitiveArgTypes as schemaArgTypes, schemaBooleanArgs } from "../support.js";

const TILES = [
  { title: "Revenue", value: "$48,210", note: "Up 12% on last month", tone: "tone.success", status: "On track" },
  { title: "Active users", value: "3,904", note: "Daily average", tone: "tone.accent", status: "Live" },
  { title: "Support tickets", value: "126", note: "18 waiting over 24h", tone: "tone.warning", status: "Attention" },
  { title: "Churn", value: "2.1%", note: "Within target", tone: "tone.success", status: "On track" },
  { title: "Failed payments", value: "14", note: "Retry scheduled", tone: "tone.danger", status: "Action" },
  { title: "NPS", value: "+47", note: "From 612 responses", tone: "tone.neutral", status: "Survey" },
];

const meta: Meta<typeof Grid> = {
  tags: ["autodocs"],
  includeStories: ["Playground"],
  title: "Studio/Archive/Layout/Grid",
  // Pinned to the original id so links, bookmarks and tests survive the move.
  id: "studio-2-primitives-grid",
  component: Grid,
  parameters: { docs: { page: PrimitiveDocsPage, container: StudioDocsContainer, previewLayout: "rows" }, uxms: { component: "grid" } },
  argTypes: { ...(schemaArgTypes("grid")) },
  args: { ...(({ ...schemaBooleanArgs("grid") })) }
};
export default meta;
type Story = StoryObj<typeof meta>;

function Tiles({ level = "h2" as "h2" | "h3" }) {
  return (
    <>
      {TILES.map((tile) => (
        <Card key={tile.title} media={false} padding="spacing.sm" titleLevel={level} title={tile.title}>
          <p style={{ margin: 0, fontSize: "var(--uxms-semantic-font-size-2xl)", fontWeight: 700 }}>{tile.value}</p>
          <p style={{ margin: "0.25rem 0 0" }}>{tile.note}</p>
          <p style={{ margin: "0.5rem 0 0" }}><Badge label={tile.status} tone={tile.tone} size="sm" /></p>
        </Card>
      ))}
    </>
  );
}

 const __studioPreset_Playground: Story = {
  render: (args) => (
    <Grid {...args}>
      <Tiles />
    </Grid>
  ),
};

 const __studioPreset_ResponsiveTiles: Story = {
  name: "Responsive tiles",
  parameters: { controls: { include: ["minItemWidth", "columns", "gap"] } },
  render: (args) => (
    <Specimen title="Responsive grid" note="Auto-fit columns never get narrower than the minimum item width and collapse to one column on phones. A fixed column count applies from the md breakpoint (768px) up; below it the grid stays fluid.">
      <section aria-labelledby="grid-auto-title">
        <h2 id="grid-auto-title" style={{ marginBlock: "0 0.75rem", fontSize: "var(--uxms-semantic-font-size-lg)" }}>Auto-fit (columns = 0)</h2>
        <Grid {...args} columns={0}>
          <Tiles level="h3" />
        </Grid>
      </section>
      <section aria-labelledby="grid-fixed-title">
        <h2 id="grid-fixed-title" style={{ marginBlock: "0 0.75rem", fontSize: "var(--uxms-semantic-font-size-lg)" }}>Three columns from md up</h2>
        <Grid {...args} columns={3} minItemWidth="sm">
          <Tiles level="h3" />
        </Grid>
      </section>
    </Specimen>
  ),
};



// Studio catalog: fixtures are selected through Playground Controls.
const __studioStoryPresets = {
  "Playground": __studioPreset_Playground,
  "Responsive tiles": __studioPreset_ResponsiveTiles,
};

export const Playground = presetPlayground<Parameters<NonNullable<Story["render"]>>[0]>(
  meta,
  __studioStoryPresets,
  "Playground",
);
