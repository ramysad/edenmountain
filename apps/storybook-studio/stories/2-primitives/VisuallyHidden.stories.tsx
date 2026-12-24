import { presetPlayground } from "../preset-playground.js";
import { PrimitiveDocsPage } from "../primitive-docs.js";
import { StudioDocsContainer } from "../docs-preview.js";

import type { Meta, StoryObj } from "@storybook/react";
import { Icon, IconButton, Inline, Link, Stack, VisuallyHidden } from "@uxms/components-react";
import { Specimen, primitiveArgTypes as schemaArgTypes, schemaBooleanArgs } from "../support.js";

const meta: Meta<typeof VisuallyHidden> = {
  tags: ["autodocs"],
  includeStories: ["Playground"],
  title: "Studio/2 Primitives/Utility/VisuallyHidden",
  // Pinned to the original id so links, bookmarks and tests survive the move.
  id: "studio-2-primitives-visuallyhidden",
  component: VisuallyHidden,
  parameters: { docs: { page: PrimitiveDocsPage, container: StudioDocsContainer, relatedNote: "The examples use Link, IconButton, Inline and Stack as the visible or layout primitives; VisuallyHidden only adds accessible text or reveal-on-focus behavior." }, uxms: { component: "visually-hidden" } },
  argTypes: { ...(schemaArgTypes("visually-hidden")) },
  args: { ...(({ ...schemaBooleanArgs("visually-hidden"), focusable: true })) }
};
export default meta;
type Story = StoryObj<typeof meta>;

 const __studioPreset_Playground: Story = {
  render: (args) => (
    <div style={{ position: "relative", minBlockSize: 120, padding: 16 }}>
      <VisuallyHidden {...args}>
        <Link href="#visually-hidden-content" label="Skip to main content" />
      </VisuallyHidden>
      <p style={{ margin: 0 }}>Press Tab: the skip link appears while it has focus.</p>
      <p id="visually-hidden-content" tabIndex={-1} style={{ marginBlockEnd: 0 }}>Content the skip link jumps to.</p>
    </div>
  ),
};

 const __studioPreset_Patterns: Story = {
  parameters: { controls: { include: [] } },
  render: () => (
    <Specimen title="Visually hidden patterns" note="Hidden text stays in the accessibility tree. With Reveal on focus, the content appears while it (or a link inside) has keyboard focus — the skip-link pattern.">
      <Stack gap="spacing.md">
        <div style={{ position: "relative", padding: 12, border: "1px dashed var(--uxms-semantic-color-border-strong)" }}>
          <VisuallyHidden focusable>
            <Link href="#vh-results" label="Skip to search results" />
          </VisuallyHidden>
          <p style={{ margin: 0 }}>Tab into this box to reveal the skip link.</p>
          <p id="vh-results" tabIndex={-1} style={{ marginBlockEnd: 0 }}>12 results for “tokens”.</p>
        </div>
        <Inline gap="spacing.sm">
          <IconButton iconStart="action.settings" label="Settings" appearance="outline" />
          <span>
            <Icon name="status.warning" /> 3 issues <VisuallyHidden>need attention before publishing</VisuallyHidden>
          </span>
        </Inline>
        <p style={{ margin: 0 }}>
          Price: <strong>$24</strong>
          <VisuallyHidden> per user, per month, billed annually</VisuallyHidden>
          <span aria-hidden="true"> /user/mo</span>
        </p>
      </Stack>
    </Specimen>
  ),
};



// Studio catalog: fixtures are selected through Playground Controls.
const __studioStoryPresets = {
  "Playground": __studioPreset_Playground,
  "Patterns": __studioPreset_Patterns,
};

export const Playground = presetPlayground<Parameters<NonNullable<Story["render"]>>[0]>(
  meta,
  __studioStoryPresets,
  "Playground",
);
