import type { Meta, StoryObj } from "@storybook/react";
import { Specimen } from "../support.js";
import { BuilderLibrary } from "./builder-library.js";

/**
 * Level 5 shows the components and sections Builder published into the selected system, rendered
 * with Studio's live values. Storybook hides a folder without stories, so this story also keeps the
 * level visible while nothing is published; the earlier set is in `Studio/Archive/Patterns`.
 */
const meta = {
  title: "Studio/5 Patterns",
  parameters: { controls: { disable: true } },
} satisfies Meta;
export default meta;

export const Overview: StoryObj = {
  render: () => (
    <Specimen eyebrow="Level 5 · Patterns" title="Patterns" note="Reusable solutions to common user tasks, composed only from existing components.">
      <BuilderLibrary />
    </Specimen>
  ),
};
