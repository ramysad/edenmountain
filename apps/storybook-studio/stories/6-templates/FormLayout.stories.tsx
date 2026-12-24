import { presetPlayground } from "../preset-playground.js";
import { useState, type FormEvent } from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { Button, Checkbox, FormLayout, Input, List, ListItem, PageHeader, RadioGroup, Select, Stack, Textarea } from "@uxms/components-react";
import { schemaArgTypes, schemaBooleanArgs } from "../support.js";
import { RegionPlaceholder, TemplateCanvas } from "./template-support.js";

const meta = {
  includeStories: ["Playground"],
  title: "Studio/6 Templates/Form layout",
  component: FormLayout,
  parameters: { layout: "fullscreen", uxms: { component: "form-layout" } },
  argTypes: schemaArgTypes("form-layout"),
  args: { ...schemaBooleanArgs("form-layout") },
} satisfies Meta<typeof FormLayout>;
export default meta;
type Story = StoryObj<typeof meta>;

const HEADING_STYLE = { margin: 0, fontSize: "var(--uxms-semantic-font-size-md)" } as const;

function ProjectFields() {
  return (
    <>
      <Input label="Project name" name="name" required defaultValue="Website redesign" description="Shown to everyone in the workspace." />
      <Textarea label="Description" name="description" rows={4} placeholder="What will this project deliver, and for whom?" />
      <Select
        label="Owner"
        name="owner"
        defaultValue="dana"
        options={[
          { value: "dana", label: "Dana Kim" },
          { value: "omar", label: "Omar Haddad" },
          { value: "lena", label: "Lena Fischer" },
        ]}
      />
      <RadioGroup
        label="Visibility"
        name="visibility"
        defaultValue="team"
        options={[
          { value: "team", label: "Team", description: "Only members of the Design team can see it." },
          { value: "workspace", label: "Workspace", description: "Everyone at Acme can find and view it." },
          { value: "private", label: "Private", description: "Only you and the people you invite." },
        ]}
      />
      <Checkbox label="Notify the team when the project is created" name="notify" defaultChecked />
    </>
  );
}

function HelpPanel() {
  return (
    <Stack gap="spacing.sm">
      <h2 style={HEADING_STYLE}>Before you start</h2>
      <p style={{ margin: 0 }}>A good project name says what is delivered, not who works on it.</p>
      <List gap="spacing.xs">
        <ListItem label="Owners get every notification." />
        <ListItem label="You can change the visibility later." />
        <ListItem label="Projects start with a two-week sprint." />
      </List>
    </Stack>
  );
}

function CreateProjectForm({ formWidth, gap }: { formWidth?: "narrow" | "medium" | "wide"; gap?: string }) {
  const [saved, setSaved] = useState("");
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const name = new FormData(event.currentTarget).get("name");
    setSaved(`Project “${String(name)}” created.`);
  };
  return (
    <FormLayout
      formWidth={formWidth}
      gap={gap}
      onSubmit={submit}
      formLabel="Create project"
      formProps={{ noValidate: true }}
      header={
        <PageHeader
          title="Create project"
          breadcrumb={[{ label: "Projects", href: "#projects" }, { label: "Create project" }]}
          statusLabel=""
          description="Projects group tasks, files and conversations for one piece of work."
        />
      }
      intro={
        <p>
          Fields marked required must be filled in. Everything else can be added later. <span role="status">{saved}</span>
        </p>
      }
      aside={<HelpPanel />}
      asideLabel="Help"
      actions={
        <>
          <Button appearance="outline" label="Cancel" type="button" />
          <Button label="Create project" type="submit" />
        </>
      }
    >
      <ProjectFields />
    </FormLayout>
  );
}

 const __studioPreset_Playground: Story = {
  render: (args) => (
    <TemplateCanvas>
      <CreateProjectForm formWidth={args.formWidth} gap={args.gap} />
    </TemplateCanvas>
  ),
};

 const __studioPreset_Regions: Story = {
  parameters: { controls: { include: ["formWidth"] } },
  render: (args) => (
    <TemplateCanvas>
      <FormLayout
        formWidth={args.formWidth}
        header={<RegionPlaceholder heading="h1" name="header" note="Usually a PageHeader with the form title (h1). Inside <main id tabIndex=-1>." />}
        intro={<RegionPlaceholder name="intro" note="What the form is for and what is needed." />}
        aside={<RegionPlaceholder name="aside" note="Help or a live summary: a labelled complementary landmark beside the form from 60rem, below it otherwise." minBlockSize="10rem" />}
        actions={<RegionPlaceholder name="actions" note="Save and Cancel; the footer sticks to the bottom of the viewport (sticky layer, top border)." style={{ inlineSize: "100%" }} />}
      >
        <RegionPlaceholder name="children" note="Fields in a readable column: narrow 32rem, medium 40rem, wide 52rem (formWidth)." minBlockSize="40rem" />
      </FormLayout>
    </TemplateCanvas>
  ),
};

 const __studioPreset_Example: Story = {
  parameters: { controls: { include: ["formWidth"] } },
  render: (args) => (
    <TemplateCanvas>
      <CreateProjectForm formWidth={args.formWidth} />
    </TemplateCanvas>
  ),
};


// Studio catalog: fixtures are selected through Playground Controls.
const __studioStoryPresets = {
  "Playground": __studioPreset_Playground,
  "Regions": __studioPreset_Regions,
  "Example": __studioPreset_Example,
};

export const Playground = presetPlayground<Parameters<NonNullable<Story["render"]>>[0]>(
  meta,
  __studioStoryPresets,
  "Playground",
);
