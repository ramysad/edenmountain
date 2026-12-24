import { presetPlayground } from "../preset-playground.js";
import { PrimitiveDocsPage } from "../primitive-docs.js";
import { StudioDocsContainer } from "../docs-preview.js";

import type { Meta, StoryObj } from "@storybook/react";
import { Avatar, Badge, List, ListItem } from "@uxms/components-react";
import { Specimen, primitiveArgTypes as schemaArgTypes, schemaBooleanArgs } from "../support.js";

const meta: Meta<typeof ListItem> = {
  tags: ["autodocs"],
  includeStories: ["Playground"],
  title: "Studio/Archive/Lists and navigation/List item",
  // Pinned to the original id so links, bookmarks and tests survive the move.
  id: "studio-2-primitives-listitem",
  component: ListItem,
  parameters: { docs: { page: PrimitiveDocsPage, container: StudioDocsContainer }, uxms: { component: "list-item" } },
  argTypes: { ...(schemaArgTypes("list-item")) },
  args: { ...(({ ...schemaBooleanArgs("list-item"), label: "Quarterly accessibility report", description: "Updated 2 hours ago", iconStart: "object.file" })) }
};
export default meta;
type Story = StoryObj<typeof meta>;

 const __studioPreset_Playground: Story = {
  render: (args) => (
    <List aria-label="Documents" style={{ maxInlineSize: 480 }}>
      <ListItem {...args} meta="PDF · 2 MB" href="#report" />
    </List>
  ),
};

 const __studioPreset_States: Story = {
  parameters: { controls: { include: [] } },
  render: () => (
    <Specimen title="List items" note="With href the label is the only link and its hit area covers the row; the focus ring wraps the row. Selected rows add an inline-start indicator plus aria-current (links) or hidden “selected” text. Long text wraps instead of truncating.">
      <div className="specimen__grid specimen__grid--wide">
        <nav aria-label="Workspace">
          <List divided>
            <ListItem href="#inbox" iconStart="object.inbox" label="Inbox" meta={<Badge count={12} label="unread" size="sm" badgeVariant="solid" />} selected />
            <ListItem href="#projects" iconStart="object.folder" label="Projects" description="8 active" />
            <ListItem href="#calendar" iconStart="object.calendar" label="Calendar" description="Next: design review at 14:00" />
            <ListItem href="#archive" iconStart="object.file" label="Archive" description="Read-only on the free plan" disabled />
          </List>
        </nav>
        <List divided aria-label="Notifications">
          <ListItem leading={<Avatar label="Karim Aoun" size="sm" />} label="Karim Aoun commented on “Token naming”" description="“Can we align the spacing names with the density layer before the release?”" meta="5 min" />
          <ListItem iconStart="status.warning" label="Build 1,284 has 2 accessibility warnings" description="Colour contrast on the pricing card in dark mode" meta="1 h" />
          <ListItem iconStart="status.success" label="Release 4.2 published" meta="Yesterday" selected />
        </List>
      </div>
    </Specimen>
  ),
};



// Studio catalog: fixtures are selected through Playground Controls.
const __studioStoryPresets = {
  "Playground": __studioPreset_Playground,
  "States": __studioPreset_States,
};

export const Playground = presetPlayground<Parameters<NonNullable<Story["render"]>>[0]>(
  meta,
  __studioStoryPresets,
  "Playground",
);
