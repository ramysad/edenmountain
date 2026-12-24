import { PrimitiveDocsPage } from "../primitive-docs.js";
import { StudioDocsContainer } from "../docs-preview.js";
import { presetPlayground } from "../preset-playground.js";
import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { Button, Checkbox, DescriptionList, Drawer, RadioGroup } from "@uxms/components-react";
import { Specimen, schemaBooleanArgs, primitiveArgTypes, hiddenArgTypes } from "../support.js";

const meta = {
  tags: ["autodocs"],
  includeStories: ["Playground"],
  title: "Studio/4 Complex components/Overlays and behaviour/Drawer",
  id: "studio-4-complex-components-drawer",
  component: Drawer,
  parameters: { uxms: { component: "drawer" }, docs: { page: PrimitiveDocsPage, container: StudioDocsContainer } },
  argTypes: { ...primitiveArgTypes("drawer") },
  args: { ...schemaBooleanArgs("drawer"), title: "Filters", description: "Narrow the project list.", triggerLabel: "Open filters" },
} satisfies Meta<typeof Drawer>;
export default meta;
type Story = StoryObj<typeof meta>;

 const __studioPreset_Playground: Story = {
  render: (args) => (
    <div style={{ padding: "1.5rem" }}>
      <Drawer {...args}>
        <p style={{ margin: 0 }}>Drawer content scrolls on its own while the header and footer stay in place.</p>
      </Drawer>
    </div>
  ),
};

function FilterFields() {
  return (
    <>
      <RadioGroup
        label="Status"
        name="drawer-status"
        defaultValue="active"
        options={[
          { value: "all", label: "All projects" },
          { value: "active", label: "Active" },
          { value: "at-risk", label: "At risk" },
          { value: "done", label: "Completed" },
        ]}
      />
      <fieldset style={{ display: "grid", gap: "0.5rem", margin: 0, padding: 0, border: 0 }}>
        <legend style={{ marginBlockEnd: "0.5rem", fontWeight: 600 }}>Owner</legend>
        <Checkbox label="Dana Kim" defaultChecked />
        <Checkbox label="Omar Haddad" />
        <Checkbox label="Lena Fischer" />
        <Checkbox label="Unassigned" />
      </fieldset>
    </>
  );
}

function FiltersDemo() {
  const [applied, setApplied] = useState(0);
  return (
    <div style={{ display: "grid", gap: "1rem", justifyItems: "start" }}>
      <p role="status" style={{ margin: 0 }}>{applied ? `Filters applied ${applied} time${applied === 1 ? "" : "s"}.` : "Showing all 24 projects."}</p>
      <Drawer
        defaultOpen
        title="Filters"
        description="Narrow the project list. Changes apply when you choose Apply filters."
        triggerLabel="Filters"
        triggerIcon="action.filter"
        footer={(close) => (
          <>
            <Button appearance="outline" label="Reset" />
            <Button
              label="Apply filters"
              onClick={() => {
                setApplied((n) => n + 1);
                close();
              }}
            />
          </>
        )}
      >
        <FilterFields />
      </Drawer>
    </div>
  );
}

 const __studioPreset_Filters: Story = {
  name: "Filters (open)",
  parameters: { controls: { include: [] } },
  render: () => (
    <Specimen
      title="Filters drawer"
      note='Rendered open: showModal() makes the page inert and keeps focus inside. Escape, the scrim and "Close" dismiss it; focus returns to the Filters button. The sheet enters from the end side (the left in right-to-left) without motion when reduced motion is requested.'
    >
      <FiltersDemo />
    </Specimen>
  ),
};

 const __studioPreset_Details: Story = {
  name: "Details drawer",
  parameters: { controls: { include: ["side", "size", "elevation"] } },
  args: { side: "end", size: "lg" },
  render: (args) => (
    <Specimen title="Details drawer" note="An uncontrolled drawer renders its own trigger. The long body scrolls inside the sheet; when it holds nothing focusable it becomes a named, focusable scroll region.">
      <Drawer title="Invoice INV-2041" description="Northwind Traders · issued 3 Oct 2026" triggerLabel="View invoice details" side={args.side} size={args.size} elevation={args.elevation}>
        <DescriptionList
          kvLayout="stacked"
          items={[
            { term: "Amount due", details: "$12,480.00" },
            { term: "Status", details: "Overdue by 6 days" },
            { term: "Billing contact", details: "billing@northwind.example" },
            { term: "Payment terms", details: "Net 30" },
            { term: "Purchase order", details: "PO-88213" },
            { term: "Line items", details: ["Design system audit — $4,800", "Component build (40 h) — $6,400", "Accessibility review — $1,280"] },
          ]}
        />
        <p style={{ margin: 0 }}>
          Payment reminders go out 3, 7 and 14 days after the due date. Voiding the invoice keeps it in the audit log but removes the amount due from reports.
        </p>
      </Drawer>
    </Specimen>
  ),
};


// Studio catalog: fixtures are selected through Playground Controls.
const __studioStoryPresets = {
  "Playground": __studioPreset_Playground,
  "Filters (open)": __studioPreset_Filters,
  "Details drawer": __studioPreset_Details,
};

export const Playground = presetPlayground<Parameters<NonNullable<Story["render"]>>[0]>(
  meta,
  __studioStoryPresets,
  "Playground",
);
