import { presetPlayground } from "../preset-playground.js";
import { PrimitiveDocsPage } from "../primitive-docs.js";
import { StudioDocsContainer } from "../docs-preview.js";

import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { Avatar, Button, Inline, Skeleton, Stack, VisuallyHidden } from "@uxms/components-react";
import { Row, Specimen, primitiveArgTypes as schemaArgTypes, schemaBooleanArgs } from "../support.js";

const meta: Meta<typeof Skeleton> = {
  tags: ["autodocs"],
  includeStories: ["Playground"],
  title: "Studio/2 Primitives/Feedback/Skeleton",
  // Pinned to the original id so links, bookmarks and tests survive the move.
  id: "studio-2-primitives-skeleton",
  component: Skeleton,
  parameters: { docs: { page: PrimitiveDocsPage, container: StudioDocsContainer, previewLayout: "rows", relatedNote: "The loading-profile example composes Skeleton with Stack, Inline, Avatar, Button and VisuallyHidden; Skeleton itself stays a layout-agnostic placeholder." }, uxms: { component: "skeleton" } },
  argTypes: { ...(schemaArgTypes("skeleton")) },
  args: { ...(({ ...schemaBooleanArgs("skeleton") })) }
};
export default meta;
type Story = StoryObj<typeof meta>;

 const __studioPreset_Playground: Story = {
  render: (args) => (
    <div style={{ maxInlineSize: 420 }}>
      <Skeleton {...args} />
    </div>
  ),
};

/** The parent region carries aria-busy and a status message; the skeletons themselves are aria-hidden. */
function LoadingProfile() {
  const [loading, setLoading] = useState(true);
  return (
    <Stack gap="spacing.sm">
      <section aria-labelledby="skeleton-profile-title" aria-busy={loading} style={{ padding: 16, border: "1px solid var(--uxms-semantic-color-border-default)", borderRadius: "var(--uxms-semantic-radius-surface)", background: "var(--uxms-semantic-color-surface-raised)" }}>
        <h2 id="skeleton-profile-title" style={{ marginBlock: "0 12px", fontSize: "var(--uxms-semantic-font-size-lg)" }}>Team member</h2>
        <VisuallyHidden role="status">{loading ? "Loading…" : "Profile loaded"}</VisuallyHidden>
        {loading ? (
          <Inline gap="spacing.sm" align="start" wrap={false}>
            <Skeleton skeletonShape="circle" />
            <Skeleton skeletonShape="text" lines={3} style={{ flex: 1 }} />
          </Inline>
        ) : (
          <Inline gap="spacing.sm" align="start" wrap={false}>
            <Avatar label="Maya Saab" size="lg" />
            <div>
              <p style={{ margin: 0, fontWeight: 600 }}>Maya Saab</p>
              <p style={{ margin: 0 }}>Accessibility lead, Beirut</p>
              <p style={{ margin: 0 }}>Joined March 2024</p>
            </div>
          </Inline>
        )}
      </section>
      <Button size="sm" appearance="outline" label={loading ? "Finish loading" : "Load again"} onClick={() => setLoading(!loading)} />
    </Stack>
  );
}

 const __studioPreset_Shapes: Story = {
  parameters: { controls: { include: [] } },
  render: () => (
    <Specimen title="Skeletons" note='Placeholders are aria-hidden. Mark the loading region aria-busy="true" and announce “Loading…” in a visually hidden status. The shimmer stops under reduced motion and the shapes keep an outline in forced-colours mode.'>
      <Row label="text">
        <Skeleton skeletonShape="text" lines={3} style={{ inlineSize: "min(100%, 320px)" }} />
      </Row>
      <Row label="rect">
        <Skeleton skeletonShape="rect" style={{ inlineSize: "min(100%, 320px)" }} />
      </Row>
      <Row label="circle">
        <Skeleton skeletonShape="circle" />
      </Row>
      <Row label="loading region">
        <LoadingProfile />
      </Row>
    </Specimen>
  ),
};



// Studio catalog: fixtures are selected through Playground Controls.
const __studioStoryPresets = {
  "Playground": __studioPreset_Playground,
  "Shapes": __studioPreset_Shapes,
};

export const Playground = presetPlayground<Parameters<NonNullable<Story["render"]>>[0]>(
  meta,
  __studioStoryPresets,
  "Playground",
);
