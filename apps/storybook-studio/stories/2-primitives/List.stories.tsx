import { presetPlayground } from "../preset-playground.js";
import { PrimitiveDocsPage } from "../primitive-docs.js";
import { StudioDocsContainer } from "../docs-preview.js";

import type { Meta, StoryObj } from "@storybook/react";
import { Avatar, Badge, List, ListItem } from "@uxms/components-react";
import { Specimen, primitiveArgTypes as schemaArgTypes, schemaBooleanArgs } from "../support.js";

const meta: Meta<typeof List> = {
  tags: ["autodocs"],
  includeStories: ["Playground"],
  title: "Studio/2 Primitives/Lists and navigation/List",
  // Pinned to the original id so links, bookmarks and tests survive the move.
  id: "studio-2-primitives-list",
  component: List,
  parameters: { docs: { page: PrimitiveDocsPage, container: StudioDocsContainer, previewLayout: "rows" }, uxms: { component: "list" } },
  argTypes: { ...(schemaArgTypes("list")) },
  args: { ...(({ ...schemaBooleanArgs("list") })) }
};
export default meta;
type Story = StoryObj<typeof meta>;

 const __studioPreset_Playground: Story = {
  render: (args) => (
    <div style={{ maxInlineSize: 480 }}>
      <List {...args} aria-label="Recent files">
        <ListItem iconStart="object.file" label="Quarterly report.pdf" description="Edited by Layla Haddad" meta="2 MB" />
        <ListItem iconStart="object.image" label="Brand photography.zip" description="Uploaded yesterday" meta="148 MB" />
        <ListItem iconStart="object.chart" label="Usage dashboard" description="Shared with the product team" meta="Live" />
      </List>
    </div>
  ),
};

 const __studioPreset_Examples: Story = {
  parameters: { controls: { include: ["divided", "gap"] } },
  render: (args) => (
    <Specimen title="Lists" note='Native ul/ol with role="list" so list semantics survive the reset bullets. Ordered lists keep their numbers. Linked rows are a single link with one name; nothing else in the row is interactive.'>
      <div className="specimen__grid specimen__grid--wide">
        <section aria-labelledby="list-people-title">
          <h2 id="list-people-title" style={{ marginBlock: "0 8px", fontSize: "var(--uxms-semantic-font-size-lg)" }}>Reviewers</h2>
          <List {...args} divided>
            <ListItem leading={<Avatar label="Layla Haddad" size="sm" presence="online" />} label="Layla Haddad" description="Accessibility lead" meta={<Badge label="Approved" tone="tone.success" size="sm" />} />
            <ListItem leading={<Avatar label="Omar Khalil" size="sm" presence="away" />} label="Omar Khalil" description="Design systems" meta={<Badge label="Pending" tone="tone.warning" size="sm" />} />
            <ListItem leading={<Avatar label="Maya Saab" size="sm" />} label="Maya Saab" description="Engineering" meta={<Badge label="Changes requested" tone="tone.danger" size="sm" />} />
          </List>
        </section>
        <section aria-labelledby="list-steps-title">
          <h2 id="list-steps-title" style={{ marginBlock: "0 8px", fontSize: "var(--uxms-semantic-font-size-lg)" }}>Publish checklist</h2>
          <List {...args} ordered>
            <ListItem label="Run the contrast audit" description="All text meets 4.5:1" selected />
            <ListItem label="Review RTL screenshots" />
            <ListItem label="Write release notes" description="Blocked until the audit is signed off" disabled />
          </List>
        </section>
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
