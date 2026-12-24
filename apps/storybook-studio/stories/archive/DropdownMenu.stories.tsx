import { presetPlayground } from "../preset-playground.js";
import { PrimitiveDocsPage } from "../primitive-docs.js";
import { StudioDocsContainer } from "../docs-preview.js";

import type { Meta, StoryObj } from "@storybook/react";
import { useState, type CSSProperties } from "react";
import { DropdownMenu, Icon, type MenuItem } from "@uxms/components-react";
import { Row, Specimen, primitiveArgTypes as schemaArgTypes, schemaBooleanArgs } from "../support.js";

const meta: Meta<typeof DropdownMenu> = {
  tags: ["autodocs"],
  includeStories: ["Playground"],
  title: "Studio/Archive/Overlays and behaviour/Dropdown menu",
  // Pinned to the original id so links, bookmarks and tests survive the move.
  id: "studio-2-primitives-dropdown-menu",
  component: DropdownMenu,
  parameters: { docs: { page: PrimitiveDocsPage, container: StudioDocsContainer }, uxms: { component: "dropdown-menu" } },
  argTypes: { ...(schemaArgTypes("dropdown-menu")) },
  args: { ...(({ ...schemaBooleanArgs("dropdown-menu"), label: "More actions" })) }
};
export default meta;
type Story = StoryObj<typeof meta>;

 const __studioPreset_Playground: Story = {
  render: (args) => (
    <div style={{ minBlockSize: "18rem", padding: "1rem" }}>
      <DropdownMenu {...args} />
    </div>
  ),
};

const FILE_ACTIONS: MenuItem[] = [
  { id: "open", label: "Open", icon: "object.file" },
  { id: "rename", label: "Rename", icon: "action.edit", shortcut: "F2", keyshortcuts: "F2" },
  { id: "share", label: "Copy link", icon: "object.link" },
  { id: "download", label: "Download", icon: "action.download" },
  { id: "move", label: "Move to shared drive", icon: "object.folder", disabled: true },
  { type: "separator" },
  { id: "delete", label: "Delete", icon: "action.delete", danger: true },
];

const CARD: CSSProperties = {
  boxSizing: "border-box",
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  justifyContent: "space-between",
  gap: "0.75rem",
  inlineSize: "100%",
  maxInlineSize: "36rem",
  padding: "1rem",
  border: "1px solid var(--uxms-semantic-color-border-default)",
  borderRadius: "var(--uxms-semantic-radius-surface)",
  background: "var(--uxms-semantic-color-surface-raised)",
};

function FileRow({ open, appearance, size, shape }: { open?: boolean; appearance?: "solid" | "outline" | "ghost"; size?: "sm" | "md" | "lg"; shape?: string }) {
  const [last, setLast] = useState("");
  return (
    <div style={{ display: "grid", gap: "0.5rem", minBlockSize: open ? "22rem" : undefined, alignContent: "start" }}>
      <div style={CARD}>
        <span style={{ display: "inline-flex", alignItems: "center", gap: "0.5rem", minInlineSize: 0, overflowWrap: "anywhere" }}>
          <Icon name="object.file" />
          <span>Quarterly report.pdf</span>
        </span>
        <DropdownMenu label="More actions" iconStart="nav.more" appearance={appearance} size={size} shape={shape} menuAlign="end" items={FILE_ACTIONS} defaultOpen={open} onAction={(_id, item) => setLast(item.label)} />
      </div>
      <p role="status" style={{ margin: 0, color: "var(--uxms-semantic-color-text-secondary)" }}>
        {last ? `Chose “${last}”` : ""}
      </p>
    </div>
  );
}

 const __studioPreset_MoreActions: Story = {
  parameters: { controls: { include: ["appearance", "size", "shape"] } },
  render: (args) => (
    <Specimen
      title="“More actions” menu button"
      note='The button has aria-haspopup="menu" and aria-expanded. Enter, Space or ArrowDown open the menu on its first item and ArrowUp on its last; Escape closes it and returns focus to the button, Tab closes it and moves on, and choosing an item closes it and returns focus. Aligned to the end edge, it flips above when there is no room below.'
    >
      <FileRow appearance={args.appearance} size={args.size} shape={args.shape} open />
    </Specimen>
  ),
};

 const __studioPreset_Appearances: Story = {
  parameters: { controls: { include: ["size", "tone"] } },
  render: (args) => (
    <Specimen title="Appearances" note="The trigger is the core Button, so appearance, size, tone and shape match other buttons; the chevron turns while the menu is open.">
      <Row label="Closed">
        <DropdownMenu size={args.size} tone={args.tone} label="Solid" appearance="solid" />
        <DropdownMenu size={args.size} tone={args.tone} label="Outline" appearance="outline" />
        <DropdownMenu size={args.size} tone={args.tone} label="Ghost" appearance="ghost" />
        <DropdownMenu size={args.size} tone={args.tone} label="Disabled" disabled />
      </Row>
    </Specimen>
  ),
};



// Studio catalog: fixtures are selected through Playground Controls.
const __studioStoryPresets = {
  "Playground": __studioPreset_Playground,
  "More Actions": __studioPreset_MoreActions,
  "Appearances": __studioPreset_Appearances,
};

export const Playground = presetPlayground<Parameters<NonNullable<Story["render"]>>[0]>(
  meta,
  __studioStoryPresets,
  "Playground",
);
