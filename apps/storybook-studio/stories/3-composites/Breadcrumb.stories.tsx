import { presetPlayground } from "../preset-playground.js";
import { PrimitiveDocsPage } from "../primitive-docs.js";
import { StudioDocsContainer } from "../docs-preview.js";

import type { Meta, StoryObj } from "@storybook/react";
import { Breadcrumb } from "@uxms/components-react";
import { Specimen, primitiveArgTypes as schemaArgTypes, schemaBooleanArgs } from "../support.js";

const meta: Meta<typeof Breadcrumb> = {
  tags: ["autodocs"],
  includeStories: ["Playground"],
  title: "Studio/3 Composites/Lists and navigation/Breadcrumb",
  // Pinned to the original id so links, bookmarks and tests survive the move.
  id: "studio-2-primitives-breadcrumb",
  component: Breadcrumb,
  parameters: { docs: { page: PrimitiveDocsPage, container: StudioDocsContainer, previewLayout: "rows", relatedNote: "The collapsed-trail “Show N more” control stays a native text button: it sits inline in the trail at the link’s 24px target, where Button’s smallest size is 32px tall." }, uxms: { component: "breadcrumb" } },
  argTypes: { ...(schemaArgTypes("breadcrumb")) },
  args: { ...(({ ...schemaBooleanArgs("breadcrumb"), label: "Breadcrumb" })) }
};
export default meta;
type Story = StoryObj<typeof meta>;

 const __studioPreset_Playground: Story = {};

const ARTICLE_TRAIL = [
  { label: "Help centre", href: "#help" },
  { label: "Accounts and billing", href: "#billing" },
  { label: "Invoices", href: "#invoices" },
  { label: "Payment methods", href: "#payment-methods" },
  { label: "Update the card used for automatic renewals of a team workspace subscription" },
];

 const __studioPreset_PageHeader: Story = {
  parameters: { controls: { include: ["tone"] } },
  render: (args) => (
    <Specimen
      title="Breadcrumb in a page header"
      note='A labelled nav with an ordered list. The current page is plain text with aria-current="page"; chevron separators are hidden from assistive technology and mirror in right-to-left layouts. Long trails wrap instead of overflowing.'
    >
      <header style={{ display: "grid", gap: "0.75rem", maxInlineSize: "48rem" }}>
        <Breadcrumb {...args} label="Breadcrumb" />
        <h2 style={{ margin: 0, fontSize: "var(--uxms-semantic-font-size-2xl)" }}>Arc LED desk lamp</h2>
        <p style={{ margin: 0, color: "var(--uxms-semantic-color-text-secondary)" }}>Dimmable, 2700–6500 K, with a weighted aluminium base.</p>
      </header>
      <section aria-labelledby="breadcrumb-collapse-title" style={{ display: "grid", gap: "0.75rem", maxInlineSize: "48rem" }}>
        <h2 id="breadcrumb-collapse-title" style={{ margin: 0, fontSize: "var(--uxms-semantic-font-size-lg)" }}>
          Collapsed deep trail
        </h2>
        <p style={{ margin: 0, color: "var(--uxms-semantic-color-text-secondary)" }}>
          With more than four levels the middle collapses behind a “Show 2 more” button; activating it reveals the trail and moves focus to the first revealed link.
        </p>
        <Breadcrumb {...args} label="Help article breadcrumb" items={ARTICLE_TRAIL} collapse />
      </section>
    </Specimen>
  ),
};



// Studio catalog: fixtures are selected through Playground Controls.
const __studioStoryPresets = {
  "Playground": __studioPreset_Playground,
  "Page Header": __studioPreset_PageHeader,
};

export const Playground = presetPlayground<Parameters<NonNullable<Story["render"]>>[0]>(
  meta,
  __studioStoryPresets,
  "Playground",
);
