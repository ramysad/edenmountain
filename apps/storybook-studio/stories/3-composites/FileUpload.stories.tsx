import { presetPlayground } from "../preset-playground.js";
import { PrimitiveDocsPage } from "../primitive-docs.js";
import { StudioDocsContainer } from "../docs-preview.js";

import type { Meta, StoryObj } from "@storybook/react";
import { FileUpload } from "@uxms/components-react";
import { Specimen, primitiveArgTypes as schemaArgTypes, schemaBooleanArgs } from "../support.js";

const MB = 1024 * 1024;
const sample = (name: string, bytes: number, type: string) => new File([new Uint8Array(bytes)], name, { type, lastModified: 1_700_000_000_000 });

const meta: Meta<typeof FileUpload> = {
  tags: ["autodocs"],
  includeStories: ["Playground"],
  title: "Studio/3 Composites/Form controls/File upload",
  // Pinned to the original id so links, bookmarks and tests survive the move.
  id: "studio-2-primitives-file-upload",
  component: FileUpload,
  parameters: { docs: { page: PrimitiveDocsPage, container: StudioDocsContainer, previewLayout: "rows", relatedNote: "The Choose file control remains a native label for the visually hidden file input so it opens the platform picker; per-file remove actions use IconButton." }, uxms: { component: "file-upload" } },
  argTypes: { ...(schemaArgTypes("file-upload")) },
  args: { ...(({ ...schemaBooleanArgs("file-upload"), label: "Attachments", description: "PDF, PNG or JPG, up to 5 MB each.", accept: ".pdf,image/png,image/jpeg", maxSize: 5 * MB })) }
};
export default meta;
type Story = StoryObj<typeof meta>;

 const __studioPreset_Playground: Story = {};

 const __studioPreset_States: Story = {
  parameters: { controls: { include: ["shape"] } },
  render: (args) => (
    <Specimen title="States" note="Tab reaches the native file input behind the Choose button; Enter or Space opens the picker. Dropped files are checked against the accepted types and size, each file has a named remove button, and additions and removals are announced.">
      <div className="specimen__grid specimen__grid--wide">
        <FileUpload {...args} />
        <FileUpload
          {...args}
          label="Site survey"
          description="Add photos and the signed report."
          defaultFiles={[sample("site-survey-report-final-signed.pdf", Math.round(2.4 * MB), "application/pdf"), sample("north-elevation.jpg", 860_000, "image/jpeg")]}
        />
        <FileUpload {...args} label="Profile photo" description="Square images work best." multiple={false} accept="image/png,image/jpeg" defaultFiles={[sample("avatar.png", 182_000, "image/png")]} />
        <FileUpload {...args} label="Proof of address" description="" status="error" message="Upload a utility bill or bank statement from the last 3 months." />
        <FileUpload {...args} label="Invoice" description="" status="success" message="Invoice received. We will reply within 2 working days." defaultFiles={[sample("invoice-0423.pdf", 96_000, "application/pdf")]} />
        <FileUpload {...args} label="Contract" description="Uploads open after the quote is approved." disabled />
      </div>
    </Specimen>
  ),
};



// Studio catalog: fixtures are selected through Playground Controls.
const __studioStoryPresets = {
  "Playground": __studioPreset_Playground,
  "States": __studioPreset_States,
};

export const Playground = presetPlayground<Parameters<NonNullable<Story["render"]>>[0]>(
  meta,
  __studioStoryPresets,
  "Playground",
);
