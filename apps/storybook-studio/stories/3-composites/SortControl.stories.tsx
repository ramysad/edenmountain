import { presetPlayground } from "../preset-playground.js";
import { PrimitiveDocsPage } from "../primitive-docs.js";
import { StudioDocsContainer } from "../docs-preview.js";

import type { Meta, StoryObj } from "@storybook/react";
import { useState } from "react";
import { Inline, List, ListItem, SortControl, Stack, type SortControlValue } from "@uxms/components-react";
import { Specimen, primitiveArgTypes as schemaArgTypes, schemaBooleanArgs } from "../support.js";

const meta: Meta<typeof SortControl> = {
  tags: ["autodocs"],
  includeStories: ["Playground"],
  title: "Studio/3 Composites/Lists and navigation/Sort control",
  // Pinned to the original id so links, bookmarks and tests survive the move.
  id: "studio-2-primitives-sort-control",
  component: SortControl,
  parameters: { docs: { page: PrimitiveDocsPage, container: StudioDocsContainer, relatedNote: "The file-list example composes SortControl with List and ListItem; its native select preserves platform option and keyboard behavior, while the direction control keeps a visible state label." }, uxms: { component: "sort-control" } },
  argTypes: { ...(schemaArgTypes("sort-control")) },
  args: { ...(({ ...schemaBooleanArgs("sort-control"), label: "Sort by" })) }
};
export default meta;
type Story = StoryObj<typeof meta>;

 const __studioPreset_Playground: Story = {};

interface FileEntry {
  name: string;
  owner: string;
  size: number;
  updated: string;
}

const FILES: FileEntry[] = [
  { name: "Brief.pdf", owner: "Layla Haddad", size: 1.2, updated: "2026-10-27" },
  { name: "Moodboard.png", owner: "Omar Khalil", size: 4.8, updated: "2026-10-28" },
  { name: "Budget.xlsx", owner: "Maya Saab", size: 0.3, updated: "2026-10-21" },
  { name: "Interview notes.docx", owner: "Karim Aziz", size: 0.9, updated: "2026-10-25" },
];

const OPTIONS = [
  { value: "updated", label: "Last updated" },
  { value: "name", label: "Name" },
  { value: "size", label: "File size" },
  { value: "owner", label: "Owner" },
];

function SortedFiles({ size, shape }: { size?: "sm" | "md" | "lg"; shape?: string }) {
  const [sort, setSort] = useState<SortControlValue>({ field: "updated", direction: "descending" });
  const key = sort.field as keyof FileEntry;
  const sorted = [...FILES].sort((a, b) => {
    const order = typeof a[key] === "number" ? (a[key] as number) - (b[key] as number) : String(a[key]).localeCompare(String(b[key]));
    return sort.direction === "ascending" ? order : -order;
  });
  return (
    <Stack as="section" gap="spacing.md" aria-labelledby="sort-files-title" style={{ maxInlineSize: "36rem" }}>
      <Inline justify="between" wrap align="center">
        <h2 id="sort-files-title" style={{ margin: 0, fontSize: "var(--uxms-semantic-font-size-lg)" }}>
          Shared files
        </h2>
        <SortControl size={size} shape={shape} options={OPTIONS} value={sort} onChange={setSort} />
      </Inline>
      <List divided aria-label="Shared files">
        {sorted.map((file) => (
          <ListItem key={file.name} iconStart="object.file" label={file.name} description={`${file.owner} · updated ${file.updated}`} meta={`${file.size} MB`} />
        ))}
      </List>
    </Stack>
  );
}

 const __studioPreset_FileList: Story = {
  parameters: { controls: { include: ["size", "shape"] } },
  render: (args) => (
    <Specimen
      title="Sorting a file list"
      note='A labelled "Sort by" group: a native select chooses the field and a toggle switches the direction (named "Sort direction: Descending"). Each change is announced politely, e.g. "Sorted by Name, ascending".'
    >
      <SortedFiles size={args.size} shape={args.shape} />
    </Specimen>
  ),
};



// Studio catalog: fixtures are selected through Playground Controls.
const __studioStoryPresets = {
  "Playground": __studioPreset_Playground,
  "File List": __studioPreset_FileList,
};

export const Playground = presetPlayground<Parameters<NonNullable<Story["render"]>>[0]>(
  meta,
  __studioStoryPresets,
  "Playground",
);
