import { presetPlayground } from "../preset-playground.js";
import type { Meta, StoryObj } from "@storybook/react";
import {
  ActionPanel,
  ActivityFeed,
  Avatar,
  Badge,
  DescriptionList,
  DetailLayout,
  List,
  ListItem,
  PageHeader,
  SAMPLE_ACTIVITY,
  SAMPLE_ACTIVITY_NOW,
  Stack,
  Tabs,
} from "@uxms/components-react";
import { schemaArgTypes, schemaBooleanArgs } from "../support.js";
import { RegionPlaceholder, TemplateCanvas } from "./template-support.js";

const meta = {
  includeStories: ["Playground"],
  title: "Studio/6 Templates/Detail layout",
  component: DetailLayout,
  parameters: { layout: "fullscreen", uxms: { component: "detail-layout" } },
  argTypes: schemaArgTypes("detail-layout"),
  args: { ...schemaBooleanArgs("detail-layout") },
} satisfies Meta<typeof DetailLayout>;
export default meta;
type Story = StoryObj<typeof meta>;

const SECTION_HEADING = { margin: 0, fontSize: "var(--uxms-semantic-font-size-lg)" } as const;

function InvoiceHeader() {
  return (
    <PageHeader
      title="Invoice INV-2041"
      breadcrumb={[{ label: "Billing", href: "#billing" }, { label: "Invoices", href: "#invoices" }, { label: "INV-2041" }]}
      statusLabel="Overdue"
      tone="tone.danger"
      description="Cedar Health · issued 3 October 2026"
      meta={[
        { label: "Amount", value: "$1,240.00" },
        { label: "Due", value: "17 October 2026" },
        { label: "Owner", value: "Dana Kim" },
      ]}
      primaryAction={{ id: "remind", label: "Send reminder", icon: "object.mail" }}
      secondaryActions={[{ id: "download", label: "Download PDF", icon: "action.download" }]}
      moreActions={[
        { id: "duplicate", label: "Duplicate", icon: "action.copy" },
        { id: "void", label: "Void invoice", icon: "action.delete" },
      ]}
    />
  );
}

function InvoiceTabs() {
  return (
    <Tabs
      label="Invoice views"
      items={[
        {
          id: "summary",
          label: "Summary",
          content: (
            <Stack gap="spacing.md">
              <h2 style={SECTION_HEADING}>Line items</h2>
              <List divided>
                <ListItem label="Design system workshop" description="2 days · on site" meta="$800.00" />
                <ListItem label="Accessibility review" description="Checkout and account pages" meta="$360.00" />
                <ListItem label="Travel" description="Train and hotel" meta="$80.00" />
              </List>
              <p style={{ margin: 0 }}>
                Payment terms: 14 days. Late payments after 30 days add a 2% fee, as agreed in the master services agreement.
              </p>
            </Stack>
          ),
        },
        {
          id: "activity",
          label: "Activity",
          content: <ActivityFeed label="Invoice activity" items={SAMPLE_ACTIVITY.slice(0, 3)} now={SAMPLE_ACTIVITY_NOW} />,
        },
        { id: "notes", label: "Notes", content: <p style={{ margin: 0 }}>Customer asked for a PDF copy addressed to their finance team.</p> },
      ]}
    />
  );
}

function InvoiceSidebar() {
  return (
    <>
      <section aria-labelledby="detail-customer-heading" style={{ display: "grid", gap: "var(--uxms-space-3)" }}>
        <h2 id="detail-customer-heading" style={SECTION_HEADING}>
          Customer
        </h2>
        <DescriptionList
          kvLayout="stacked"
          items={[
            { term: "Company", details: "Cedar Health" },
            { term: "Contact", details: "Maya Haddad" },
            { term: "Email", details: "billing@cedarhealth.example" },
            { term: "Payment method", details: <Badge label="Bank transfer" badgeVariant="subtle" tone="tone.neutral" /> },
          ]}
        />
        <Avatar label="Maya Haddad" size="sm" />
      </section>
      <ActionPanel
        title="Actions"
        headingLevel="h2"
        dismissible={false}
        sections={[
          {
            title: "Payment",
            actions: [
              { id: "paid", label: "Mark as paid", icon: "action.check", description: "Records a manual payment today." },
              { id: "plan", label: "Offer a payment plan", icon: "object.calendar" },
            ],
          },
          { title: "Danger zone", actions: [{ id: "void", label: "Void invoice", icon: "action.delete", danger: true, description: "Cannot be undone." }] },
        ]}
      />
    </>
  );
}

 const __studioPreset_Playground: Story = {
  render: (args) => (
    <TemplateCanvas>
      <DetailLayout sidebarWidth={args.sidebarWidth} sidebarFirst={args.sidebarFirst} gap={args.gap} header={<InvoiceHeader />} tabs={<InvoiceTabs />} sidebar={<InvoiceSidebar />} sidebarLabel="Invoice details" />
    </TemplateCanvas>
  ),
};

 const __studioPreset_Regions: Story = {
  parameters: { controls: { include: ["sidebarWidth", "sidebarFirst"] } },
  render: (args) => (
    <TemplateCanvas>
      <DetailLayout
        sidebarWidth={args.sidebarWidth}
        sidebarFirst={args.sidebarFirst}
        header={<RegionPlaceholder heading="h1" name="header" note="Usually a PageHeader: breadcrumb, title (h1), status, meta and actions. Inside <main id tabIndex=-1>." />}
        tabs={<RegionPlaceholder name="tabs" note="Tabs at the top of the content column (or a labelled nav of links)." />}
        sidebar={<RegionPlaceholder name="sidebar" note="Metadata and actions: a labelled complementary landmark on the end side from 56rem; below the content (or above it with sidebarFirst) when narrow." minBlockSize="20rem" />}
      >
        <RegionPlaceholder name="children" note="Primary content column." minBlockSize="28rem" />
      </DetailLayout>
    </TemplateCanvas>
  ),
};

 const __studioPreset_Example: Story = {
  parameters: { controls: { include: ["sidebarWidth", "sidebarFirst"] } },
  render: (args) => (
    <TemplateCanvas>
      <DetailLayout sidebarWidth={args.sidebarWidth} sidebarFirst={args.sidebarFirst} header={<InvoiceHeader />} tabs={<InvoiceTabs />} sidebar={<InvoiceSidebar />} sidebarLabel="Invoice details">
        <section aria-labelledby="detail-history-heading" style={{ display: "grid", gap: "var(--uxms-space-3)" }}>
          <h2 id="detail-history-heading" style={SECTION_HEADING}>
            Reminders
          </h2>
          <List divided>
            <ListItem label="First reminder sent" description="18 October 2026 · email to billing@cedarhealth.example" />
            <ListItem label="Second reminder scheduled" description="1 November 2026" />
          </List>
        </section>
      </DetailLayout>
    </TemplateCanvas>
  ),
};


// Studio catalog: fixtures are selected through Playground Controls.
const __studioStoryPresets = {
  "Playground": __studioPreset_Playground,
  "Regions": __studioPreset_Regions,
  "Example": __studioPreset_Example,
};

export const Playground = presetPlayground<Parameters<NonNullable<Story["render"]>>[0]>(
  meta,
  __studioStoryPresets,
  "Playground",
);
