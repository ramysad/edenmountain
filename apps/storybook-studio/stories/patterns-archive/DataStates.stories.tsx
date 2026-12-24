import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { EmptyState, EmptyTableState, ErrorState, Input, Skeleton, Table } from "@uxms/components-react";
import { Pattern, PatternExample, PatternPanel, type PatternGuideProps } from "../5-patterns/pattern-guide.js";

type Show = "all" | Phase;
interface DataStatesArgs {
  show: Show;
  loadingTime: number;
}

const SHOW_LABELS: Record<Show, string> = { all: "All four states", loading: "Loading", "first-use": "First use", "no-results": "No results", error: "Error", ready: "Loaded" };

const meta = {
  title: "Studio/Patterns archive/Empty, loading and error states",
  parameters: { controls: { disable: false } },
  args: { show: "all", loadingTime: 1200 } satisfies DataStatesArgs,
  argTypes: {
    show: {
      name: "Show",
      description: "Which state of the invoices region to show. Changing it starts the example again.",
      options: Object.keys(SHOW_LABELS),
      control: { type: "select", labels: SHOW_LABELS },
      studioFloatingDropdown: true,
      table: { category: "Preview" },
    },
    loadingTime: {
      name: "Loading time",
      description: "How long “Import from CSV” and “Try again” take before the invoices appear.",
      control: { type: "number", min: 200, max: 5000, step: 100 },
      studioUnit: "ms",
      table: { category: "Behaviour" },
    },
  },
} satisfies Meta<DataStatesArgs>;
export default meta;

interface Invoice {
  id: string;
  customer: string;
  amount: string;
  status: string;
}

const INVOICES: Invoice[] = [
  { id: "INV-2041", customer: "Cedar Health", amount: "$1,240.00", status: "Paid" },
  { id: "INV-2042", customer: "Atlas Logistics", amount: "$860.00", status: "Due 4 Nov" },
  { id: "INV-2043", customer: "Nour Bakery", amount: "$320.00", status: "Overdue" },
  { id: "INV-2044", customer: "Blue Fjord AB", amount: "$5,400.00", status: "Paid" },
];
const NEW_DRAFT: Invoice = { id: "INV-2045", customer: "New customer", amount: "$0.00", status: "Draft" };

type Phase = "loading" | "first-use" | "no-results" | "error" | "ready";

const invoiceCount = (count: number) => `${count} ${count === 1 ? "invoice" : "invoices"}`;

function InvoiceTable({ rows, name }: { rows: Invoice[]; name: string }) {
  return (
    <Table
      caption={`Recent invoices (${name} panel)`}
      captionHidden
      dense
      columns={[
        { key: "id", label: "Invoice", rowHeader: true },
        { key: "customer", label: "Customer" },
        { key: "amount", label: "Amount", align: "end" },
        { key: "status", label: "Status" },
      ]}
      rows={rows.map((row) => ({ ...row }))}
      rowKey={(_, index) => rows[index]?.id ?? String(index)}
    />
  );
}

