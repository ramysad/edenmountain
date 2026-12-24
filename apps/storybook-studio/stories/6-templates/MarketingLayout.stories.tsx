import { presetPlayground } from "../preset-playground.js";
import type { Meta, StoryObj } from "@storybook/react";
import { MarketingLayout } from "@uxms/components-react";
import { schemaArgTypes, schemaBooleanArgs } from "../support.js";
import { MarketingSections, SITE_FOOTER, SITE_HEADER } from "./marketing-content.js";
import { RegionPlaceholder, TemplateCanvas } from "./template-support.js";

const meta = {
  includeStories: ["Playground"],
  title: "Studio/6 Templates/Marketing layout",
  component: MarketingLayout,
  parameters: { layout: "fullscreen", uxms: { component: "marketing-layout" } },
  argTypes: schemaArgTypes("marketing-layout"),
  args: { ...schemaBooleanArgs("marketing-layout") },
} satisfies Meta<typeof MarketingLayout>;
export default meta;
type Story = StoryObj<typeof meta>;

 const __studioPreset_Playground: Story = {
  render: (args) => (
    <TemplateCanvas>
      <MarketingLayout {...args} header={SITE_HEADER} footer={SITE_FOOTER}>
        <MarketingSections />
      </MarketingLayout>
    </TemplateCanvas>
  ),
};

 const __studioPreset_Regions: Story = {
  parameters: { controls: { include: ["containerWidth", "sticky"] } },
  render: (args) => (
    <TemplateCanvas>
      <MarketingLayout
        containerWidth={args.containerWidth}
        sticky={args.sticky}
        header={<RegionPlaceholder name="header" note="In the <header> banner: brand, a labelled <nav> and a call to action, spread across the row." style={{ inlineSize: "100%" }} />}
        footer={<RegionPlaceholder name="footer" note="In the <footer> contentinfo: link columns and legal text." />}
      >
        <div style={{ display: "grid", gap: "var(--uxms-semantic-space-inset-md)", padding: "var(--uxms-semantic-space-inset-md)" }}>
          <RegionPlaceholder heading="h1" name="children" note="<main id tabIndex=-1> holding a sequence of MarketingSection: hero, features, pricing, FAQ, call to action." minBlockSize="10rem" />
          <RegionPlaceholder name="MarketingSection" note="Each section: eyebrow, title (names the region), description and content in a token-width Container, with tone and rhythm from tokens." minBlockSize="10rem" />
          <RegionPlaceholder name="MarketingSection" note="sectionTone: default, subtle, inverse or accent." minBlockSize="10rem" />
        </div>
      </MarketingLayout>
    </TemplateCanvas>
  ),
};

 const __studioPreset_Example: Story = {
  parameters: { controls: { include: ["sticky"] } },
  render: (args) => (
    <TemplateCanvas>
      <MarketingLayout sticky={args.sticky} header={SITE_HEADER} footer={SITE_FOOTER}>
        <MarketingSections />
      </MarketingLayout>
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
