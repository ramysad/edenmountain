import { presetPlayground } from "../preset-playground.js";
import { PrimitiveDocsPage } from "../primitive-docs.js";
import { StudioDocsContainer } from "../docs-preview.js";

import type { Meta, StoryObj } from "@storybook/react";
import { PackageCard, type PackageCardProps } from "@uxms/components-react";
import { primitiveArgTypes, schemaBooleanArgs } from "../support.js";

const meta: Meta<typeof PackageCard> = {
  tags: ["autodocs"],
  includeStories: ["Playground"],
  title: "Studio/3 Composites/Display/Card/Package card",
  id: "studio-3-composites-display-card-package-card",
  component: PackageCard,
  parameters: {
    uxms: { component: "package-card" },
    docs: {
      page: PrimitiveDocsPage,
      container: StudioDocsContainer,
      relatedNote: "This card represents a package or plan and starts in its normal state, with Media off. Enable Media to show the library Media component above the content, using an illustration, image or video. Aspect ratio, fit, intent and fill are in Media; Image, Alternative text and Video are in Content and hide while Media is off. Show badge works independently of Featured: normal badges use Subtle/System; featured badges use Brand and the selected style. Actions > Action placement moves the button After price or to the Bottom. Its billing period is explicit, highlights and included features are semantic lists, and its selection button stays separate from the card and title.",
    },
  },
  argTypes: { ...primitiveArgTypes("package-card") },
  args: {
    ...schemaBooleanArgs("package-card"),
    title: "Professional",
    packageDescription: "For teams that need to track and visualise multiple projects.",
    packageMode: "paid",
    amount: 45,
    currency: "USD",
    locale: "en-US",
    billingPeriod: "per month",
    packagePeriodPlacement: "below",
    featuredPlan: false,
    featuredLabel: "Most popular",
    showPackageHighlights: true,
    packageHighlights: "[{\"id\":\"boards\",\"label\":\"Unlimited boards\",\"icon\":\"object.dashboard\"},{\"id\":\"storage\",\"label\":\"Storage (250 MB/file)\",\"icon\":\"object.folder\"},{\"id\":\"runs\",\"label\":\"1,000 workspace command runs\",\"icon\":\"object.command\"}]",
    showPackageFeatures: true,
    packageFeaturesHeading: "Everything in Free, plus:",
    packageFeatures: "[{\"id\":\"checklists\",\"label\":\"Advanced checklists\"},{\"id\":\"fields\",\"label\":\"Custom fields\"},{\"id\":\"searches\",\"label\":\"Saved searches\"}]",
    packageActionLabel: "Get started",
    packageActionIntent: "default",
  },
  render: (args) => (
    <div style={{ maxInlineSize: 360 }}>
      <PackageCard {...args} />
    </div>
  ),
};

export default meta;
type Story = StoryObj<PackageCardProps>;

const __studioPreset_Playground: Story = {};
const __studioStoryPresets = { Playground: __studioPreset_Playground };

export const Playground = presetPlayground<Parameters<NonNullable<Story["render"]>>[0]>(
  meta,
  __studioStoryPresets,
  "Playground",
);
