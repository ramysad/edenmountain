import { PrimitiveDocsPage } from "../primitive-docs.js";
import { StudioDocsContainer } from "../docs-preview.js";
import { presetPlayground } from "../preset-playground.js";
import { useState, type ComponentProps } from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { CommandPalette } from "@uxms/components-react";
import { Specimen, schemaBooleanArgs, primitiveArgTypes, hiddenArgTypes } from "../support.js";

const meta = {
  tags: ["autodocs"],
  includeStories: ["Playground"],
  title: "Studio/4 Complex components/Overlays and behaviour/Command palette",
  id: "studio-4-complex-components-command-palette",
  component: CommandPalette,
  parameters: { uxms: { component: "command-palette" }, docs: { page: PrimitiveDocsPage, container: StudioDocsContainer } },
  argTypes: { ...primitiveArgTypes("command-palette") },
  args: { ...schemaBooleanArgs("command-palette"), label: "Command palette", triggerLabel: "Search commands" },
} satisfies Meta<typeof CommandPalette>;
export default meta;
type Story = StoryObj<typeof meta>;

function Workspace(props: ComponentProps<typeof CommandPalette>) {
  const [ran, setRan] = useState("");
  return (
    <div style={{ display: "grid", gap: "1rem", justifyItems: "start" }}>
      <CommandPalette {...props} onSelect={(_id, command) => setRan(command.label)} />
      <p role="status" style={{ margin: 0 }}>
        {ran ? `Ran “${ran}”.` : "Press Ctrl+K (⌘K on macOS) or use the button to open the palette."}
      </p>
    </div>
  );
}

 const __studioPreset_Playground: Story = {
  render: (args) => (
    <div style={{ padding: "1.5rem" }}>
      <Workspace {...args} />
    </div>
  ),
};

 const __studioPreset_Open: Story = {
  name: "Open with Ctrl+K",
  parameters: { controls: { include: ["placeholder", "shape", "elevation"] } },
  render: (args) => (
    <Specimen
      title="Command palette"
      note='Rendered open. Type to filter by name or keyword ("pref" finds Open settings, "cafe" finds Café menu photos); Up/Down wrap through the results, Enter runs the command, Escape clears the search and then closes. The number of results is announced politely; Ctrl+K / ⌘K toggles the palette from anywhere except other text fields.'
    >
      <Workspace defaultOpen placeholder={args.placeholder} shape={args.shape} elevation={args.elevation} />
    </Specimen>
  ),
};


// Studio catalog: fixtures are selected through Playground Controls.
const __studioStoryPresets = {
  "Playground": __studioPreset_Playground,
  "Open with Ctrl+K": __studioPreset_Open,
};

export const Playground = presetPlayground<Parameters<NonNullable<Story["render"]>>[0]>(
  meta,
  __studioStoryPresets,
  "Playground",
);
