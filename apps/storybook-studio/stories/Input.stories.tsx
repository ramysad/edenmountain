import { presetPlayground } from "./preset-playground.js";
import { fieldStateHiddenArgTypes, withFieldStates } from "./field-states.js";
import { PrimitiveDocsPage } from "./primitive-docs.js";
import { StudioDocsContainer } from "./docs-preview.js";
import type { Meta, StoryObj } from "@storybook/react";
import { Input } from "@uxms/components-react";
import { Row, Specimen, copyFor, primitiveArgTypes as schemaArgTypes, schemaBooleanArgs } from "./support.js";

const meta = {
  tags: ["autodocs"],
  includeStories: ["Playground"],
  title: "Studio/2 Primitives/Form controls/Input",
  // Pinned to the original id so links, bookmarks and tests survive the move.
  id: "studio-2-primitives-input",
  component: Input,
  parameters: { docs: { page: PrimitiveDocsPage, container: StudioDocsContainer, previewLayout: "rows" }, uxms: { component: "input" } },
  argTypes: { ...schemaArgTypes("input"), ...fieldStateHiddenArgTypes() },
  args: { ...schemaBooleanArgs("input"), label: "Email address", description: "We use this only to send a demo confirmation.", inputType: "email", iconStart: "object.mail" },
} satisfies Meta<typeof Input>;
export default meta;
type Story = StoryObj<typeof meta>;

 const __studioPreset_Playground: Story = {
  render: (args, { globals }) => {
    const copy = copyFor(globals);
    const messages = { error: copy.errorMsg, warning: copy.warningMsg, success: copy.successMsg };
    const sample = args.status && args.status !== "default" ? messages[args.status] : undefined;
    // Show the tooltip message as soon as it is chosen, so the preview never looks empty.
    return <Input {...args} message={args.message || sample} defaultMessageOpen={args.messagePlacement === "tooltip"} />;
  },
};

 const __studioPreset_States: Story = {
  parameters: { controls: { include: ["size", "shape", "iconStart"] } },
  render: (args, { globals }) => {
    const copy = copyFor(globals);
    const base = { ...args, label: copy.email, inputType: "email" as const, defaultValue: "ada@example.com" };
    return (
      <Specimen title="States" note="Messages are linked with aria-describedby; errors set aria-invalid and are announced.">
        <div className="specimen__grid">
          <Input {...base} description={copy.emailHelp} defaultValue="" placeholder="name@example.com" />
          <Input {...base} status="error" message={copy.errorMsg} defaultValue="ada@" />
          <Input {...base} status="warning" message={copy.warningMsg} defaultValue="team@example.com" />
          <Input {...base} status="success" message={copy.successMsg} />
          <Input {...base} disabled description={copy.emailHelp} />
          <Input {...base} readOnly description={copy.emailHelp} />
        </div>
      </Specimen>
    );
  },
};

 const __studioPreset_Sizes: Story = {
  parameters: { controls: { include: ["shape", "iconStart", "status"] } },
  render: (args, { globals }) => {
    const copy = copyFor(globals);
    return (
      <Specimen title="Sizes" note="Padding and control heights follow the Global UI Density foundation setting.">
        {(["sm", "md", "lg"] as const).map((size) => (
          <Row key={size} label={size}>
            <div style={{ inlineSize: "min(100%, 320px)" }}>
              <Input {...args} size={size} label={copy.name} inputType="text" iconStart={args.iconStart ?? "object.user"} description="" />
            </div>
          </Row>
        ))}
      </Specimen>
    );
  },
};

 const __studioPreset_DirectionalValues: Story = {
  name: "Directional values in RTL",
  parameters: { controls: { include: ["size", "shape"] } },
  render: (args, { globals }) => {
    const copy = copyFor(globals);
    return (
      <Specimen title="Email, URL and phone" note="Switch Direction to RTL: labels follow the layout, while the values stay left-to-right.">
        <div className="specimen__grid">
          <Input {...args} label={copy.email} inputType="email" iconStart="object.mail" description="" defaultValue="ada@example.com" />
          <Input {...args} label={copy.website} inputType="url" iconStart="object.globe" description="" defaultValue="https://example.com/path" />
          <Input {...args} label={copy.phone} inputType="tel" iconStart="object.phone" description="" defaultValue="+971 4 123 4567" />
          <Input {...args} label={copy.search} inputType="search" iconStart="action.search" description="" />
        </div>
      </Specimen>
    );
  },
};


// Studio catalog: fixtures are selected through Playground Controls.
const __studioStoryPresets = withFieldStates("input", {
  "Playground": __studioPreset_Playground,
  "States": __studioPreset_States,
  "Sizes": __studioPreset_Sizes,
  "Directional values in RTL": __studioPreset_DirectionalValues,
});

export const Playground = presetPlayground<Parameters<NonNullable<Story["render"]>>[0]>(
  meta,
  __studioStoryPresets,
  "Playground",
);
