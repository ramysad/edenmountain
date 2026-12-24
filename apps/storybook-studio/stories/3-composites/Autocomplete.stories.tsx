import { presetPlayground } from "../preset-playground.js";
import { PrimitiveDocsPage } from "../primitive-docs.js";
import { StudioDocsContainer } from "../docs-preview.js";

import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { Autocomplete, Avatar, type AutocompleteOption } from "@uxms/components-react";
import { Specimen, primitiveArgTypes, hiddenArgTypes, schemaBooleanArgs } from "../support.js";

const USERS: AutocompleteOption[] = [
  { value: "u1", label: "Amira Haddad", description: "Design systems lead" },
  { value: "u2", label: "Daniel Okafor", description: "Accessibility specialist" },
  { value: "u3", label: "Lina Farah", description: "UX researcher" },
  { value: "u4", label: "Marco Bianchi", description: "Front-end engineer" },
  { value: "u5", label: "Sara Lindqvist", description: "Content designer" },
  { value: "u6", label: "Yusuf Demir", description: "Product manager" },
  { value: "u7", label: "Elena Petrova", description: "Data analyst" },
  { value: "u8", label: "Karim Nasser", description: "Engineering manager" },
  { value: "u9", label: "Hannah Müller", description: "Visual designer" },
  { value: "u10", label: "Omar Shaikh", description: "Security engineer" },
  { value: "u11", label: "Grace Liu", description: "QA engineer" },
  { value: "u12", label: "Nadia Rahman", description: "Customer success" },
];

/** Fake directory API: filters on name or role after a network-like delay. */
const searchUsers = (query: string, delay = 600) =>
  new Promise<AutocompleteOption[]>((resolve) => {
    const needle = query.trim().toLowerCase();
    setTimeout(() => resolve(USERS.filter((u) => u.label.toLowerCase().includes(needle) || (u.description ?? "").toLowerCase().includes(needle)).slice(0, 6)), delay);
  });

const meta: Meta<typeof Autocomplete> = {
  tags: ["autodocs"],
  includeStories: ["Playground"],
  title: "Studio/3 Composites/Form controls/Autocomplete",
  id: "studio-3-composites-autocomplete",
  component: Autocomplete,
  parameters: { uxms: { component: "autocomplete" }, docs: { page: PrimitiveDocsPage, container: StudioDocsContainer, previewLayout: "rows" } },
  argTypes: { ...primitiveArgTypes("autocomplete"), ...hiddenArgTypes("loadOptions", "value", "onValueChange") },
  args: { ...(({ ...schemaBooleanArgs("autocomplete"), label: "Assignee", description: "Type at least one letter of a name or role.", placeholder: "Type a name", loadOptions: (query: string) => searchUsers(query) })) }
};
export default meta;
type Story = StoryObj<typeof meta>;

 const __studioPreset_Playground: Story = {
  render: (args) => (
    <div style={{ maxInlineSize: "24rem", minBlockSize: "24rem" }}>
      <Autocomplete {...args} />
    </div>
  ),
};

function AssignUser() {
  const [assignee, setAssignee] = useState<AutocompleteOption | null>(null);
  const [text, setText] = useState("");
  return (
    <div style={{ display: "grid", gap: "1rem", maxInlineSize: "26rem", minBlockSize: "26rem", alignContent: "start" }}>
      <Autocomplete
        label="Assign to"
        description="Search the directory by name or role. Free text adds an external reviewer."
        value={text}
        onValueChange={(next) => {
          setText(next);
          if (assignee && next !== assignee.label) setAssignee(null);
        }}
        onSelect={setAssignee}
        loadOptions={(query) => searchUsers(query)}
        placeholder="e.g. Lina or designer"
      />
      <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", minBlockSize: "2.5rem" }}>
        {assignee ? (
          <>
            <Avatar name={assignee.label} size="sm" />
            <span>
              Assigned to <strong>{assignee.label}</strong> ({assignee.description})
            </span>
          </>
        ) : (
          <span>{text.trim() ? `External reviewer: ${text.trim()}` : "Unassigned"}</span>
        )}
      </div>
    </div>
  );
}

 const __studioPreset_AsyncUsers: Story = {
  name: "Async user search",
  parameters: { controls: { include: [] } },
  render: () => (
    <Specimen
      title="Assign a user"
      note="Suggestions load 300ms after typing stops from a fake API that answers in 600ms. “Loading suggestions” and “N suggestions available” are announced politely, stale answers are ignored and the typed text is highlighted in each suggestion."
    >
      <AssignUser />
    </Specimen>
  ),
};

 const __studioPreset_States: Story = {
  parameters: { controls: { include: ["size", "shape"] } },
  render: (args) => (
    <Specimen title="States" note="Free text is always allowed; selecting a suggestion fills the field with its label. A failing source shows and announces an error instead of an empty list.">
      <div className="specimen__grid">
        <Autocomplete {...args} label="Reviewer" defaultValue="Daniel Okafor" description="" />
        <Autocomplete {...args} label="City" description="Type to see the failure message." loadOptions={() => Promise.reject(new Error("offline"))} errorText="Suggestions are unavailable offline" placeholder="Type a city" />
        <Autocomplete {...args} label="Owner" status="error" message="Choose someone in your workspace." defaultValue="unknown@example.com" description="" />
        <Autocomplete {...args} label="Approver" disabled description="Approvers are assigned automatically." />
      </div>
    </Specimen>
  ),
};



// Studio catalog: fixtures are selected through Playground Controls.
const __studioStoryPresets = {
  "Playground": __studioPreset_Playground,
  "Async user search": __studioPreset_AsyncUsers,
  "States": __studioPreset_States,
};

export const Playground = presetPlayground<Parameters<NonNullable<Story["render"]>>[0]>(
  meta,
  __studioStoryPresets,
  "Playground",
);
