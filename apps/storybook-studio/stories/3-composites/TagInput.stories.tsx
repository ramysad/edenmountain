import { presetPlayground } from "../preset-playground.js";
import { PrimitiveDocsPage } from "../primitive-docs.js";
import { StudioDocsContainer } from "../docs-preview.js";

import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { Button, TagInput } from "@uxms/components-react";
import { Specimen, primitiveArgTypes, hiddenArgTypes, schemaBooleanArgs } from "../support.js";

const meta: Meta<typeof TagInput> = {
  tags: ["autodocs"],
  includeStories: ["Playground"],
  title: "Studio/3 Composites/Form controls/Tag input",
  id: "studio-3-composites-tag-input",
  component: TagInput,
  parameters: { uxms: { component: "tag-input" }, docs: { page: PrimitiveDocsPage, container: StudioDocsContainer, previewLayout: "rows" } },
  argTypes: { ...primitiveArgTypes("tag-input"), ...hiddenArgTypes("defaultValue", "value", "onValueChange") },
  args: { ...(({ ...schemaBooleanArgs("tag-input"), label: "Keywords", description: "Press Enter or comma after each keyword.", placeholder: "Add a keyword", maxTags: 0, defaultValue: ["tokens", "theming"] })) }
};
export default meta;
type Story = StoryObj<typeof meta>;

 const __studioPreset_Playground: Story = {
  render: (args) => (
    <div style={{ maxInlineSize: "28rem" }}>
      <TagInput {...args} />
    </div>
  ),
};

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const validateEmail = (tag: string) => (EMAIL.test(tag) ? undefined : `“${tag}” is not an email address, for example name@example.com.`);

function Recipients() {
  const [to, setTo] = useState<string[]>(["amira@example.com", "daniel@example.com"]);
  const [sent, setSent] = useState("");
  return (
    <form
      style={{ display: "grid", gap: "1rem", maxInlineSize: "34rem" }}
      onSubmit={(event) => {
        event.preventDefault();
        setSent(to.length ? `Invitation sent to ${to.length} ${to.length === 1 ? "person" : "people"}.` : "Add at least one recipient.");
      }}
    >
      <TagInput
        label="Invite by email"
        description="Paste a list or separate addresses with commas. Up to 5 people."
        value={to}
        onValueChange={setTo}
        validate={validateEmail}
        maxTags={5}
        placeholder="name@example.com"
        name="recipients"
        inputMode="email"
        autoComplete="off"
      />
      <div>
        <Button type="submit" label="Send invitations" />
      </div>
      <p role="status" style={{ margin: 0 }}>
        {sent}
      </p>
    </form>
  );
}

 const __studioPreset_EmailRecipients: Story = {
  name: "Email recipients",
  parameters: { controls: { include: [] } },
  render: () => (
    <Specimen
      title="Email recipients"
      note="Enter, comma, semicolon or pasting a list turns text into tags. Duplicates (any letter case), invalid addresses and entries past the limit stay in the field with an announced error; additions and removals are announced politely."
    >
      <Recipients />
    </Specimen>
  ),
};

 const __studioPreset_States: Story = {
  parameters: { controls: { include: ["size", "shape"] } },
  render: (args) => (
    <Specimen title="States" note="Remove buttons are named “Remove <tag>”; Backspace in the empty field removes the last tag.">
      <div className="specimen__grid">
        <TagInput {...args} label="Topics" defaultValue={["Accessibility", "Arabic typography", "Design tokens", "Motion", "Dark mode"]} description="" />
        <TagInput {...args} label="Labels" required status="error" message="Add at least one label." defaultValue={[]} description="" />
        <TagInput {...args} label="Aliases" maxTags={3} description="Up to 3 aliases." defaultValue={["UXMS", "Studio", "Master Studio"]} />
        <TagInput {...args} label="Archived tags" disabled description="Archived projects are read-only." />
      </div>
    </Specimen>
  ),
};



// Studio catalog: fixtures are selected through Playground Controls.
const __studioStoryPresets = {
  "Playground": __studioPreset_Playground,
  "Email recipients": __studioPreset_EmailRecipients,
  "States": __studioPreset_States,
};

export const Playground = presetPlayground<Parameters<NonNullable<Story["render"]>>[0]>(
  meta,
  __studioStoryPresets,
  "Playground",
);
