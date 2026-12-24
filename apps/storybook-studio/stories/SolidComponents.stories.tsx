import type { Meta, StoryObj } from "@storybook/react";
import { NativeShowcase, nativeComponentArgTypes, type NativeShowcaseArgs } from "./native-showcase.js";

const meta = {
  includeStories: [],
  title: "Design Systems/Solid/Components/Native catalog",
  parameters: { uxms: { system: "solid" }, controls: { disable: true } },
} satisfies Meta;
export default meta;
type Story = StoryObj<NativeShowcaseArgs>;

const component = (name: string): Story => ({ args: { ...(name === "Icon button" || name === "Button group" ? { previewState: "none" as const } : {}), ...(name === "Typography" ? { example: "" } : {}) }, argTypes: nativeComponentArgTypes("solid", name), parameters: { controls: { disable: false } }, render: (args, { globals }) => <NativeShowcase systemId="solid" view={{ section: "Components", component: name, variant: args.example ?? "" }} args={args} globals={globals} /> });
export const ButtonGroup = { ...component("Button group"), name: "Button group" };
export const IconButton = { ...component("Icon button"), name: "Icon button" };
export const Icon = component("Icon");
export const Typography = component("Typography");
