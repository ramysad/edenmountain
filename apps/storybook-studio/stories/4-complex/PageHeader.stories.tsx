import { PrimitiveDocsPage } from "../primitive-docs.js";
import { StudioDocsContainer } from "../docs-preview.js";
import { presetPlayground } from "../preset-playground.js";
import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { PageHeader, Tabs } from "@uxms/components-react";
import { Specimen, schemaBooleanArgs, primitiveArgTypes, hiddenArgTypes } from "../support.js";

const meta = {
  tags: ["autodocs"],
  includeStories: ["Playground"],
  title: "Studio/4 Complex components/Lists and navigation/Page header",
  id: "studio-4-complex-components-page-header",
  component: PageHeader,
  parameters: { uxms: { component: "page-header" }, docs: { page: PrimitiveDocsPage, container: StudioDocsContainer, previewLayout: "rows" } },
  argTypes: { ...primitiveArgTypes("page-header") },
  args: {
    ...schemaBooleanArgs("page-header"),
    title: "Website redesign",
    statusLabel: "In progress",
    description: "Rebuild the marketing site on the new design system before the spring launch.",
  },
} satisfies Meta<typeof PageHeader>;
export default meta;
type Story = StoryObj<typeof meta>;

 const __studioPreset_Playground: Story = {
  render: (args) => (
    <div style={{ padding: "1.5rem" }}>
      <PageHeader
        {...args}
        breadcrumb={[{ label: "Home", href: "#home" }, { label: "Projects", href: "#projects" }, { label: args.title ?? "Project" }]}
        primaryAction={{ id: "new-task", label: "New task", icon: "action.add" }}
        secondaryActions={[{ id: "share", label: "Share", icon: "object.link" }]}
      />
    </div>
  ),
};

const PANEL = (text: string) => <p style={{ margin: 0 }}>{text}</p>;

function ProjectDemo() {
  const [last, setLast] = useState("");
  return (
    <div style={{ display: "grid", gap: "1rem" }}>
      <PageHeader
        breadcrumb={[
          { label: "Home", href: "#home" },
          { label: "Projects", href: "#projects" },
          { label: "Website redesign" },
        ]}
        title="Website redesign"
        statusLabel="At risk"
        tone="tone.warning"
        description="Rebuild the marketing site on the new design system before the spring launch."
        meta={[
          { label: "Owner", value: "Dana Kim" },
          { label: "Due", value: "12 Dec 2026" },
          { label: "Budget", value: "$48,000" },
          { label: "Team", value: "6 people" },
        ]}
        primaryAction={{ id: "new-task", label: "New task", icon: "action.add" }}
        secondaryActions={[{ id: "share", label: "Share", icon: "object.link" }]}
        moreActions={[
          { id: "duplicate", label: "Duplicate project", icon: "action.copy" },
          { id: "export", label: "Export as CSV", icon: "action.download" },
          { type: "separator" },
          { id: "delete", label: "Delete project", icon: "action.delete", danger: true },
        ]}
        onAction={setLast}
        tabs={
          <Tabs
            label="Project sections"
            items={[
              { id: "overview", label: "Overview", content: PANEL("Milestones, owners and the latest decisions.") },
              { id: "tasks", label: "Tasks", content: PANEL("38 open tasks across 4 workstreams.") },
              { id: "files", label: "Files", content: PANEL("Design files, briefs and research notes.") },
              { id: "activity", label: "Activity", content: PANEL("Comments and changes from the last 30 days.") },
            ]}
          />
        }
      />
      <p role="status" style={{ margin: 0 }}>
        {last ? `Action: ${last}` : ""}
      </p>
    </div>
  );
}

 const __studioPreset_ProjectHeader: Story = {
  name: "Project header",
  parameters: { controls: { include: [] } },
  render: () => (
    <Specimen
      title="Project page"
      note='Breadcrumb, an h1 with a status badge, a meta description list, then actions: secondary, primary and the "More actions" menu button. Tabs sit under the header. At 375px the actions wrap below the title.'
    >
      <ProjectDemo />
    </Specimen>
  ),
};


// Studio catalog: fixtures are selected through Playground Controls.
const __studioStoryPresets = {
  "Playground": __studioPreset_Playground,
  "Project header": __studioPreset_ProjectHeader,
};

export const Playground = presetPlayground<Parameters<NonNullable<Story["render"]>>[0]>(
  meta,
  __studioStoryPresets,
  "Playground",
);
