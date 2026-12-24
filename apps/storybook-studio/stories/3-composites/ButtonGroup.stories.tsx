import { presetPlayground } from "../preset-playground.js";
import { PrimitiveDocsPage } from "../primitive-docs.js";
import { StudioDocsContainer } from "../docs-preview.js";

import type { Meta, StoryObj } from "@storybook/react";
import { Button, ButtonGroup, IconButton } from "@uxms/components-react";
import { Row, Specimen, primitiveArgTypes as schemaArgTypes, schemaBooleanArgs } from "../support.js";

const meta: Meta<typeof ButtonGroup> = {
  tags: ["autodocs"],
  includeStories: ["Playground"],
  title: "Studio/3 Composites/Actions/Button group",
  id: "studio-3-composites-button-group",
  component: ButtonGroup,
  parameters: { uxms: { component: "button-group" }, docs: { page: PrimitiveDocsPage, container: StudioDocsContainer } },
  argTypes: { ...(schemaArgTypes("button-group")) },
  args: { ...(({ ...schemaBooleanArgs("button-group"), label: "Calendar navigation" })) }
};
export default meta;
type Story = StoryObj<typeof meta>;

 const __studioPreset_Playground: Story = {};

 const __studioPreset_Variants: Story = {
  parameters: { controls: { include: ["gap"] } },
  render: (args) => (
    <Specimen
      title="Button group"
      note="A labelled role=&quot;group&quot; tells screen-reader users the buttons belong together. Attached groups share borders; the hovered or focused button is raised so its full outline stays visible. Horizontal groups wrap instead of overflowing."
    >
      <Row label="attached">
        <ButtonGroup {...args} label="Calendar navigation" />
      </Row>
      <Row label="separate">
        <ButtonGroup {...args} attached={false} label="Document actions">
          <Button appearance="solid" label="Publish" />
          <Button appearance="outline" label="Preview" />
          <Button appearance="ghost" label="Discard draft" />
        </ButtonGroup>
      </Row>
      <Row label="icon buttons">
        <ButtonGroup {...args} label="Text formatting">
          <IconButton appearance="outline" iconStart="action.edit" label="Edit" />
          <IconButton appearance="outline" iconStart="action.copy" label="Duplicate" />
          <IconButton appearance="outline" iconStart="object.link" label="Copy link" />
          <IconButton appearance="outline" iconStart="action.delete" label="Delete" tone="tone.danger" />
        </ButtonGroup>
      </Row>
      <Row label="toggles">
        <ButtonGroup {...args} label="Board view options">
          <IconButton appearance="outline" toggle selected iconStart="object.dashboard" label="Show cards" />
          <IconButton appearance="outline" toggle iconStart="object.chart" label="Show chart" />
          <IconButton appearance="outline" toggle iconStart="object.calendar" label="Show dates" />
        </ButtonGroup>
      </Row>
      <Row label="vertical">
        <ButtonGroup {...args} axis="vertical" label="Export">
          <Button appearance="outline" iconStart="action.download" label="Download CSV" />
          <Button appearance="outline" iconStart="action.download" label="Download PDF" />
          <Button appearance="outline" iconStart="action.external" label="Open in Sheets" />
        </ButtonGroup>
      </Row>
      <Row label="wrapping">
        <div style={{ inlineSize: "min(100%, 18rem)" }}>
          <ButtonGroup {...args} attached={false} label="Filters">
            {["All", "Assigned to me", "Mentions", "Created by me", "Archived"].map((label) => (
              <Button key={label} appearance="outline" size="sm" label={label} />
            ))}
          </ButtonGroup>
        </div>
      </Row>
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