/** One data region ("Recent invoices") that starts in a given state and can move on to the loaded table. */
function InvoicesRegion({ name, initial, loadingTime }: { name: string; initial: Phase; loadingTime: number }) {
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const regionRef = useRef<HTMLDivElement>(null);
  const [phase, setPhase] = useState<Phase>(initial);
  const [rows, setRows] = useState<Invoice[]>(INVOICES);
  const [query, setQuery] = useState("Zebra Corp");
  const [retrying, setRetrying] = useState(false);
  const [focusControls, setFocusControls] = useState(0);
  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => {
    if (focusControls) regionRef.current?.focus();
  }, [focusControls]);

  const load = (after: () => void, ms = loadingTime) => {
    clearTimeout(timer.current);
    timer.current = setTimeout(after, ms);
  };
  const needle = query.trim().toLocaleLowerCase("en");
  const matches = rows.filter((row) => !needle || `${row.id} ${row.customer} ${row.status}`.toLocaleLowerCase("en").includes(needle));

  let content: ReactNode;
  let status = "";
  if (phase === "loading") {
    status = "Loading invoices…";
    content = (
      <div className="pattern-skeleton">
        <Skeleton lines={1} style={{ maxInlineSize: "40%" }} />
        <Skeleton lines={4} />
      </div>
    );
  } else if (phase === "first-use") {
    content = (
      <EmptyState
        size="sm"
        align="start"
        headingLevel="h4"
        iconStart="object.file"
        title="No invoices yet"
        description="Invoices you create or import appear here, newest first."
        primaryAction={{
          label: "Create invoice",
          iconStart: "action.add",
          onClick: () => {
            setRows([NEW_DRAFT]);
            setPhase("ready");
            setFocusControls((n) => n + 1);
          },
        }}
        secondaryAction={{
          label: "Import from CSV",
          iconStart: "action.upload",
          onClick: () => {
            setPhase("loading");
            setFocusControls((n) => n + 1);
            load(() => setPhase("ready"));
          },
        }}
      />
    );
  } else if (phase === "error") {
    content = (
      <ErrorState
        size="sm"
        align="start"
        headingLevel="h4"
        title="We couldn’t load your invoices"
        description="The billing service did not respond. Your invoices are safe — try again in a moment."
        details="Request 7f3c-91ab · 503 Service Unavailable · 29 Oct 2026, 14:02 UTC"
        detailsLabel="Technical details"
        loading={retrying}
        retryingLabel="Trying again…"
        onRetry={() => {
          setRetrying(true);
          load(() => {
            setRetrying(false);
            setPhase("ready");
            setFocusControls((n) => n + 1);
          });
        }}
      />
    );
  } else if (phase === "no-results" || (phase === "ready" && initial === "no-results")) {
    status = `${invoiceCount(matches.length)} match`;
    content = (
      <div className="pattern-stack">
        <Input label="Search invoices" inputType="search" value={query} onChange={(event) => setQuery(event.target.value)} />
        {matches.length > 0 ? (
          <InvoiceTable rows={matches} name={name} />
        ) : (
          <EmptyTableState
            emptyReason="no-results"
            title={`No invoices match “${query.trim()}”`}
            description="Search by invoice number, customer or status."
            onClearFilters={() => {
              setQuery("");
              setPhase("ready");
              setFocusControls((n) => n + 1);
            }}
          />
        )}
      </div>
    );
  } else {
    status = invoiceCount(rows.length);
    content = <InvoiceTable rows={rows} name={name} />;
  }

  return (
    <>
      <div ref={regionRef} className="pattern-data" tabIndex={-1} aria-busy={phase === "loading" || undefined}>
        {content}
      </div>
      <p className="pattern-status" role="status">
        {status}
      </p>
    </>
  );
}

const PANELS: Array<{ name: string; initial: Phase; description: string }> = [
  { name: "Loading", initial: "loading", description: "Placeholders in the shape of the content; the region is aria-busy and “Loading invoices…” is announced. It stays loading; choose Loaded in Controls to see the result." },
  { name: "First use", initial: "first-use", description: "Nothing exists yet: explain what will appear and how to start." },
  { name: "No results", initial: "no-results", description: "Data exists but the search hides it: echo the query and offer a way back." },
  { name: "Error", initial: "error", description: "Loading failed: say what happened, that nothing was lost, and how to recover." },
];
const LOADED_PANEL = { name: "Loaded", initial: "ready" as const, description: "The same region once the data has arrived." };

