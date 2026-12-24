import { presetPlayground } from "../preset-playground.js";
import { PrimitiveDocsPage } from "../primitive-docs.js";
import { StudioDocsContainer } from "../docs-preview.js";

import { useRef, useState } from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { Button, Cluster, Tag } from "@uxms/components-react";
import { Row, Specimen, primitiveArgTypes as schemaArgTypes, schemaBooleanArgs } from "../support.js";

const meta: Meta<typeof Tag> = {
  tags: ["autodocs"],
  includeStories: ["Playground"],
  title: "Studio/2 Primitives/Display/Tag",
  // Pinned to the original id so links, bookmarks and tests survive the move.
  id: "studio-2-primitives-tag",
  component: Tag,
  parameters: { docs: { page: PrimitiveDocsPage, container: StudioDocsContainer, relatedNote: "Filter collections use Cluster for token-backed wrapping. The compact remove action remains a native button: its 24px integrated target preserves the tag geometry, unlike the standalone 32px IconButton." }, uxms: { component: "tag" } },
  argTypes: { ...(schemaArgTypes("tag")) },
  args: { ...(({ ...schemaBooleanArgs("tag"), label: "Accessibility" })) }
};
export default meta;
type Story = StoryObj<typeof meta>;

 const __studioPreset_Playground: Story = {
  render: (args) => <Tag {...args} onRemove={() => undefined} />,
};

const SKILLS = ["Design tokens", "React", "Arabic", "WCAG 2.2", "Storybook"];

/** Removing a tag moves focus to the next remove button (or to the empty-state text), so keyboard users never lose their place. */
function RemovableTags() {
  const [tags, setTags] = useState(SKILLS);
  const groupRef = useRef<HTMLDivElement>(null);
  const remove = (index: number) => {
    setTags((current) => current.filter((_, i) => i !== index));
    requestAnimationFrame(() => {
      const buttons = groupRef.current?.querySelectorAll<HTMLButtonElement>(".uxms-tag__remove");
      const next = buttons && buttons.length > 0 ? buttons[Math.min(index, buttons.length - 1)] : groupRef.current?.querySelector<HTMLElement>("[data-empty]");
      next?.focus();
    });
  };
  return (
    <div ref={groupRef} style={{ display: "grid", gap: 8, justifyItems: "start" }}>
      {tags.length > 0 ? (
        <Cluster as="ul" aria-label="Selected skills">
          {tags.map((tag, index) => (
            <li key={tag}>
              <Tag label={tag} removable onRemove={() => remove(index)} />
            </li>
          ))}
        </Cluster>
      ) : (
        <p data-empty="" tabIndex={-1} style={{ margin: 0 }}>No skills selected.</p>
      )}
      <Button size="sm" appearance="ghost" iconStart="action.refresh" label="Reset skills" onClick={() => setTags(SKILLS)} />
    </div>
  );
}

function FilterChips() {
  const [selected, setSelected] = useState<string[]>(["Open"]);
  const filters = ["Open", "In review", "Merged", "Closed"];
  return (
    <Cluster as="div" role="group" aria-label="Filter pull requests">
      {filters.map((filter) => (
        <Tag
          key={filter}
          label={filter}
          tone="tone.accent"
          selected={selected.includes(filter)}
          onSelectedChange={(next) => setSelected((current) => (next ? [...current, filter] : current.filter((f) => f !== filter)))}
        />
      ))}
    </Cluster>
  );
}

 const __studioPreset_States: Story = {
  parameters: { controls: { include: ["size", "shape"] } },
  render: (args) => (
    <Specimen title="Tags" note="Remove buttons are named “Remove <label>”; Enter, Space, Backspace and Delete remove the tag and focus moves to the next one. Selectable tags are toggle buttons (aria-pressed) with a check mark, so selection is not shown by colour alone.">
      <Row label="tones">
        {["tone.neutral", "tone.accent", "tone.success", "tone.warning", "tone.danger"].map((tone) => (
          <Tag key={tone} {...args} tone={tone} label={tone.replace("tone.", "")} />
        ))}
      </Row>
      <Row label="icon + states">
        <Tag {...args} iconStart="object.tag" label="Release" />
        <Tag {...args} selected label="Selected" />
        <Tag {...args} disabled removable label="Disabled" onRemove={() => undefined} />
      </Row>
      <Row label="sizes">
        <Tag {...args} size="sm" label="Small" />
        <Tag {...args} size="md" label="Medium" />
        <Tag {...args} size="lg" label="Large" />
      </Row>
      <Row label="filter chips">
        <FilterChips />
      </Row>
      <Row label="removable">
        <RemovableTags />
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
