import { PrimitiveDocsPage } from "../primitive-docs.js";
import { StudioDocsContainer } from "../docs-preview.js";
import { presetPlayground } from "../preset-playground.js";
import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { EdenMainNavigation, IconButton, MainNavigation, StudioProvider, DEFAULT_MAIN_NAVIGATION_ITEMS } from "@uxms/components-react";
import type { MainNavigationProps } from "@uxms/components-react";
import { Specimen, schemaBooleanArgs, primitiveArgTypes } from "../support.js";

const meta = {
  tags: ["autodocs"],
  includeStories: ["Playground"],
  title: "Studio/4 Complex components/Lists and navigation/Main navigation",
  id: "studio-4-complex-components-main-navigation",
  component: MainNavigation,
  parameters: { uxms: { component: "main-navigation" }, docs: { page: PrimitiveDocsPage, container: StudioDocsContainer, previewLayout: "rows" } },
  argTypes: { ...primitiveArgTypes("main-navigation") },
  args: { ...schemaBooleanArgs("main-navigation"), label: "Main", title: "Logoipsum", secondaryActionLabel: "Sign in", actionLabel: "Get started" },
} satisfies Meta<typeof MainNavigation>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Room below the bar for dropdowns and the mega menu. */
const frame = { minBlockSize: "26rem" };
function NavigationPreview(args: MainNavigationProps) {
  return <div data-navigation-preview-backdrop={args.transparent || undefined} style={{ ...frame, background: args.transparent ? "var(--uxms-semantic-color-popup-surface)" : undefined }}>
    <MainNavigation {...args} />
  </div>;
}
const __studioPreset_Playground: Story = {
  render: (args) => <NavigationPreview {...args} />,
};

function Website({ narrow }: { narrow?: boolean }) {
  const [current, setCurrent] = useState("pricing");
  const label = DEFAULT_MAIN_NAVIGATION_ITEMS.flatMap((item) => [item, ...(item.children ?? []), ...(item.sections ?? []).flatMap((section) => section.links)]).find((link) => link.id === current)?.label ?? current;
  return (
    <div style={{ display: "grid", gap: "1rem", maxInlineSize: narrow ? "22rem" : undefined, ...frame, alignContent: "start" }}>
      <MainNavigation
        label={narrow ? "Main (narrow)" : "Main"}
        title="Logoipsum"
        currentId={current}
        onNavigate={(id, _link, event) => {
          event.preventDefault();
          setCurrent(id);
        }}
        searchStyle="field"
        searchLabel={narrow ? "Search the site (narrow)" : "Search the site"}
        showUtilityLinks
        utilityLinksInBar
        showUtilityActions
        utilityActionsInBar
        utilityLabel={narrow ? "Utility (narrow)" : "Utility"}
        secondaryActionLabel="Sign in"
        actionLabel="Book a demo"
      />
      <p role="status" style={{ margin: 0, paddingInline: "1rem" }}>
        Current page: {label}.
      </p>
    </div>
  );
}

const __studioPreset_Website: Story = {
  name: "Website",
  parameters: { controls: { include: [] } },
  render: () => (
    <Specimen
      title="Website navigation"
      note='Products opens a mega menu of link columns with a featured card; Solutions and Resources open a dropdown. Rollover opens desktop submenus; click and keyboard activation work too. Each is a disclosure button (one open at a time): Escape closes it and returns focus to the button, as do clicking outside and tabbing out. The current page carries aria-current="page"; the optional section indicator sits at the bottom of the bar.'
    >
      <Website />
    </Specimen>
  ),
};

const __studioPreset_Centered: Story = {
  name: "Centered links",
  args: { linkAlign: "center", secondaryActionLabel: "Sign in", actionLabel: "Sign up" },
  parameters: { controls: { include: ["linkAlign", "searchStyle", "secondaryActionLabel", "actionLabel"] } },
  render: (args) => <NavigationPreview {...args} />,
};

const __studioPreset_TwoRows: Story = {
  name: "Two rows with utility bar",
  args: { barLayout: "stacked", showUtilityLinks: true, utilityLinksInBar: true, showUtilityActions: true, utilityActionsInBar: true, utilityBarDark: true, searchStyle: "button", secondaryActionLabel: "", actionLabel: "Get started" },
  parameters: { controls: { include: ["barLayout", "linkAlign", "uppercase", "searchStyle", "showUtilityLinks", "utilityLinksInBar", "showUtilityActions", "utilityActionItems", "utilityActionsInBar", "utilityBarDark", "actionLabel"] } },
  render: (args) => <NavigationPreview {...args} />,
};

