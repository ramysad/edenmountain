import { presetPlayground } from "../preset-playground.js";
import { PrimitiveDocsPage } from "../primitive-docs.js";
import { StudioDocsContainer } from "../docs-preview.js";

import type { Meta, StoryObj } from "@storybook/react";
import { Button, Card, Stack } from "@uxms/components-react";
import { Row, Specimen, copyFor, primitiveArgTypes as schemaArgTypes, schemaBooleanArgs } from "../support.js";

const meta: Meta<typeof Stack> = {
  tags: ["autodocs"],
  includeStories: ["Playground"],
  title: "Studio/Archive/Layout/Stack",
  // Pinned to the original id so links, bookmarks and tests survive the move.
  id: "studio-2-primitives-stack",
  component: Stack,
  parameters: { docs: { page: PrimitiveDocsPage, container: StudioDocsContainer, previewLayout: "rows" }, uxms: { component: "stack" } },
  argTypes: { ...(schemaArgTypes("stack")) },
  args: { ...(({ ...schemaBooleanArgs("stack") })) }
};
export default meta;
type Story = StoryObj<typeof meta>;

 const __studioPreset_Playground: Story = {
  render: (args, { globals }) => {
    const copy = copyFor(globals);
    return (
      <Stack {...args} style={{ maxInlineSize: 420 }}>
        <Card media={false} titleLevel="h2" eyebrow={copy.cardEyebrow} title={copy.cardTitle}>{copy.cardBody}</Card>
        <Card media={false} titleLevel="h2" eyebrow="Release notes" title="Density now follows the theme">Compact and spacious densities re-alias the spacing scale, so every stack gap adapts.</Card>
        <Button label={copy.learn} appearance="outline" />
      </Stack>
    );
  },
};

 const __studioPreset_Compositions: Story = {
  parameters: { controls: { include: ["gap", "align"] } },
  render: (args) => (
    <Specimen title="Stack compositions" note="Children keep their DOM (reading) order; the gap comes from the spacing scale, so density changes it everywhere. Render as ul/ol for lists — list semantics are kept.">
      <div className="specimen__grid specimen__grid--wide">
        <Stack {...args} as="section" aria-labelledby="stack-cards-title">
          <h2 id="stack-cards-title" style={{ margin: 0 }}>Project updates</h2>
          <Card media={false} titleLevel="h3" eyebrow="Accessibility" title="Audit closed">All 14 findings from the Q3 audit are fixed and verified.</Card>
          <Card media={false} titleLevel="h3" eyebrow="Design tokens" title="Dark mode contrast">Secondary text now meets 4.5:1 on every raised surface.</Card>
          <Card media={false} titleLevel="h3" eyebrow="Engineering" title="RTL review">Logical properties replaced 38 physical margins.</Card>
        </Stack>
        <Stack {...args} as="ol" aria-label="Checkout steps">
          {["Shipping address", "Delivery method", "Payment", "Review and pay"].map((step, index) => (
            <li key={step} style={{ padding: "var(--uxms-semantic-space-inset-sm)", border: "1px solid var(--uxms-semantic-color-border-default)", borderRadius: "var(--uxms-semantic-radius-surface)", background: "var(--uxms-semantic-color-surface-raised)" }}>
              <strong>{index + 1}. </strong>{step}
            </li>
          ))}
        </Stack>
      </div>
      <Row label="align">
        {(["start", "center", "end", "stretch"] as const).map((align) => (
          <Stack key={align} {...args} align={align} gap="spacing.xs" style={{ inlineSize: 160, padding: 8, border: "1px dashed var(--uxms-semantic-color-border-strong)" }}>
            <Button size="sm" label={align} />
            <Button size="sm" appearance="outline" label="Secondary" />
          </Stack>
        ))}
      </Row>
    </Specimen>
  ),
};



// Studio catalog: fixtures are selected through Playground Controls.
const __studioStoryPresets = {
  "Playground": __studioPreset_Playground,
  "Compositions": __studioPreset_Compositions,
};

export const Playground = presetPlayground<Parameters<NonNullable<Story["render"]>>[0]>(
  meta,
  __studioStoryPresets,
  "Playground",
);
