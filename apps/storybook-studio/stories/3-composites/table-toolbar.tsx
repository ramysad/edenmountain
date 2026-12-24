import { useMemo, useRef, useState } from "react";
import { BulkActionBar, Checkbox, SavedViewSelector, SearchInput, Table, type SavedView } from "@uxms/components-react";

export const INVOICE_VIEWS: SavedView[] = [
  { id: "all", label: "All invoices", default: true },
  { id: "overdue", label: "Overdue", description: "Past the due date and unpaid", shared: true },
  { id: "draft", label: "Drafts", description: "Not sent to the customer yet" },
  { id: "large", label: "Over $5,000", description: "Needs finance approval", shared: true },
];

const INVOICES = [
  { id: "INV-2041", customer: "Cedar Health", amount: 1240, status: "Overdue", view: ["overdue"] },
  { id: "INV-2042", customer: "Atlas Logistics", amount: 8600, status: "Sent", view: ["large"] },
  { id: "INV-2043", customer: "Nour Bakery", amount: 320, status: "Draft", view: ["draft"] },
  { id: "INV-2044", customer: "Blue Fjord AB", amount: 5400, status: "Overdue", view: ["overdue", "large"] },
  { id: "INV-2045", customer: "Studio Lumen", amount: 980, status: "Paid", view: [] },
  { id: "INV-2046", customer: "Medina Foods", amount: 2150, status: "Draft", view: ["draft"] },
  { id: "INV-2047", customer: "Orbit Labs", amount: 12900, status: "Sent", view: ["large"] },
  { id: "INV-2048", customer: "Harbor Clinic", amount: 760, status: "Overdue", view: ["overdue"] },
];
const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });

/** Saved views, search and a sticky bulk action bar over a selectable invoice table. */
export function InvoiceTableToolbar() {
  const [view, setView] = useState("all");
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<string[]>(["INV-2041", "INV-2044"]);
  const [note, setNote] = useState("");
  const selectAllWrap = useRef<HTMLSpanElement>(null);
  // Clearing the selection hides the bar, so focus returns to the select-all checkbox.
  const selectAllCheckbox = { get current() { return selectAllWrap.current?.querySelector("input") ?? null; } };
  const rows = useMemo(
    () => INVOICES.filter((invoice) => (view === "all" || invoice.view.includes(view)) && `${invoice.id} ${invoice.customer}`.toLowerCase().includes(query.trim().toLowerCase())),
    [view, query],
  );
  const visibleIds = rows.map((r) => r.id);
  const selectedVisible = visibleIds.filter((id) => selected.includes(id));
  const allSelected = visibleIds.length > 0 && selectedVisible.length === visibleIds.length;
  const toggle = (id: string, checked: boolean) => setSelected((current) => (checked ? [...current, id] : current.filter((item) => item !== id)));
  const act = (verb: string) => () => setNote(`${verb} ${selected.length} ${selected.length === 1 ? "invoice" : "invoices"}.`);

  return (
    <div style={{ display: "grid", gap: "1rem", maxInlineSize: "56rem" }}>
      <div style={{ display: "flex", flexWrap: "wrap", gap: "0.75rem 1rem", alignItems: "end", justifyContent: "space-between" }}>
        <SavedViewSelector
          views={INVOICE_VIEWS}
          value={view}
          onValueChange={(id) => setView(id)}
          onSaveView={() => setNote("Save current view… would open a naming dialog.")}
          onManageViews={() => setNote("Manage views would open the view settings.")}
          style={{ minInlineSize: "min(100%, 15rem)" }}
        />
        <div style={{ flex: "1 1 16rem", maxInlineSize: "24rem" }}>
          <SearchInput label="Search invoices" labelHidden placeholder="Search invoices or customers" value={query} onValueChange={setQuery} />
        </div>
      </div>
      <div role="region" aria-label="Invoice list" tabIndex={0} style={{ display: "grid", gap: "0.75rem", maxBlockSize: "22rem", overflowY: "auto", paddingBlockEnd: "0.5rem" }}>
        <Table
          caption="Invoices"
          captionHidden
          dense
          columns={[
            {
              key: "invoice",
              rowHeader: true,
              label: (
                <span ref={selectAllWrap}>
                  <Checkbox
                    label="Invoice"
                    aria-label="Select all visible invoices"
                    checked={allSelected}
                    indeterminate={selectedVisible.length > 0 && !allSelected}
                    onChange={(event) => setSelected((current) => (event.target.checked ? [...new Set([...current, ...visibleIds])] : current.filter((id) => !visibleIds.includes(id))))}
                  />
                </span>
              ),
            },
            { key: "customer", label: "Customer" },
            { key: "amount", label: "Amount", align: "end" },
            { key: "status", label: "Status" },
          ]}
          rows={rows.map((invoice) => ({
            invoice: <Checkbox label={invoice.id} checked={selected.includes(invoice.id)} onChange={(event) => toggle(invoice.id, event.target.checked)} />,
            customer: invoice.customer,
            amount: money.format(invoice.amount),
            status: invoice.status,
          }))}
          rowKey={(_, index) => rows[index]!.id}
          emptyMessage="No invoices match this view."
        />
        <BulkActionBar
          label="Invoice actions"
          selectedCount={selected.length}
          onClearSelection={() => setSelected([])}
          returnFocusRef={selectAllCheckbox}
          actions={[
            { id: "send", label: "Send reminder", icon: "object.mail", onSelect: act("Sent reminders for") },
            { id: "export", label: "Export", icon: "action.download", onSelect: act("Exported") },
            { id: "approve", label: "Mark as paid", icon: "action.check", onSelect: act("Marked as paid:") },
            { id: "archive", label: "Archive", icon: "object.folder", onSelect: act("Archived") },
            { id: "delete", label: "Delete", icon: "action.delete", tone: "tone.danger", onSelect: act("Deleted") },
          ]}
        />
      </div>
      <p role="status" style={{ margin: 0 }}>
        {note}
      </p>
    </div>
  );
}