const __studioPreset_UtilityRow: Story = {
  name: "Utility links on the main row",
  args: { barLayout: "single", showUtilityLinks: true, showUtilityActions: true, uppercase: true, secondaryActionLabel: "", actionLabel: "Get started" },
  parameters: { controls: { include: ["barLayout", "uppercase", "searchStyle", "showUtilityLinks", "utilityLinksInBar", "showUtilityActions", "utilityActionItems", "utilityActionsInBar", "utilityBarDark", "secondaryActionLabel", "actionLabel"] } },
  render: (args) => <NavigationPreview {...args} />,
};

const __studioPreset_Narrow: Story = {
  name: "Narrow width",
  parameters: { controls: { include: [] } },
  render: () => (
    <Specimen title="Narrow navigation" note='In a 22rem container the logo mark, call to action and "Menu" share the bar. Menu (aria-expanded, aria-controls) opens the search, links, the utility actions, Sign in and the utility links below it; groups and mega menu sections expand in place. Escape closes the panel and returns focus to Menu.'>
      <Website narrow />
    </Specimen>
  ),
};

const __studioPreset_CustomActions: Story = {
  name: "Custom actions",
  parameters: { controls: { include: ["sticky", "elevation"] } },
  render: (args) => (
    <Specimen title="Links only, with extra actions" note="Items without children are plain links. The actions slot adds buttons before the actions; icon buttons keep their own accessible names.">
      <MainNavigation
        label="Documentation"
        title="Logoipsum Docs"
        brandHref="#docs-home"
        items={[
          { id: "guides", label: "Guides", href: "#guides" },
          { id: "api", label: "API reference", href: "#api" },
          { id: "changelog", label: "Changelog", href: "#changelog" },
        ]}
        defaultCurrentId="api"
        sticky={args.sticky}
        elevation={args.elevation}
        secondaryActionLabel=""
        actionLabel="Sign in"
        actions={<IconButton iconStart="status.help" label="Help" appearance="ghost" />}
      />
    </Specimen>
  ),
};

// Studio catalog: fixtures are selected through Playground Controls.
const __studioStoryPresets = {
  "Eden Mountain": {
    parameters: { controls: { include: [] } },
    render: () => (
      <StudioProvider theme="eden-mountain">
        <div data-eden-navigation-example style={{ blockSize: "36rem", overflowY: "auto", background: "var(--uxms-brand-accent-900)" }}>
          <div style={{ minBlockSize: "110rem" }}>
            <EdenMainNavigation
              logoSrc={new URL("../../../../src/assets/brand/logo-h.svg", import.meta.url).href}
              logoMarkSrc={new URL("../../../../src/assets/brand/logomark.svg", import.meta.url).href}
            />
          </div>
        </div>
      </StudioProvider>
    ),
  } satisfies Story,
  "Scrolling page": {
    args: { sticky: true, hideOnScroll: true, transparent: true },
    render: (args) => <div style={{ blockSize: "36rem", overflowY: "auto", background: "var(--uxms-semantic-color-popup-surface)", position: "relative" }}>
      <div style={{ minBlockSize: "120rem" }}>
        <MainNavigation {...args} />
        <p style={{ padding: "2rem", color: "var(--uxms-semantic-color-text-on-media)" }}>Scroll down past 400px to hide the navigation. Scroll up to reveal it.</p>
      </div>
    </div>,
  } satisfies Story,
  "Playground": __studioPreset_Playground,
  "Website": __studioPreset_Website,
  "Centered links": __studioPreset_Centered,
  "Two rows with utility bar": __studioPreset_TwoRows,
  "Utility links on the main row": __studioPreset_UtilityRow,
  "Narrow width": __studioPreset_Narrow,
  "Custom actions": __studioPreset_CustomActions,
};

export const Playground = presetPlayground<Parameters<NonNullable<Story["render"]>>[0]>(
  meta,
  __studioStoryPresets,
  "Eden Mountain",
);
