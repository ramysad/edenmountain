import { PrimitiveDocsPage } from "../primitive-docs.js";
import { StudioDocsContainer } from "../docs-preview.js";
import { presetPlayground } from "../preset-playground.js";
import { useState, type CSSProperties } from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { NavigationItem, SideNavigation, type SideNavigationSection } from "@uxms/components-react";
import { Specimen, schemaBooleanArgs, primitiveArgTypes, hiddenArgTypes } from "../support.js";

const meta = {
  tags: ["autodocs"],
  includeStories: ["Playground"],
  title: "Studio/4 Complex components/Lists and navigation/Side navigation",
  id: "studio-4-complex-components-side-navigation",
  component: SideNavigation,
  parameters: { uxms: { component: "side-navigation" }, docs: { page: PrimitiveDocsPage, container: StudioDocsContainer, previewLayout: "rows" } },
  argTypes: { ...primitiveArgTypes("side-navigation") },
  args: { ...schemaBooleanArgs("side-navigation"), label: "Main", title: "Acme Cloud" },
} satisfies Meta<typeof SideNavigation>;
export default meta;
type Story = StoryObj<typeof meta>;

const FRAME: CSSProperties = { boxSizing: "border-box", display: "flex", blockSize: "36rem", padding: "1rem" };

 const __studioPreset_Playground: Story = {
  render: (args) => (
    <div style={FRAME}>
      <SideNavigation {...args} />
    </div>
  ),
};

const SAAS_SECTIONS: SideNavigationSection[] = [
  {
    id: "home",
    items: [
      { id: "dashboard", label: "Dashboard", icon: "object.dashboard", href: "#dashboard" },
      { id: "inbox", label: "Inbox", icon: "object.inbox", href: "#inbox", count: 12, countLabel: "unread" },
      { id: "tasks", label: "My tasks", icon: "action.check", href: "#tasks", count: 5, countLabel: "due today" },
    ],
  },
  {
    id: "workspace",
    title: "Workspace",
    items: [
      {
        id: "projects",
        label: "Projects",
        icon: "object.folder",
        items: [
          { id: "website", label: "Website redesign", href: "#website" },
          { id: "mobile", label: "Mobile app", href: "#mobile", count: 3, countLabel: "open tasks" },
          { id: "brand", label: "Brand refresh", href: "#brand" },
          { id: "archive", label: "Archived projects", href: "#archive" },
        ],
      },
      {
        id: "clients",
        label: "Clients",
        icon: "object.team",
        items: [
          { id: "northwind", label: "Northwind Traders", href: "#northwind" },
          { id: "contoso", label: "Contoso Pharmaceuticals", href: "#contoso", count: 2, countLabel: "new requests" },
        ],
      },
      { id: "calendar", label: "Calendar", icon: "object.calendar", href: "#calendar" },
      { id: "files", label: "Files", icon: "object.file", href: "#files" },
    ],
  },
  {
    id: "insights",
    title: "Insights",
    items: [
      {
        id: "reports",
        label: "Reports",
        icon: "object.chart",
        items: [
          { id: "revenue", label: "Revenue", href: "#revenue" },
          { id: "retention", label: "Retention", href: "#retention" },
        ],
      },
      { id: "billing", label: "Billing (owners only)", icon: "object.lock", href: "#billing", disabled: true },
    ],
  },
];

const FOOTER_LIST: CSSProperties = { display: "grid", gap: "2px", margin: 0, padding: 0, listStyle: "none" };

function SaasNavigation() {
  const [current, setCurrent] = useState("website");
  const [collapsed, setCollapsed] = useState(false);
  return (
    <div style={{ display: "flex", blockSize: "40rem", maxBlockSize: "80vh" }}>
      <SideNavigation
        label="Workspace"
        title="Northwind Studio"
        sections={SAAS_SECTIONS}
        currentId={current}
        onNavigate={(id, _item, event) => {
          event.preventDefault();
          setCurrent(id);
        }}
        collapsed={collapsed}
        onCollapsedChange={setCollapsed}
        footer={
          <ul role="list" style={FOOTER_LIST}>
            <li>
              <NavigationItem href="#help" label="Help and support" iconStart="status.help" collapsed={collapsed} />
            </li>
            <li>
              <NavigationItem href="#settings" label="Settings" iconStart="action.settings" collapsed={collapsed} />
            </li>
          </ul>
        }
      />
    </div>
  );
}

 const __studioPreset_SaasWorkspace: Story = {
  name: "SaaS workspace",
  parameters: { controls: { include: [] } },
  render: () => (
    <Specimen
      title="SaaS workspace navigation"
      note='Links are in plain Tab order. "Projects" opened by itself because it holds the current page (aria-current="page"); group buttons expose aria-expanded. "Collapse navigation" turns the panel into an icon rail with tooltips; choosing a group in the rail opens the full panel on that group.'
    >
      <SaasNavigation />
    </Specimen>
  ),
};

 const __studioPreset_CollapsedRail: Story = {
  name: "Collapsed rail",
  parameters: { controls: { include: ["shape", "elevation"] } },
  render: (args) => (
    <Specimen title="Icon rail" note="Every row keeps its name as visually hidden text and shows it in a tooltip on hover or focus (placed at the end side, mirrored in right-to-left). Counts stay visible as badges.">
      <div style={{ display: "flex", minBlockSize: "30rem" }}>
        <SideNavigation label="Workspace rail" title="Northwind Studio" sections={SAAS_SECTIONS} defaultCurrentId="inbox" defaultCollapsed shape={args.shape} elevation={args.elevation} />
      </div>
    </Specimen>
  ),
};


// Studio catalog: fixtures are selected through Playground Controls.
const __studioStoryPresets = {
  "Playground": __studioPreset_Playground,
  "SaaS workspace": __studioPreset_SaasWorkspace,
  "Collapsed rail": __studioPreset_CollapsedRail,
};

export const Playground = presetPlayground<Parameters<NonNullable<Story["render"]>>[0]>(
  meta,
  __studioStoryPresets,
  "Playground",
);
