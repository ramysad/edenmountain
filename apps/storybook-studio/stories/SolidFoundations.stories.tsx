import type { Meta, StoryObj } from "@storybook/react";
import { NativeShowcase, nativeColorControls, nativeFoundationControls, nativeShowcaseGlobals, type NativeShowcaseArgs, type NativeShowcaseView } from "./native-showcase.js";
import type { FoundationFamily } from "@uxms/token-registry";
import { foundationDocs } from "./story-docs.js";

const meta = {
  title: "Design Systems/Solid/Foundations",
  tags: ["autodocs"],
  parameters: { uxms: { system: "solid" }, controls: { disable: true } },
} satisfies Meta;
export default meta;
type Story = StoryObj<NativeShowcaseArgs>;

const foundation = (category: NonNullable<NativeShowcaseView["category"]>, families: readonly FoundationFamily[] = [], uxms: Record<string, unknown> = {}): Story => {
  const controls = nativeFoundationControls("solid", families);
  return {
  ...foundationDocs("solid", category),
  argTypes: controls.argTypes,
  parameters: { ...foundationDocs("solid", category).parameters, uxms: { system: "solid", ...uxms }, controls: controls.parameters.controls },
  render: (args, { globals }) => <NativeShowcase systemId="solid" view={{ section: "Foundations", category }} args={nativeShowcaseGlobals(args)} globals={globals} />,
  };
};

export const Typography = foundation("Typography", [], { typographyControls: true });
const colors = nativeColorControls("solid");
export const Colors: Story = {
  ...foundation("Colors"),
  args: colors.args,
  argTypes: colors.argTypes,
  parameters: { ...foundationDocs("solid", "Colors").parameters, controls: colors.controls },
  render: (args, { globals }) => <NativeShowcase systemId="solid" view={{ section: "Foundations", category: "Colors" }} args={args} globals={globals} />,
};
export const Spacing = foundation("Spacing", ["spacing"]);
export const Radius = foundation("Radius", ["radius"]);
export const Borders = foundation("Borders", ["border", "focus"]);
export const Shadows = foundation("Shadows", ["elevation"]);
export const Overlays = foundation("Overlays");
export const SourceInventory = { ...foundation("Source tokens"), name: "Source inventory" };
