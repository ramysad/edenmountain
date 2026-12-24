import { presetPlayground } from "../preset-playground.js";
import { PrimitiveDocsPage } from "../primitive-docs.js";
import { StudioDocsContainer } from "../docs-preview.js";

import { useId, useState } from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { Button, EmptyState, Grid, Inline, Input, Stack } from "@uxms/components-react";
import { Row, Specimen, contentActions, primitiveArgTypes, schemaBooleanArgs } from "../support.js";

/** Decorative illustration drawn in currentColor, so it follows the empty-state icon colour token in every theme and mode. */
function FolderIllustration() {
  return (
    <svg viewBox="0 0 160 120" width="160" height="120" aria-hidden="true" focusable="false">
      <rect x="18" y="30" width="124" height="78" rx="10" fill="currentColor" opacity="0.12" />
      <path d="M18 40a10 10 0 0 1 10-10h34l10 12h60a10 10 0 0 1 10 10v8H18z" fill="currentColor" opacity="0.28" />
      <rect x="40" y="58" width="80" height="8" rx="4" fill="currentColor" opacity="0.4" />
      <rect x="40" y="74" width="56" height="8" rx="4" fill="currentColor" opacity="0.28" />
      <circle cx="128" cy="26" r="14" fill="none" stroke="currentColor" strokeWidth="4" opacity="0.6" />
      <path d="M128 19v14M121 26h14" stroke="currentColor" strokeWidth="4" strokeLinecap="round" opacity="0.6" />
    </svg>
  );
}

const ACTIONS = contentActions({
  primaryAction: { name: "Primary action", description: "Label of the main next step, a solid Button." },
  secondaryAction: { name: "Secondary action", description: "Label of an alternative step, an outline Button." },
});

const meta: Meta<typeof EmptyState> = {
  tags: ["autodocs"],
  includeStories: ["Playground"],
  title: "Studio/3 Composites/Feedback/Empty state",
  id: "studio-3-composites-emptystate",
  component: EmptyState,
  parameters: { uxms: { component: "empty-state" }, docs: { page: PrimitiveDocsPage, container: StudioDocsContainer, previewLayout: "rows" } },
  argTypes: { ...primitiveArgTypes("empty-state"), ...ACTIONS.argTypes },
  args: {
    ...schemaBooleanArgs("empty-state"),
    title: "No projects yet",
    description: "Create a project to start collecting feedback from your team.",
    ...ACTIONS.args({
      primaryAction: { label: "Create project", iconStart: "action.add", onClick: () => undefined },
      secondaryAction: { label: "Import from CSV", iconStart: "action.upload", onClick: () => undefined },
    }),
  },
  render: (args) => <EmptyState {...ACTIONS.apply(args)} />,
};
export default meta;
type Story = StoryObj<typeof meta>;

 const __studioPreset_Playground: Story = {};

function ProjectList() {
  const [query, setQuery] = useState("");
  const headingId = useId();
  const searching = query.trim() !== "";
  return (
    <section aria-labelledby={headingId} style={{ border: "1px solid var(--uxms-semantic-color-border-default)", borderRadius: "12px", padding: "20px" }}>
      <Stack gap="spacing.md">
        <Inline justify="between" align="end" gap="spacing.sm">
          <h2 id={headingId} style={{ margin: 0, fontSize: "var(--uxms-semantic-font-size-xl)" }}>
            Projects
          </h2>
          <Button iconStart="action.add" label="New project" />
        </Inline>
        <Input label="Search projects" inputType="search" value={query} onChange={(event) => setQuery(event.target.value)} />
        {searching ? (
          <EmptyState
            headingLevel="h3"
            iconStart="action.search"
            title={`No projects match “${query.trim()}”`}
            description="Check the spelling or try a shorter name."
            secondaryAction={{ label: "Clear search", onClick: () => setQuery("") }}
          />
        ) : (
          <EmptyState
            headingLevel="h3"
            media={<FolderIllustration />}
            title="No projects yet"
            description="Projects collect research, designs and feedback in one place. Start one, or import an existing list."
            primaryAction={{ label: "Create project", iconStart: "action.add", onClick: () => undefined }}
            secondaryAction={{ label: "Import from CSV", iconStart: "action.upload", href: "#import" }}
          />
        )}
      </Stack>
    </section>
  );
}

 const __studioPreset_InProjectList: Story = {
  name: "In a project list",
  parameters: { controls: { include: ["size", "align"] } },
  render: () => (
    <Specimen title="Empty project list" note="The empty state uses a real heading one level below its section heading (headingLevel), so it appears in the heading outline. Type in the search field to see the no-results variant with a Clear search action.">
      <ProjectList />
    </Specimen>
  ),
};

 const __studioPreset_SizesAndAlignment: Story = {
  name: "Sizes and alignment",
  parameters: { controls: { include: ["iconStart", "media"] } },
  render: (raw) => { const args = ACTIONS.apply(raw); return (
    <Specimen title="Sizes and alignment" note="Centre empty states in main content; align them to the start in narrow side panels; stretch makes the actions full width for phones.">
      <Row label="sizes">
        <Grid minItemWidth="md" gap="spacing.md" style={{ inlineSize: "100%" }}>
          {(["sm", "md", "lg"] as const).map((size) => (
            <EmptyState key={size} {...args} size={size} headingLevel="h2" title={`No invoices (${size})`} description="Invoices you send appear here." primaryAction={{ label: "Create invoice", onClick: () => undefined }} secondaryAction={undefined} />
          ))}
        </Grid>
      </Row>
      <Row label="align">
        <Grid minItemWidth="md" gap="spacing.md" style={{ inlineSize: "100%" }}>
          <EmptyState {...args} size="sm" align="start" headingLevel="h2" title="No comments" description="Start the conversation about this design." primaryAction={{ label: "Add comment", onClick: () => undefined }} secondaryAction={undefined} />
          <EmptyState {...args} size="sm" align="stretch" media headingLevel="h2" iconStart="object.inbox" title="Inbox zero" description="You're all caught up. New requests will appear here." primaryAction={{ label: "Open archive", onClick: () => undefined }} secondaryAction={{ label: "Notification settings", href: "#settings" }} />
        </Grid>
      </Row>
    </Specimen>
  ); },
};



// Studio catalog: fixtures are selected through Playground Controls.
const __studioStoryPresets = {
  "Playground": __studioPreset_Playground,
  "In a project list": __studioPreset_InProjectList,
  "Sizes and alignment": __studioPreset_SizesAndAlignment,
};

export const Playground = presetPlayground<Parameters<NonNullable<Story["render"]>>[0]>(
  meta,
  __studioStoryPresets,
  "Playground",
);
