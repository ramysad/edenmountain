import { presetPlayground } from "../preset-playground.js";
import { PrimitiveDocsPage } from "../primitive-docs.js";
import { StudioDocsContainer } from "../docs-preview.js";

import type { Meta, StoryObj } from "@storybook/react";
import { Badge, Button, Cluster, Tag } from "@uxms/components-react";
import { Row, Specimen, primitiveArgTypes as schemaArgTypes, schemaBooleanArgs } from "../support.js";

const TOPICS = ["Accessibility", "Design tokens", "RTL", "Dark mode", "Typography", "Motion", "Forms", "Data tables", "Localisation"];

const meta: Meta<typeof Cluster> = {
  tags: ["autodocs"],
  includeStories: ["Playground"],
  title: "Studio/Archive/Layout/Cluster",
  // Pinned to the original id so links, bookmarks and tests survive the move.
  id: "studio-2-primitives-cluster",
  component: Cluster,
  parameters: { docs: { page: PrimitiveDocsPage, container: StudioDocsContainer, previewLayout: "rows" }, uxms: { component: "cluster" } },
  argTypes: { ...(schemaArgTypes("cluster")) },
  args: { ...(({ ...schemaBooleanArgs("cluster") })) }
};
export default meta;
type Story = StoryObj<typeof meta>;

 const __studioPreset_Playground: Story = {
  render: (args) => (
    <Cluster {...args} as="ul" aria-label="Topics" style={{ maxInlineSize: 520 }}>
      {TOPICS.map((topic) => (
        <li key={topic}><Tag label={topic} /></li>
      ))}
    </Cluster>
  ),
};

 const __studioPreset_Compositions: Story = {
  parameters: { controls: { include: ["gap", "justify"] } },
  render: (args) => (
    <Specimen title="Cluster compositions" note='Clusters always wrap and use the same gap between rows and columns. Use as="ul" when the items are a list (tags), and a labelled group for related buttons.'>
      <Row label="tag list">
        <Cluster {...args} as="ul" aria-label="Article topics">
          {TOPICS.map((topic) => (
            <li key={topic}><Tag label={topic} size="sm" /></li>
          ))}
        </Cluster>
      </Row>
      <Row label="toolbar">
        <Cluster {...args} role="group" aria-label="Formatting">
          <Button size="sm" appearance="outline" toggle selected label="Bold" />
          <Button size="sm" appearance="outline" toggle label="Italic" />
          <Button size="sm" appearance="outline" toggle label="Underline" />
          <Button size="sm" appearance="ghost" iconStart="object.link" label="Insert link" />
          <Button size="sm" appearance="ghost" iconStart="object.image" label="Insert image" />
        </Cluster>
      </Row>
      <Row label="status badges">
        <Cluster {...args}>
          <Badge label="Published" tone="tone.success" />
          <Badge label="Needs review" tone="tone.warning" />
          <Badge label="Blocked" tone="tone.danger" badgeVariant="solid" />
          <Badge label="Draft" tone="tone.neutral" badgeVariant="outline" />
        </Cluster>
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
