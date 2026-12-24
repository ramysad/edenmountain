import { presetPlayground } from "../preset-playground.js";
import { PrimitiveDocsPage } from "../primitive-docs.js";
import { StudioDocsContainer } from "../docs-preview.js";

import type { Meta, StoryObj } from "@storybook/react";
import { useState } from "react";
import { ContextMenu, DropdownMenu, Menu, type MenuItem, type MenuProps } from "@uxms/components-react";
import { Specimen, primitiveArgTypes as schemaArgTypes, schemaBooleanArgs } from "../support.js";

/** How the menu opens. Button and Right-click render DropdownMenu and ContextMenu, which wrap this Menu. */
type MenuTrigger = "inline" | "button" | "context";
type MenuPlaygroundArgs = MenuProps & { trigger?: MenuTrigger };

const meta: Meta<MenuPlaygroundArgs> = {
  tags: ["autodocs"],
  includeStories: ["Playground"],
  title: "Studio/3 Composites/Overlays and behaviour/Menu",
  // Pinned to the original id so links, bookmarks and tests survive the move.
  id: "studio-2-primitives-menu",
  component: Menu,
  parameters: { docs: { page: PrimitiveDocsPage, container: StudioDocsContainer, relatedNote: "Menu items use their own menuitem, menuitemcheckbox and menuitemradio roles with roving focus; wrapping them in Button would change the menu keyboard and accessibility contract." }, uxms: { component: "menu" } },
  argTypes: {
    ...schemaArgTypes("menu"),
    trigger: {
      name: "Trigger",
      description: "How the menu opens: shown inline, from a menu button (DropdownMenu), or by right-clicking a region, Shift+F10 or the Menu key (ContextMenu).",
      options: ["inline", "button", "context"],
      control: { type: "inline-radio", labels: { inline: "Inline", button: "Button", context: "Right-click" } },
      studioSegments: true,
      studioFloatingDropdown: false,
      studioDefaultValue: "inline",
      studioOrder: 0,
      table: { category: "Menu", defaultValue: { summary: "inline" } },
    },
  } as Meta<MenuPlaygroundArgs>["argTypes"],
  args: { ...(({ ...schemaBooleanArgs("menu"), label: "Document actions", trigger: "inline" as MenuTrigger })) }
};
export default meta;
type Story = StoryObj<typeof meta>;

 const __studioPreset_Playground: Story = {
  render: ({ trigger = "inline", ...args }) => {
    const shared = { label: args.label, size: args.size, shape: args.shape, elevation: args.elevation, items: args.items, disabledFocusable: args.disabledFocusable };
    if (trigger === "button") return <div style={{ minBlockSize: "18rem" }}><DropdownMenu {...shared} defaultOpen /></div>;
    if (trigger === "context") return <div style={{ inlineSize: "min(32rem, 100%)" }}><ContextMenu {...shared} style={{ minBlockSize: "18rem" }} /></div>;
    return <Menu {...args} />;
  },
};

const VIEW_ITEMS: MenuItem[] = [
  {
    type: "group",
    label: "Show",
    items: [
      { type: "checkbox", id: "ruler", label: "Ruler", checked: true },
      { type: "checkbox", id: "grid", label: "Grid lines" },
      { type: "checkbox", id: "comments", label: "Comments", checked: true, shortcut: "⌥⌘M", keyshortcuts: "Alt+Meta+M" },
    ],
  },
  { type: "separator" },
  {
    type: "group",
    label: "Zoom",
    items: [
      { type: "radio", id: "fit", label: "Fit to width", checked: true },
      { type: "radio", id: "100", label: "Actual size" },
      { type: "radio", id: "200", label: "200%" },
    ],
  },
];

function MenuWithLog({ size, shape, elevation }: { size?: "sm" | "md" | "lg"; shape?: string; elevation?: string }) {
  const [last, setLast] = useState("Nothing yet");
  return (
    <div style={{ display: "grid", gap: "0.75rem", justifyItems: "start" }}>
      <Menu label="Document actions" size={size} shape={shape} elevation={elevation} onAction={(_id, item) => setLast(item.label)} />
      <p role="status" style={{ margin: 0, color: "var(--uxms-semantic-color-text-secondary)" }}>
        Last action: {last}
      </p>
    </div>
  );
}

 const __studioPreset_Examples: Story = {
  parameters: { controls: { include: ["size", "shape", "elevation"] } },
  render: (args) => (
    <Specimen
      title="Menus"
      note="One tab stop: Arrow Up/Down move and wrap, Home/End jump, typing a letter moves to the next item starting with it, and Enter or Space activates. Disabled items are skipped by default (set disabledFocusable to keep them discoverable, as the APG suggests). Checkbox and radio items expose aria-checked; Space toggles them in place."
    >
      <div className="specimen__grid specimen__grid--wide">
        <section aria-labelledby="menu-actions-title" style={{ display: "grid", gap: "0.5rem", alignContent: "start" }}>
          <h2 id="menu-actions-title" style={{ margin: 0, fontSize: "var(--uxms-semantic-font-size-lg)" }}>
            Actions
          </h2>
          <MenuWithLog size={args.size} shape={args.shape} elevation={args.elevation} />
        </section>
        <section aria-labelledby="menu-view-title" style={{ display: "grid", gap: "0.5rem", alignContent: "start" }}>
          <h2 id="menu-view-title" style={{ margin: 0, fontSize: "var(--uxms-semantic-font-size-lg)" }}>
            View options
          </h2>
          <Menu label="View options" items={VIEW_ITEMS} size={args.size} shape={args.shape} elevation={args.elevation} disabledFocusable />
        </section>
      </div>
    </Specimen>
  ),
};



// Studio catalog: fixtures are selected through Playground Controls.
const __studioStoryPresets = {
  "Playground": __studioPreset_Playground,
  "Examples": __studioPreset_Examples,
};

export const Playground = presetPlayground<Parameters<NonNullable<Story["render"]>>[0]>(
  meta,
  __studioStoryPresets,
  "Playground",
);
