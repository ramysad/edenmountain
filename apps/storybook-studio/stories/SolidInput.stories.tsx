import type { Meta, StoryObj } from "@storybook/react";
import { NativeShowcase, nativeDefaultArgs, nativeInputArgTypes, type NativeShowcaseArgs } from "./native-showcase.js";
import { componentDocs } from "./story-docs.js";

const docs = componentDocs("solid", "Input");
const meta: Meta<NativeShowcaseArgs> = {
  title: "Design Systems/Solid/Components/Input",
  tags: ["autodocs"],
  ...docs,
  parameters: { ...docs.parameters, uxms: { system: "solid", component: "input" } },
  args: { ...nativeDefaultArgs("input"), example: "" },
  argTypes: { ...nativeInputArgTypes("solid"), example: { name: "Example", options: ["", "field-states", "field-sizes", "field-icons", "direction", "accessibility"], control: { type: "inline-radio", labels: { "": "Playground", "field-states": "States", "field-sizes": "Sizes and padding", "field-icons": "Icons", direction: "Direction", accessibility: "Accessibility" } }, table: { category: "Preview" } } },
};
export default meta;
type Story = StoryObj<NativeShowcaseArgs>;

export const Playground: Story = {
  render: (args, { globals }) => <NativeShowcase systemId="solid" view={{ section: "Components", component: "Input", variant: args.example ?? "" }} args={args} globals={globals} />,
};
