import { presetPlayground } from "../preset-playground.js";
import type { CSSProperties, ReactNode } from "react";
import type { Meta, StoryObj } from "@storybook/react";
import {
  ActivityFeed,
  AppShell,
  Button,
  Card,
  Cluster,
  Grid,
  Inline,
  Link,
  NavigationItem,
  PageHeader,
  SAMPLE_ACTIVITY,
  SAMPLE_ACTIVITY_NOW,
  SideNavigation,
  Stack,
  Stat,
  TopBar,
  type AppShellHeaderState,
  type SideNavigationSection,
} from "@uxms/components-react";
import { schemaArgTypes, schemaBooleanArgs } from "../support.js";
import { RegionPlaceholder, TemplateCanvas } from "./template-support.js";

const meta = {
  includeStories: ["Playground"],
  title: "Studio/6 Templates/App shell",
  component: AppShell,
  parameters: { layout: "fullscreen", uxms: { component: "app-shell" } },
  argTypes: schemaArgTypes("app-shell"),
  args: { ...schemaBooleanArgs("app-shell") },
} satisfies Meta<typeof AppShell>;
export default meta;
type Story = StoryObj<typeof meta>;

const SECTIONS: SideNavigationSection[] = [
  {
    id: "workspace",
    items: [
      { id: "dashboard", label: "Dashboard", icon: "object.dashboard", href: "#dashboard" },
      { id: "inbox", label: "Inbox", icon: "object.inbox", href: "#inbox", count: 4, countLabel: "unread" },
      {
        id: "projects",
        label: "Projects",
        icon: "object.folder",
        items: [
          { id: "website", label: "Website redesign", href: "#website" },
          { id: "mobile", label: "Mobile app", href: "#mobile" },
          { id: "brand", label: "Brand refresh", href: "#brand" },
        ],
      },
      { id: "calendar", label: "Calendar", icon: "object.calendar", href: "#calendar" },
    ],
  },
  {
    id: "insights",
    title: "Insights",
    items: [
      { id: "reports", label: "Reports", icon: "object.chart", href: "#reports" },
      { id: "team", label: "Team", icon: "object.team", href: "#team" },
    ],
  },
];

const FOOTER_LIST: CSSProperties = { display: "grid", gap: "2px", margin: 0, padding: 0, listStyle: "none" };

/** The navigation toggle sits inside the TopBar's banner, before the product name. */
function shellHeader({ navToggle }: AppShellHeaderState) {
  return (
    <TopBar
      label="Primary"
      links={[]}
      showSearch
      count={3}
      brand={
        <Inline gap="spacing.xs" align="center" wrap={false}>
          {navToggle}
          <Link href="#home" underline="hover" label="Acme Cloud" />
        </Inline>
      }
    />
  );
}

function shellNavigation() {
  return (
    <SideNavigation
      label="Main"
      title="Acme Cloud"
      sections={SECTIONS}
      defaultCurrentId="website"
      onNavigate={(_id, _item, event) => event.preventDefault()}
      footer={
        <ul role="list" style={FOOTER_LIST}>
          <li>
            <NavigationItem href="#help" label="Help and support" iconStart="status.help" />
          </li>
          <li>
            <NavigationItem href="#settings" label="Settings" iconStart="action.settings" />
          </li>
        </ul>
      }
    />
  );
}

const shellFooter = (
  <Cluster gap="spacing.sm" justify="between">
    <span>© 2026 Acme Cloud, Inc.</span>
    <Cluster as="ul" gap="spacing.sm" aria-label="Legal">
      <li>
        <Link href="#status" label="Status" />
      </li>
      <li>
        <Link href="#privacy" label="Privacy" />
      </li>
      <li>
        <Link href="#terms" label="Terms" />
      </li>
    </Cluster>
  </Cluster>
);

