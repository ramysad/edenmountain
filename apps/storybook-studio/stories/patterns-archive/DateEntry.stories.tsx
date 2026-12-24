import { useState, type FormEvent } from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { Alert, Button, DatePicker, DateRangePicker, RadioGroup, Select, ToastProvider, addDays, useToast, type DateRangeValue } from "@uxms/components-react";
import { PATTERN_TODAY, Pattern, PatternExample, PatternPanel, type PatternGuideProps } from "../5-patterns/pattern-guide.js";

const meta = {
  title: "Studio/Patterns archive/Data entry with dates",
  parameters: { controls: { disable: true } },
} satisfies Meta;
export default meta;

const LOCALE = "en-GB";
const LAST_BOOKABLE = addDays(PATTERN_TODAY, 60);
const longDate = new Intl.DateTimeFormat(LOCALE, { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const shortDate = new Intl.DateTimeFormat(LOCALE, { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const asTime = (iso: string) => Date.parse(`${iso}T00:00:00Z`);
const isWeekend = (iso: string) => [0, 6].includes(new Date(asTime(iso)).getUTCDay());

const TIMES = ["09:00", "09:30", "10:30", "11:00", "14:00", "15:30"].map((time) => ({ value: time, label: time }));
const FORMATS = [
  { value: "csv", label: "CSV" },
  { value: "pdf", label: "PDF" },
];

type Problem = { status: "default" | "error"; message: string };
const OK: Problem = { status: "default", message: "" };
const DATE_ID = "pattern-appointment-date";

/** A single date: typed in the locale's format or picked from the calendar, checked against business rules on submit. */
function BookingForm() {
  const [date, setDate] = useState("");
  const [dateTyping, setDateTyping] = useState<string | null>(null);
  const [time, setTime] = useState("");
  const [dateProblem, setDateProblem] = useState<Problem>(OK);
  const [timeProblem, setTimeProblem] = useState<Problem>(OK);
  const [booked, setBooked] = useState("");

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBooked("");
    // Text the picker could not use already shows the picker's own message; business rules are checked here.
    let nextDate: Problem = OK;
    if (!dateTyping && !date) nextDate = { status: "error", message: "Choose an appointment date" };
    else if (!dateTyping && isWeekend(date)) nextDate = { status: "error", message: "We’re closed at weekends. Choose a weekday." };
    const nextTime: Problem = time ? OK : { status: "error", message: "Choose a time" };
    setDateProblem(nextDate);
    setTimeProblem(nextTime);
    if (dateTyping || nextDate.status === "error") {
      document.getElementById(DATE_ID)?.focus();
      return;
    }
    if (nextTime.status === "error") {
      event.currentTarget.querySelector<HTMLSelectElement>("select")?.focus();
      return;
    }
    setBooked(`${longDate.format(asTime(date))} at ${time}`);
  };

  return (
    <PatternPanel title="Book a consultation" description="One date, typed or picked, checked against opening days when the form is submitted.">
      <form className="pattern-form" noValidate onSubmit={submit}>
        <DatePicker
          id={DATE_ID}
          label="Appointment date"
          description="Weekdays only, up to 60 days ahead."
          required
          locale={LOCALE}
          today={PATTERN_TODAY}
          min={PATTERN_TODAY}
          max={LAST_BOOKABLE}
          value={date}
          status={dateProblem.status}
          message={dateProblem.message}
          onValueChange={(next, detail) => {
            setDate(next);
            setDateTyping(detail.error);
            if (dateProblem.status === "error") setDateProblem(OK);
          }}
        />
        <Select
          label="Time"
          required
          placeholder="Choose a time"
          options={TIMES}
          value={time}
          status={timeProblem.status}
          message={timeProblem.message}
          onChange={(event) => {
            setTime(event.target.value);
            if (event.target.value) setTimeProblem(OK);
          }}
        />
        <div className="pattern-row">
          <Button type="submit" label="Book appointment" />
        </div>
        {booked ? <Alert alertStatus="success" live title="Appointment booked" description={`${booked}. We sent the details to your email.`} /> : null}
      </form>
    </PatternPanel>
  );
}

/** A range for a report: presets for the common periods, typed dates for the rest. */
function ReportForm() {
  const { toast } = useToast();
  const [range, setRange] = useState<DateRangeValue>({ start: "2026-10-01", end: "2026-10-28" });
  const [rangeError, setRangeError] = useState<string | null>(null);
  const [problem, setProblem] = useState<Problem>(OK);
  const [format, setFormat] = useState("csv");

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const firstInput = event.currentTarget.querySelector<HTMLInputElement>("fieldset input");
    // A typed date the picker could not use already shows the picker's own message.
    if (rangeError) {
      firstInput?.focus();
      return;
    }
    if (!range.start || !range.end) {
      setProblem({ status: "error", message: "Enter both a start date and an end date" });
      firstInput?.focus();
      return;
    }
    setProblem(OK);
    toast({
      toastStatus: "success",
      title: "Your report is being prepared",
      description: `Sales from ${shortDate.format(asTime(range.start))} to ${shortDate.format(asTime(range.end))}, as ${format.toUpperCase()}. We’ll email you when it’s ready.`,
    });
  };

  return (
    <PatternPanel title="Export a report" description="A period with quick presets; the end date cannot be before the start or after today.">
      <form className="pattern-form" noValidate onSubmit={submit}>
        <DateRangePicker
          label="Report period"
          required
          locale={LOCALE}
          today={PATTERN_TODAY}
          max={PATTERN_TODAY}
          value={range}
          status={problem.status}
          message={problem.message}
          onValueChange={(next, detail) => {
            setRange(next);
            setRangeError(detail.error);
            if (problem.status === "error") setProblem(OK);
          }}
        />
        <RadioGroup label="Format" axis="horizontal" options={FORMATS} value={format} onValueChange={setFormat} />
        <div className="pattern-row">
          <Button type="submit" label="Export report" iconStart="action.download" />
        </div>
      </form>
    </PatternPanel>
  );
}

const GUIDE: PatternGuideProps = {
  whenToUse: [
    "Dates people know (a birthday, an invoice date) or can type faster than they can find in a calendar: a date field that accepts typing, with the calendar as a helper.",
    "Dates people choose by looking at the week (bookings, deadlines): the same field, with the calendar one click or Alt+ArrowDown away.",
    "Periods (reports, leave, campaigns): a date range with presets for the common periods.",
  ],
  avoidWhen: ["Approximate or partial dates (“around 2019”, “March”): use separate fields or a select instead.", "Choosing a time slot rather than a day: show the available slots as a list."],
  anatomy: [
    { component: "DatePicker", story: "Booking", role: "Typed date in the locale’s format plus a calendar button; validates real dates and the min/max range." },
    { component: "DateRangePicker", story: "Report", role: "Start and end inputs with presets and a range calendar; reports an end before the start." },
    { component: "Select", role: "Appointment time." },
    { component: "RadioGroup", role: "Report format." },
    { component: "Alert", role: "Confirms the booking in place, with the date written out in full." },
    { component: "Toast", story: "Demo", role: "Confirms that the export started." },
  ],
  behaviour: [
    "Show the expected format under the label (“Format: DD/MM/YYYY”) and accept it, ISO dates (2026-11-05), compact digits (05112026) and Arabic-Indic digits.",
    "Check that the text is a real date when people leave the field; check business rules (weekdays only) when they submit.",
    "Write dates out in full in confirmations (“Thursday, 5 November 2026”) so the day and month cannot be confused.",
    "Set min and max for the allowed period and explain it in the hint; the calendar disables days outside it.",
    "Store and send ISO dates (YYYY-MM-DD); format them for display only.",
  ],
  accessibility: [
    "Typing is always possible: never force people through a calendar to enter a date.",
    "The calendar is a non-modal dialog: arrow keys move by day and week, Page Up and Page Down by month, Enter picks a day, Escape closes and returns focus to the button.",
    "Format hints, errors and descriptions are linked to the inputs with aria-describedby; errors are announced.",
    "The range is a fieldset with a legend (“Report period”), so “Start date” and “End date” are read in context.",
  ],
  dos: [
    "Use the locale’s order for day, month and year, and say it in the hint.",
    "Offer presets for the periods people pick most often (“Last 30 days”).",
    "Explain why a date is not allowed: “We’re closed at weekends. Choose a weekday.”",
  ],
  donts: [
    "Don’t use three separate selects for day, month and year.",
    "Don’t clear a date people typed because it is in a different format; parse it or explain the format.",
    "Don’t rely on a placeholder such as “dd/mm/yyyy” as the only format hint.",
  ],
};

function DateEntryPattern() {
  return (
    <ToastProvider>
      <Pattern
        title="Data entry with dates"
        summary="Single dates and date ranges that people can type in their own format or pick from a calendar, with hints, validation that explains itself, and unambiguous confirmations."
        guide={GUIDE}
      >
        <PatternExample description="Type a date such as 05/11/2026 or use the calendar button. Try a weekend or 31/02/2026 to see the messages. For the report, pick a preset or type the dates.">
          <div className="pattern-panels pattern-panels--wide">
            <BookingForm />
            <ReportForm />
          </div>
        </PatternExample>
      </Pattern>
    </ToastProvider>
  );
}

export const DataEntryWithDates: StoryObj = {
  name: "Data entry with dates",
  render: () => <DateEntryPattern />,
};
