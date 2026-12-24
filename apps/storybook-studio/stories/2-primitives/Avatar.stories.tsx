import { presetPlayground } from "../preset-playground.js";
import { PrimitiveDocsPage } from "../primitive-docs.js";
import { StudioDocsContainer } from "../docs-preview.js";

import type { Meta, StoryObj } from "@storybook/react";
import { Avatar, Cluster } from "@uxms/components-react";
import { Row, Specimen, primitiveArgTypes as schemaArgTypes, schemaBooleanArgs } from "../support.js";

const PORTRAIT = undefined;

const meta: Meta<typeof Avatar> = {
  tags: ["autodocs"],
  includeStories: ["Playground"],
  title: "Studio/2 Primitives/Display/Avatar",
  // Pinned to the original id so links, bookmarks and tests survive the move.
  id: "studio-2-primitives-avatar",
  component: Avatar,
  parameters: { docs: { page: PrimitiveDocsPage, container: StudioDocsContainer }, uxms: { component: "avatar" } },
  argTypes: { ...(schemaArgTypes("avatar")) },
  args: { ...schemaBooleanArgs("avatar"), avatarVariant: "icon", label: "Alex Morgan", src: PORTRAIT }
};
export default meta;
type Story = StoryObj<typeof meta>;

 const __studioPreset_Playground: Story = {};

 const __studioPreset_Examples: Story = {
  parameters: { controls: { include: ["avatarSize", "shape"] } },
  render: (args) => (
    <Specimen title="Avatars" note="Choose an intent-colored silhouette, initials or a profile photo. Image mode falls back to initials, then the silhouette. Presence uses colour, shape and visually hidden status text.">
      <Row label="fallbacks">
        <Avatar {...args} avatarVariant="image" src={PORTRAIT} label="Alex Morgan" />
        <Avatar {...args} avatarVariant="initials" src={undefined} label="Omar Khalil" />
        <Avatar {...args} avatarVariant="initials" src={undefined} label="ليلى حداد" />
        <Avatar {...args} avatarVariant="icon" src={undefined} label="" />
      </Row>
      <Row label="sizes">
        <Avatar {...args} size="sm" src={undefined} label="Sara Nasser" />
        <Avatar {...args} size="md" src={undefined} label="Sara Nasser" />
        <Avatar {...args} size="lg" src={undefined} label="Sara Nasser" />
        <Avatar {...args} size="xl" src={undefined} label="Sara Nasser" />
        <Avatar {...args} size="2xl" src={undefined} label="Sara Nasser" />
      </Row>
      <Row label="presence">
        {(["online", "away", "busy", "offline"] as const).map((presence) => (
          <Avatar key={presence} {...args} src={presence === "online" ? PORTRAIT : undefined} label={`Rami ${presence[0]!.toUpperCase()}${presence.slice(1)}`} presence={presence} />
        ))}
      </Row>
      <Row label="team">
        <Cluster as="ul" aria-label="Project members" gap="spacing.xs">
          {["Layla Haddad", "Omar Khalil", "Maya Saab", "Karim Aoun", "Nour Fares"].map((name, index) => (
            <li key={name}>
              <Avatar {...args} size="sm" src={index === 0 ? PORTRAIT : undefined} label={name} presence={index < 2 ? "online" : "none"} />
            </li>
          ))}
        </Cluster>
      </Row>
    </Specimen>
  ),
};



// Studio catalog: fixtures are selected through Playground Controls.
const __studioStoryPresets = {
  "Playground": __studioPreset_Playground,
  "Examples": __studioPreset_Examples,
};

export const Playground = presetPlayground<Parameters<NonNullable<Story["render"]>>[0]>(
  meta,
  __studioStoryPresets,
  "Playground",
);