const DECISION = (
  <Table
    caption="What to say in each state"
    columns={[
      { key: "state", label: "State", rowHeader: true },
      { key: "headline", label: "Headline" },
      { key: "body", label: "Body" },
      { key: "action", label: "Action" },
    ]}
    rows={[
      { state: "Loading", headline: "None (announce “Loading invoices…”)", body: "Skeleton in the shape of the content", action: "None; keep the page usable" },
      { state: "First use", headline: "What is missing: “No invoices yet”", body: "What will appear here and why it helps", action: "The first step: “Create invoice”" },
      { state: "No results", headline: "Echo the query: “No invoices match …”", body: "How to widen the search", action: "“Clear filters”" },
      { state: "Error", headline: "What failed, in plain words", body: "Whether data is safe and what to try", action: "“Try again”, plus details for support" },
    ]}
  />
);

const GUIDE: PatternGuideProps = {
  whenToUse: [
    "Any region that shows data loaded from somewhere: tables, lists, dashboards, search results.",
    "Design all four states together with the loaded state, in the same frame, so the layout does not jump between them.",
  ],
  decision: DECISION,
  anatomy: [
    { component: "Skeleton", story: "Shapes", role: "Loading placeholders, hidden from assistive technology." },
    { component: "EmptyState", story: "InProjectList", role: "First use: what will appear and the first step." },
    { component: "EmptyTableState", story: "InsideATable", role: "No results for the current search or filters, with “Clear filters”." },
    { component: "ErrorState", story: "WithDetails", role: "Failure in place of the content, with “Try again” and copyable details." },
    { component: "Table", role: "The loaded data." },
    { component: "Input", role: "The search that filters the invoices in the No results panel." },
  ],
  behaviour: [
    "Show skeletons only when loading takes longer than about a second; keep the surrounding page interactive.",
    "Keep each state in the same place and roughly the same size as the content it replaces.",
    "First use and no results are different problems: first use invites people to create something, no results helps them widen the search.",
    "Retry keeps the error in place with a busy “Try again” button, then replaces it with the content.",
    "When the button that was pressed disappears (Create, Clear filters, Try again), move focus to the next logical control instead of the top of the page.",
  ],
  accessibility: [
    'Mark the loading region aria-busy="true" and announce progress and results in one role="status" element that is always present.',
    "Skeletons are aria-hidden: they carry no information for screen readers.",
    'Use role="alert" (ErrorState live) only when an error appears because of something the person just did — not for errors present on page load.',
    "Headings inside each state follow the page outline (h4 inside these h3 panels).",
  ],
  dos: [
    "Say what is missing and what to do next, in the product’s voice.",
    "Offer exactly one primary action in a first-use state.",
    "Give support something to work with: a request ID and time in the error details.",
  ],
  donts: [
    "Don’t show “No data” or an empty table with headers and nothing else.",
    "Don’t blame people (“You entered an invalid search”) or show raw error codes as the headline.",
    "Don’t use a page-wide spinner for one region that is loading.",
  ],
};

function DataStatesPattern({ show, loadingTime }: DataStatesArgs) {
  const panels = show === "all" ? PANELS : show === "ready" ? [LOADED_PANEL] : PANELS.filter((panel) => panel.initial === show);
  return (
    <Pattern
      title="Empty, loading and error states"
      summary="One data region — recent invoices — in each state it can be in. Every state explains itself, keeps the layout steady and offers the next step."
      guide={GUIDE}
    >
      <PatternExample description="Each panel is the same region. Use the actions in it to move it on: create or import invoices, clear the search or try again after the error. Choose which states to show, and how long loading takes, in Controls.">
        <div className="pattern-panels">
          {panels.map((panel) => (
            <PatternPanel key={`${show}-${panel.name}`} title={panel.name} description={panel.description}>
              <InvoicesRegion name={panel.name} initial={panel.initial} loadingTime={loadingTime} />
            </PatternPanel>
          ))}
        </div>
      </PatternExample>
    </Pattern>
  );
}

export const DataStates: StoryObj<DataStatesArgs> = {
  name: "Empty, loading and error states",
  render: (args) => <DataStatesPattern show={args.show} loadingTime={args.loadingTime} />,
};
