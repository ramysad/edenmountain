import { PrimitiveDocsPage } from "../primitive-docs.js";
import { StudioDocsContainer } from "../docs-preview.js";
import { presetPlayground } from "../preset-playground.js";
import type { Meta, StoryObj } from "@storybook/react";
import { Footer } from "@uxms/components-react";
import { schemaBooleanArgs, primitiveArgTypes } from "../support.js";

const meta = {
  tags: ["autodocs"],
  includeStories: ["Playground"],
  title: "Studio/4 Complex components/Lists and navigation/Footer",
  id: "studio-4-complex-components-footer",
  component: Footer,
  parameters: { uxms: { component: "footer" }, docs: { page: PrimitiveDocsPage, container: StudioDocsContainer, previewLayout: "rows" } },
  argTypes: { ...primitiveArgTypes("footer") },
  args: {
    ...schemaBooleanArgs("footer"),
    label: "Footer",
    title: "Logoipsum",
    tagline: "Building digital experiences that inspire, connect and create lasting value.",
    email: "hello@logoipsum.com",
    phone: "+1 555 010 0000",
    location: "New York, USA",
    copyright: "© 2026 Logoipsum. All rights reserved.",
  },
} satisfies Meta<typeof Footer>;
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
