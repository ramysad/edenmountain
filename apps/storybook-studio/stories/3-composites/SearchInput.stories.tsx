import { presetPlayground } from "../preset-playground.js";
import { PrimitiveDocsPage } from "../primitive-docs.js";
import { StudioDocsContainer } from "../docs-preview.js";

import { useMemo, useState } from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { MultiSelect, SearchInput, SegmentedControl, Tag } from "@uxms/components-react";
import { Row, Specimen, primitiveArgTypes, hiddenArgTypes, schemaBooleanArgs } from "../support.js";

const meta: Meta<typeof SearchInput> = {
  tags: ["autodocs"],
  includeStories: ["Playground"],
  title: "Studio/3 Composites/Form controls/Search input",
  id: "studio-3-composites-search-input",
  component: SearchInput,
  parameters: { uxms: { component: "search-input" }, docs: { page: PrimitiveDocsPage, container: StudioDocsContainer, previewLayout: "rows" } },
  argTypes: { ...primitiveArgTypes("search-input"), ...hiddenArgTypes("onSearch") },
  args: { ...(({ ...schemaBooleanArgs("search-input"), label: "Search products", description: "", placeholder: "Name, SKU or brand" })) }
};
export default meta;
type Story = StoryObj<typeof meta>;

 const __studioPreset_Playground: Story = {
  render: (args) => (
    <div style={{ maxInlineSize: "32rem" }}>
      <SearchInput {...args} />
    </div>
  ),
};

/** Fake search that resolves after a short delay, so the busy state is visible. */
function LiveSearch() {
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState("");
  return (
    <div style={{ display: "grid", gap: "0.5rem" }}>
      <SearchInput
        label="Search the help centre"
        showSubmit
        loading={loading}
        placeholder="e.g. reset password"
        onSearch={(query) => {
          if (!query.trim()) return;
          setLoading(true);
          setResult("");
          setTimeout(() => {
            setLoading(false);
            setResult(`3 articles match “${query}”.`);
          }, 1200);
        }}
      />
      <p role="status" style={{ margin: 0 }}>
        {result}
      </p>
    </div>
  );
}

 const __studioPreset_States: Story = {
  parameters: { controls: { include: ["size", "shape"] } },
  render: (args) => (
    <Specimen
      title="States"
      note="The form is a search landmark named by the label. Clear search appears only when there is text and returns focus to the field; Escape clears as well. While loading, the form is aria-busy and “Searching” is announced politely."
    >
      <div className="specimen__grid specimen__grid--wide">
        <SearchInput {...args} label="Search orders" defaultValue="INV-2041" placeholder="Order number" />
        <LiveSearch />
        <SearchInput {...args} label="Search team members" labelHidden placeholder="Search team members" description="Search by name, role or email." />
        <SearchInput {...args} label="Search archived projects" loading defaultValue="onboarding" />
        <SearchInput {...args} label="Search invoices" disabled description="Available once billing is set up." />
      </div>
    </Specimen>
  ),
};

 const __studioPreset_Sizes: Story = {
  parameters: { controls: { include: ["shape", "showSubmit"] } },
  render: (args) => (
    <Specimen title="Sizes" note="Field height, type and the clear button follow the size; the clear button keeps a 24px minimum target.">
      {(["sm", "md", "lg"] as const).map((size) => (
        <Row key={size} label={size}>
          <div style={{ inlineSize: "min(100%, 26rem)" }}>
            <SearchInput {...args} size={size} label={`Search (${size})`} labelHidden defaultValue="Design tokens" />
          </div>
        </Row>
      ))}
    </Specimen>
  ),
};

const PROJECTS = [
  { name: "Clinic onboarding", team: "research", status: "open" },
  { name: "Design tokens v3", team: "design", status: "open" },
  { name: "Arabic typography", team: "design", status: "closed" },
  { name: "Checkout audit", team: "accessibility", status: "open" },
  { name: "Billing settings", team: "engineering", status: "closed" },
  { name: "Search relevance", team: "engineering", status: "open" },
];
const TEAMS = [
  { value: "research", label: "Research" },
  { value: "design", label: "Design" },
  { value: "accessibility", label: "Accessibility" },
  { value: "engineering", label: "Engineering" },
];

function FilterForm() {
  const [query, setQuery] = useState("");
  const [teams, setTeams] = useState<string[]>(["design", "engineering"]);
  const [status, setStatus] = useState("open");
  const results = useMemo(
    () =>
      PROJECTS.filter(
        (p) => p.name.toLowerCase().includes(query.trim().toLowerCase()) && (teams.length === 0 || teams.includes(p.team)) && (status === "all" || p.status === status),
      ),
    [query, teams, status],
  );
  return (
    <section aria-labelledby="filter-form-heading" style={{ display: "grid", gap: "1rem", maxInlineSize: "56rem" }}>
      <h2 id="filter-form-heading" style={{ margin: 0 }}>
        Projects
      </h2>
      <div style={{ display: "grid", gap: "1rem", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 15rem), 1fr))", alignItems: "start" }}>
        <SearchInput label="Search projects" placeholder="Project name" value={query} onValueChange={setQuery} />
        <MultiSelect label="Teams" options={TEAMS} value={teams} onValueChange={setTeams} showSelectAll placeholder="All teams" />
        <SegmentedControl
          label="Status"
          fullWidth
          value={status}
          onValueChange={setStatus}
          options={[
            { value: "open", label: "Open" },
            { value: "closed", label: "Closed" },
            { value: "all", label: "All" },
          ]}
        />
      </div>
      <p role="status" style={{ margin: 0 }}>
        {results.length === 1 ? "1 project" : `${results.length} projects`}
      </p>
      <ul style={{ display: "grid", gap: "0.5rem", margin: 0, padding: 0, listStyle: "none" }}>
        {results.map((p) => (
          <li key={p.name} style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem", alignItems: "center" }}>
            <span>{p.name}</span>
            <Tag size="sm" label={TEAMS.find((t) => t.value === p.team)?.label ?? p.team} />
          </li>
        ))}
      </ul>
    </section>
  );
}

 const __studioPreset_FilterFormSpecimen: Story = {
  name: "Filter form",
  parameters: { controls: { include: [] } },
  render: () => (
    <Specimen title="Filter form" note="Search, a multi-select with Select all and Clear, and a segmented status filter work together; the result count is a polite live region.">
      <FilterForm />
    </Specimen>
  ),
};



// Studio catalog: fixtures are selected through Playground Controls.
const __studioStoryPresets = {
  "Playground": __studioPreset_Playground,
  "States": __studioPreset_States,
  "Sizes": __studioPreset_Sizes,
  "Filter form": __studioPreset_FilterFormSpecimen,
};

export const Playground = presetPlayground<Parameters<NonNullable<Story["render"]>>[0]>(
  meta,
  __studioStoryPresets,
  "Playground",
);
