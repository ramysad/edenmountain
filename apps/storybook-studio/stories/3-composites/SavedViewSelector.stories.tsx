import { presetPlayground } from "../preset-playground.js";
import { PrimitiveDocsPage } from "../primitive-docs.js";
import { StudioDocsContainer } from "../docs-preview.js";

import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { SavedViewSelector } from "@uxms/components-react";
import { Row, Specimen, primitiveArgTypes, hiddenArgTypes, schemaBooleanArgs } from "../support.js";
import { INVOICE_VIEWS, InvoiceTableToolbar } from "./table-toolbar.js";

const meta: Meta<typeof SavedViewSelector> = {
  tags: ["autodocs"],
  includeStories: ["Playground"],
  title: "Studio/3 Composites/Lists and navigation/Saved view selector",
  id: "studio-3-composites-saved-view-selector",
  component: SavedViewSelector,
  parameters: { uxms: { component: "saved-view-selector" }, docs: { page: PrimitiveDocsPage, container: StudioDocsContainer, previewLayout: "rows" } },
  argTypes: { ...primitiveArgTypes("saved-view-selector"), ...hiddenArgTypes("views", "value", "onValueChange", "onSaveView", "onManageViews") },
  args: { ...(({ ...schemaBooleanArgs("saved-view-selector"), label: "View", views: INVOICE_VIEWS, onSaveView: () => undefined, onManageViews: () => undefined })) }
};
export default meta;
type Story = StoryObj<typeof meta>;

 const __studioPreset_Playground: Story = {
  render: (args) => (
    <div style={{ minBlockSize: "22rem", inlineSize: "max-content", maxInlineSize: "100%" }}>
      <SavedViewSelector {...args} />
    </div>
  ),
};

function ViewsWithActions() {
  const [log, setLog] = useState("");
  return (
    <div style={{ display: "grid", gap: "0.75rem", minBlockSize: "22rem", alignContent: "start" }}>
      <SavedViewSelector
        views={INVOICE_VIEWS}
        onValueChange={(_, view) => setLog(`Switched to “${view.label}”.`)}
        onSaveView={() => setLog("Save current view… was chosen.")}
        onManageViews={() => setLog("Manage views was chosen.")}
      />
      <p role="status" style={{ margin: 0 }}>
        {log}
      </p>
    </div>
  );
}

 const __studioPreset_States: Story = {
  parameters: { controls: { include: ["size", "shape"] } },
  render: (args) => (
    <Specimen
      title="Saved views"
      note="A select-only combobox: Down, Up, Enter or Space open it; arrows, Home/End and Page Up/Down move the active option; typing jumps to a view; Enter, Space or Tab chooses it and Escape closes. The default view has a star (and a spoken “default view”), shared views a badge, and the actions run without changing the view."
    >
      <Row label="with actions">
        <ViewsWithActions />
      </Row>
      <Row label="sizes">
        {(["sm", "md", "lg"] as const).map((size) => (
          <SavedViewSelector key={size} {...args} size={size} label={`View (${size})`} />
        ))}
      </Row>
      <Row label="hidden label">
        <SavedViewSelector {...args} label="Board view" labelHidden defaultValue="overdue" />
      </Row>
      <Row label="disabled">
        <SavedViewSelector {...args} label="Locked view" disabled />
      </Row>
    </Specimen>
  ),
};

 const __studioPreset_TableToolbar: Story = {
  name: "Table toolbar",
  parameters: { controls: { include: [] } },
  render: () => (
    <Specimen title="Invoices" note="Saved views and search filter the table; selecting rows reveals a sticky bulk action bar whose count is announced. Clear selection returns focus to the select-all checkbox.">
      <InvoiceTableToolbar />
    </Specimen>
  ),
};



// Studio catalog: fixtures are selected through Playground Controls.
const __studioStoryPresets = {
  "Playground": __studioPreset_Playground,
  "States": __studioPreset_States,
  "Table toolbar": __studioPreset_TableToolbar,
};

export const Playground = presetPlayground<Parameters<NonNullable<Story["render"]>>[0]>(
  meta,
  __studioStoryPresets,
  "Playground",
);
