import { presetPlayground } from "../preset-playground.js";
import { PrimitiveDocsPage } from "../primitive-docs.js";
import { StudioDocsContainer } from "../docs-preview.js";

import type { Meta, StoryObj } from "@storybook/react";
import { useState } from "react";
import { Badge, Pagination, Table, type PaginationProps, type SimpleTableColumn, type SimpleTableRow } from "@uxms/components-react";
import { Row, Specimen, primitiveArgTypes as schemaArgTypes, schemaBooleanArgs } from "../support.js";

const meta: Meta<typeof Pagination> = {
  tags: ["autodocs"],
  includeStories: ["Playground"],
  title: "Studio/3 Composites/Lists and navigation/Pagination",
  // Pinned to the original id so links, bookmarks and tests survive the move.
  id: "studio-2-primitives-pagination",
  component: Pagination,
  parameters: { docs: { page: PrimitiveDocsPage, container: StudioDocsContainer, previewLayout: "rows", relatedNote: "Client-side page changes use native buttons; getHref switches to native anchors for real navigation. The shared Button component does not model these distinct link, current-page and focusable-disabled semantics." }, uxms: { component: "pagination" } },
  argTypes: { ...(schemaArgTypes("pagination")) },
  args: { ...(({ ...schemaBooleanArgs("pagination"), label: "Pagination", pageCount: 10, defaultPage: 3 })) }
};
export default meta;
type Story = StoryObj<typeof meta>;

 const __studioPreset_Playground: Story = {};

const COLUMNS: SimpleTableColumn[] = [
  { key: "order", label: "Order", rowHeader: true },
  { key: "customer", label: "Customer" },
  { key: "status", label: "Status" },
  { key: "total", label: "Total", align: "end" },
];

const STATUSES = [
  <Badge key="paid" label="Paid" tone="tone.success" size="sm" />,
  <Badge key="pending" label="Pending" tone="tone.warning" size="sm" />,
  <Badge key="refunded" label="Refunded" tone="tone.neutral" size="sm" />,
];
const CUSTOMERS = ["Layla Haddad", "Omar Khalil", "Maya Saab", "Karim Aziz", "Nour Farah"];
const PAGE_SIZE = 5;
const TOTAL = 48;

function ordersFor(page: number): SimpleTableRow[] {
  return Array.from({ length: Math.min(PAGE_SIZE, TOTAL - (page - 1) * PAGE_SIZE) }, (_, i) => {
    const n = (page - 1) * PAGE_SIZE + i + 1;
    return { order: `#${48200 + n}`, customer: CUSTOMERS[n % CUSTOMERS.length], status: STATUSES[n % STATUSES.length], total: `$${(n * 37.5).toFixed(2)}` };
  });
}

function PagedTable(args: PaginationProps) {
  const [page, setPage] = useState(3);
  const pageCount = Math.ceil(TOTAL / PAGE_SIZE);
  const first = (page - 1) * PAGE_SIZE + 1;
  const last = Math.min(page * PAGE_SIZE, TOTAL);
  return (
    <div style={{ display: "grid", gap: "0.75rem", maxInlineSize: "48rem" }}>
      <Table columns={COLUMNS} rows={ordersFor(page)} caption={`Orders, page ${page} of ${pageCount}`} />
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "0.75rem" }}>
        <p style={{ margin: 0, color: "var(--uxms-semantic-color-text-secondary)" }}>
          Showing {first}–{last} of {TOTAL} orders
        </p>
        <Pagination {...args} label="Orders pages" page={page} pageCount={pageCount} onPageChange={setPage} style={{ flex: "1 1 20rem" }} />
      </div>
    </div>
  );
}

 const __studioPreset_UnderATable: Story = {
  parameters: { controls: { include: ["size", "tone", "shape", "siblingCount", "showEdges"] } },
  render: (args) => (
    <Specimen title="Pagination under a table" note='Previous/next and numbered buttons are named "Previous page", "Page 4"; the current page has aria-current="page". At the first and last page the ends stay focusable but inert (aria-disabled), so focus is never lost.'>
      <PagedTable {...args} />
    </Specimen>
  ),
};

 const __studioPreset_Variants: Story = {
  parameters: { controls: { include: ["tone", "shape"] } },
  render: (args) => (
    <Specimen title="Ranges, edges and compact mode" note="Long ranges collapse into ellipses (hidden from assistive technology). Below 36rem of available width previous/next become icon-only; below 24rem the numbers give way to “Page 6 of 20”.">
      <Row label="Sibling pages 0">
        <Pagination {...args} label="Sibling count 0 example" siblingCount={0} defaultPage={6} pageCount={20} />
      </Row>
      <Row label="With first and last">
        <Pagination {...args} label="First and last example" showEdges defaultPage={6} pageCount={20} size="sm" />
      </Row>
      <Row label="Large">
        <Pagination {...args} label="Large example" size="lg" defaultPage={2} pageCount={5} />
      </Row>
      <Row label="Compact (20rem)">
        <div style={{ inlineSize: "100%", maxInlineSize: "20rem" }}>
          <Pagination {...args} label="Compact example" defaultPage={6} pageCount={20} />
        </div>
      </Row>
    </Specimen>
  ),
};



// Studio catalog: fixtures are selected through Playground Controls.
const __studioStoryPresets = {
  "Playground": __studioPreset_Playground,
  "Under A Table": __studioPreset_UnderATable,
  "Variants": __studioPreset_Variants,
};

export const Playground = presetPlayground<Parameters<NonNullable<Story["render"]>>[0]>(
  meta,
  __studioStoryPresets,
  "Playground",
);
