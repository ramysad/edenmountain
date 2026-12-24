import { presetPlayground } from "../preset-playground.js";
import { PrimitiveDocsPage } from "../primitive-docs.js";
import { StudioDocsContainer } from "../docs-preview.js";

import type { Meta, StoryObj } from "@storybook/react";
import { LinkGroup } from "@uxms/components-react";
import { primitiveArgTypes as schemaArgTypes, schemaBooleanArgs } from "../support.js";

const meta: Meta<typeof LinkGroup> = {
  tags: ["autodocs"],
  includeStories: ["Playground"],
  title: "Studio/3 Composites/Lists and navigation/Link group",
  id: "studio-3-composites-link-group",
  component: LinkGroup,
  parameters: { uxms: { component: "link-group" }, docs: { page: PrimitiveDocsPage, container: StudioDocsContainer } },
  argTypes: { ...schemaArgTypes("link-group") },
  args: { ...schemaBooleanArgs("link-group"), title: "Shop" },
};
export default meta;
type Story = StoryObj<typeof meta>;

const __studioPreset_Playground: Story = {};

const __studioStoryPresets = {
  "Playground": __studioPreset_Playground,
};

export const Playground = presetPlayground<Parameters<NonNullable<Story["render"]>>[0]>(
  meta,
  __studioStoryPresets,
  "Playground",
);
