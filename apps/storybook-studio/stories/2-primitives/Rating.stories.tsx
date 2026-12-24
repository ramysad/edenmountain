import { PrimitiveDocsPage } from "../primitive-docs.js";
import { StudioDocsContainer } from "../docs-preview.js";

import type { Meta, StoryObj } from "@storybook/react";
import { Rating, type RatingProps } from "@uxms/components-react";
import { primitiveArgTypes } from "../support.js";

const meta: Meta<typeof Rating> = {
  tags: ["autodocs"],
  includeStories: ["Playground"],
  title: "Studio/2 Primitives/Display/Rating",
  id: "studio-2-primitives-rating",
  component: Rating,
  parameters: {
    uxms: { component: "rating" },
    docs: {
      page: PrimitiveDocsPage,
      container: StudioDocsContainer,
      relatedNote: "Rating is read-only. It displays the numeric score and an optional localized review count; it does not collect or submit a rating.",
    },
  },
  argTypes: { ...primitiveArgTypes("rating") },
  args: { ratingValue: 4.8, reviewCount: 128, reviewLabel: "reviews", locale: "en-US" },
};

export default meta;
type Story = StoryObj<RatingProps>;

export const Playground: Story = {
  render: (args) => <Rating {...args} />,
};
