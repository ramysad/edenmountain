import { PrimitiveDocsPage } from "../primitive-docs.js";
import { StudioDocsContainer } from "../docs-preview.js";
import { presetPlayground } from "../preset-playground.js";
import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { ActivityFeed, SAMPLE_ACTIVITY, SAMPLE_ACTIVITY_NOW, type ActivityItem } from "@uxms/components-react";
import { Specimen, schemaBooleanArgs, primitiveArgTypes, hiddenArgTypes } from "../support.js";

const meta = {
  tags: ["autodocs"],
  includeStories: ["Playground"],
  title: "Studio/4 Complex components/Data and content/Activity feed",
  id: "studio-4-complex-components-activity-feed",
  component: ActivityFeed,
  parameters: { uxms: { component: "activity-feed" }, docs: { page: PrimitiveDocsPage, container: StudioDocsContainer, previewLayout: "rows" } },
  argTypes: { ...primitiveArgTypes("activity-feed"), ...hiddenArgTypes("locale", "timeZone") },
  args: { ...schemaBooleanArgs("activity-feed"), label: "Team activity", locale: "en" },
} satisfies Meta<typeof ActivityFeed>;
export default meta;
type Story = StoryObj<typeof meta>;

 const __studioPreset_Playground: Story = {
  render: (args) => (
    <div style={{ maxInlineSize: "40rem" }}>
      <ActivityFeed {...args} />
    </div>
  ),
};

const OLDER: ActivityItem[][] = [
  [
    { id: "b1", actor: "Omar Khalil", action: "closed", object: { label: "Login timeout bug", href: "#bug-412" }, time: "2026-10-26T15:10:00Z" },
    { id: "b2", actor: { name: "Lina Saab" }, action: "commented on", object: { label: "Design tokens v3", href: "#tokens" }, time: "2026-10-26T09:45:00Z", comment: "Contrast pairs now pass in all four themes." },
    { id: "b3", actor: "Daniel Park", action: "created", object: "Search relevance", time: "2026-10-25T13:00:00Z" },
  ],
  [
    { id: "c1", actor: "Sofia Rossi", action: "shared", object: { label: "Q4 roadmap", href: "#roadmap" }, time: "2026-10-22T11:30:00Z", attachment: { name: "q4-roadmap.key", size: "18 MB", href: "#roadmap-file" } },
    { id: "c2", actor: "Maya Haddad", action: "joined", object: "Checkout redesign", time: "2026-10-20T08:00:00Z" },
  ],
];

function TeamFeed() {
  const [items, setItems] = useState<ActivityItem[]>([...SAMPLE_ACTIVITY]);
  const [batch, setBatch] = useState(0);
  const loadMore = () =>
    new Promise<void>((resolve) => {
      setTimeout(() => {
        setItems((current) => [...current, ...(OLDER[batch] ?? [])]);
        setBatch((n) => n + 1);
        resolve();
      }, 700);
    });
  return (
    <div style={{ maxInlineSize: "40rem" }}>
      <ActivityFeed label="Design team activity" items={items} now={SAMPLE_ACTIVITY_NOW} locale="en" hasMore={batch < OLDER.length} totalCount={batch < OLDER.length ? undefined : items.length} onLoadMore={loadMore} />
    </div>
  );
}

 const __studioPreset_TeamActivity: Story = {
  name: "Team activity with load more",
  parameters: { controls: { include: [] } },
  render: () => (
    <Specimen
      title="Team activity"
      note="A WAI-ARIA feed: each article is focusable, labelled by its summary and described by its time and comment. Page Down / Page Up move between articles, Ctrl+End jumps to “Load more” and Ctrl+Home back to the first article. Unread items carry hidden “Unread” text; relative times keep the absolute time in <time datetime> and its title. Loading keeps the feed aria-busy, then announces “3 more activities loaded”."
    >
      <TeamFeed />
    </Specimen>
  ),
};


// Studio catalog: fixtures are selected through Playground Controls.
const __studioStoryPresets = {
  "Playground": __studioPreset_Playground,
  "Team activity with load more": __studioPreset_TeamActivity,
};

export const Playground = presetPlayground<Parameters<NonNullable<Story["render"]>>[0]>(
  meta,
  __studioStoryPresets,
  "Playground",
);
