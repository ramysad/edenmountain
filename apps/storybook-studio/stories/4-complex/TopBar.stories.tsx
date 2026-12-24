import { PrimitiveDocsPage } from "../primitive-docs.js";
import { StudioDocsContainer } from "../docs-preview.js";
import { presetPlayground } from "../preset-playground.js";
import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { IconButton, TopBar } from "@uxms/components-react";
import { Specimen, schemaBooleanArgs, primitiveArgTypes, hiddenArgTypes } from "../support.js";

const meta = {
  tags: ["autodocs"],
  includeStories: ["Playground"],
  title: "Studio/4 Complex components/Lists and navigation/Top bar",
  id: "studio-4-complex-components-top-bar",
  component: TopBar,
  parameters: { uxms: { component: "top-bar" }, docs: { page: PrimitiveDocsPage, container: StudioDocsContainer, previewLayout: "rows" } },
  argTypes: { ...primitiveArgTypes("top-bar") },
  args: { ...schemaBooleanArgs("top-bar"), label: "Primary", title: "Acme Cloud", count: 3 },
} satisfies Meta<typeof TopBar>;
export default meta;
type Story = StoryObj<typeof meta>;

 const __studioPreset_Playground: Story = {
  render: (args) => (
    <div style={{ minBlockSize: "22rem" }}>
      <TopBar {...args} />
    </div>
  ),
};

const LINKS = [
  { id: "home", label: "Home", href: "#home" },
  { id: "projects", label: "Projects", href: "#projects" },
  { id: "clients", label: "Clients", href: "#clients" },
  { id: "reports", label: "Reports", href: "#reports" },
  { id: "billing", label: "Billing", href: "#billing" },
];

function Workspace({ narrow }: { narrow?: boolean }) {
  const [current, setCurrent] = useState("projects");
  const [unread, setUnread] = useState(4);
  const [last, setLast] = useState("");
  return (
    <div style={{ display: "grid", gap: "1rem", maxInlineSize: narrow ? "22rem" : undefined, minBlockSize: "20rem", alignContent: "start" }}>
      <TopBar
        label={narrow ? "Primary (narrow)" : "Primary"}
        title="Northwind Studio"
        links={LINKS}
        currentId={current}
        onNavigate={(id, _link, event) => {
          event.preventDefault();
          setCurrent(id);
        }}
        showSearch
        searchLabel={narrow ? "Search the workspace (narrow)" : "Search the workspace"}
        count={unread}
        onNotificationsClick={() => setUnread(0)}
        user={{ name: "Dana Kim", email: "dana.kim@northwind.example" }}
        onUserAction={(id) => setLast(id)}
      />
      <p role="status" style={{ margin: 0, paddingInline: "1rem" }}>
        {last ? `Chose “${last}” from the account menu.` : `Current page: ${LINKS.find((link) => link.id === current)?.label}.`}
      </p>
    </div>
  );
}

 const __studioPreset_Desktop: Story = {
  parameters: { controls: { include: [] } },
  render: () => (
    <Specimen
      title="Application top bar"
      note='The current link carries aria-current="page" and an underline that survives forced colours. Notifications reads "Notifications, 4 unread"; the avatar is a menu button (Enter, Space or ArrowDown open it, Escape returns focus). Below 48rem of width the links move behind a "Menu" disclosure button.'
    >
      <Workspace />
    </Specimen>
  ),
};

 const __studioPreset_Narrow: Story = {
  name: "Narrow width",
  parameters: { controls: { include: [] } },
  render: () => (
    <Specimen title="Narrow top bar" note='In a 22rem container the links collapse behind "Menu" (aria-expanded, aria-controls); the list opens below the bar, Escape closes it and returns focus to the button. Search moves to its own row.'>
      <Workspace narrow />
    </Specimen>
  ),
};

 const __studioPreset_CustomActions: Story = {
  name: "Custom actions",
  parameters: { controls: { include: ["sticky", "elevation"] } },
  render: (args) => (
    <Specimen title="Custom actions" note="The actions slot replaces the notifications button; any icon buttons keep their own accessible names. Without a user the account menu is omitted.">
      <TopBar
        label="Documentation"
        title="Acme Docs"
        brandHref="#docs-home"
        links={[
          { id: "guides", label: "Guides", href: "#guides" },
          { id: "api", label: "API reference", href: "#api" },
          { id: "changelog", label: "Changelog", href: "#changelog" },
        ]}
        defaultCurrentId="api"
        showSearch={false}
        sticky={args.sticky}
        elevation={args.elevation}
        user={null}
        actions={
          <>
            <IconButton iconStart="status.help" label="Help" appearance="ghost" />
            <IconButton iconStart="action.settings" label="Preferences" appearance="ghost" />
          </>
        }
      />
    </Specimen>
  ),
};


// Studio catalog: fixtures are selected through Playground Controls.
const __studioStoryPresets = {
  "Playground": __studioPreset_Playground,
  "Desktop": __studioPreset_Desktop,
  "Narrow width": __studioPreset_Narrow,
  "Custom actions": __studioPreset_CustomActions,
};

export const Playground = presetPlayground<Parameters<NonNullable<Story["render"]>>[0]>(
  meta,
  __studioStoryPresets,
  "Playground",
);
