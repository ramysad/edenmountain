import { presetPlayground } from "../preset-playground.js";
import { PrimitiveDocsPage } from "../primitive-docs.js";
import { StudioDocsContainer } from "../docs-preview.js";
import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { ActionPanel, Button, DescriptionList, type ActionPanelSection } from "@uxms/components-react";
import { Specimen, primitiveArgTypes, schemaBooleanArgs } from "../support.js";

const meta = {
  tags: ["autodocs"],
  includeStories: ["Playground"],
  title: "Studio/4 Complex components/Actions/Action panel",
  id: "studio-4-complex-components-action-panel",
  component: ActionPanel,
  parameters: {
    uxms: { component: "action-panel" },
    docs: {
      page: PrimitiveDocsPage,
      container: StudioDocsContainer,
      previewLayout: "rows",
      relatedNote: "Rich action rows remain native: they combine a wrapping label with a separately described consequence. The shared Button truncates to one line, so replacing these rows would change their content behavior. Semantic Icon supplies their glyphs; the Close action uses Icon button.",
    },
  },
  argTypes: primitiveArgTypes("action-panel"),
  args: { ...schemaBooleanArgs("action-panel"), title: "Invoice INV-2041", description: "Northwind Traders · $12,480.00 · overdue" },
} satisfies Meta<typeof ActionPanel>;
export default meta;
type Story = StoryObj<typeof meta>;

 const __studioPreset_Playground: Story = {
  render: (args, context) => (
    <div style={{ padding: "1.5rem", ...(context.viewMode === "docs" ? { display: "flex", justifyContent: "center" } : {}) }}>
      <ActionPanel {...args} />
    </div>
  ),
};

interface Invoice {
  id: string;
  customer: string;
  amount: string;
  status: string;
  due: string;
}

const INVOICES: Invoice[] = [
  { id: "INV-2041", customer: "Northwind Traders", amount: "$12,480.00", status: "Overdue", due: "3 Nov 2026" },
  { id: "INV-2042", customer: "Contoso Pharmaceuticals", amount: "$3,150.00", status: "Sent", due: "18 Nov 2026" },
  { id: "INV-2043", customer: "Fabrikam Studio", amount: "$7,900.00", status: "Draft", due: "1 Dec 2026" },
  { id: "INV-2044", customer: "Tailspin Toys", amount: "$640.00", status: "Paid", due: "21 Oct 2026" },
];

function sectionsFor(invoice: Invoice): ActionPanelSection[] {
  return [
    {
      id: "send",
      title: "Send",
      actions: [
        { id: "email", label: "Email to customer", icon: "object.mail", description: `Sends the PDF to ${invoice.customer}` },
        { id: "link", label: "Copy payment link", icon: "object.link" },
      ],
    },
    {
      id: "manage",
      title: "Manage",
      actions: [
        { id: "edit", label: "Edit invoice", icon: "action.edit", disabled: invoice.status === "Paid" },
        { id: "download", label: "Download PDF", icon: "action.download" },
        { id: "void", label: "Void invoice", icon: "action.delete", description: "Keeps a record but cancels the amount due", danger: true, disabled: invoice.status === "Paid" },
      ],
    },
  ];
}

function Inspector() {
  const [selected, setSelected] = useState<string | null>("INV-2041");
  const [last, setLast] = useState("");
  const invoice = INVOICES.find((entry) => entry.id === selected);
  return (
    <div style={{ display: "flex", flexWrap: "wrap", alignItems: "flex-start", gap: "1.5rem" }}>
      <ul aria-label="Invoices" style={{ display: "grid", gap: "0.5rem", flex: "1 1 18rem", minInlineSize: 0, margin: 0, padding: 0, listStyle: "none" }}>
        {INVOICES.map((entry) => (
          <li key={entry.id}>
            <Button
              id={`invoice-${entry.id}`}
              appearance={entry.id === selected ? "solid" : "outline"}
              fullWidth
              label={`${entry.id} · ${entry.customer} · ${entry.amount}`}
              aria-pressed={entry.id === selected}
              onClick={() => setSelected(entry.id)}
            />
          </li>
        ))}
      </ul>
      {invoice ? (
        <ActionPanel
          sticky
          title={`Invoice ${invoice.id}`}
          description={`${invoice.customer} · ${invoice.status}`}
          sections={sectionsFor(invoice)}
          onAction={(id) => setLast(`${id} (${invoice.id})`)}
          onClose={() => {
            // The panel is removed, so focus goes back to the invoice it described.
            document.getElementById(`invoice-${invoice.id}`)?.focus();
            setSelected(null);
          }}
        >
          <DescriptionList
            kvLayout="inline"
            items={[
              { term: "Amount", details: invoice.amount },
              { term: "Due", details: invoice.due },
              { term: "Status", details: invoice.status },
            ]}
          />
        </ActionPanel>
      ) : (
        <p style={{ flex: "1 1 18rem", margin: 0 }}>Select an invoice to see its actions.</p>
      )}
      <p role="status" style={{ flex: "1 1 100%", margin: 0 }}>
        {last ? `Ran: ${last}` : ""}
      </p>
    </div>
  );
}

 const __studioPreset_InspectorBesideList: Story = {
  name: "Inspector beside a list",
  parameters: { controls: { include: [] } },
  render: () => (
    <Specimen
      title="Invoice inspector"
      note="The panel is a region named by its heading, with the object's facts and titled groups of action buttons (descriptions are linked with aria-describedby; destructive actions use the danger tone). It sticks while the list scrolls and takes the full width on narrow screens; Close hands focus back to the list."
    >
      <Inspector />
    </Specimen>
  ),
};


// Studio catalog: fixtures are selected through Playground Controls.
const __studioStoryPresets = {
  "Playground": __studioPreset_Playground,
  "Inspector beside a list": __studioPreset_InspectorBesideList,
};

export const Playground = presetPlayground<Parameters<NonNullable<Story["render"]>>[0]>(
  meta,
  __studioStoryPresets,
  "Playground",
);
