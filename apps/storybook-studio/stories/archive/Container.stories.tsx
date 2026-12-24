import { presetPlayground } from "../preset-playground.js";
import { PrimitiveDocsPage } from "../primitive-docs.js";
import { StudioDocsContainer } from "../docs-preview.js";

import type { Meta, StoryObj } from "@storybook/react";
import { Button, Container, Inline, Stack } from "@uxms/components-react";
import { Specimen, copyFor, primitiveArgTypes as schemaArgTypes, schemaBooleanArgs } from "../support.js";

const meta: Meta<typeof Container> = {
  tags: ["autodocs"],
  includeStories: ["Playground"],
  title: "Studio/Archive/Layout/Container",
  // Pinned to the original id so links, bookmarks and tests survive the move.
  id: "studio-2-primitives-container",
  component: Container,
  parameters: { docs: { page: PrimitiveDocsPage, container: StudioDocsContainer, previewLayout: "rows" }, uxms: { component: "container" } },
  argTypes: { ...(schemaArgTypes("container")) },
  args: { ...(({ ...schemaBooleanArgs("container") })) }
};
export default meta;
type Story = StoryObj<typeof meta>;

const frame = { border: "1px dashed var(--uxms-semantic-color-border-strong)", background: "var(--uxms-semantic-color-surface-raised)" };

 const __studioPreset_Playground: Story = {
  render: (args, { globals }) => {
    const copy = copyFor(globals);
    return (
      <Container {...args} as="section" aria-labelledby="container-playground-title" style={frame}>
        <Stack gap="spacing.sm" style={{ paddingBlock: 24 }}>
          <h2 id="container-playground-title" style={{ margin: 0 }}>{copy.cardTitle}</h2>
          <p style={{ margin: 0 }}>{copy.cardBody}</p>
          <Inline gap="spacing.xs">
            <Button label={copy.continue} />
            <Button label={copy.learn} appearance="outline" />
          </Inline>
        </Stack>
      </Container>
    );
  },
};

 const __studioPreset_Widths: Story = {
  parameters: { controls: { include: ["padding"] } },
  render: (args) => (
    <Specimen title="Container widths" note='Each width is a max-width token; the container is centred with logical margins and never exceeds the viewport (inline padding keeps text off the screen edge at 375px). Use as="section" or "header" for landmarks — the page already has one main.'>
      <Stack gap="spacing.sm">
        {(["sm", "md", "lg", "xl", "full"] as const).map((width) => (
          <Container key={width} {...args} containerWidth={width} style={frame}>
            <p style={{ marginBlock: 12 }}>
              <strong>{width}</strong> — {width === "full" ? "no maximum; fills the parent" : `max-width token container.max-width.${width}`}
            </p>
          </Container>
        ))}
      </Stack>
    </Specimen>
  ),
};



// Studio catalog: fixtures are selected through Playground Controls.
const __studioStoryPresets = {
  "Playground": __studioPreset_Playground,
  "Widths": __studioPreset_Widths,
};

export const Playground = presetPlayground<Parameters<NonNullable<Story["render"]>>[0]>(
  meta,
  __studioStoryPresets,
  "Playground",
);
