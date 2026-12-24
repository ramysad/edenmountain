import { presetPlayground } from "../preset-playground.js";
import { PrimitiveDocsPage } from "../primitive-docs.js";
import { StudioDocsContainer } from "../docs-preview.js";

import type { Meta, StoryObj } from "@storybook/react";
import { ProductCard, type ProductCardProps } from "@uxms/components-react";
import { primitiveArgTypes, schemaBooleanArgs } from "../support.js";

const meta: Meta<typeof ProductCard> = {
  tags: ["autodocs"],
  includeStories: ["Playground"],
  title: "Studio/3 Composites/Display/Card/Product card",
  id: "studio-3-composites-display-card-product-card",
  component: ProductCard,
  parameters: {
    uxms: { component: "product-card" },
    docs: {
      page: PrimitiveDocsPage,
      container: StudioDocsContainer,
      relatedNote: "The product name is a descriptive Link, separate from the optional save Icon button and Add to cart Button. Tag chips sit beneath the title; the description leads to a footer pairing a labelled Price with the purchase action. The price label is plain text, not a form label. The content panel has no separate rounded corners. The save toggle is local unless the application controls it through onFavoriteChange; this preview does not save to a wishlist service. Rating and review count stay hidden unless verified data is supplied; price formatting never invents discounts or availability.",
    },
  },
  argTypes: { ...primitiveArgTypes("product-card") },
  args: {
    ...schemaBooleanArgs("product-card"),
    name: "Everyday travel mug",
    productHref: "#product",
    brand: "",
    productDescription: "Keep your daily ritual warm, wherever the day takes you. A reusable, insulated mug made for life on the move.",
    mediaAspect: "4:3",
    showChips: true,
    chips: "[{\"id\":\"capacity\",\"label\":\"350 ml\"},{\"id\":\"material\",\"label\":\"Stainless steel\"}]",
    showProductFavorite: true,
    amount: 24,
    currency: "USD",
    locale: "en-US",
    productAttributes: "[{\"id\":\"material\",\"label\":\"Stainless steel\"},{\"id\":\"care\",\"label\":\"Dishwasher safe\"}]",
    productActionLabel: "Add to cart",
  },
  render: (args) => (
    <div style={{ maxInlineSize: 360 }}>
      <ProductCard {...args} />
    </div>
  ),
};

export default meta;
type Story = StoryObj<ProductCardProps>;

const __studioPreset_Playground: Story = {};
const __studioStoryPresets = { Playground: __studioPreset_Playground };

export const Playground = presetPlayground<Parameters<NonNullable<Story["render"]>>[0]>(
  meta,
  __studioStoryPresets,
  "Playground",
);
