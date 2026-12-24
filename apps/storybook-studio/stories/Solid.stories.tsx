import type { Meta, StoryObj } from "@storybook/react";
import { NativeShowcase, nativeShowcaseGlobals } from "./native-showcase.js";

const meta = {
  title: "Design Systems/Solid",
  parameters: { uxms: { system: "solid" }, controls: { disable: true } },
} satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

export const Overview: Story = { render: (args, { globals }) => <NativeShowcase systemId="solid" view={{ section: "Overview" }} args={nativeShowcaseGlobals(args)} globals={globals} /> };
export const Patterns: Story = { render: (args, { globals }) => <NativeShowcase systemId="solid" view={{ section: "Patterns" }} args={nativeShowcaseGlobals(args)} globals={globals} /> };
export const Review: Story = { render: (args, { globals }) => <NativeShowcase systemId="solid" view={{ section: "Review" }} args={nativeShowcaseGlobals(args)} globals={globals} /> };
