import type { Meta, StoryObj } from "@storybook/react";
import { NativeShowcase, nativeButtonArgTypes, nativeDefaultArgs, type NativeShowcaseArgs } from "./native-showcase.js";
import { componentDocs } from "./story-docs.js";

const docs = componentDocs("solid", "Button");
const meta: Meta<NativeShowcaseArgs> = {
  title: "Design Systems/Solid/Components/Button",
  tags: ["autodocs"],
  ...docs,
  parameters: { ...docs.parameters, uxms: { system: "solid", component: "button" } },
  args: { ...nativeDefaultArgs("button"), example: "" },
  argTypes: { ...nativeButtonArgTypes("solid"), example: { name: "Example", options: ["", "appearances", "sizes", "padding", "contexts", "icons", "states", "content"], control: { type: "select", labels: { "": "Playground", appearances: "Appearances", sizes: "Sizes", padding: "Padding", contexts: "Contexts", icons: "Icons", states: "States", content: "Content and RTL" } }, table: { category: "Preview" } } },
};
export default meta;
type Story = StoryObj<NativeShowcaseArgs>;

export const Playground: Story = {
  render: (args, { globals }) => <NativeShowcase systemId="solid" view={{ section: "Components", component: "Button", variant: args.example ?? "" }} args={args} globals={globals} />,
};
