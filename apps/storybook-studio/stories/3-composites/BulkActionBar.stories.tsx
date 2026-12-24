import { presetPlayground } from "../preset-playground.js";
import { PrimitiveDocsPage } from "../primitive-docs.js";
import { StudioDocsContainer } from "../docs-preview.js";

import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { BulkActionBar, Button, Checkbox } from "@uxms/components-react";
import { Specimen, primitiveArgTypes as schemaArgTypes, schemaBooleanArgs } from "../support.js";
import { InvoiceTableToolbar } from "./table-toolbar.js";

const meta: Meta<typeof BulkActionBar> = {
  tags: ["autodocs"],
  includeStories: ["Playground"],
  title: "Studio/3 Composites/Actions/Bulk action bar",
  id: "studio-3-composites-bulk-action-bar",
  component: BulkActionBar,
  parameters: { uxms: { component: "bulk-action-bar" }, docs: { page: PrimitiveDocsPage, container: StudioDocsContainer, previewLayout: "rows" } },
  argTypes: { ...(schemaArgTypes("bulk-action-bar")) },
  args: { ...(({ ...schemaBooleanArgs("bulk-action-bar"), label: "Bulk actions", selectedCount: 3 })) }
};
export default meta;
type Story = StoryObj<typeof meta>;

 const __studioPreset_Playground: Story = {
  render: (args) => (
    <div style={{ paddingBlockStart: "8rem" }}>
      <BulkActionBar {...args} />
    </div>
  ),
};

const FILES = ["Brand guidelines.pdf", "Q3 roadmap.key", "Interview notes.docx", "Logo pack.zip", "Usability report.pdf", "Pricing model.xlsx", "Hiring plan.docx", "Release notes.md"];

function FileList() {
  const [selected, setSelected] = useState<string[]>([]);
  return (
    <div role="region" aria-label="Shared files" tabIndex={0} style={{ display: "grid", gap: "0.5rem", maxBlockSize: "20rem", overflowY: "auto", padding: "0.25rem 0.25rem 0.5rem" }}>
      <ul style={{ display: "grid", gap: "0.75rem", margin: 0, padding: 0, listStyle: "none" }}>
        {FILES.map((file) => (
          <li key={file}>
            <Checkbox label={file} checked={selected.includes(file)} onChange={(event) => setSelected((current) => (event.target.checked ? [...current, file] : current.filter((f) => f !== file)))} />
          </li>
        ))}
      </ul>
      <BulkActionBar
        label="File actions"
        selectedCount={selected.length}
        onClearSelection={() => setSelected([])}
        maxVisibleActions={1}
        actions={[
          { id: "download", label: "Download", icon: "action.download" },
          { id: "move", label: "Move to folder", icon: "object.folder" },
          { id: "share", label: "Share with team", icon: "object.team" },
          { id: "delete", label: "Delete", icon: "action.delete", tone: "tone.danger" },
        ]}
      >
        <Button appearance="ghost" size="sm" iconStart="object.link" label="Copy links" />
      </BulkActionBar>
    </div>
  );
}

 const __studioPreset_Workflow: Story = {
  name: "Selection workflow",
  parameters: { controls: { include: [] } },
  render: () => (
    <Specimen
      title="Selection workflow"
      note="Select files to reveal the bar; it sticks to the bottom of the scrolling list. The toolbar is one tab stop with Left/Right (following the reading direction) and Home/End; More actions is a disclosure list: Down opens it, arrows move, Escape returns to the button."
    >
      <FileList />
    </Specimen>
  ),
};

 const __studioPreset_TableToolbar: Story = {
  name: "Table toolbar",
  parameters: { controls: { include: [] } },
  render: () => (
    <Specimen title="Invoices" note="The bar appears when rows are selected; “N selected” is announced politely and Clear selection returns focus to the select-all checkbox.">
      <InvoiceTableToolbar />
    </Specimen>
  ),
};



// Studio catalog: fixtures are selected through Playground Controls.
const __studioStoryPresets = {
  "Playground": __studioPreset_Playground,
  "Selection workflow": __studioPreset_Workflow,
  "Table toolbar": __studioPreset_TableToolbar,
};

export const Playground = presetPlayground<Parameters<NonNullable<Story["render"]>>[0]>(
  meta,
  __studioStoryPresets,
  "Playground",
);
