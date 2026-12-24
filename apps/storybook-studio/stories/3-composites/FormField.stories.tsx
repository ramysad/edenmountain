import { presetPlayground } from "../preset-playground.js";
import { PrimitiveDocsPage } from "../primitive-docs.js";
import { StudioDocsContainer } from "../docs-preview.js";

import type { Meta, StoryObj } from "@storybook/react";
import { FormField, NumberInput, Textarea, type FormFieldControlProps } from "@uxms/components-react";
import { Specimen, primitiveArgTypes, schemaBooleanArgs } from "../support.js";

const meta: Meta<typeof FormField> = {
  tags: ["autodocs"],
  includeStories: ["Playground"],
  title: "Studio/3 Composites/Form controls/Form field",
  id: "studio-3-composites-form-field",
  component: FormField,
  parameters: { uxms: { component: "form-field" }, docs: { page: PrimitiveDocsPage, container: StudioDocsContainer, previewLayout: "rows" } },
  argTypes: { ...primitiveArgTypes("form-field") },
  args: { ...(({
    ...schemaBooleanArgs("form-field"),
    label: "Project brief",
    description: "Goals, audience and deadlines help us plan the first workshop.",
    message: "",
  })) }
};
export default meta;
type Story = StoryObj<typeof meta>;

 const __studioPreset_Playground: Story = {
  render: (args) => (
    <div style={{ maxInlineSize: "32rem" }}>
      <FormField {...args}>
        <textarea rows={4} placeholder="What are you building, and for whom?" />
      </FormField>
    </div>
  ),
};

/** A custom control: native radios inside a role="radiogroup" that receives the field props. */
function PriorityControl(field: FormFieldControlProps) {
  return (
    <div role="radiogroup" {...field} style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem 1.25rem", paddingBlock: "0.25rem" }}>
      {["Low", "Medium", "High", "Urgent"].map((level) => (
        <label key={level} style={{ display: "inline-flex", alignItems: "center", gap: "0.375rem", minBlockSize: "1.5rem" }}>
          <input type="radio" name="request-priority" value={level.toLowerCase()} defaultChecked={level === "Medium"} />
          {level}
        </label>
      ))}
    </div>
  );
}

 const __studioPreset_WrappingControls: Story = {
  name: "Wrapping controls",
  parameters: { controls: { include: ["size", "shape"] } },
  render: (args) => (
    <Specimen
      title="Any control, one field"
      note="FormField renders the Label, helper text and status message and hands the control its id, aria-labelledby, aria-describedby, aria-invalid and aria-required — by cloning a single child or through a render function for custom controls. Design-system fields such as Textarea and NumberInput already render a label, so they receive the label, help and status instead and are never labelled twice."
    >
      <div className="specimen__grid specimen__grid--wide">
        <FormField size={args.size} shape={args.shape} label="Project brief" description="Goals, audience and deadlines." required>
          <Textarea rows={4} placeholder="What are you building, and for whom?" showCount maxLength={400} />
        </FormField>
        <FormField size={args.size} shape={args.shape} label="Guests" description="Up to 12 people per booking." status="error" message="Choose between 1 and 12 guests.">
          <NumberInput min={1} max={12} defaultValue={14} />
        </FormField>
        <FormField size={args.size} shape={args.shape} label="Budget (USD)" description="A bare native input gets the standard field styling.">
          <input type="number" inputMode="numeric" min={0} step={500} defaultValue={4500} />
        </FormField>
        <FormField size={args.size} shape={args.shape} label="Priority" description="Urgent requests page the on-call designer." optional>
          {(field) => <PriorityControl {...field} />}
        </FormField>
        <FormField size={args.size} shape={args.shape} label="Region" status="success" message="Data stays in the selected region.">
          <select defaultValue="eu">
            <option value="eu">Europe (Frankfurt)</option>
            <option value="me">Middle East (Bahrain)</option>
            <option value="us">North America (Virginia)</option>
          </select>
        </FormField>
      </div>
    </Specimen>
  ),
};

 const __studioPreset_States: Story = {
  parameters: { controls: { include: ["size", "shape"] } },
  render: (args) => (
    <Specimen title="States" note="Errors set aria-invalid and are announced with role=&quot;alert&quot;; warnings and successes are polite. Required fields show an asterisk and the control gets aria-required.">
      <div className="specimen__grid">
        <FormField {...args} label="Company" description="As registered." optional>
          <input type="text" autoComplete="organization" />
        </FormField>
        <FormField {...args} label="Work email" description="" required status="warning" message="This address belongs to a shared mailbox.">
          <input type="email" defaultValue="team@example.com" autoComplete="email" />
        </FormField>
        <FormField {...args} label="Reference" description="Printed on the invoice.">
          <input type="text" readOnly defaultValue="INV-2041" />
        </FormField>
        <FormField {...args} label="Coupon" description="Available after your first order.">
          <input type="text" disabled />
        </FormField>
      </div>
    </Specimen>
  ),
};



// Studio catalog: fixtures are selected through Playground Controls.
const __studioStoryPresets = {
  "Playground": __studioPreset_Playground,
  "Wrapping controls": __studioPreset_WrappingControls,
  "States": __studioPreset_States,
};

export const Playground = presetPlayground<Parameters<NonNullable<Story["render"]>>[0]>(
  meta,
  __studioStoryPresets,
  "Playground",
);
