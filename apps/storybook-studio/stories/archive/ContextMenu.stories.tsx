import { presetPlayground } from "../preset-playground.js";
import { PrimitiveDocsPage } from "../primitive-docs.js";
import { StudioDocsContainer } from "../docs-preview.js";

import type { Meta, StoryObj } from "@storybook/react";
import { useState } from "react";
import { ContextMenu, List, ListItem } from "@uxms/components-react";
import { Specimen, densityArgTypes, primitiveArgTypes as schemaArgTypes, schemaBooleanArgs } from "../support.js";

const meta: Meta<typeof ContextMenu> = {
  tags: ["autodocs"],
  includeStories: ["Playground"],
  title: "Studio/Archive/Overlays and behaviour/Context menu",
  // Pinned to the original id so links, bookmarks and tests survive the move.
  id: "studio-2-primitives-context-menu",
  component: ContextMenu,
  parameters: { docs: { page: PrimitiveDocsPage, container: StudioDocsContainer, previewLayout: "rows" }, uxms: { component: "context-menu" } },
  argTypes: { ...schemaArgTypes("context-menu"), ...densityArgTypes() },
  args: { ...(({ ...schemaBooleanArgs("context-menu"), label: "Project files" })) }
};
export default meta;
type Story = StoryObj<typeof meta>;

 const __studioPreset_Playground: Story = {
  render: (args) => (
    <div style={{ maxInlineSize: "32rem", minBlockSize: "20rem", padding: "1rem" }}>
      <ContextMenu {...args} />
    </div>
  ),
};

function FileList({ open, size }: { open?: boolean; size?: "sm" | "md" | "lg" }) {
  const [last, setLast] = useState("");
  return (
    <div style={{ display: "grid", gap: "0.5rem", maxInlineSize: "36rem" }}>
      <ContextMenu label={open ? "Project files (menu open)" : "Project files"} size={size} defaultOpen={open} onAction={(_id, item) => setLast(item.label)} style={{ minBlockSize: "19rem" }}>
        <List divided>
          <ListItem iconStart="object.file" label="Brief.pdf" description="Edited 2 hours ago" meta="1.2 MB" />
          <ListItem iconStart="object.image" label="Moodboard.png" description="Uploaded yesterday" meta="4.8 MB" />
          <ListItem iconStart="object.chart" label="Budget.xlsx" description="Shared with finance" meta="320 KB" />
          <ListItem iconStart="object.folder" label="Archive" description="12 files" meta="—" />
        </List>
      </ContextMenu>
      <p role="status" style={{ margin: 0, color: "var(--uxms-semantic-color-text-secondary)" }}>
        {last ? `Chose “${last}”` : ""}
      </p>
    </div>
  );
}

 const __studioPreset_FileListRegion: Story = {
  name: "File list",
  parameters: { controls: { include: ["size"] } },
  render: (args) => (
    <Specimen
      title="Context menu on a file list"
      note="The list sits in a focusable, labelled group with visually hidden instructions. Right-click opens the menu at the pointer; Shift+F10 or the Menu key open it at the focused element. The menu stays inside the region, focus moves to its first item, and Escape or choosing an item restores focus."
    >
      <div className="specimen__grid specimen__grid--wide">
        <FileList size={args.size} />
        <FileList size={args.size} open />
      </div>
    </Specimen>
  ),
};



// Studio catalog: fixtures are selected through Playground Controls.
const __studioStoryPresets = {
  "Playground": __studioPreset_Playground,
  "File list": __studioPreset_FileListRegion,
};

export const Playground = presetPlayground<Parameters<NonNullable<Story["render"]>>[0]>(
  meta,
  __studioStoryPresets,
  "Playground",
);
