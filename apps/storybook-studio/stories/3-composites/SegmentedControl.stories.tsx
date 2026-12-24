import { presetPlayground } from "../preset-playground.js";
import { PrimitiveDocsPage } from "../primitive-docs.js";
import { StudioDocsContainer } from "../docs-preview.js";

import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { SegmentedControl } from "@uxms/components-react";
import { Row, Specimen, primitiveArgTypes, hiddenArgTypes, schemaBooleanArgs } from "../support.js";

const RANGES = [
  { value: "day", label: "Day" },
  { value: "week", label: "Week" },
  { value: "month", label: "Month" },
  { value: "quarter", label: "Quarter" },
];
const ALIGN = [
  { value: "start", label: "Align start", icon: "action.sort" },
  { value: "center", label: "Align centre", icon: "nav.menu" },
  { value: "end", label: "Align end", icon: "action.filter" },
];

const meta: Meta<typeof SegmentedControl> = {
  tags: ["autodocs"],
  includeStories: ["Playground"],
  title: "Studio/3 Composites/Form controls/Segmented control",
  id: "studio-3-composites-segmented-control",
  component: SegmentedControl,
  parameters: { uxms: { component: "segmented-control" }, docs: { page: PrimitiveDocsPage, container: StudioDocsContainer } },
  argTypes: { ...primitiveArgTypes("segmented-control"), ...hiddenArgTypes("options", "value", "defaultValue", "onValueChange") },
  args: { ...(({ ...schemaBooleanArgs("segmented-control"), label: "Layout" })) }
};
export default meta;
type Story = StoryObj<typeof meta>;

 const __studioPreset_Playground: Story = {};

function ChartRange() {
  const [range, setRange] = useState("week");
  return (
    <div style={{ display: "grid", gap: "0.5rem", justifyItems: "start" }}>
      <SegmentedControl label="Chart range" options={RANGES} value={range} onValueChange={setRange} />
      <p style={{ margin: 0 }}>Showing sign-ups per {range}.</p>
    </div>
  );
}

 const __studioPreset_Variants: Story = {
  parameters: { controls: { include: ["size", "tone", "shape"] } },
  render: (args) => (
    <Specimen
      title="Segmented control"
      note="A radio group with one tab stop: arrow keys move focus and select (Left/Right follow the reading direction), Home/End jump to the ends. The sliding indicator is static under reduced motion and a system colour in forced-colours mode; the selected label is also bolder, so state never relies on colour alone."
    >
      <Row label="text">
        <ChartRange />
      </Row>
      <Row label="icons + text">
        <SegmentedControl {...args} label="Layout" />
      </Row>
      <Row label="icon only">
        <SegmentedControl {...args} label="Text alignment" iconOnly options={ALIGN} defaultValue="center" />
      </Row>
      <Row label="hidden label">
        <SegmentedControl {...args} label="Billing period" labelHidden options={[{ value: "monthly", label: "Monthly" }, { value: "yearly", label: "Yearly (save 20%)" }]} />
      </Row>
      <Row label="disabled option">
        <SegmentedControl {...args} label="Plan" options={[{ value: "free", label: "Free" }, { value: "team", label: "Team" }, { value: "enterprise", label: "Enterprise", disabled: true }]} defaultValue="team" />
      </Row>
      <Row label="disabled">
        <SegmentedControl {...args} label="Density" disabled options={[{ value: "compact", label: "Compact" }, { value: "comfortable", label: "Comfortable" }]} defaultValue="comfortable" />
      </Row>
    </Specimen>
  ),
};

 const __studioPreset_SizesAndWidth: Story = {
  name: "Sizes and full width",
  parameters: { controls: { include: ["tone", "shape"] } },
  render: (args) => (
    <Specimen title="Sizes and full width" note="Segments share the width equally and wrap long labels instead of overflowing; every segment keeps a 24px minimum target.">
      {(["sm", "md", "lg"] as const).map((size) => (
        <Row key={size} label={size}>
          <SegmentedControl {...args} size={size} label={`Range (${size})`} labelHidden options={RANGES} defaultValue="month" />
        </Row>
      ))}
      <Row label="full width">
        <div style={{ inlineSize: "min(100%, 32rem)" }}>
          <SegmentedControl {...args} fullWidth label="Status" options={[{ value: "open", label: "Open" }, { value: "review", label: "In review" }, { value: "done", label: "Done" }]} defaultValue="review" />
        </div>
      </Row>
      <Row label="tones">
        {["tone.accent", "tone.neutral", "tone.success"].map((tone) => (
          <SegmentedControl key={tone} {...args} tone={tone} label={`View (${tone.replace("tone.", "")})`} labelHidden options={[{ value: "a", label: "Map" }, { value: "b", label: "List" }]} />
        ))}
      </Row>
    </Specimen>
  ),
};



// Studio catalog: fixtures are selected through Playground Controls.
const __studioStoryPresets = {
  "Playground": __studioPreset_Playground,
  "Variants": __studioPreset_Variants,
  "Sizes and full width": __studioPreset_SizesAndWidth,
};

export const Playground = presetPlayground<Parameters<NonNullable<Story["render"]>>[0]>(
  meta,
  __studioStoryPresets,
  "Playground",
);
