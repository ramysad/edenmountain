import { PrimitiveDocsPage } from "../primitive-docs.js";
import { StudioDocsContainer } from "../docs-preview.js";

import type { Meta, StoryObj } from "@storybook/react";
import { Media } from "@uxms/components-react";
import { primitiveArgTypes as schemaArgTypes, schemaBooleanArgs } from "../support.js";

const meta: Meta<typeof Media> = {
  tags: ["autodocs"],
  includeStories: ["Playground"],
  title: "Studio/2 Primitives/Display/Media",
  id: "studio-2-primitives-media",
  component: Media,
  parameters: {
    docs: {
      page: PrimitiveDocsPage,
      container: StudioDocsContainer,
      relatedNote: "Media is the image region of Card and other media-led components. Without an image it draws a placeholder illustration in the selected Intent; overlays come from the Foundations overlay colors and gradients.",
    },
    uxms: { component: "media" },
  },
  argTypes: { ...(schemaArgTypes("media")) },
  args: { ...schemaBooleanArgs("media"), mediaSrc: "", mediaAlt: "" },
};
export default meta;
type Story = StoryObj<typeof meta>;

// Media fills its container; the frame gives it a realistic width in the canvas and Docs windows.
export const Playground: Story = {
  render: (args) => (
    <div style={{ inlineSize: "min(100%, 30rem)" }}>
      <Media {...args} />
    </div>
  ),
};
