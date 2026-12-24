import { PrimitiveDocsPage } from "../primitive-docs.js";
import { StudioDocsContainer } from "../docs-preview.js";

import type { Meta, StoryObj } from "@storybook/react";
import { Badge } from "@uxms/components-react";
import { densityArgTypes, primitiveArgTypes as schemaArgTypes, schemaBooleanArgs } from "../support.js";

const meta: Meta<typeof Badge> = {
  tags: ["autodocs"],
  includeStories: ["Playground"],
  title: "Studio/2 Primitives/Display/Badge",
  // Pinned to the original id so links, bookmarks and tests survive the move.
  id: "studio-2-primitives-badge",
  component: Badge,
  parameters: { uxms: { component: "badge" }, docs: { page: PrimitiveDocsPage, container: StudioDocsContainer } },
  argTypes: {
    ...schemaArgTypes("badge"),
    ...densityArgTypes(),
  },
  args: { ...(({ ...schemaBooleanArgs("badge"), label: "New" })) }
};
export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};
