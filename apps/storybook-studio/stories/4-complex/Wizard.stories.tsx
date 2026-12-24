import { PrimitiveDocsPage } from "../primitive-docs.js";
import { StudioDocsContainer } from "../docs-preview.js";
import { presetPlayground } from "../preset-playground.js";
import type { Meta, StoryObj } from "@storybook/react";
import { DEFAULT_WIZARD_VALUES, Wizard } from "@uxms/components-react";
import { Specimen, schemaBooleanArgs, primitiveArgTypes, hiddenArgTypes } from "../support.js";

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

const meta = {
  tags: ["autodocs"],
  includeStories: ["Playground"],
  title: "Studio/4 Complex components/Forms and workflows/Wizard",
  id: "studio-4-complex-components-wizard",
  component: Wizard,
  parameters: { uxms: { component: "wizard" }, docs: { page: PrimitiveDocsPage, container: StudioDocsContainer, previewLayout: "rows" } },
  argTypes: { ...primitiveArgTypes("wizard"), ...hiddenArgTypes("onFinish", "progressLabel") },
  args: {
    ...schemaBooleanArgs("wizard"),
    title: "Set up your workspace",
    description: "",
    progressLabel: "Setup progress",
    onFinish: () => wait(1200),
  },
} satisfies Meta<typeof Wizard>;
export default meta;
type Story = StoryObj<typeof meta>;

 const __studioPreset_Playground: Story = {};

 const __studioPreset_Onboarding: Story = {
  parameters: { controls: { include: ["headingLevel", "shape"] } },
  render: (args) => (
    <Specimen
      title="Onboarding"
      note="Next validates the current step and stays put with a message (announced with role=alert). On every step change focus moves to the step heading and “Step 2 of 4: Workspace” is announced politely. The review step summarises the answers with Change buttons; Finish shows a busy state, then a confirmation."
    >
      <Wizard {...args} description="Four short steps. You can change everything later in Settings." />
    </Specimen>
  ),
};

 const __studioPreset_ReviewStep: Story = {
  name: "Review step",
  parameters: { controls: { include: ["headingLevel", "shape"] } },
  render: (args) => (
    <Specimen title="Review before finishing" note="The review step lists every earlier step's answers. Change jumps back to that step and moves focus to its heading.">
      <Wizard
        {...args}
        currentStep={4}
        defaultValues={{ ...DEFAULT_WIZARD_VALUES, fullName: "Layla Haddad", email: "layla.haddad@example.com", workspace: "Acme Design", teamSize: "11-50", invites: "sam@example.com, nour@example.com" }}
      />
    </Specimen>
  ),
};


// Studio catalog: fixtures are selected through Playground Controls.
const __studioStoryPresets = {
  "Playground": __studioPreset_Playground,
  "Onboarding": __studioPreset_Onboarding,
  "Review step": __studioPreset_ReviewStep,
};

export const Playground = presetPlayground<Parameters<NonNullable<Story["render"]>>[0]>(
  meta,
  __studioStoryPresets,
  "Playground",
);
