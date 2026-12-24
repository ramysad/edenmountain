import { presetPlayground } from "../preset-playground.js";
import { PrimitiveDocsPage } from "../primitive-docs.js";
import { StudioDocsContainer } from "../docs-preview.js";

import type { Meta, StoryObj } from "@storybook/react";
import { ProgressStepper, Stack } from "@uxms/components-react";
import { Specimen, primitiveArgTypes as schemaArgTypes, schemaBooleanArgs } from "../support.js";

const meta: Meta<typeof ProgressStepper> = {
  tags: ["autodocs"],
  includeStories: ["Playground"],
  title: "Studio/3 Composites/Lists and navigation/Progress stepper",
  // Pinned to the original id so links, bookmarks and tests survive the move.
  id: "studio-2-primitives-progress-stepper",
  component: ProgressStepper,
  parameters: { docs: { page: PrimitiveDocsPage, container: StudioDocsContainer, previewLayout: "rows", relatedNote: "The checkout and onboarding examples use Stack for token-backed spacing; the stepper itself remains a semantic ordered-list component." }, uxms: { component: "progress-stepper" } },
  argTypes: { ...(schemaArgTypes("progress-stepper")) },
  args: { ...(({ ...schemaBooleanArgs("progress-stepper"), label: "Checkout progress" })) }
};
export default meta;
type Story = StoryObj<typeof meta>;

 const __studioPreset_Playground: Story = {};

const ONBOARDING = [
  { label: "Create your account", description: "Email and password" },
  { label: "Verify your email", description: "We sent a 6-digit code" },
  { label: "Invite your team", description: "Optional — you can do this later" },
  { label: "Connect a data source", description: "Spreadsheet, database or API" },
  { label: "Publish your first dashboard" },
];

 const __studioPreset_Checkout: Story = {
  parameters: { controls: { include: ["tone"] } },
  render: (args) => (
    <Specimen
      title="Checkout and onboarding steps"
      note='An ordered list: completed steps show a check, the current step has aria-current="step", and each step ends with hidden status text ("Payment, current step"). Horizontal steppers switch to vertical when their container is narrower than 36rem.'
    >
      <Stack as="section" gap="spacing.md" aria-labelledby="stepper-checkout-title" style={{ maxInlineSize: "52rem" }}>
        <h2 id="stepper-checkout-title" style={{ margin: 0, fontSize: "var(--uxms-semantic-font-size-lg)" }}>
          Payment
        </h2>
        <ProgressStepper tone={args.tone} label="Checkout progress" axis="horizontal" current={3} />
      </Stack>
      <Stack as="section" gap="spacing.md" aria-labelledby="stepper-onboarding-title" style={{ maxInlineSize: "24rem" }}>
        <h2 id="stepper-onboarding-title" style={{ margin: 0, fontSize: "var(--uxms-semantic-font-size-lg)" }}>
          Set up your workspace
        </h2>
        <ProgressStepper tone={args.tone} label="Workspace setup" axis="vertical" steps={ONBOARDING} current={2} />
      </Stack>
      <Stack as="section" gap="spacing.md" aria-labelledby="stepper-done-title" style={{ maxInlineSize: "52rem" }}>
        <h2 id="stepper-done-title" style={{ margin: 0, fontSize: "var(--uxms-semantic-font-size-lg)" }}>
          Order placed
        </h2>
        <ProgressStepper tone={args.tone} label="Completed checkout" axis="horizontal" current={5} />
      </Stack>
    </Specimen>
  ),
};



// Studio catalog: fixtures are selected through Playground Controls.
const __studioStoryPresets = {
  "Playground": __studioPreset_Playground,
  "Checkout": __studioPreset_Checkout,
};

export const Playground = presetPlayground<Parameters<NonNullable<Story["render"]>>[0]>(
  meta,
  __studioStoryPresets,
  "Playground",
);
