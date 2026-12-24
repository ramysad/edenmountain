import { PrimitiveDocsPage } from "../primitive-docs.js";
import { StudioDocsContainer } from "../docs-preview.js";
import { presetPlayground } from "../preset-playground.js";
import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { TableWithFilters, sampleProjectRowActions, type BulkAction, type TableWithFiltersProps } from "@uxms/components-react";
import { Specimen, schemaBooleanArgs, primitiveArgTypes, hiddenArgTypes } from "../support.js";

const meta = {
  tags: ["autodocs"],
  includeStories: ["Playground"],
  title: "Studio/4 Complex components/Data and content/Table with filters",
  id: "studio-4-complex-components-table-with-filters",
  component: TableWithFilters,
  parameters: { uxms: { component: "table-with-filters" }, docs: { page: PrimitiveDocsPage, container: StudioDocsContainer, previewLayout: "rows" } },
  argTypes: { ...primitiveArgTypes("table-with-filters"), ...hiddenArgTypes("columns", "rows", "defaultSort", "defaultValue", "locale") },
  args: { ...schemaBooleanArgs("table-with-filters"), label: "Projects", pageSize: 5 },
} satisfies Meta<typeof TableWithFilters>;
export default meta;
type Story = StoryObj<typeof meta>;

 const __studioPreset_Playground: Story = {
  render: (args) => (
    <div style={{ minBlockSize: "36rem" }}>
      <TableWithFilters {...args} />
    </div>
  ),
};

const BULK: BulkAction[] = [
  { id: "assign", label: "Assign owner", icon: "object.user" },
  { id: "export", label: "Export CSV", icon: "action.download" },
  { id: "archive", label: "Archive", icon: "object.folder" },
  { id: "delete", label: "Delete", icon: "action.delete", tone: "tone.danger" },
];

function ProjectsWorkspace(props: Pick<TableWithFiltersProps, "pageSize" | "tableDensity" | "selectable" | "showSavedViews">) {
  const [log, setLog] = useState("");
  return (
    <div style={{ display: "grid", gap: "0.75rem", minInlineSize: 0, minBlockSize: "38rem", alignContent: "start" }}>
      <TableWithFilters
        {...props}
        label="Projects"
        bulkActions={BULK}
        onBulkAction={(id, keys) => setLog(`${id}: ${keys.join(", ")}`)}
        rowActions={sampleProjectRowActions}
        onRowAction={(id, row) => setLog(`${id}: ${String(row["name"])}`)}
        onViewChange={(_, view) => setLog(`View: ${view.label}`)}
        defaultSort={{ key: "due", direction: "ascending" }}
        defaultSelectedKeys={["PRJ-103"]}
      />
      <p role="status" style={{ margin: 0 }}>
        {log}
      </p>
    </div>
  );
}

 const __studioPreset_ProjectsWithViews: Story = {
  name: "Projects with saved views and bulk actions",
  parameters: { controls: { include: ["pageSize", "tableDensity", "selectable", "showSavedViews"] } },
  render: (args) => (
    <Specimen
      title="Projects: views, filters, selection and bulk actions"
      note="Saved views apply preset filters. Filtering returns to page 1 and drops hidden rows from the selection, so the bulk action bar only acts on visible rows; it appears while rows are selected and “Clear selection” returns focus to “Select all”. When the filters exclude everything, “Clear filters” restores the rows and focuses the search field."
    >
      <ProjectsWorkspace pageSize={args.pageSize} tableDensity={args.tableDensity} selectable={args.selectable} showSavedViews={args.showSavedViews} />
    </Specimen>
  ),
};

 const __studioPreset_NoResults: Story = {
  name: "No results",
  parameters: { controls: { include: [] } },
  render: () => (
    <Specimen title="Filters that exclude every row" note="The table keeps its headers and shows a “No results match your filters” state with a “Clear filters” button in a full-width cell; the filter bar announces “0 results”.">
      <TableWithFilters label="Projects" showSavedViews={false} defaultValue={{ query: "zebra", filters: { status: "paused" } }} />
    </Specimen>
  ),
};


// Studio catalog: fixtures are selected through Playground Controls.
const __studioStoryPresets = {
  "Playground": __studioPreset_Playground,
  "Projects with saved views and bulk actions": __studioPreset_ProjectsWithViews,
  "No results": __studioPreset_NoResults,
};

export const Playground = presetPlayground<Parameters<NonNullable<Story["render"]>>[0]>(
  meta,
  __studioStoryPresets,
  "Playground",
);
