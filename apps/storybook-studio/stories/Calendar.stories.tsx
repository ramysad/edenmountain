import { PrimitiveDocsPage } from "./primitive-docs.js";
import { StudioDocsContainer } from "./docs-preview.js";
import { presetPlayground } from "./preset-playground.js";
import type { Meta, StoryObj } from "@storybook/react";
import { Calendar } from "@uxms/components-react";
import { Specimen, schemaBooleanArgs, storyGlobals, primitiveArgTypes, hiddenArgTypes } from "./support.js";

const meta = {
  tags: ["autodocs"],
  includeStories: ["Playground"],
  title: "Studio/4 Complex components/Date and time/Calendar",
  id: "studio-4-complex-components-calendar",
  component: Calendar,
  parameters: { uxms: { component: "calendar" }, docs: { page: PrimitiveDocsPage, container: StudioDocsContainer } },
  argTypes: { ...primitiveArgTypes("calendar"), ...hiddenArgTypes("today", "defaultValue", "min", "max", "locale") },
  args: { ...schemaBooleanArgs("calendar"), label: "Delivery date", today: "2026-10-28", defaultValue: "2026-10-30", min: "2026-10-05", max: "2026-12-20" },
} satisfies Meta<typeof Calendar>;
export default meta;
type Story = StoryObj<typeof meta>;

 const __studioPreset_Playground: Story = {
  render: (args, { globals }) => <Calendar {...args} locale={storyGlobals(globals).dir === "rtl" ? "ar" : "en"} />,
};

 const __studioPreset_Locales: Story = {
  parameters: { controls: { include: ["tone", "shape"] } },
  render: (args) => (
    <Specimen title="Locales and week start" note="Month and day names come from Intl. Arrow keys move by day and week (mirrored in RTL), Home/End by week, PageUp/PageDown by month and Shift+PageUp/Down by year.">
      <div style={{ display: "flex", flexWrap: "wrap", gap: "1.5rem" }}>
        <Calendar {...args} locale="en-GB" firstDayOfWeek="monday" label="English (UK), Monday first" />
        <Calendar {...args} locale="en-US" firstDayOfWeek="sunday" label="English (US), Sunday first" />
        <div dir="rtl" lang="ar"><Calendar {...args} locale="ar" firstDayOfWeek="saturday" label="العربية، السبت أولاً" previousMonthLabel="الشهر السابق" nextMonthLabel="الشهر التالي" /></div>
      </div>
    </Specimen>
  ),
};

 const __studioPreset_Range: Story = {
  name: "Range selection",
  parameters: { controls: { include: ["tone", "shape", "firstDayOfWeek"] } },
  render: (args) => (
    <Specimen
      title="Range selection"
      note={'mode="range" picks a start and then an end. Days in the range are grid cells with aria-selected; the first and last days also carry visually hidden “range start” and “range end”. Before the end is picked, hovering or moving with the arrow keys previews the range. Several months can sit side by side; focus moves between them seamlessly.'}
    >
      <div style={{ display: "flex", flexWrap: "wrap", gap: "1.5rem" }}>
        <Calendar {...args} mode="range" months={2} locale="en-GB" label="Stay" min="2026-10-28" max="2027-06-30" defaultValue={undefined} defaultRangeValue={{ start: "2026-11-12", end: "2026-11-19" }} />
        <Calendar {...args} mode="range" locale="en-GB" label="Leave request" min="2026-10-28" max="2027-06-30" defaultValue={undefined} defaultRangeValue={{ start: "2026-12-21" }} />
      </div>
    </Specimen>
  ),
};


// Studio catalog: fixtures are selected through Playground Controls.
const __studioStoryPresets = {
  "Playground": __studioPreset_Playground,
  "Locales": __studioPreset_Locales,
  "Range selection": __studioPreset_Range,
};

export const Playground = presetPlayground<Parameters<NonNullable<Story["render"]>>[0]>(
  meta,
  __studioStoryPresets,
  "Playground",
);
