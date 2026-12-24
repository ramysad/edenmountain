import { presetPlayground } from "../preset-playground.js";
import { PrimitiveDocsPage } from "../primitive-docs.js";
import { StudioDocsContainer } from "../docs-preview.js";

import type { Meta, StoryObj } from "@storybook/react";
import { Link } from "@uxms/components-react";
import { Row, Specimen, primitiveArgTypes as schemaArgTypes, schemaBooleanArgs } from "../support.js";

const meta: Meta<typeof Link> = {
  tags: ["autodocs"],
  includeStories: ["Playground"],
  title: "Studio/2 Primitives/Actions/Link",
  // Pinned to the original id so links, bookmarks and tests survive the move.
  id: "studio-2-primitives-link",
  component: Link,
  parameters: { docs: { page: PrimitiveDocsPage, container: StudioDocsContainer }, uxms: { component: "link" } },
  argTypes: { ...(schemaArgTypes("link")) },
  args: { ...(({ ...schemaBooleanArgs("link"), label: "Read the accessibility statement", href: "#accessibility-statement" })) }
};
export default meta;
type Story = StoryObj<typeof meta>;

 const __studioPreset_Playground: Story = {};

 const __studioPreset_States: Story = {
  parameters: { controls: { include: ["tone", "underline"] } },
  render: (args) => (
    <Specimen title="Links" note='Native anchors: Enter follows the link, the focus ring uses the focus tokens, and external links add rel="noopener noreferrer", an icon and a hidden “(opens in a new tab)”. Underline stays on in running text so links are not identified by colour alone.'>
      <p style={{ margin: 0, maxInlineSize: "60ch" }}>
        Before you publish, check the <Link {...args} href="#contrast-guide" label="colour contrast guide" /> and run the automated audit. Questions about licensing are answered in the{" "}
        <Link {...args} external href="https://www.w3.org/WAI/standards-guidelines/wcag/" label="WCAG overview" />.
      </p>
      <Row label="tone">
        <Link {...args} tone="tone.accent" label="Accent" href="#tone-accent" />
        <Link {...args} tone="tone.neutral" label="Neutral" href="#tone-neutral" />
        <Link {...args} tone="tone.danger" label="Delete account" href="#tone-danger" />
        <Link {...args} tone="tone.success" label="View receipt" href="#tone-success" />
      </Row>
      <Row label="underline">
        <Link {...args} underline="always" label="Always underlined" href="#underline-always" />
        <Link {...args} underline="hover" label="Underline on hover (navigation)" href="#underline-hover" />
        <Link {...args} underline="none" label="Never underlined (placed lists only)" href="#underline-none" />
        <Link {...args} underline="none" className="uxms-link--expand" label="Expanding line (navigation)" href="#underline-expand" />
      </Row>
      <Row label="icons">
        <Link {...args} iconStart="action.download" label="Download the report (PDF, 2 MB)" href="#download" />
        <Link {...args} iconStart="nav.chevron-back" label="Back to projects" href="#back" />
        <Link {...args} external label="Status page" href="https://example.com/status" />
      </Row>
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
