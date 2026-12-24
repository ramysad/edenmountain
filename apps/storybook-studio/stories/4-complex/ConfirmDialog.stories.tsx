import { PrimitiveDocsPage } from "../primitive-docs.js";
import { StudioDocsContainer } from "../docs-preview.js";
import { presetPlayground } from "../preset-playground.js";
import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { Checkbox, ConfirmDialog } from "@uxms/components-react";
import { Specimen, schemaBooleanArgs, primitiveArgTypes, hiddenArgTypes } from "../support.js";

const meta = {
  tags: ["autodocs"],
  includeStories: ["Playground"],
  title: "Studio/4 Complex components/Overlays and behaviour/Confirm dialog",
  id: "studio-4-complex-components-confirm-dialog",
  component: ConfirmDialog,
  parameters: { uxms: { component: "confirm-dialog" }, docs: { page: PrimitiveDocsPage, container: StudioDocsContainer } },
  argTypes: { ...primitiveArgTypes("confirm-dialog") },
  args: {
    ...schemaBooleanArgs("confirm-dialog"),
    title: "Delete project?",
    description: "This permanently deletes the project, its files and comments. This cannot be undone.",
    confirmLabel: "Delete project",
    triggerLabel: "Delete project",
  },
} satisfies Meta<typeof ConfirmDialog>;
export default meta;
type Story = StoryObj<typeof meta>;

 const __studioPreset_Playground: Story = {
  render: (args) => (
    <div style={{ padding: "1.5rem" }}>
      <ConfirmDialog {...args} />
    </div>
  ),
};

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function DeleteProjectFlow({ defaultOpen }: { defaultOpen?: boolean }) {
  const [fail, setFail] = useState(false);
  const [result, setResult] = useState("");
  return (
    <div style={{ display: "grid", gap: "1rem", justifyItems: "start" }}>
      <Checkbox label="Simulate a network error" checked={fail} onChange={(event) => setFail(event.target.checked)} />
      <ConfirmDialog
        defaultOpen={defaultOpen}
        title="Delete “Website redesign”?"
        description="This permanently deletes the project, its 24 files and 318 comments for everyone on the team. This cannot be undone."
        confirmLabel="Delete project"
        triggerLabel="Delete project"
        confirmText="DELETE"
        onConfirm={async () => {
          await wait(1200);
          if (fail) throw new Error("The server did not respond. Check your connection and try again.");
          setResult("“Website redesign” was deleted.");
        }}
        onCancel={() => setResult("Deletion cancelled.")}
      />
      <p role="status" style={{ margin: 0 }}>
        {result}
      </p>
    </div>
  );
}

 const __studioPreset_DeleteProject: Story = {
  name: "Delete project (open)",
  parameters: { controls: { include: [] } },
  render: () => (
    <Specimen
      title="Delete project"
      note='Rendered open. The destructive tone puts focus on Cancel first; Delete project stays disabled until "DELETE" is typed exactly. Confirming shows a loading button for the async request: success closes the dialog and returns focus, a failure keeps it open with an error alert.'
    >
      <DeleteProjectFlow defaultOpen />
    </Specimen>
  ),
};

 const __studioPreset_AccentConfirmation: Story = {
  name: "Non-destructive",
  parameters: { controls: { include: ["tone"] } },
  args: { tone: "tone.accent" },
  render: (args) => (
    <Specimen title="Publish confirmation" note="For a reversible action the accent tone is used and Confirm receives focus first.">
      <ConfirmDialog
        tone={args.tone}
        title="Publish the new theme?"
        description="Everyone sees the new colours and type on their next visit. You can roll back from Release history."
        confirmLabel="Publish theme"
        cancelLabel="Not now"
        triggerLabel="Publish theme"
        onConfirm={() => wait(800)}
      />
    </Specimen>
  ),
};


// Studio catalog: fixtures are selected through Playground Controls.
const __studioStoryPresets = {
  "Playground": __studioPreset_Playground,
  "Delete project (open)": __studioPreset_DeleteProject,
  "Non-destructive": __studioPreset_AccentConfirmation,
};

export const Playground = presetPlayground<Parameters<NonNullable<Story["render"]>>[0]>(
  meta,
  __studioStoryPresets,
  "Playground",
);
