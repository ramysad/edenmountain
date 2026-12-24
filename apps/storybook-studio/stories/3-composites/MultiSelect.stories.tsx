import { presetPlayground } from "../preset-playground.js";
import { PrimitiveDocsPage } from "../primitive-docs.js";
import { StudioDocsContainer } from "../docs-preview.js";

import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { MultiSelect, type MultiSelectOption } from "@uxms/components-react";
import { Row, Specimen, primitiveArgTypes, hiddenArgTypes, schemaBooleanArgs } from "../support.js";

const SKILLS: MultiSelectOption[] = [
  { value: "research", label: "User research", description: "Interviews, usability tests" },
  { value: "interaction", label: "Interaction design" },
  { value: "visual", label: "Visual design" },
  { value: "accessibility", label: "Accessibility", description: "WCAG audits and remediation" },
  { value: "prototyping", label: "Prototyping" },
  { value: "content", label: "Content design" },
  { value: "systems", label: "Design systems" },
  { value: "service", label: "Service design" },
  { value: "motion", label: "Motion design", disabled: true, description: "No mentors available this cycle" },
];

const meta: Meta<typeof MultiSelect> = {
  tags: ["autodocs"],
  includeStories: ["Playground"],
  title: "Studio/3 Composites/Form controls/Multi-select",
  id: "studio-3-composites-multi-select",
  component: MultiSelect,
  parameters: { uxms: { component: "multi-select" }, docs: { page: PrimitiveDocsPage, container: StudioDocsContainer, previewLayout: "rows" } },
  argTypes: { ...primitiveArgTypes("multi-select"), ...hiddenArgTypes("options", "value", "defaultValue", "onValueChange") },
  args: { ...(({ ...schemaBooleanArgs("multi-select"), label: "Skills", description: "Pick the areas you want to mentor.", placeholder: "Search skills", options: SKILLS, maxSelections: 0 })) }
};
export default meta;
type Story = StoryObj<typeof meta>;

 const __studioPreset_Playground: Story = {
  render: (args) => (
    <div style={{ maxInlineSize: "26rem", minBlockSize: "26rem" }}>
      <MultiSelect {...args} />
    </div>
  ),
};

function MentorSkills() {
  const [skills, setSkills] = useState<string[]>(["accessibility", "systems"]);
  return (
    <div style={{ display: "grid", gap: "0.75rem", maxInlineSize: "28rem", minBlockSize: "28rem", alignContent: "start" }}>
      <MultiSelect
        label="Mentoring topics"
        description="Choose up to three; mentees see them on your profile."
        options={SKILLS}
        value={skills}
        onValueChange={setSkills}
        maxSelections={3}
        showSelectAll
        placeholder="Search topics"
        name="topics"
      />
      <p style={{ margin: 0 }}>{skills.length === 0 ? "No topics yet." : `Selected: ${skills.map((v) => SKILLS.find((s) => s.value === v)?.label ?? v).join(", ")}.`}</p>
    </div>
  );
}

 const __studioPreset_LimitAndBulk: Story = {
  name: "Limit, Select all and Clear",
  parameters: { controls: { include: [] } },
  render: () => (
    <Specimen
      title="Mentoring topics"
      note="The listbox is aria-multiselectable and every option exposes aria-selected. Enter or a click toggles the active option and keeps the list open. At the limit the remaining options become unavailable and the limit is announced; Backspace in the empty field removes the last tag."
    >
      <MentorSkills />
    </Specimen>
  ),
};

 const __studioPreset_States: Story = {
  parameters: { controls: { include: ["size", "shape"] } },
  render: (args) => (
    <Specimen title="States" note="Selected values are a labelled list of removable tags; each remove button is named “Remove <label>” and returns focus to the field.">
      <div className="specimen__grid">
        <MultiSelect {...args} label="Languages" description="" options={[{ value: "en", label: "English" }, { value: "ar", label: "Arabic" }, { value: "fr", label: "French" }, { value: "de", label: "German" }]} defaultValue={["en", "ar"]} />
        <MultiSelect {...args} label="Reviewers" status="error" message="Add at least two reviewers." description="" defaultValue={["research"]} required />
        <MultiSelect {...args} label="Notify" status="success" message="Everyone in these teams will be notified." description="" defaultValue={["visual", "content"]} />
        <MultiSelect {...args} label="Locked skills" disabled description="Managed by your organisation." defaultValue={["prototyping"]} />
      </div>
    </Specimen>
  ),
};

 const __studioPreset_Sizes: Story = {
  parameters: { controls: { include: ["shape"] } },
  render: (args) => (
    <Specimen title="Sizes" note="Tags wrap inside the field, so long selections never overflow narrow screens.">
      {(["sm", "md", "lg"] as const).map((size) => (
        <Row key={size} label={size}>
          <div style={{ inlineSize: "min(100%, 24rem)" }}>
            <MultiSelect {...args} size={size} label={`Skills (${size})`} description="" defaultValue={["research", "accessibility", "systems", "service"]} />
          </div>
        </Row>
      ))}
    </Specimen>
  ),
};



// Studio catalog: fixtures are selected through Playground Controls.
const __studioStoryPresets = {
  "Playground": __studioPreset_Playground,
  "Limit, Select all and Clear": __studioPreset_LimitAndBulk,
  "States": __studioPreset_States,
  "Sizes": __studioPreset_Sizes,
};

export const Playground = presetPlayground<Parameters<NonNullable<Story["render"]>>[0]>(
  meta,
  __studioStoryPresets,
  "Playground",
);
