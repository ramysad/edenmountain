import { presetPlayground } from "../preset-playground.js";
import { PrimitiveDocsPage } from "../primitive-docs.js";
import { StudioDocsContainer } from "../docs-preview.js";

import type { Meta, StoryObj } from "@storybook/react";
import { ContactDetails } from "@uxms/components-react";
import { primitiveArgTypes as schemaArgTypes, schemaBooleanArgs } from "../support.js";

const meta: Meta<typeof ContactDetails> = {
  tags: ["autodocs"],
  includeStories: ["Playground"],
  title: "Studio/3 Composites/Display/Contact details",
  id: "studio-3-composites-contact-details",
  component: ContactDetails,
  parameters: { uxms: { component: "contact-details" }, docs: { page: PrimitiveDocsPage, container: StudioDocsContainer } },
  argTypes: { ...schemaArgTypes("contact-details") },
  args: { ...schemaBooleanArgs("contact-details"), email: "hello@logoipsum.com", phone: "+1 555 010 0000", location: "New York, USA" },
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
