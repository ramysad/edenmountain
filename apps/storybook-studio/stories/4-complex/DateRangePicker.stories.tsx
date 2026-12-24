import { PrimitiveDocsPage } from "../primitive-docs.js";
import { StudioDocsContainer } from "../docs-preview.js";
import { presetPlayground } from "../preset-playground.js";
import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { DateRangePicker, Stat, addDays, getDefaultDateRangePresets, type DateRangePreset, type DateRangeValue } from "@uxms/components-react";
import { Specimen, schemaBooleanArgs, storyGlobals, primitiveArgTypes, hiddenArgTypes } from "../support.js";

const TODAY = "2026-10-28";

const meta = {
  tags: ["autodocs"],
  includeStories: ["Playground"],
  title: "Studio/4 Complex components/Date and time/Date range picker",
  id: "studio-4-complex-components-date-range-picker",
  component: DateRangePicker,
  parameters: { uxms: { component: "date-range-picker" }, docs: { page: PrimitiveDocsPage, container: StudioDocsContainer, previewLayout: "rows" } },
  argTypes: { ...primitiveArgTypes("date-range-picker"), ...hiddenArgTypes("today", "defaultValue", "min", "max", "locale") },
  args: {
    ...schemaBooleanArgs("date-range-picker"),
    label: "Report period",
    description: "Data is available from 1 January 2025.",
    message: "",
    today: TODAY,
    min: "2025-01-01",
    max: TODAY,
  },
} satisfies Meta<typeof DateRangePicker>;
export default meta;
type Story = StoryObj<typeof meta>;

 const __studioPreset_Playground: Story = {
  render: (args, { globals }) => <DateRangePicker {...args} locale={storyGlobals(globals).dir === "rtl" ? "ar" : "en-GB"} />,
};

const PRESETS: DateRangePreset[] = [
  ...getDefaultDateRangePresets(TODAY),
  { id: "last-quarter", label: "Last quarter", range: { start: "2026-07-01", end: "2026-09-30" } },
];
const dayCount = (range: DateRangeValue) => (range.start && range.end && range.end >= range.start ? Math.round((Date.parse(range.end) - Date.parse(range.start)) / 86_400_000) + 1 : 0);

function SalesReport({ confirmSelection }: { confirmSelection?: boolean }) {
  const [range, setRange] = useState<DateRangeValue>({ start: addDays(TODAY, -29), end: TODAY });
  const days = dayCount(range);
  return (
    <div style={{ display: "grid", gap: "1.5rem" }}>
      <DateRangePicker
        label="Report period"
        description="Data is available from 1 January 2025. Times are in UTC."
        locale="en-GB"
        today={TODAY}
        min="2025-01-01"
        max={TODAY}
        presets={PRESETS}
        confirmSelection={confirmSelection}
        value={range}
        onValueChange={(next) => setRange(next)}
      />
      <div style={{ display: "grid", gap: "1rem", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 12rem), 1fr))" }}>
        <Stat label="Days in range" statValue={days ? String(days) : "—"} />
        <Stat label="Orders" statValue={days ? (days * 37).toLocaleString("en-GB") : "—"} />
        <Stat label="Revenue" statValue={days ? `$${(days * 4120).toLocaleString("en-GB")}` : "—"} />
      </div>
    </div>
  );
}

 const __studioPreset_Report: Story = {
  name: "Report with presets",
  parameters: { controls: { include: ["size", "shape", "firstDayOfWeek"] } },
  render: () => (
    <Specimen
      title="Sales report"
      note="Type both dates or press the calendar button. The dialog offers quick ranges and a range calendar: two months side by side when the picker has room, one in narrow containers. Pick a start, preview the range by hovering or with the arrow keys, then pick the end; the dialog closes and focus returns to the button."
    >
      <SalesReport />
    </Specimen>
  ),
};

 const __studioPreset_ApplyCancel: Story = {
  name: "Apply and cancel",
  parameters: { controls: { include: ["size", "shape"] } },
  render: () => (
    <Specimen title="Confirm before applying" note="With confirmSelection the range and presets stay a draft until Apply; Cancel and Escape discard them. Useful when every change reloads expensive data.">
      <SalesReport confirmSelection />
    </Specimen>
  ),
};

 const __studioPreset_States: Story = {
  parameters: { controls: { include: ["size", "shape"] } },
  render: (args) => (
    <Specimen title="States and narrow containers" note="In a narrow container the dialog shows one month. An end date before the start date is reported on the group and on the End date field.">
      <div className="specimen__grid specimen__grid--wide">
        <div style={{ maxInlineSize: "22rem" }}>
          <DateRangePicker size={args.size} shape={args.shape} label="Leave" locale="en-GB" today={TODAY} presets={false} defaultValue={{ start: "2026-12-21", end: "2027-01-02" }} />
        </div>
        <DateRangePicker size={args.size} shape={args.shape} label="Campaign dates" locale="en-GB" today={TODAY} required status="error" message="The end date must be the same as or after the start date." defaultValue={{ start: "2026-11-20", end: "2026-11-10" }} />
        <DateRangePicker size={args.size} shape={args.shape} label="Billing period" locale="en-GB" today={TODAY} disabled defaultValue={{ start: "2026-10-01", end: "2026-10-31" }} />
        <div dir="rtl" lang="ar">
          <DateRangePicker
            size={args.size}
            shape={args.shape}
            label="فترة التقرير"
            locale="ar"
            today={TODAY}
            firstDayOfWeek="saturday"
            presets={false}
            startLabel="تاريخ البداية"
            endLabel="تاريخ النهاية"
            chooseDatesLabel="اختر التواريخ"
            previousMonthLabel="الشهر السابق"
            nextMonthLabel="الشهر التالي"
            formatHint="الصيغة: يوم/شهر/سنة"
            defaultValue={{ start: "2026-10-01", end: "2026-10-15" }}
          />
        </div>
      </div>
    </Specimen>
  ),
};


// Studio catalog: fixtures are selected through Playground Controls.
const __studioStoryPresets = {
  "Playground": __studioPreset_Playground,
  "Report with presets": __studioPreset_Report,
  "Apply and cancel": __studioPreset_ApplyCancel,
  "States": __studioPreset_States,
};

export const Playground = presetPlayground<Parameters<NonNullable<Story["render"]>>[0]>(
  meta,
  __studioStoryPresets,
  "Playground",
);
