import { PrimitiveDocsPage } from "../primitive-docs.js";
import { StudioDocsContainer } from "../docs-preview.js";
import { presetPlayground } from "../preset-playground.js";
import { useMemo, useState } from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { FilterBar, SAMPLE_PROJECT_COLUMNS, SAMPLE_PROJECT_FILTERS, SAMPLE_PROJECTS, filterTableRows, type FilterBarValue } from "@uxms/components-react";
import { Specimen, schemaBooleanArgs, primitiveArgTypes, hiddenArgTypes } from "../support.js";

const meta = {
  tags: ["autodocs"],
  includeStories: ["Playground"],
  title: "Studio/4 Complex components/Data and content/Filter bar",
  id: "studio-4-complex-components-filter-bar",
  component: FilterBar,
  parameters: { uxms: { component: "filter-bar" }, docs: { page: PrimitiveDocsPage, container: StudioDocsContainer, previewLayout: "rows" } },
  argTypes: { ...primitiveArgTypes("filter-bar"), ...hiddenArgTypes("resultCount", "defaultValue") },
  args: { ...schemaBooleanArgs("filter-bar"), label: "Filter projects", resultCount: 14 },
} satisfies Meta<typeof FilterBar>;
export default meta;
type Story = StoryObj<typeof meta>;

 const __studioPreset_Playground: Story = {
  render: (args) => (
    <div style={{ minBlockSize: "24rem" }}>
      <FilterBar {...args} />
    </div>
  ),
};

function ProjectFilters({ narrow }: { narrow?: boolean }) {
  const [value, setValue] = useState<FilterBarValue>({ query: "", filters: { status: "active", tags: ["design"] } });
  const matches = useMemo(() => filterTableRows(SAMPLE_PROJECTS, { columns: SAMPLE_PROJECT_COLUMNS, filters: SAMPLE_PROJECT_FILTERS, value }), [value]);
  return (
    <div style={{ display: "grid", gap: "1rem", maxInlineSize: narrow ? "22rem" : "60rem", minBlockSize: "26rem", alignContent: "start" }}>
      <FilterBar
        label={narrow ? "Filter projects (narrow)" : "Filter projects"}
        labels={{ search: narrow ? "Search projects (narrow)" : "Search projects" }}
        value={value}
        onValueChange={setValue}
        resultCount={matches.length}
      />
      <ul aria-label="Matching projects" style={{ margin: 0, paddingInlineStart: "1.25rem" }}>
        {matches.map((project) => (
          <li key={project.id}>{project.name}</li>
        ))}
      </ul>
    </div>
  );
}

 const __studioPreset_ConnectedResults: Story = {
  name: "Filtering a list",
  parameters: { controls: { include: [] } },
  render: () => (
    <Specimen
      title="Filtering a list"
      note="Typing searches every column (ignoring case and accents); Status and Owner keep rows that equal the choice, Tags keeps rows that include any chosen tag. Each active filter is a tag whose remove button is named “Remove filter Status: Active”; removing one moves focus to the next. The result count is announced politely."
    >
      <ProjectFilters />
    </Specimen>
  ),
};

 const __studioPreset_NarrowWidth: Story = {
  name: "Narrow width",
  parameters: { controls: { include: [] } },
  render: () => (
    <Specimen
      title="Filter bar at narrow width"
      note="Below 40rem of available width (measured with a ResizeObserver) the controls move behind a “Filters (N)” button with aria-expanded and aria-controls; the active filter tags and the result count stay visible."
    >
      <ProjectFilters narrow />
    </Specimen>
  ),
};


// Studio catalog: fixtures are selected through Playground Controls.
const __studioStoryPresets = {
  "Playground": __studioPreset_Playground,
  "Filtering a list": __studioPreset_ConnectedResults,
  "Narrow width": __studioPreset_NarrowWidth,
};

export const Playground = presetPlayground<Parameters<NonNullable<Story["render"]>>[0]>(
  meta,
  __studioStoryPresets,
  "Playground",
);
