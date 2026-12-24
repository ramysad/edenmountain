import { presetPlayground } from "../preset-playground.js";
import { PrimitiveDocsPage } from "../primitive-docs.js";
import { StudioDocsContainer } from "../docs-preview.js";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { Badge, Button, EmptyTableState, Input, Stack, type EmptyTableReason } from "@uxms/components-react";
import { Row, Specimen, primitiveArgTypes, schemaBooleanArgs } from "../support.js";

interface Invoice {
  id: string;
  customer: string;
  status: "Paid" | "Due" | "Overdue";
  amount: string;
}

const INVOICES: Invoice[] = [
  { id: "INV-2041", customer: "Cedar Labs", status: "Paid", amount: "$1,240.00" },
  { id: "INV-2042", customer: "Harbor & Co.", status: "Due", amount: "$860.00" },
  { id: "INV-2043", customer: "Northwind Studio", status: "Overdue", amount: "$2,115.50" },
  { id: "INV-2044", customer: "Atlas Freight", status: "Paid", amount: "$430.00" },
];
const TONES = { Paid: "tone.success", Due: "tone.neutral", Overdue: "tone.danger" } as const;
const COLUMNS = ["Invoice", "Customer", "Status", "Amount"];

/** Same markup and classes as the Table primitive, with a custom body so the empty state can sit inside it. */
function InvoiceTable({ caption, busy, children }: { caption: string; busy?: boolean; children: ReactNode }) {
  const captionId = useId();
  return (
    <div className="uxms-simple-table" role="region" aria-labelledby={captionId} tabIndex={0}>
      <table className="uxms-simple-table__table" aria-busy={busy || undefined}>
        <caption id={captionId} className="uxms-simple-table__caption">
          {caption}
        </caption>
        <thead>
          <tr>
            {COLUMNS.map((column) => (
              <th key={column} scope="col" data-align={column === "Amount" ? "end" : undefined}>
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}

function InvoiceRows({ rows }: { rows: Invoice[] }) {
  return (
    <>
      {rows.map((row) => (
        <tr key={row.id}>
          <th scope="row">{row.id}</th>
          <td>{row.customer}</td>
          <td>
            <Badge label={row.status} tone={TONES[row.status]} size="sm" />
          </td>
          <td data-align="end">{row.amount}</td>
        </tr>
      ))}
    </>
  );
}

const meta: Meta<typeof EmptyTableState> = {
  tags: ["autodocs"],
  includeStories: ["Playground"],
  title: "Studio/3 Composites/Feedback/Empty table state",
  id: "studio-3-composites-emptytablestate",
  component: EmptyTableState,
  parameters: { uxms: { component: "empty-table-state" }, docs: { page: PrimitiveDocsPage, container: StudioDocsContainer, previewLayout: "rows" } },
  // Recovery buttons come from the Reason (Clear filters, Try again); their handlers are application code.
  argTypes: { ...primitiveArgTypes("empty-table-state"), onClearFilters: { control: false, table: { disable: true } }, onRetry: { control: false, table: { disable: true } } },
  args: { ...(({ ...schemaBooleanArgs("empty-table-state"), emptyReason: "no-results", onClearFilters: () => undefined, onRetry: () => undefined })) }
};
export default meta;
type Story = StoryObj<typeof meta>;

 const __studioPreset_Playground: Story = {};

function FilterableInvoices() {
  const [query, setQuery] = useState("zebra");
  const [phase, setPhase] = useState<"ready" | "loading" | "error">("ready");
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const needle = query.trim().toLowerCase();
  const rows = INVOICES.filter((row) => !needle || `${row.id} ${row.customer} ${row.status}`.toLowerCase().includes(needle));
  const reload = (outcome: "ready" | "error") => {
    setPhase("loading");
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setPhase(outcome), 1500);
  };
  return (
    <Stack gap="spacing.md">
      <Input label="Filter invoices" inputType="search" value={query} onChange={(event) => setQuery(event.target.value)} />
      <div>
        <Button appearance="outline" size="sm" iconStart="action.refresh" label="Reload (fails)" onClick={() => reload("error")} />
      </div>
      <p role="status" style={{ margin: 0 }}>
        {phase === "loading" ? "Loading invoices…" : phase === "error" ? "Invoices failed to load." : `${rows.length} of ${INVOICES.length} invoices shown.`}
      </p>
      <InvoiceTable caption="Invoices" busy={phase === "loading"}>
        {phase === "loading" ? (
          <EmptyTableState emptyReason="loading" colSpan={COLUMNS.length} title="Loading invoices…" />
        ) : phase === "error" ? (
          <EmptyTableState emptyReason="error" colSpan={COLUMNS.length} live title="We couldn't load your invoices" onRetry={() => reload("ready")} />
        ) : rows.length ? (
          <InvoiceRows rows={rows} />
        ) : (
          <EmptyTableState emptyReason="no-results" colSpan={COLUMNS.length} live title={`No invoices match “${query.trim()}”`} onClearFilters={() => setQuery("")} />
        )}
      </InvoiceTable>
    </Stack>
  );
}

 const __studioPreset_InsideATable: Story = {
  name: "Inside a table",
  parameters: { controls: { include: [] } },
  render: () => (
    <Specimen title="Empty states inside a table" note="With colSpan the state renders as a full-width row in the table body. No results offers Clear filters; errors offer Try again; loading shows skeleton rows while the table is aria-busy, and a status message outside the table announces progress.">
      <FilterableInvoices />
    </Specimen>
  ),
};

const REASONS: EmptyTableReason[] = ["no-data", "no-results", "error", "loading"];

 const __studioPreset_Reasons: Story = {
  parameters: { controls: { include: ["live"] } },
  render: (args) => (
    <Specimen title="Empty reasons" note="Each reason has its own icon, default message and action; pass title and description to translate or tailor them. Standalone panels suit card layouts and lists that are not tables.">
      {REASONS.map((reason) => (
        <Row key={reason} label={reason}>
          <div style={{ inlineSize: "100%", display: "grid", gap: "16px" }}>
            <InvoiceTable caption={`Invoices (${reason})`} busy={reason === "loading"}>
              <EmptyTableState {...args} emptyReason={reason} colSpan={COLUMNS.length} action={{ label: "Create invoice", iconStart: "action.add", onClick: () => undefined }} />
            </InvoiceTable>
            <EmptyTableState {...args} emptyReason={reason} action={{ label: "Create invoice", iconStart: "action.add", onClick: () => undefined }} />
          </div>
        </Row>
      ))}
    </Specimen>
  ),
};



// Studio catalog: fixtures are selected through Playground Controls.
const __studioStoryPresets = {
  "Playground": __studioPreset_Playground,
  "Inside a table": __studioPreset_InsideATable,
  "Reasons": __studioPreset_Reasons,
};

export const Playground = presetPlayground<Parameters<NonNullable<Story["render"]>>[0]>(
  meta,
  __studioStoryPresets,
  "Playground",
);
