import { presetPlayground } from "../preset-playground.js";
import type { Meta, StoryObj } from "@storybook/react";
import { Button, Cluster, MarketingSection } from "@uxms/components-react";
import { schemaArgTypes, schemaBooleanArgs } from "../support.js";
import { TemplateCanvas } from "./template-support.js";

const meta = {
  includeStories: ["Playground"],
  title: "Studio/6 Templates/Marketing section",
  component: MarketingSection,
  parameters: { layout: "fullscreen", uxms: { component: "marketing-section" } },
  argTypes: schemaArgTypes("marketing-section"),
  args: {
    ...schemaBooleanArgs("marketing-section"),
    title: "Everything your team needs",
    eyebrow: "Features",
    description: "Start with a template, keep your brand, and let every screen meet WCAG 2.2 AA from day one.",
  },
} satisfies Meta<typeof MarketingSection>;
export default meta;
type Story = StoryObj<typeof meta>;

 const __studioPreset_Playground: Story = {
  render: (args) => (
    <TemplateCanvas>
      <MarketingSection {...args}>
        <Cluster gap="spacing.sm" justify={args.align === "center" ? "center" : "start"}>
          <Button label="Start free trial" />
        </Cluster>
      </MarketingSection>
    </TemplateCanvas>
  ),
};

 const __studioPreset_Tones: Story = {
  parameters: { controls: { include: ["align", "size"] } },
  render: (args) => (
    <TemplateCanvas>
      {(["default", "subtle", "accent", "inverse"] as const).map((tone) => (
        <MarketingSection
          key={tone}
          sectionTone={tone}
          align={args.align}
          size={args.size}
          eyebrow={`sectionTone: ${tone}`}
          title={{ default: "Page surface", subtle: "Sunken surface", accent: "Accent wash", inverse: "Inverse surface" }[tone]}
          description="Background, text, muted and eyebrow colours switch together, so contrast holds in light, dark and high-contrast modes."
        >
          <Cluster gap="spacing.sm" justify={args.align === "center" ? "center" : "start"}>
            <Button label="Primary action" />
          </Cluster>
        </MarketingSection>
      ))}
    </TemplateCanvas>
  ),
};


// Studio catalog: fixtures are selected through Playground Controls.
const __studioStoryPresets = {
  "Playground": __studioPreset_Playground,
  "Tones": __studioPreset_Tones,
};

export const Playground = presetPlayground<Parameters<NonNullable<Story["render"]>>[0]>(
  meta,
  __studioStoryPresets,
  "Playground",
);
