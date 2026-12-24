import { presetPlayground } from "./preset-playground.js";
import { PrimitiveDocsPage } from "./primitive-docs.js";
import { StudioDocsContainer } from "./docs-preview.js";
import type { Meta, StoryObj } from "@storybook/react";
import { Tabs } from "@uxms/components-react";
import { Specimen, primitiveArgTypes as schemaArgTypes, schemaBooleanArgs } from "./support.js";

const ITEMS = [
  { id: "overview", label: "Overview", icon: "status.info", content: <p>Highlights for this quarter.</p> },
  { id: "activity", label: "Activity", icon: "object.calendar", content: <p>Recent changes across the workspace.</p> },
  { id: "members", label: "Members", icon: "object.user", content: <p>People with access.</p> },
  { id: "billing", label: "Billing", icon: "object.lock", content: <p>Billing is managed by your organisation.</p>, disabled: true },
  { id: "settings", label: "Settings", icon: "action.settings", content: <p>Workspace preferences.</p> },
];

const meta = {
  tags: ["autodocs"],
  includeStories: ["Playground"],
  title: "Studio/3 Composites/Lists and navigation/Tabs",
  // Pinned to the original id so links, bookmarks and tests survive the move.
  id: "studio-2-primitives-tabs",
  component: Tabs,
  parameters: { docs: { page: PrimitiveDocsPage, container: StudioDocsContainer, previewLayout: "rows" }, uxms: { component: "tabs" } },
  argTypes: schemaArgTypes("tabs"),
  args: { ...schemaBooleanArgs("tabs"), label: "Workspace", items: ITEMS },
} satisfies Meta<typeof Tabs>;
export default meta;
type Story = StoryObj<typeof meta>;

 const __studioPreset_Playground: Story = {};

 const __studioPreset_Variants: Story = {
  parameters: { controls: { include: ["size", "tone"] } },
  render: (args) => (
    <Specimen title="Variants and adaptive navigation" note="Arrow keys follow the reading direction; Home/End jump; disabled tabs are skipped. The narrow example has under 24rem, so it becomes a native select.">
      {(["line", "pill", "enclosed"] as const).map((variant) => (
        <div key={variant} style={{ marginBlockEnd: "1.5rem" }}>
          <Tabs {...args} tabsVariant={variant} label={`Workspace (${variant})`} />
        </div>
      ))}
      <div style={{ maxInlineSize: "20rem" }}>
        <Tabs {...args} adaptive label="Workspace (narrow)" />
      </div>
    </Specimen>
  ),
};


// Studio catalog: fixtures are selected through Playground Controls.
const __studioStoryPresets = {
  "Playground": __studioPreset_Playground,
  "Variants": __studioPreset_Variants,
};

export const Playground = presetPlayground<Parameters<NonNullable<Story["render"]>>[0]>(
  meta,
  __studioStoryPresets,
  "Playground",
);
