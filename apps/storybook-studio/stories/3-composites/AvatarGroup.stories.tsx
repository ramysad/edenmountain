import { presetPlayground } from "../preset-playground.js";
import { PrimitiveDocsPage } from "../primitive-docs.js";
import { StudioDocsContainer } from "../docs-preview.js";

import type { Meta, StoryObj } from "@storybook/react";
import { Avatar, AvatarGroup, Inline, Stack, type AvatarGroupPerson } from "@uxms/components-react";
import { Row, Specimen, primitiveArgTypes, hiddenArgTypes, schemaBooleanArgs } from "../support.js";

const TEAM: AvatarGroupPerson[] = [
  { name: "Layla Haddad", presence: "online" },
  { name: "Omar Khalil" },
  { name: "Maya Saab" },
  { name: "Karim Aoun" },
  { name: "Nour Fares" },
  { name: "Rami Tannous" },
  { name: "Sara Nasser" },
  { name: "ليلى حداد" },
];

const meta: Meta<typeof AvatarGroup> = {
  tags: ["autodocs"],
  includeStories: ["Playground"],
  title: "Studio/3 Composites/Display/Avatar group",
  id: "studio-3-composites-avatargroup",
  component: AvatarGroup,
  parameters: { uxms: { component: "avatar-group" }, docs: { page: PrimitiveDocsPage, container: StudioDocsContainer } },
  argTypes: { ...primitiveArgTypes("avatar-group"), ...hiddenArgTypes("people") },
  args: { ...(({ ...schemaBooleanArgs("avatar-group"), label: "Project members", people: TEAM })) }
};
export default meta;
type Story = StoryObj<typeof meta>;

 const __studioPreset_Playground: Story = {};

 const __studioPreset_Examples: Story = {
  parameters: { controls: { include: ["size", "shape", "maxAvatars"] } },
  render: (args) => (
    <Specimen title="Avatar groups" note="The group is a labelled list of avatars. Extra people collapse into a “+N” button named “and N more”; it toggles a visible list of the remaining names (Escape closes it), so names never hide in hover-only tooltips.">
      <Row label="sizes">
        {(["sm", "md", "lg"] as const).map((size) => (
          <AvatarGroup key={size} {...args} size={size} label={`Reviewers (${size})`} people={TEAM.slice(0, 6)} maxAvatars={3} />
        ))}
      </Row>
      <Row label="no overflow">
        <AvatarGroup {...args} label="Owners" people={TEAM.slice(0, 3)} />
      </Row>
      <Row label="in a list">
        <Stack as="ul" gap="spacing.sm" style={{ margin: 0, padding: 0, listStyle: "none", inlineSize: "100%" }}>
          {[
            { project: "Website redesign", people: TEAM },
            { project: "Accessibility audit", people: TEAM.slice(2, 7) },
          ].map(({ project, people }) => (
            <li key={project}>
              <Inline justify="between" align="center" gap="spacing.sm">
                <span>{project}</span>
                <AvatarGroup {...args} size="sm" label={`${project} members`} people={people} />
              </Inline>
            </li>
          ))}
        </Stack>
      </Row>
      <Row label="children">
        <AvatarGroup {...args} people={undefined} label="Design leads" maxAvatars={2}>
          <Avatar label="Layla Haddad" />
          <Avatar label="Omar Khalil" presence="busy" />
          <Avatar label="Maya Saab" />
        </AvatarGroup>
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
