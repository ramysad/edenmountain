import { presetPlayground } from "../preset-playground.js";
import { PrimitiveDocsPage } from "../primitive-docs.js";
import { StudioDocsContainer } from "../docs-preview.js";

import type { Meta, StoryObj } from "@storybook/react";
import { FeatureCard, type FeatureCardProps } from "@uxms/components-react";
import { primitiveArgTypes, schemaBooleanArgs, storyGlobals } from "../support.js";

const ENGLISH = {
  category: "Collaboration",
  title: "Work better together",
  featureDescription: "Bring everyday work into one clear, connected place.",
};

const ARABIC = {
  category: "التعاون",
  title: "اعملوا معًا بصورة أفضل",
  featureDescription: "اجمع أعمالك اليومية في مكان واحد واضح ومترابط.",
};

const meta: Meta<typeof FeatureCard> = {
  tags: ["autodocs"],
  includeStories: ["Playground"],
  title: "Studio/3 Composites/Display/Card/Feature card",
  id: "studio-3-composites-display-card-feature-card",
  component: FeatureCard,
  parameters: {
    uxms: { component: "feature-card" },
    docs: {
      page: PrimitiveDocsPage,
      container: StudioDocsContainer,
      relatedNote: "The optional semantic icon is decorative; the title remains the single destination. A leading slot aligns the icon to the first line without changing the shared Card shell.",
    },
  },
  argTypes: { ...primitiveArgTypes("feature-card") },
  render: (args, { globals }) => {
    const { dir } = storyGlobals(globals);
    const copy = dir === "rtl" ? ARABIC : ENGLISH;
    const localized = (key: keyof typeof ENGLISH) => args[key] === ENGLISH[key] ? copy[key] : args[key];
    return (
      <div style={{ maxInlineSize: 380 }}>
        <FeatureCard
          {...args}
          category={String(localized("category") ?? "")}
          title={String(localized("title") ?? "")}
          featureDescription={String(localized("featureDescription") ?? "")}
          lang={dir === "rtl" ? "ar" : "en"}
          dir={dir}
        />
      </div>
    );
  },
  args: { ...schemaBooleanArgs("feature-card"), ...ENGLISH },
};

export default meta;
type Story = StoryObj<FeatureCardProps>;

const __studioPreset_Playground: Story = {};
const __studioStoryPresets = { Playground: __studioPreset_Playground };

export const Playground = presetPlayground<Parameters<NonNullable<Story["render"]>>[0]>(
  meta,
  __studioStoryPresets,
  "Playground",
);
