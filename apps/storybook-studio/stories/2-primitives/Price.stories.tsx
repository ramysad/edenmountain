import { PrimitiveDocsPage } from "../primitive-docs.js";
import { StudioDocsContainer } from "../docs-preview.js";

import type { Meta, StoryObj } from "@storybook/react";
import { Price, type PriceProps } from "@uxms/components-react";
import { primitiveArgTypes, schemaBooleanArgs } from "../support.js";

const meta: Meta<typeof Price> = {
  tags: ["autodocs"],
  includeStories: ["Playground"],
  title: "Studio/2 Primitives/Display/Price",
  id: "studio-2-primitives-price",
  component: Price,
  parameters: {
    uxms: { component: "price" },
    docs: {
      page: PrimitiveDocsPage,
      container: StudioDocsContainer,
      relatedNote: "Price formats currency and numbers with Intl for the supplied locale. Optional original and per-unit amounts are validated before display; this component does not calculate discounts or billing periods.",
    },
  },
  argTypes: { ...primitiveArgTypes("price") },
  args: { ...schemaBooleanArgs("price") },
};

export default meta;
type Story = StoryObj<PriceProps>;

export const Playground: Story = {
  render: (args) => <Price {...args} />,
};
