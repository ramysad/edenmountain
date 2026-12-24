import { presetPlayground } from "../preset-playground.js";
import { fieldStateHiddenArgTypes, withFieldStates } from "../field-states.js";
import { PrimitiveDocsPage } from "../primitive-docs.js";
import { StudioDocsContainer } from "../docs-preview.js";

import type { Meta, StoryObj } from "@storybook/react";
import { NumberInput } from "@uxms/components-react";
import { Row, Specimen, primitiveArgTypes as schemaArgTypes, schemaBooleanArgs } from "../support.js";

const meta: Meta<typeof NumberInput> = {
  tags: ["autodocs"],
  includeStories: ["Playground"],
  title: "Studio/2 Primitives/Form controls/Number input",
  // Pinned to the original id so links, bookmarks and tests survive the move.
  id: "studio-2-primitives-number-input",
  component: NumberInput,
  parameters: { docs: { page: PrimitiveDocsPage, container: StudioDocsContainer, previewLayout: "rows", relatedNote: "The decimal text input preserves typed drafts and handles localized number parsing; its native step buttons stay out of the tab order so keyboard users step from the spinbutton itself. Only the digit container has the field surface, border and shape; the separate minus/plus targets are secondary-colored and transparent until hovered." }, uxms: { component: "number-input" } },
  argTypes: { ...schemaArgTypes("number-input"), ...fieldStateHiddenArgTypes() },
  args: { ...(({ ...schemaBooleanArgs("number-input"), label: "Guests", description: "Up to 12 people per booking.", min: 1, max: 12, defaultValue: 2 })) }
};
export default meta;
type Story = StoryObj<typeof meta>;

 const STATUS_SAMPLES: Record<string, string> = {
  error: "Choose between 1 and 12 guests.",
  warning: "Large groups may need two rooms.",
  success: "Your group fits one room.",
};

 const __studioPreset_Playground: Story = {
  // A chosen status always previews its message, so the canvas never looks unchanged.
  render: (args) => <NumberInput {...args} message={args.message || (args.status && args.status !== "default" ? STATUS_SAMPLES[args.status] : undefined)} />,
};

 const __studioPreset_States: Story = {
  parameters: { controls: { include: ["size", "shape"] } },
  render: (args) => (
    <Specimen title="States" note="A spin button: Arrow Up/Down change the value by one step, Page Up/Down by ten, Home/End jump to the limits, and the value is clamped when focus leaves. The − and + buttons are for pointers and stay out of the tab order.">
      <div className="specimen__grid">
        <NumberInput {...args} />
        <NumberInput {...args} label="Weight (kg)" description="Steps of 0.5 kg." min={0} max={30} step={0.5} defaultValue={2.5} />
        <NumberInput {...args} label="Seats" description="" required defaultValue={null} placeholder="1–40" min={1} max={40} />
        <NumberInput {...args} label="Guests" description="" status="error" message="Choose between 1 and 12 guests." defaultValue={12} />
        <NumberInput {...args} label="Nights" description="" status="success" message="Your dates are available." min={1} max={30} defaultValue={3} />
        <NumberInput {...args} label="Rooms" description="Fixed for group bookings." readOnly defaultValue={4} />
        <NumberInput {...args} label="Children" description="Add an adult first." disabled defaultValue={0} min={0} />
      </div>
    </Specimen>
  ),
};

 const __studioPreset_Sizes: Story = {
  parameters: { controls: { include: ["shape", "status"] } },
  render: (args) => (
    <Specimen title="Sizes" note="Height follows the control size. Only the digits have a field surface and shape; secondary-colored stepper targets stay transparent until hovered.">
      {(["sm", "md", "lg"] as const).map((size) => (
        <Row key={size} label={size}>
          <div style={{ inlineSize: "min(100%, 240px)" }}>
            <NumberInput {...args} size={size} description="" message={args.status === "error" ? "Choose between 1 and 12 guests." : ""} />
          </div>
        </Row>
      ))}
    </Specimen>
  ),
};



// Studio catalog: fixtures are selected through Playground Controls.
const __studioStoryPresets = withFieldStates("number-input", {
  "Playground": __studioPreset_Playground,
  "States": __studioPreset_States,
  "Sizes": __studioPreset_Sizes,
});

export const Playground = presetPlayground<Parameters<NonNullable<Story["render"]>>[0]>(
  meta,
  __studioStoryPresets,
  "Playground",
);
