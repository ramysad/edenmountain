import { PrimitiveDocsPage } from "../primitive-docs.js";
import { StudioDocsContainer } from "../docs-preview.js";
import { presetPlayground } from "../preset-playground.js";
import { useEffect, useRef, useState } from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { Checkbox, CreateEditForm, type CreateEditFormSection } from "@uxms/components-react";
import { Specimen, schemaBooleanArgs, storyGlobals, primitiveArgTypes, hiddenArgTypes } from "../support.js";

const TODAY = "2026-10-28";
const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

const meta = {
  tags: ["autodocs"],
  includeStories: ["Playground"],
  title: "Studio/4 Complex components/Forms and workflows/Create and edit form",
  id: "studio-4-complex-components-create-and-edit-form",
  component: CreateEditForm,
  parameters: { uxms: { component: "create-edit-form" }, docs: { page: PrimitiveDocsPage, container: StudioDocsContainer, previewLayout: "rows" } },
  argTypes: { ...primitiveArgTypes("create-edit-form"), ...hiddenArgTypes("onSubmit", "today") },
  args: {
    ...schemaBooleanArgs("create-edit-form"),
    title: "",
    description: "",
    today: TODAY,
    onSubmit: () => wait(1200),
  },
} satisfies Meta<typeof CreateEditForm>;
export default meta;
type Story = StoryObj<typeof meta>;

 const __studioPreset_Playground: Story = {
  render: (args, { globals }) => <CreateEditForm {...args} locale={storyGlobals(globals).dir === "rtl" ? "ar" : "en-GB"} />,
};

function ProjectForm({ mode }: { mode: "create" | "edit" }) {
  const [fail, setFail] = useState(false);
  return (
    <div style={{ display: "grid", gap: "1.5rem" }}>
      <Checkbox label="Simulate a network error" description="The next submit fails and shows an error alert." checked={fail} onChange={(event) => setFail(event.target.checked)} />
      <CreateEditForm
        mode={mode}
        locale="en-GB"
        today={TODAY}
        description={mode === "edit" ? "Changes are visible to everyone on the project." : "Projects group tasks, files and people around one goal."}
        onSubmit={async () => {
          await wait(1200);
          if (fail) throw new Error("Network error");
        }}
      />
    </div>
  );
}

 const __studioPreset_CreateProject: Story = {
  name: "Create project",
  parameters: { controls: { include: ["headingLevel", "size"] } },
  render: () => (
    <Specimen
      title="Create a project"
      note={'Submitting validates every field. Problems are listed in an error summary at the top (role="alert") that receives focus; each link moves focus to its field, and each field shows the same message inline. A valid submit shows the saving state on the submit button, then a confirmation whose heading receives focus.'}
    >
      <ProjectForm mode="create" />
    </Specimen>
  ),
};

 const __studioPreset_EditProject: Story = {
  name: "Edit project",
  parameters: { controls: { include: ["headingLevel", "size"] } },
  render: () => (
    <Specimen title="Edit a project" note="Edit mode changes the title to “Edit project” and the submit label to “Save changes”; fields start with the project's current values.">
      <ProjectForm mode="edit" />
    </Specimen>
  ),
};

/** Submits once on mount so the story shows the error summary state. */
function SubmittedForm({ sections }: { sections?: CreateEditFormSection[] }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.querySelector<HTMLButtonElement>("button[type='submit']")?.click();
  }, []);
  return (
    <div ref={ref}>
      <CreateEditForm locale="en-GB" today={TODAY} sections={sections} defaultValues={{ ownerEmail: "layla.haddad@", dueDate: "" }} onSubmit={() => wait(1200)} />
    </div>
  );
}

 const __studioPreset_ErrorSummary: Story = {
  name: "Error summary",
  parameters: { controls: { include: [] } },
  render: () => (
    <Specimen title="Error summary" note="The form after a submit with two problems: the summary heading says how many, each link focuses the field, and fixing a field clears its inline message straight away.">
      <SubmittedForm />
    </Specimen>
  ),
};

const EVENT_SECTIONS: CreateEditFormSection[] = [
  {
    id: "event",
    title: "Event",
    fields: [
      { name: "title", label: "Event title", type: "text", required: true, requiredMessage: "Enter an event title" },
      { name: "format", label: "Format", type: "select", required: true, requiredMessage: "Choose a format", options: [{ value: "in-person", label: "In person" }, { value: "online", label: "Online" }, { value: "hybrid", label: "Hybrid" }] },
      { name: "date", label: "Event date", type: "date", required: true, requiredMessage: "Enter the event date", min: TODAY, description: "Events can be scheduled up to a year ahead.", max: "2027-10-27" },
      { name: "public", label: "List on the public events page", type: "switch" },
    ],
  },
];

 const __studioPreset_CustomFields: Story = {
  name: "Custom fields",
  parameters: { controls: { include: ["formMode", "headingLevel", "size"] } },
  render: (args) => (
    <Specimen title="Custom fields" note="Fields are described as data: text, email, textarea, select, date (a DatePicker), switch and radio, with required flags, descriptions and custom validate functions.">
      <CreateEditForm mode={args.mode} headingLevel={args.headingLevel} size={args.size} title="New event" locale="en-GB" today={TODAY} sections={EVENT_SECTIONS} submitLabel="Create event" successTitle="Event created" onSubmit={() => wait(1000)} />
    </Specimen>
  ),
};


// Studio catalog: fixtures are selected through Playground Controls.
const __studioStoryPresets = {
  "Playground": __studioPreset_Playground,
  "Create project": __studioPreset_CreateProject,
  "Edit project": __studioPreset_EditProject,
  "Error summary": __studioPreset_ErrorSummary,
  "Custom fields": __studioPreset_CustomFields,
};

export const Playground = presetPlayground<Parameters<NonNullable<Story["render"]>>[0]>(
  meta,
  __studioStoryPresets,
  "Playground",
);
