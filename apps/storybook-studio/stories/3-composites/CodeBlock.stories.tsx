import { presetPlayground } from "../preset-playground.js";
import { PrimitiveDocsPage } from "../primitive-docs.js";
import { StudioDocsContainer } from "../docs-preview.js";

import type { Meta, StoryObj } from "@storybook/react";
import { CodeBlock } from "@uxms/components-react";
import { Specimen, densityArgTypes, primitiveArgTypes as schemaArgTypes, schemaBooleanArgs } from "../support.js";

const SAMPLE = `import { StudioProvider, Button } from "@uxms/components-react";

export function App() {
  return (
    <StudioProvider theme="corporate" mode="dark" dir="rtl" density="compact">
      <Button tone="tone.accent" iconStart="action.add" label="Create a new release from the current configuration" />
    </StudioProvider>
  );
}
`;

const meta: Meta<typeof CodeBlock> = {
  tags: ["autodocs"],
  includeStories: ["Playground"],
  title: "Studio/3 Composites/Display/Code block",
  // Pinned to the original id so links, bookmarks and tests survive the move.
  id: "studio-2-primitives-codeblock",
  component: CodeBlock,
  parameters: { docs: { page: PrimitiveDocsPage, container: StudioDocsContainer }, uxms: { component: "code-block" } },
  argTypes: {
    ...schemaArgTypes("code-block"),
    code: {
      name: "Code",
      description: "Source text shown in the block; it is copied exactly as written.",
      control: { type: "text", multiline: true, maxLength: 4000 },
      studioFullRow: true,
      studioOrder: 1.5,
      table: { category: "Code block" },
    },
    ...densityArgTypes(),
  } as Meta<typeof CodeBlock>["argTypes"],
  args: { ...(({ ...schemaBooleanArgs("code-block"), language: "TypeScript", code: SAMPLE })) }
};
export default meta;
type Story = StoryObj<typeof meta>;

 const __studioPreset_Playground: Story = {};

 const __studioPreset_Variants: Story = {
  parameters: { controls: { include: ["shape"] } },
  render: (args) => (
    <Specimen title="Code blocks" note="Code is always left-to-right, even in RTL pages. Unwrapped code scrolls in a focusable region named “<language> code” (arrow keys scroll it). The copy button announces “Copied” politely; line numbers are not copied or read out.">
      <CodeBlock {...args} language="TypeScript" code={SAMPLE} lineNumbers />
      <CodeBlock {...args} language="TypeScript" code={SAMPLE} wrap lineNumbers />
      <CodeBlock {...args} language="Shell" code="npm install @uxms/components-react @uxms/configuration-compiler" />
    </Specimen>
  ),
};



// Studio catalog: fixtures are selected through Playground Controls.
const __studioStoryPresets = {
  "Playground": __studioPreset_Playground,
  "Variants": __studioPreset_Variants,
};

export const Playground = presetPlayground<Parameters<NonNullable<Story["render"]>>[0]>(
  meta,
  __studioStoryPresets,
  "Playground",
);
