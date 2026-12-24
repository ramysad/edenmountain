import { presetPlayground } from "../preset-playground.js";
import { PrimitiveDocsPage } from "../primitive-docs.js";
import { StudioDocsContainer } from "../docs-preview.js";

import type { Meta, StoryObj } from "@storybook/react";
import { Badge, Table, type SimpleTableColumn, type SimpleTableRow } from "@uxms/components-react";
import { Specimen, primitiveArgTypes as schemaArgTypes, schemaBooleanArgs } from "../support.js";

const COLUMNS: SimpleTableColumn[] = [
  { key: "release", label: "Release", rowHeader: true },
  { key: "date", label: "Date" },
  { key: "status", label: "Status" },
  { key: "components", label: "Components", align: "end" },
  { key: "issues", label: "Open issues", align: "end" },
];

const ROWS: SimpleTableRow[] = [
  { release: "4.0", date: "12 Jan 2026", status: <Badge label="Shipped" tone="tone.success" size="sm" />, components: 38, issues: 0 },
  { release: "4.1", date: "9 Apr 2026", status: <Badge label="Shipped" tone="tone.success" size="sm" />, components: 52, issues: 3 },
  { release: "4.2", date: "2 Jul 2026", status: <Badge label="In QA" tone="tone.warning" size="sm" />, components: 71, issues: 11 },
  { release: "5.0", date: "1 Oct 2026", status: <Badge label="Planned" tone="tone.neutral" size="sm" />, components: 96, issues: 27 },
];

const meta: Meta<typeof Table> = {
  tags: ["autodocs"],
  includeStories: ["Playground"],
  title: "Studio/4 Complex components/Data and content/Table",
  // Pinned to the original id so links, bookmarks and tests survive the move.
  id: "studio-2-primitives-table",
  component: Table,
  parameters: { docs: { page: PrimitiveDocsPage, container: StudioDocsContainer }, uxms: { component: "simple-table" } },
  argTypes: { ...(schemaArgTypes("simple-table")) },
  args: { ...(({ ...schemaBooleanArgs("simple-table"), label: "Release schedule", columns: COLUMNS, rows: ROWS })) }
};
export default meta;
type Story = StoryObj<typeof meta>;

 const __studioPreset_Playground: Story = {};

 const __studioPreset_Variants: Story = {
  parameters: { controls: { include: ["shape"] } },
  render: (args) => (
    <Specimen title="Static tables" note="A semantic table with a caption that also names its focusable scroll region, so keyboard users can scroll wide tables at 375px. Numbers align to the end. Use the complex DataTable for sorting.">
      <Table {...args} caption="Release schedule (striped)" striped />
      <Table {...args} caption="Release schedule (dense, sticky header)" dense stickyHeader />
      <div>
        <h2 style={{ marginBlock: "0 8px", fontSize: "var(--uxms-semantic-font-size-lg)" }}>Upcoming releases</h2>
        <Table {...args} caption="Upcoming releases" captionHidden rows={ROWS.slice(2)} />
      </div>
    </Specimen>
  ),
};



// Studio catalog: fixtures are selected through Playground Controls.
const __studioStoryPresets = {
  "Playground": __studioPreset_Playground,
  "Variants": __studioPreset_Variants,
};

export const Playground = presetPlayground<Parameters<NonNullable<Story["render"]>>[0]>(
  meta,
  __studioStoryPresets,
  "Playground",
);
