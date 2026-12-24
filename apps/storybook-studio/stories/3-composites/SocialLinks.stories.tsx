import { presetPlayground } from "../preset-playground.js";
import { PrimitiveDocsPage } from "../primitive-docs.js";
import { StudioDocsContainer } from "../docs-preview.js";

import type { Meta, StoryObj } from "@storybook/react";
import { SocialLinks } from "@uxms/components-react";
import { primitiveArgTypes as schemaArgTypes, schemaBooleanArgs } from "../support.js";

const meta: Meta<typeof SocialLinks> = {
  tags: ["autodocs"],
  includeStories: ["Playground"],
  title: "Studio/3 Composites/Lists and navigation/Social links",
  id: "studio-3-composites-social-links",
  component: SocialLinks,
  parameters: { uxms: { component: "social-links" }, docs: { page: PrimitiveDocsPage, container: StudioDocsContainer } },
  argTypes: { ...schemaArgTypes("social-links") },
  args: { ...schemaBooleanArgs("social-links"), label: "Social media" },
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
