import { presetPlayground } from "../preset-playground.js";
import { fieldStateHiddenArgTypes, withFieldStates } from "../field-states.js";
import { PrimitiveDocsPage } from "../primitive-docs.js";
import { StudioDocsContainer } from "../docs-preview.js";

import type { Meta, StoryObj } from "@storybook/react";
import { Textarea } from "@uxms/components-react";
import { Row, Specimen, primitiveArgTypes as schemaArgTypes, schemaBooleanArgs } from "../support.js";

const BRIEF =
  "We are redesigning the onboarding journey for small clinics. The audience is front-desk staff who set up patient reminders, and the launch is planned for March.";

const meta: Meta<typeof Textarea> = {
  tags: ["autodocs"],
  includeStories: ["Playground"],
  title: "Studio/2 Primitives/Form controls/Textarea",
  // Pinned to the original id so links, bookmarks and tests survive the move.
  id: "studio-2-primitives-textarea",
  component: Textarea,
  parameters: { docs: { page: PrimitiveDocsPage, container: StudioDocsContainer, previewLayout: "rows" }, uxms: { component: "textarea" } },
  argTypes: { ...schemaArgTypes("textarea"), ...fieldStateHiddenArgTypes() },
  args: { ...(({
    ...schemaBooleanArgs("textarea"),
    label: "Project brief",
    description: "Goals, audience and deadlines help us plan the first workshop.",
    placeholder: "What are you building, and for whom?",
    rows: 4,
    maxLength: 0,
  })) }
};
export default meta;
type Story = StoryObj<typeof meta>;

 const __studioPreset_Playground: Story = { render: (args) => <Textarea {...args} /> };

 const __studioPreset_States: Story = {
  parameters: { controls: { include: ["size", "shape", "rows"] } },
  render: (args) => (
    <Specimen title="States" note="Help, status and counter text are linked with aria-describedby; errors set aria-invalid and are announced, and the counter speaks up only near or over the limit.">
      <div className="specimen__grid specimen__grid--wide">
        <Textarea {...args} />
        <Textarea {...args} description="" defaultValue={BRIEF} label="Filled" />
        <Textarea {...args} required label="Reason for the request" description="Required so the review team can prioritise." />
        <Textarea {...args} status="error" message="Describe the project in at least 20 characters." defaultValue="Clinic app" description="" />
        <Textarea {...args} status="success" message="Thanks, that is plenty of detail." defaultValue={BRIEF} description="" />
        <Textarea {...args} readOnly label="Submitted brief" description="Submitted briefs can no longer be edited." defaultValue={BRIEF} />
        <Textarea {...args} disabled label="Internal notes" description="Available once the project is approved." />
      </div>
    </Specimen>
  ),
};

 const __studioPreset_CharacterCount: Story = {
  name: "Character count and auto-resize",
  parameters: { controls: { include: ["size", "shape", "autoResize"] } },
  render: (args) => (
    <Specimen title="Character count" note="A soft limit: extra characters are flagged rather than cut off. Type in the auto-resizing field to watch it grow up to its maximum height, then scroll.">
      <div className="specimen__grid specimen__grid--wide">
        <Textarea {...args} label="Short bio" description="Shown on your public profile." showCount maxLength={160} defaultValue="Product designer focused on accessible forms." />
        <Textarea {...args} label="Release note" description="" showCount maxLength={120} defaultValue={BRIEF} />
        <Textarea {...args} label="Comment" description="Grows as you type." autoResize rows={2} showCount />
      </div>
    </Specimen>
  ),
};

 const __studioPreset_Sizes: Story = {
  parameters: { controls: { include: ["shape", "status"] } },
  render: (args) => (
    <Specimen title="Sizes" note="Padding and type step follow size; the minimum height matches the control height.">
      {(["sm", "md", "lg"] as const).map((size) => (
        <Row key={size} label={size}>
          <div style={{ inlineSize: "min(100%, 420px)" }}>
            <Textarea {...args} size={size} rows={2} label="Delivery instructions" description="" message={args.status === "error" ? "Add instructions or choose standard delivery." : ""} />
          </div>
        </Row>
      ))}
    </Specimen>
  ),
};



// Studio catalog: fixtures are selected through Playground Controls.
const __studioStoryPresets = withFieldStates("textarea", {
  "Playground": __studioPreset_Playground,
  "States": __studioPreset_States,
  "Character count and auto-resize": __studioPreset_CharacterCount,
  "Sizes": __studioPreset_Sizes,
});

export const Playground = presetPlayground<Parameters<NonNullable<Story["render"]>>[0]>(
  meta,
  __studioStoryPresets,
  "Playground",
);
