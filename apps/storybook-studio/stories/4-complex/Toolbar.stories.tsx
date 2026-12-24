import { presetPlayground } from "../preset-playground.js";
import { PrimitiveDocsPage } from "../primitive-docs.js";
import { StudioDocsContainer } from "../docs-preview.js";
import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { Textarea, Toolbar, type ToolbarItem } from "@uxms/components-react";
import { Specimen, primitiveArgTypes, schemaBooleanArgs } from "../support.js";

const meta = {
  tags: ["autodocs"],
  includeStories: ["Playground"],
  title: "Studio/4 Complex components/Actions/Toolbar",
  id: "studio-4-complex-components-toolbar",
  component: Toolbar,
  parameters: {
    uxms: { component: "toolbar" },
    docs: { page: PrimitiveDocsPage, container: StudioDocsContainer, previewLayout: "rows" },
  },
  argTypes: primitiveArgTypes("toolbar"),
  args: { ...schemaBooleanArgs("toolbar"), label: "Text formatting" },
} satisfies Meta<typeof Toolbar>;
export default meta;
type Story = StoryObj<typeof meta>;

 const __studioPreset_Playground: Story = {
  render: (args, context) => (
    <div style={{ padding: context.viewMode === "docs" ? "1.5rem" : "3rem 1.5rem 12rem", maxInlineSize: "48rem", marginInline: context.viewMode === "docs" ? "auto" : undefined }}>
      <Toolbar {...args} />
    </div>
  ),
};

function Editor({ width, label }: { width: string; label: string }) {
  const [pressed, setPressed] = useState<Record<string, boolean>>({ bold: true });
  const [last, setLast] = useState("");
  const active = Object.entries(pressed)
    .filter(([, on]) => on)
    .map(([id]) => id);
  return (
    <div style={{ display: "grid", gap: "0.75rem", maxInlineSize: width, paddingBlockStart: "2.5rem" }}>
      <Toolbar
        label={label}
        pressed={pressed}
        onPressedChange={(_id, _value, next) => setPressed(next)}
        onAction={setLast}
      />
      <Textarea label={`Release notes (${label.toLowerCase()})`} rows={4} defaultValue="Version 4.2 adds saved views and faster exports." />
      <p role="status" style={{ margin: 0 }}>
        {`Formatting: ${active.length ? active.join(", ") : "none"}${last ? ` · last action: ${last}` : ""}`}
      </p>
    </div>
  );
}

 const __studioPreset_EditorToolbar: Story = {
  name: "Editor toolbar",
  parameters: { controls: { include: [] } },
  render: () => (
    <Specimen
      title="Editor toolbar"
      note="One tab stop: Left/Right move between controls (mirrored in right-to-left), Home/End jump to the ends, Space or Enter activate. Toggles expose aria-pressed; Align is a menu button (Down opens it). In the narrow editor the controls that do not fit move into the More menu, where toggles become checkable items."
    >
      <div style={{ display: "grid", gap: "2rem" }}>
        <Editor width="44rem" label="Text formatting" />
        <Editor width="15rem" label="Compact formatting" />
      </div>
    </Specimen>
  ),
};

const DRAWING_TOOLS: ToolbarItem[] = [
  { type: "toggle", id: "select", label: "Select", icon: "action.drag", pressed: true },
  { type: "toggle", id: "comment", label: "Comment", icon: "object.mail" },
  { type: "separator", id: "zoom" },
  { id: "zoom-in", label: "Zoom in", icon: "action.add" },
  { id: "zoom-out", label: "Zoom out", icon: "action.remove" },
  { type: "separator", id: "more" },
  { type: "menu", id: "export", label: "Export", icon: "action.download", items: [{ id: "png", label: "PNG image" }, { id: "svg", label: "SVG vector" }, { id: "pdf", label: "PDF document" }] },
];

 const __studioPreset_Vertical: Story = {
  parameters: { controls: { include: ["size", "shape"] } },
  render: (args) => (
    <Specimen title="Vertical tool palette" note="With a vertical axis, Up/Down move between tools (and do not open the Export menu button; Enter or Space do). Tooltips appear at the end side.">
      <div style={{ paddingBlockEnd: "8rem" }}>
        <Toolbar label="Canvas tools" axis="vertical" size={args.size} shape={args.shape} items={DRAWING_TOOLS} />
      </div>
    </Specimen>
  ),
};


// Studio catalog: fixtures are selected through Playground Controls.
const __studioStoryPresets = {
  "Playground": __studioPreset_Playground,
  "Editor toolbar": __studioPreset_EditorToolbar,
  "Vertical": __studioPreset_Vertical,
};

export const Playground = presetPlayground<Parameters<NonNullable<Story["render"]>>[0]>(
  meta,
  __studioStoryPresets,
  "Playground",
);