function ProjectOverview() {
  return (
    <Stack gap="spacing.lg">
      <PageHeader
        title="Website redesign"
        description="Rebuild the marketing site on the new design system before the spring launch."
        breadcrumb={[
          { label: "Projects", href: "#projects" },
          { label: "Website redesign" },
        ]}
        statusLabel="In progress"
        primaryAction={{ id: "share", label: "Share", icon: "action.external" }}
        secondaryActions={[{ id: "edit", label: "Edit", icon: "action.edit" }]}
      />
      <Grid as="ul" minItemWidth="sm" gap="spacing.md" aria-label="Project health">
        <li>
          <Stat label="Open tasks" value="38" delta="6" trend="down" invertTrend comparison="vs last week" />
        </li>
        <li>
          <Stat label="Completed" value="72" unit="%" delta="9" trend="up" comparison="vs last week" />
        </li>
        <li>
          <Stat label="Days to launch" value="41" />
        </li>
      </Grid>
      <Grid minItemWidth="md" gap="spacing.md">
        <Card titleLevel="h2" eyebrow="Milestone" title="Design review">
          Final page templates are ready for review on Thursday. Comments close on Friday at noon.
        </Card>
        <Card titleLevel="h2" eyebrow="Risk" title="Content migration">
          120 of 340 pages still need owners. The content team is assigning them this week.
        </Card>
        <Card titleLevel="h2" eyebrow="Next" title="Accessibility audit" actions={<Button appearance="outline" size="sm" label="Book audit" />}>
          Schedule the external audit two weeks before launch so fixes fit in the plan.
        </Card>
      </Grid>
    </Stack>
  );
}

function Shell(props: { navCollapsed?: boolean; sticky?: boolean; padding?: string; aside?: ReactNode }) {
  return (
    <AppShell {...props} header={shellHeader} navigation={shellNavigation()} footer={shellFooter} asideLabel="Recent activity">
      <ProjectOverview />
    </AppShell>
  );
}

 const __studioPreset_Playground: Story = {
  render: (args) => (
    <TemplateCanvas>
      <Shell navCollapsed={args.navCollapsed} sticky={args.sticky} padding={args.padding} />
    </TemplateCanvas>
  ),
};

 const __studioPreset_Regions: Story = {
  parameters: { controls: { include: ["navCollapsed", "sticky"] } },
  render: (args) => (
    <TemplateCanvas>
      <AppShell
        navCollapsed={args.navCollapsed}
        sticky={args.sticky}
        header={({ navToggle }) => (
          <RegionPlaceholder as="header" name="header" note="Usually a TopBar, which provides the banner landmark. Below 64rem the “Open navigation” button (navToggle) goes here.">
            {navToggle && <div>{navToggle}</div>}
          </RegionPlaceholder>
        )}
        navigation={({ collapsed, inDrawer }) => (
          <RegionPlaceholder
            as="nav"
            label="Main"
            name="navigation"
            note={inDrawer ? "In the modal drawer below 64rem." : collapsed ? "Rail" : "Usually a SideNavigation: sticky, scrolls on its own, collapses to an icon rail."}
            style={{ inlineSize: inDrawer ? "100%" : collapsed ? "4rem" : "16rem", maxInlineSize: "100%", blockSize: "100%" }}
          />
        )}
        aside={<RegionPlaceholder name="aside" note="Labelled complementary landmark: beside the main region from 80rem, below it otherwise." minBlockSize="12rem" />}
        footer={<RegionPlaceholder name="footer" note="contentinfo landmark" />}
      >
        <RegionPlaceholder heading="h1" name="main (children)" note="<main id tabIndex=-1>: the skip-link target. Other templates placed here render without a second <main>." minBlockSize="28rem" />
      </AppShell>
    </TemplateCanvas>
  ),
};

 const __studioPreset_Example: Story = {
  parameters: { controls: { include: ["navCollapsed", "sticky", "padding"] } },
  render: (args) => (
    <TemplateCanvas>
      <Shell
        navCollapsed={args.navCollapsed}
        sticky={args.sticky}
        padding={args.padding}
        aside={<ActivityFeed label="Recent activity" items={SAMPLE_ACTIVITY.slice(0, 4)} now={SAMPLE_ACTIVITY_NOW} />}
      />
    </TemplateCanvas>
  ),
};

/** The shell measures its own width, so in a 48rem frame the navigation is in the drawer at every viewport size. */
 const __studioPreset_CompactNavigation: Story = {
  name: "Compact navigation (drawer)",
  parameters: { controls: { include: [] } },
  render: () => (
    <TemplateCanvas>
      <div style={{ maxInlineSize: "48rem", marginInline: "auto" }}>
        <Shell />
      </div>
    </TemplateCanvas>
  ),
};


// Studio catalog: fixtures are selected through Playground Controls.
const __studioStoryPresets = {
  "Playground": __studioPreset_Playground,
  "Regions": __studioPreset_Regions,
  "Example": __studioPreset_Example,
  "Compact navigation (drawer)": __studioPreset_CompactNavigation,
};

export const Playground = presetPlayground<Parameters<NonNullable<Story["render"]>>[0]>(
  meta,
  __studioStoryPresets,
  "Playground",
);
