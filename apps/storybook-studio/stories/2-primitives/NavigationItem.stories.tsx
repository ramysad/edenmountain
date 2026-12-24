import { presetPlayground } from "../preset-playground.js";
import { PrimitiveDocsPage } from "../primitive-docs.js";
import { StudioDocsContainer } from "../docs-preview.js";

import type { Meta, StoryObj } from "@storybook/react";
import type { CSSProperties } from "react";
import { Cluster, NavigationItem, Stack } from "@uxms/components-react";
import { Specimen, primitiveArgTypes as schemaArgTypes, schemaBooleanArgs } from "../support.js";

const meta: Meta<typeof NavigationItem> = {
  tags: ["autodocs"],
  includeStories: ["Playground"],
  title: "Studio/2 Primitives/Lists and navigation/Navigation item",
  // Pinned to the original id so links, bookmarks and tests survive the move.
  id: "studio-2-primitives-navigation-item",
  component: NavigationItem,
  parameters: { docs: { page: PrimitiveDocsPage, container: StudioDocsContainer, relatedNote: "The row stays a native anchor or button because the icon, count badge and optional trailing content share one navigation hit target; the count badge itself reuses Badge." }, uxms: { component: "navigation-item" } },
  argTypes: { ...(schemaArgTypes("navigation-item")) },
  args: { ...(({ ...schemaBooleanArgs("navigation-item"), label: "Inbox", iconStart: "object.inbox", href: "#inbox" })) }
};
export default meta;
type Story = StoryObj<typeof meta>;

 const __studioPreset_Playground: Story = {
  render: (args) => (
    <div style={{ maxInlineSize: "17rem" }}>
      <NavigationItem {...args} />
    </div>
  ),
};

const PANEL: CSSProperties = {
  boxSizing: "border-box",
  padding: "var(--uxms-semantic-space-inset-sm)",
  border: "1px solid var(--uxms-semantic-color-border-default)",
  borderRadius: "var(--uxms-semantic-radius-surface)",
  background: "var(--uxms-semantic-color-surface-raised)",
};

 const __studioPreset_Sidebar: Story = {
  parameters: { controls: { include: ["tone", "shape"] } },
  render: (args) => (
    <Specimen
      title="Side navigation"
      note='Each row is one link; the current page is aria-current="page" with a start-edge indicator that survives forced colours. Counts are read with their meaning ("Inbox 12 unread"). Collapsed rows keep the label as hidden text and a title.'
    >
      <Cluster align="start" gap="spacing.lg">
        <nav aria-label="Workspace" style={{ ...PANEL, maxInlineSize: "17rem" }}>
          <Stack as="ul" gap="spacing.xs">
            <li>
              <NavigationItem tone={args.tone} shape={args.shape} href="#dashboard" label="Dashboard" iconStart="object.dashboard" />
            </li>
            <li>
              <NavigationItem tone={args.tone} shape={args.shape} href="#inbox" label="Inbox" iconStart="object.inbox" count={12} countLabel="unread" selected />
            </li>
            <li>
              <NavigationItem tone={args.tone} shape={args.shape} href="#projects" label="Projects" iconStart="object.folder" />
              <Stack as="ul" gap="spacing.xs" aria-label="Projects">
                <li>
                  <NavigationItem tone={args.tone} shape={args.shape} href="#website" label="Website redesign" iconStart="none" depth={1} />
                </li>
                <li>
                  <NavigationItem tone={args.tone} shape={args.shape} href="#mobile" label="Mobile app" iconStart="none" depth={1} count={3} countLabel="open tasks" />
                </li>
              </Stack>
            </li>
            <li>
              <NavigationItem tone={args.tone} shape={args.shape} href="#reports" label="Reports" iconStart="object.chart" />
            </li>
            <li>
              <NavigationItem tone={args.tone} shape={args.shape} href="#team" label="Team" iconStart="object.team" />
            </li>
            <li>
              <NavigationItem tone={args.tone} shape={args.shape} href="#billing" label="Billing (admins only)" iconStart="object.lock" disabled />
            </li>
          </Stack>
        </nav>
        <nav aria-label="Workspace (collapsed)" style={PANEL}>
          <Stack as="ul" gap="spacing.xs">
            <li>
              <NavigationItem tone={args.tone} shape={args.shape} href="#dashboard-c" label="Dashboard" iconStart="object.dashboard" collapsed />
            </li>
            <li>
              <NavigationItem tone={args.tone} shape={args.shape} href="#inbox-c" label="Inbox" iconStart="object.inbox" collapsed count={12} countLabel="unread" selected />
            </li>
            <li>
              <NavigationItem tone={args.tone} shape={args.shape} href="#projects-c" label="Projects" iconStart="object.folder" collapsed />
            </li>
            <li>
              <NavigationItem tone={args.tone} shape={args.shape} href="#reports-c" label="Reports" iconStart="object.chart" collapsed />
            </li>
          </Stack>
        </nav>
      </Cluster>
    </Specimen>
  ),
};



// Studio catalog: fixtures are selected through Playground Controls.
const __studioStoryPresets = {
  "Playground": __studioPreset_Playground,
  "Sidebar": __studioPreset_Sidebar,
};

export const Playground = presetPlayground<Parameters<NonNullable<Story["render"]>>[0]>(
  meta,
  __studioStoryPresets,
  "Playground",
);
