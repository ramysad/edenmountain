import { presetPlayground } from "../preset-playground.js";
import type { Meta, StoryObj } from "@storybook/react";
import {
  ActivityFeed,
  Button,
  DashboardLayout,
  Link,
  List,
  ListItem,
  PageHeader,
  ProgressBar,
  SAMPLE_ACTIVITY,
  SAMPLE_ACTIVITY_NOW,
  SegmentedControl,
  Stack,
  Stat,
  Table,
  type DashboardWidget,
  type DashboardWidgetSpan,
} from "@uxms/components-react";
import { schemaArgTypes, schemaBooleanArgs } from "../support.js";
import { RegionPlaceholder, TemplateCanvas } from "./template-support.js";

const meta = {
  includeStories: ["Playground"],
  title: "Studio/6 Templates/Dashboard layout",
  component: DashboardLayout,
  parameters: { layout: "fullscreen", uxms: { component: "dashboard-layout" } },
  argTypes: schemaArgTypes("dashboard-layout"),
  args: { ...schemaBooleanArgs("dashboard-layout") },
} satisfies Meta<typeof DashboardLayout>;
export default meta;
type Story = StoryObj<typeof meta>;

const KPIS = (
  <>
    <Stat label="Revenue" value="$84,200" delta="12.5" deltaUnit="%" trend="up" comparison="vs last month" />
    <Stat label="New customers" value="318" delta="4.1" deltaUnit="%" trend="up" comparison="vs last month" />
    <Stat label="Churn" value="2.3" unit="%" delta="0.4" deltaUnit="pts" trend="down" invertTrend comparison="vs last month" />
    <Stat label="Median response" value="1.8" unit="h" delta="0" trend="flat" comparison="vs last month" />
  </>
);

const REGION_ROWS = [
  { region: "Europe", revenue: "$31,400", customers: "121", change: "+14%" },
  { region: "North America", revenue: "$28,950", customers: "102", change: "+9%" },
  { region: "Middle East", revenue: "$14,300", customers: "58", change: "+21%" },
  { region: "Asia Pacific", revenue: "$9,550", customers: "37", change: "−3%" },
];

const WIDGETS: DashboardWidget[] = [
  {
    id: "pipeline",
    title: "Pipeline by stage",
    description: "Open deals, October 2026",
    span: 2,
    actions: <Link href="#pipeline" label="View pipeline" />,
    content: (
      <Stack gap="spacing.sm">
        <ProgressBar label="Qualified · $120k" value={80} showValue />
        <ProgressBar label="Proposal · $64k" value={52} showValue />
        <ProgressBar label="Negotiation · $38k" value={31} showValue />
        <ProgressBar label="Closing · $12k" value={12} showValue />
      </Stack>
    ),
  },
  {
    id: "top-plans",
    title: "Top plans",
    span: 1,
    content: (
      <List divided>
        <ListItem label="Business" meta="46%" />
        <ListItem label="Team" meta="31%" />
        <ListItem label="Enterprise" meta="23%" />
      </List>
    ),
  },
  {
    id: "goals",
    title: "Quarter goal",
    span: 1,
    content: (
      <Stack gap="spacing.sm">
        <p style={{ margin: 0 }}>$84k of $120k booked with 6 weeks left.</p>
        <ProgressBar label="Progress to goal" value={70} showValue />
      </Stack>
    ),
  },
  {
    id: "regions",
    title: "Revenue by region",
    span: 3,
    actions: <Button appearance="outline" size="sm" iconStart="action.download" label="Export CSV" />,
    content: (
      <Table
        caption="Revenue by region, October 2026"
        captionHidden
        columns={[
          { key: "region", label: "Region", rowHeader: true },
          { key: "revenue", label: "Revenue", align: "end" },
          { key: "customers", label: "Customers", align: "end" },
          { key: "change", label: "Change", align: "end" },
        ]}
        rows={REGION_ROWS}
      />
    ),
  },
  {
    id: "activity",
    title: "Recent activity",
    span: 1,
    content: <ActivityFeed label="Recent activity" items={SAMPLE_ACTIVITY.slice(0, 3)} now={SAMPLE_ACTIVITY_NOW} />,
  },
];

function SalesDashboard({ columns, headingLevel, gap }: { columns?: number; headingLevel?: "h1" | "h2" | "h3" | "h4"; gap?: string }) {
  return (
    <DashboardLayout
      columns={columns}
      headingLevel={headingLevel}
      gap={gap}
      header={
        <PageHeader
          title="Sales overview"
          statusLabel=""
          description="Bookings, customers and pipeline for the Acme Cloud sales team."
          primaryAction={{ id: "share", label: "Share report", icon: "action.external" }}
        />
      }
      toolbar={
        <SegmentedControl
          label="Period"
          defaultValue="30d"
          options={[
            { value: "7d", label: "7 days" },
            { value: "30d", label: "30 days" },
            { value: "qtd", label: "Quarter" },
            { value: "ytd", label: "Year" },
          ]}
        />
      }
      kpis={KPIS}
      widgets={WIDGETS}
    />
  );
}

 const __studioPreset_Playground: Story = {
  render: (args) => (
    <TemplateCanvas>
      <SalesDashboard columns={args.columns} headingLevel={args.headingLevel} gap={args.gap} />
    </TemplateCanvas>
  ),
};

const SPANS: DashboardWidgetSpan[] = [4, 2, 1, 1, 3, 1];

 const __studioPreset_Regions: Story = {
  parameters: { controls: { include: ["columns"] } },
  render: (args) => (
    <TemplateCanvas>
      <DashboardLayout
        columns={args.columns}
        header={<RegionPlaceholder heading="h1" name="header" note="Usually a PageHeader with the dashboard title (h1). Inside <main id tabIndex=-1>." />}
        toolbar={<RegionPlaceholder name="toolbar" note="Filters and the date range." />}
        kpis={["Metric 1", "Metric 2", "Metric 3", "Metric 4"].map((name) => (
          <RegionPlaceholder key={name} name={`kpis · ${name}`} note="A Stat; the row wraps." minBlockSize="5rem" />
        ))}
        widgets={SPANS.map((span, index) => ({
          id: `widget-${index + 1}`,
          title: `Widget ${index + 1} · span ${span}`,
          span,
          content: <RegionPlaceholder name="widgets[].content" note="1 column below 40rem, 2 below 64rem, then `columns`; spans clamp to what is available." minBlockSize="6rem" />,
        }))}
      />
    </TemplateCanvas>
  ),
};

 const __studioPreset_Example: Story = {
  parameters: { controls: { include: ["columns"] } },
  render: (args) => (
    <TemplateCanvas>
      <SalesDashboard columns={args.columns} />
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
