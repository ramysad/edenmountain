import { PrimitiveDocsPage } from "../primitive-docs.js";
import { StudioDocsContainer } from "../docs-preview.js";
import { presetPlayground } from "../preset-playground.js";
import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { Checkbox, Input, Select, SettingsRow, SettingsSection, Switch } from "@uxms/components-react";
import { Specimen, schemaBooleanArgs, primitiveArgTypes, hiddenArgTypes } from "../support.js";

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

const meta = {
  tags: ["autodocs"],
  includeStories: ["Playground"],
  title: "Studio/4 Complex components/Forms and workflows/Settings section",
  id: "studio-4-complex-components-settings-section",
  component: SettingsSection,
  parameters: { uxms: { component: "settings-section" }, docs: { page: PrimitiveDocsPage, container: StudioDocsContainer, previewLayout: "rows" } },
  argTypes: { ...primitiveArgTypes("settings-section"), ...hiddenArgTypes("onSave") },
  args: {
    ...schemaBooleanArgs("settings-section"),
    title: "Notifications",
    description: "Choose what we email you about.",
    onSave: () => wait(900),
  },
} satisfies Meta<typeof SettingsSection>;
export default meta;
type Story = StoryObj<typeof meta>;

 const __studioPreset_Playground: Story = {
  render: (args) => (
    <div style={{ maxInlineSize: "44rem" }}>
      <SettingsSection {...args} />
    </div>
  ),
};

const LANGUAGES = [
  { value: "en", label: "English" },
  { value: "ar", label: "العربية (Arabic)" },
  { value: "fr", label: "Français (French)" },
];
const TIME_ZONES = [
  { value: "Asia/Beirut", label: "Beirut (UTC+2)" },
  { value: "Europe/London", label: "London (UTC+0)" },
  { value: "America/New_York", label: "New York (UTC−5)" },
];

function AccountSettings() {
  const [failNext, setFailNext] = useState(false);
  const save = async () => {
    await wait(1000);
    if (failNext) {
      setFailNext(false);
      throw new Error("Network error");
    }
  };
  return (
    <div style={{ display: "grid", gap: "1.5rem", maxInlineSize: "48rem" }}>
      <Checkbox label="Make the next save fail" description="Shows the error message and keeps the changes." checked={failNext} onChange={(event) => setFailNext(event.target.checked)} />
      <SettingsSection title="Profile" description="How you appear to people in your workspaces." onSave={save}>
        <SettingsRow label="Display name" description="Shown on comments and assignments." control={<Input defaultValue="Layla Haddad" autoComplete="name" />} />
        <SettingsRow label="Email" description="Used to sign in and for notifications." control={<Input inputType="email" defaultValue="layla.haddad@example.com" />} />
        <SettingsRow label="Language" control={<Select options={LANGUAGES} defaultValue="en" />} />
        <SettingsRow label="Time zone" description="Due dates and reminders use this time zone." control={<Select options={TIME_ZONES} defaultValue="Asia/Beirut" />} />
      </SettingsSection>
      <SettingsSection title="Notifications" description="Choose what we email you about." onSave={save} showSaveBar />
      <SettingsSection title="Privacy" description="Control what other people can see." onSave={save}>
        <SettingsRow label="Show my online status" control={<Switch defaultChecked />} />
        <SettingsRow label="Let people find me by email" description="Members of other workspaces can invite you directly." control={<Switch />} />
      </SettingsSection>
    </div>
  );
}

 const __studioPreset_AccountSettingsPage: Story = {
  name: "Account settings page",
  parameters: { controls: { include: ["headingLevel", "divided", "shape"] } },
  render: () => (
    <Specimen
      title="Account settings"
      note="Each section is a region named by its heading. Changing a control shows the save bar (“You have unsaved changes”, announced politely) with Discard and Save; Save shows a busy state while the request runs. After saving or discarding, focus moves to the section heading. The Notifications section starts with unsaved changes."
    >
      <AccountSettings />
    </Specimen>
  ),
};

 const __studioPreset_Narrow: Story = {
  name: "Narrow container",
  parameters: { controls: { include: ["divided", "shape"] } },
  render: (args) => (
    <Specimen title="Narrow container" note="Below 30rem of section width, rows with fields stack the control under the label; switches stay at the end of the row.">
      <div style={{ maxInlineSize: "22rem" }}>
        <SettingsSection {...args} title="Notifications" showSaveBar />
      </div>
    </Specimen>
  ),
};


// Studio catalog: fixtures are selected through Playground Controls.
const __studioStoryPresets = {
  "Playground": __studioPreset_Playground,
  "Account settings page": __studioPreset_AccountSettingsPage,
  "Narrow container": __studioPreset_Narrow,
};

export const Playground = presetPlayground<Parameters<NonNullable<Story["render"]>>[0]>(
  meta,
  __studioStoryPresets,
  "Playground",
);
