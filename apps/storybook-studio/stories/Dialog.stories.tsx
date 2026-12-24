import { PrimitiveDocsPage } from "./primitive-docs.js";
import { StudioDocsContainer } from "./docs-preview.js";
import type { Meta, StoryObj } from "@storybook/react";
import { useState } from "react";
import { Button, Dialog, Input } from "@uxms/components-react";
import { Specimen, schemaBooleanArgs, primitiveArgTypes, hiddenArgTypes } from "./support.js";

const meta = {
  tags: ["autodocs"],
  includeStories: ["Playground"],
  title: "Studio/4 Complex components/Overlays and behaviour/Dialog",
  id: "studio-4-complex-components-dialog",
  component: Dialog,
  parameters: { uxms: { component: "dialog" }, docs: { page: PrimitiveDocsPage, container: StudioDocsContainer } },
  argTypes: { ...primitiveArgTypes("dialog"), ...hiddenArgTypes("open") },
  args: { ...schemaBooleanArgs("dialog"), open: false, label: "Publish changes?", description: "The new theme replaces the current one for every visitor." },
} satisfies Meta<typeof Dialog>;
export default meta;
type Story = StoryObj<typeof meta>;

function DialogDemo(args: React.ComponentProps<typeof Dialog>) {
  const [open, setOpen] = useState(false);
  return (
    <Specimen title="Modal dialog" note="showModal() makes the page inert and contains focus; Escape and the backdrop close it only when dismissible; focus returns to the trigger.">
      <Button label="Review and publish" onClick={() => setOpen(true)} />
      <Dialog
        {...args}
        open={open}
        onClose={() => setOpen(false)}
        actions={
          <>
            <Button appearance="outline" label="Cancel" onClick={() => setOpen(false)} />
            <Button label="Publish" onClick={() => setOpen(false)} />
          </>
        }
      >
        <Input label="Release note" description="Shown in the changelog." />
      </Dialog>
    </Specimen>
  );
}

export const Playground: Story = { render: (args) => <DialogDemo {...args} /> };
