import { PrimitiveDocsPage } from "../primitive-docs.js";
import { StudioDocsContainer } from "../docs-preview.js";
import { presetPlayground } from "../preset-playground.js";
import { useId, useState, type FormEvent } from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { Button, DatePicker, addDays } from "@uxms/components-react";
import { Specimen, schemaBooleanArgs, storyGlobals, primitiveArgTypes, hiddenArgTypes } from "../support.js";

const TODAY = "2026-10-28";

const meta = {
  tags: ["autodocs"],
  includeStories: ["Playground"],
  title: "Studio/4 Complex components/Date and time/Date picker",
  id: "studio-4-complex-components-date-picker",
  component: DatePicker,
  parameters: { uxms: { component: "date-picker" }, docs: { page: PrimitiveDocsPage, container: StudioDocsContainer, previewLayout: "rows" } },
  argTypes: { ...primitiveArgTypes("date-picker"), ...hiddenArgTypes("today", "defaultValue", "min", "max", "locale") },
  args: {
    ...schemaBooleanArgs("date-picker"),
    label: "Check-in date",
    description: "Check-in is from 3 pm.",
    message: "",
    today: TODAY,
    min: TODAY,
    max: "2027-10-27",
  },
} satisfies Meta<typeof DatePicker>;
export default meta;
type Story = StoryObj<typeof meta>;

 const __studioPreset_Playground: Story = {
  render: (args, { globals }) => <DatePicker {...args} locale={storyGlobals(globals).dir === "rtl" ? "ar" : "en-GB"} />,
};

const nights = (from: string, to: string) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
const longDate = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "long", timeZone: "UTC" });

function BookingForm() {
  const headingId = useId();
  const [checkIn, setCheckIn] = useState("2026-11-12");
  const [checkOut, setCheckOut] = useState("2026-11-15");
  const [submitted, setSubmitted] = useState(false);
  const stay = checkIn && checkOut && checkOut > checkIn ? nights(checkIn, checkOut) : 0;
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitted(true);
  };
  return (
    <form onSubmit={submit} aria-labelledby={headingId} noValidate style={{ display: "grid", gap: "1.25rem", maxInlineSize: "40rem" }}>
      <h2 id={headingId} style={{ margin: 0, fontSize: "var(--uxms-semantic-font-size-xl)" }}>
        Book your stay
      </h2>
      <div style={{ display: "grid", gap: "1.25rem", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 15rem), 1fr))" }}>
        <DatePicker
          label="Check-in"
          description="From 3 pm. Bookings open 12 months ahead."
          locale="en-GB"
          today={TODAY}
          min={TODAY}
          max="2027-10-27"
          required
          value={checkIn}
          onValueChange={(value) => setCheckIn(value)}
        />
        <DatePicker
          label="Check-out"
          description="By 11 am. Stays of up to 30 nights."
          locale="en-GB"
          today={TODAY}
          min={checkIn ? addDays(checkIn, 1) : TODAY}
          max={checkIn ? addDays(checkIn, 30) : "2027-10-27"}
          required
          value={checkOut}
          onValueChange={(value) => setCheckOut(value)}
          status={submitted && !checkOut ? "error" : "default"}
          message="Choose a check-out date"
        />
      </div>
      <p role="status" style={{ margin: 0 }}>
        {stay > 0 ? `${stay} ${stay === 1 ? "night" : "nights"}: ${longDate.format(new Date(`${checkIn}T00:00:00Z`))} to ${longDate.format(new Date(`${checkOut}T00:00:00Z`))}` : "Choose your dates to see the length of your stay."}
      </p>
      <div>
        <Button type="submit" label="Check availability" />
      </div>
    </form>
  );
}

 const __studioPreset_Booking: Story = {
  name: "Booking with min / max",
  parameters: { controls: { include: ["size", "shape", "firstDayOfWeek"] } },
  render: () => (
    <Specimen
      title="Hotel booking"
      note="Type a date as DD/MM/YYYY (or ISO 2026-11-12) or press the calendar button. Arrow keys move by day and week, Page Up/Down by month; picking a day fills the field, closes the dialog and returns focus to the button. Escape closes without choosing. Dates before check-in or more than 30 nights later are disabled and rejected with a message."
    >
      <BookingForm />
    </Specimen>
  ),
};

 const __studioPreset_States: Story = {
  parameters: { controls: { include: ["size", "shape"] } },
  render: (args) => (
    <Specimen title="States" note={'Validation messages are linked with aria-describedby; errors are announced (role="alert"). Read-only and disabled fields keep the value readable; their calendar button is disabled.'}>
      <div className="specimen__grid specimen__grid--wide">
        <DatePicker size={args.size} shape={args.shape} label="Start date" locale="en-GB" today={TODAY} defaultValue="2026-11-02" />
        <DatePicker size={args.size} shape={args.shape} label="Date of birth" description="You must be 18 or over." locale="en-GB" today={TODAY} required status="error" message="Enter your date of birth" />
        <DatePicker size={args.size} shape={args.shape} label="Renewal date" locale="en-GB" today={TODAY} defaultValue="2027-01-15" readOnly description="Set by your plan." />
        <DatePicker size={args.size} shape={args.shape} label="Archived on" locale="en-GB" today={TODAY} defaultValue="2026-09-30" disabled />
        <DatePicker size={args.size} shape={args.shape} label="Delivery date (US)" locale="en-US" today={TODAY} firstDayOfWeek="sunday" defaultValue="2026-11-20" />
        <div dir="rtl" lang="ar">
          <DatePicker
            size={args.size}
            shape={args.shape}
            label="تاريخ الوصول"
            locale="ar"
            today={TODAY}
            firstDayOfWeek="saturday"
            chooseDateLabel="اختر التاريخ"
            previousMonthLabel="الشهر السابق"
            nextMonthLabel="الشهر التالي"
            formatHint="الصيغة: يوم/شهر/سنة"
            defaultValue="2026-11-12"
          />
        </div>
      </div>
    </Specimen>
  ),
};


// Studio catalog: fixtures are selected through Playground Controls.
const __studioStoryPresets = {
  "Playground": __studioPreset_Playground,
  "Booking with min / max": __studioPreset_Booking,
  "States": __studioPreset_States,
};

export const Playground = presetPlayground<Parameters<NonNullable<Story["render"]>>[0]>(
  meta,
  __studioStoryPresets,
  "Playground",
);
