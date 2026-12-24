import { PrimitiveDocsPage } from "./primitive-docs.js";
import { StudioDocsContainer } from "./docs-preview.js";
import { presetPlayground } from "./preset-playground.js";
import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { Badge, DataTable, EmptyTableState, type MenuItem, type TableColumn } from "@uxms/components-react";
import { Row as SpecimenRow, Specimen, schemaBooleanArgs, primitiveArgTypes, hiddenArgTypes } from "./support.js";

type Row = { product: string; region: string; revenue: number; growth: number; updated: string };
const ROWS: Row[] = [
  { product: "Studio Pro", region: "MENA", revenue: 412, growth: 18.2, updated: "2026-09-30" },
  { product: "Studio Team", region: "Europe", revenue: 268, growth: 7.5, updated: "2026-09-28" },
  { product: "Token Sync", region: "Americas", revenue: 195, growth: -2.1, updated: "2026-09-21" },
  { product: "Icon Packs", region: "Asia Pacific", revenue: 88, growth: 31.4, updated: "2026-09-15" },
  { product: "Recipes", region: "MENA", revenue: 143, growth: 12.9, updated: "2026-09-02" },
];
const money = new Intl.NumberFormat("en", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
export const SALES_COLUMNS: TableColumn<Row>[] = [
  { key: "product", header: "Product", rowHeader: true },
  { key: "region", header: "Region" },
  { key: "revenue", header: "Revenue (k)", align: "end", format: (v) => money.format(Number(v) * 1000) },
  { key: "growth", header: "Growth", align: "end", format: (v) => `${Number(v) > 0 ? "+" : ""}${Number(v).toFixed(1)}%` },
  { key: "updated", header: "Updated", align: "end", sortable: false },
];
export const SALES_ROWS = ROWS;

type Order = { id: string; customer: string; status: "Paid" | "Pending" | "Refunded"; total: number; placed: string };
const CUSTOMERS = ["Cedar Health", "Atlas Logistics", "Nour Bakery", "Blue Fjord AB", "Studio Lumen", "Medina Foods", "Orbit Labs", "Harbor Clinic"];
const STATUSES: Order["status"][] = ["Paid", "Pending", "Paid", "Refunded", "Paid", "Pending"];
const ORDERS: Order[] = Array.from({ length: 23 }, (_, i) => ({
  id: `ORD-${3101 + i}`,
  customer: CUSTOMERS[i % CUSTOMERS.length]!,
  status: STATUSES[i % STATUSES.length]!,
  total: 180 + ((i * 7919) % 4200),
  placed: `2026-10-${String(28 - (i % 27)).padStart(2, "0")}`,
}));
const TONES = { Paid: "tone.success", Pending: "tone.warning", Refunded: "tone.neutral" } as const;
const ORDER_COLUMNS: TableColumn<Order>[] = [
  { key: "id", header: "Order", rowHeader: true },
  { key: "customer", header: "Customer" },
  { key: "status", header: "Status", format: (v) => <Badge size="sm" label={String(v)} tone={TONES[v as Order["status"]]} /> },
  { key: "total", header: "Total", align: "end", format: (v) => money.format(Number(v)) },
  { key: "placed", header: "Placed", align: "end" },
];
const orderActions = (order: Order): MenuItem[] => [
  { id: "view", label: "View order", icon: "action.arrow-forward" },
  { id: "invoice", label: "Download invoice", icon: "action.download" },
  { id: "refund", label: "Refund", icon: "action.undo", disabled: order.status === "Refunded" },
  { type: "separator" },
  { id: "cancel", label: "Cancel order", icon: "action.delete", danger: true, disabled: order.status !== "Pending" },
];

const meta = {
  tags: ["autodocs"],
  includeStories: ["Playground"],
  title: "Studio/4 Complex components/Data and content/Data table",
  id: "studio-4-complex-components-data-table",
  component: DataTable<Row>,
  parameters: { uxms: { component: "table" }, docs: { page: PrimitiveDocsPage, container: StudioDocsContainer, previewLayout: "rows" } },
  argTypes: { ...primitiveArgTypes("table"), ...hiddenArgTypes("rowKey", "columns", "rows", "defaultSort", "locale") },
  args: { ...schemaBooleanArgs("table"), label: "Revenue by product, Q3", columns: SALES_COLUMNS, rows: ROWS, rowKey: (row: Row) => row.product, defaultSort: { key: "revenue", direction: "descending" } },
} satisfies Meta<typeof DataTable<Row>>;
export default meta;
type Story = StoryObj<typeof meta>;

 const __studioPreset_Playground: Story = {};
 const __studioPreset_Empty: Story = { args: { rows: [], emptyMessage: "No sales recorded for this period." } };

function OrdersTable({ tableDensity, striped, stickyHeader }: { tableDensity?: "comfortable" | "compact"; striped?: boolean; stickyHeader?: boolean }) {
  const [selected, setSelected] = useState<string[]>(["ORD-3102"]);
  const [log, setLog] = useState("");
  return (
    <div style={{ display: "grid", gap: "0.75rem", minInlineSize: 0 }}>
      <DataTable<Order>
        caption="Recent orders"
        columns={ORDER_COLUMNS}
        rows={ORDERS}
        rowKey={(order) => order.id}
        selectable
        selectedKeys={selected}
        onSelectionChange={setSelected}
        pageSize={5}
        rowActions={orderActions}
        onRowAction={(action, order) => setLog(`${action} → ${order.id}`)}
        defaultSort={{ key: "placed", direction: "descending" }}
        locale="en"
        tableDensity={tableDensity}
        striped={striped}
        stickyHeader={stickyHeader}
      />
      <p role="status" style={{ margin: 0 }}>
        {selected.length} selected{log ? ` · Last action: ${log}` : ""}
      </p>
    </div>
  );
}

 const __studioPreset_SelectionPaginationActions: Story = {
  name: "Selection, pagination and row actions",
  parameters: { controls: { include: ["tableDensity", "striped", "stickyHeader"] } },
  render: (args) => (
    <Specimen
      title="Orders with selection, pages and row actions"
      note="“Select all” selects the rows on this page and turns mixed when only some are selected; selected rows are highlighted and expose aria-selected. Each row has an “Actions for ORD-…” menu button (Enter, Space or ArrowDown open it, Escape returns focus). The page summary is linked to “Select all” and page changes are announced."
    >
      <OrdersTable tableDensity={args.tableDensity} striped={args.striped} stickyHeader={args.stickyHeader} />
    </Specimen>
  ),
};

 const __studioPreset_StatesAndDensity: Story = {
  name: "Loading, empty and density",
  parameters: { controls: { include: [] } },
  render: () => (
    <Specimen
      title="Loading, empty and density"
      note="While loading the table region is aria-busy and shows skeleton rows with hidden “Loading rows…” text. The empty state slot fills one full-width cell; without it the default message is used. Compact density tightens the cell padding."
    >
      <SpecimenRow label="loading">
        <DataTable<Order> caption="Orders (loading)" columns={ORDER_COLUMNS} rows={[]} loading selectable pageSize={5} />
      </SpecimenRow>
      <SpecimenRow label="empty state slot">
        <DataTable<Order>
          caption="Orders this week"
          columns={ORDER_COLUMNS}
          rows={[]}
          emptyState={<EmptyTableState emptyReason="no-data" title="No orders this week" description="Orders appear here as soon as customers check out." action={{ label: "Create order", iconStart: "action.add", onClick: () => undefined }} />}
        />
      </SpecimenRow>
      <SpecimenRow label="compact">
        <DataTable<Row> caption="Revenue by product (compact)" columns={SALES_COLUMNS} rows={ROWS} tableDensity="compact" striped rowKey={(row) => row.product} />
      </SpecimenRow>
    </Specimen>
  ),
};


// Studio catalog: fixtures are selected through Playground Controls.
const __studioStoryPresets = {
  "Playground": __studioPreset_Playground,
  "Empty": __studioPreset_Empty,
  "Selection, pagination and row actions": __studioPreset_SelectionPaginationActions,
  "Loading, empty and density": __studioPreset_StatesAndDensity,
};

export const Playground = presetPlayground<Parameters<NonNullable<Story["render"]>>[0]>(
  meta,
  __studioStoryPresets,
  "Playground",
);
