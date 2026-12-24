// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import axe from "axe-core";
import { useState } from "react";
import {
  Calendar,
  CreateEditForm,
  DatePicker,
  DateRangePicker,
  Input,
  SettingsRow,
  SettingsSection,
  Switch,
  Wizard,
  formatDateInput,
  getDateInputPattern,
  getDefaultDateRangePresets,
  parseDateInput,
  type CalendarRange,
  type DateRangeValue,
} from "@uxms/components-react";

afterEach(cleanup);

async function axeViolations(container: HTMLElement) {
  const result = await axe.run(container, { rules: { "color-contrast": { enabled: false }, region: { enabled: false } } });
  return result.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html).join(", ")}`);
}

const flush = () => act(async () => {
  await Promise.resolve();
});

describe("typed dates", () => {
  it("derives the locale's numeric pattern from Intl", () => {
    expect(getDateInputPattern("en-GB")).toEqual({ order: ["day", "month", "year"], pattern: "DD/MM/YYYY" });
    expect(getDateInputPattern("en-US").pattern).toBe("MM/DD/YYYY");
    expect(getDateInputPattern("de").pattern).toBe("DD.MM.YYYY");
  });

  it("parses the locale format, ISO, compact digits, two-digit years and Arabic-Indic digits", () => {
    expect(parseDateInput("22/11/2024", "en-GB")).toBe("2024-11-22");
    expect(parseDateInput("11/22/2024", "en-US")).toBe("2024-11-22");
    expect(parseDateInput("2024-11-22", "en-US")).toBe("2024-11-22");
    expect(parseDateInput("22.11.24", "de")).toBe("2024-11-22");
    expect(parseDateInput("22112024", "en-GB")).toBe("2024-11-22");
    expect(parseDateInput("2024/11/22", "en-GB")).toBe("2024-11-22");
    expect(parseDateInput("٢٢/١١/٢٠٢٤", "ar")).toBe("2024-11-22");
  });

  it("rejects text that is not a real date", () => {
    expect(parseDateInput("31/02/2024", "en-GB")).toBeNull();
    expect(parseDateInput("13/13/2024", "en-GB")).toBeNull();
    expect(parseDateInput("next friday", "en-GB")).toBeNull();
    expect(parseDateInput("", "en-GB")).toBeNull();
  });

  it("formats ISO dates in the locale's short format", () => {
    expect(formatDateInput("2024-11-03", "en-GB")).toBe("03/11/2024");
    expect(formatDateInput("2024-11-03", "en-US")).toBe("11/03/2024");
    expect(formatDateInput("not a date", "en-GB")).toBe("");
  });
});

describe("Calendar range mode", () => {
  it("selects a start then an end, marking cells with aria-selected and hidden range labels", async () => {
    const onRangeChange = vi.fn();
    const { container } = render(<Calendar mode="range" label="Stay" locale="en-GB" today="2024-05-15" onRangeChange={onRangeChange} />);
    const grid = screen.getByRole("grid", { name: "May 2024" });
    expect(grid.getAttribute("aria-multiselectable")).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: /^Friday,? 10 May 2024/ }));
    expect(onRangeChange).toHaveBeenLastCalledWith({ start: "2024-05-10" });
    expect(screen.getByRole("button", { name: /^Friday,? 10 May 2024, range start$/ })).toBeTruthy();
    // Hovering previews the range before the end is picked.
    fireEvent.pointerEnter(screen.getByRole("button", { name: /^Tuesday,? 14 May 2024/ }));
    expect(container.querySelectorAll("td[data-preview]")).toHaveLength(4);
    fireEvent.click(screen.getByRole("button", { name: /^Tuesday,? 14 May 2024/ }));
    expect(onRangeChange).toHaveBeenLastCalledWith({ start: "2024-05-10", end: "2024-05-14" });
    const selected = within(grid).getAllByRole("gridcell").filter((cell) => cell.getAttribute("aria-selected") === "true");
    expect(selected.map((cell) => cell.textContent?.match(/^\d+/)?.[0])).toEqual(["10", "11", "12", "13", "14"]);
    expect(screen.getByRole("button", { name: /^Tuesday,? 14 May 2024, range end$/ })).toBeTruthy();
    expect(container.querySelectorAll("td[data-preview]")).toHaveLength(0);
    expect(await axeViolations(container)).toEqual([]);
  });

  it("restarts the range when a day before the start is picked and keeps single mode unchanged", () => {
    const onRangeChange = vi.fn();
    render(<Calendar mode="range" label="Stay" locale="en-GB" today="2024-05-15" defaultRangeValue={{ start: "2024-05-10" }} onRangeChange={onRangeChange} />);
    fireEvent.click(screen.getByRole("button", { name: /^Monday,? 6 May 2024/ }));
    expect(onRangeChange).toHaveBeenLastCalledWith({ start: "2024-05-06" });
    cleanup();
    render(<Calendar label="Day" locale="en-GB" today="2024-05-15" defaultValue="2024-05-20" />);
    expect(screen.queryByRole("grid")).toBeNull();
    expect(screen.getByRole("button", { name: /20 May 2024/ }).getAttribute("aria-pressed")).toBe("true");
  });

  it("shows several months side by side and moves focus between them", () => {
    render(<Calendar mode="range" months={2} label="Stay" locale="en-GB" today="2024-05-15" />);
    expect(screen.getAllByRole("grid").map((g) => g.getAttribute("aria-labelledby") && document.getElementById(g.getAttribute("aria-labelledby")!)?.textContent)).toEqual(["May 2024", "June 2024"]);
    const start = screen.getByRole("button", { name: /^Friday,? 31 May 2024/ });
    fireEvent.click(start);
    fireEvent.keyDown(start, { key: "ArrowRight" });
    expect(document.activeElement?.textContent).toMatch(/Saturday,? 1 June 2024/);
    expect(screen.getByText("May 2024")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Next month" }));
    expect(screen.getAllByRole("grid")).toHaveLength(2);
    expect(screen.getByText("July 2024")).toBeTruthy();
  });
});

describe("DatePicker", () => {
  it("is a labelled field with a format hint and a calendar button", async () => {
    const { container } = render(<DatePicker label="Check-in date" locale="en-GB" required />);
    const input = screen.getByRole("textbox", { name: /Check-in date/ });
    expect(input.getAttribute("aria-describedby")).toContain(input.id + "-hint");
    expect(screen.getByText("Format: DD/MM/YYYY")).toBeTruthy();
    expect((input as HTMLInputElement).required).toBe(true);
    const button = screen.getByRole("button", { name: "Choose date" });
    expect(button.getAttribute("aria-haspopup")).toBe("dialog");
    expect(button.getAttribute("aria-expanded")).toBe("false");
    expect(await axeViolations(container)).toEqual([]);
  });

  it("parses typed dates (locale format or ISO) on blur and reformats them", () => {
    const onValueChange = vi.fn();
    render(<DatePicker label="Check-in date" locale="en-GB" onValueChange={onValueChange} />);
    const input = screen.getByRole("textbox") as HTMLInputElement;
    fireEvent.change(input, { target: { value: "2026-11-05" } });
    fireEvent.blur(input);
    expect(onValueChange).toHaveBeenLastCalledWith("2026-11-05", { text: "2026-11-05", error: null });
    expect(input.value).toBe("05/11/2026");
    fireEvent.change(input, { target: { value: "6/11/26" } });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(onValueChange).toHaveBeenLastCalledWith("2026-11-06", { text: "6/11/26", error: null });
  });

  it("reports unreal dates and dates outside min/max", () => {
    const onValueChange = vi.fn();
    render(<DatePicker label="Check-in date" locale="en-GB" min="2026-11-01" max="2027-04-30" onValueChange={onValueChange} />);
    const input = screen.getByRole("textbox") as HTMLInputElement;
    fireEvent.change(input, { target: { value: "31/10/2026" } });
    fireEvent.blur(input);
    expect(screen.getByRole("alert").textContent).toContain("Choose a date on or after 1 November 2026.");
    expect(input.getAttribute("aria-invalid")).toBe("true");
    expect(onValueChange).toHaveBeenLastCalledWith("", { text: "31/10/2026", error: "Choose a date on or after 1 November 2026." });
    fireEvent.change(input, { target: { value: "01/05/2027" } });
    fireEvent.blur(input);
    expect(screen.getByRole("alert").textContent).toContain("Choose a date on or before 30 April 2027.");
    fireEvent.change(input, { target: { value: "30/02/2027" } });
    fireEvent.blur(input);
    expect(screen.getByRole("alert").textContent).toContain("Enter a real date in the format DD/MM/YYYY.");
    expect(input.value).toBe("30/02/2027");
    fireEvent.change(input, { target: { value: "" } });
    fireEvent.blur(input);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("opens a dialog with the calendar; picking a day fills the field, closes and returns focus", async () => {
    const onValueChange = vi.fn();
    const { container } = render(<DatePicker label="Check-in date" locale="en-GB" today="2026-11-03" defaultValue="2026-11-12" onValueChange={onValueChange} />);
    const button = screen.getByRole("button", { name: "Choose date" });
    fireEvent.click(button);
    const dialog = screen.getByRole("dialog", { name: "Check-in date" });
    expect(button.getAttribute("aria-expanded")).toBe("true");
    expect(button.getAttribute("aria-controls")).toBe(dialog.id);
    expect(document.activeElement?.getAttribute("aria-label")).toMatch(/12 November 2026/);
    expect(await axeViolations(container)).toEqual([]);
    fireEvent.click(within(dialog).getByRole("button", { name: /20 November 2026/ }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect((screen.getByRole("textbox") as HTMLInputElement).value).toBe("20/11/2026");
    expect(onValueChange).toHaveBeenLastCalledWith("2026-11-20", { text: "", error: null });
    expect(document.activeElement).toBe(button);
  });

  it("closes on Escape (returning focus) and opens with Alt+ArrowDown", () => {
    render(<DatePicker label="Check-in date" locale="en-GB" today="2026-11-03" />);
    const input = screen.getByRole("textbox");
    fireEvent.keyDown(input, { key: "ArrowDown", altKey: true });
    const dialog = screen.getByRole("dialog");
    expect(dialog.contains(document.activeElement)).toBe(true);
    fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Choose date" }));
  });

  it("disables the dates outside min/max in the calendar and keeps an external status", () => {
    render(<DatePicker label="Check-in date" locale="en-GB" today="2026-11-03" min="2026-11-02" status="error" message="Choose a check-in date" defaultOpen />);
    expect((screen.getByRole("button", { name: /^Sunday,? 1 November 2026$/ }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByRole("alert").textContent).toContain("Choose a check-in date");
  });
});

describe("DateRangePicker", () => {
  it("is a fieldset named by its legend with two labelled inputs", async () => {
    const { container } = render(<DateRangePicker label="Report period" locale="en-GB" today="2026-10-28" />);
    const group = screen.getByRole("group", { name: "Report period" });
    expect(group.tagName).toBe("FIELDSET");
    expect(within(group).getByRole("textbox", { name: "Start date" })).toBeTruthy();
    expect(within(group).getByRole("textbox", { name: "End date" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Choose dates" }).getAttribute("aria-haspopup")).toBe("dialog");
    expect(await axeViolations(container)).toEqual([]);
  });

  it("reports an end date before the start date", () => {
    const onValueChange = vi.fn();
    render(<DateRangePicker label="Report period" locale="en-GB" today="2026-10-28" onValueChange={onValueChange} />);
    const start = screen.getByRole("textbox", { name: "Start date" });
    const end = screen.getByRole("textbox", { name: "End date" });
    fireEvent.change(start, { target: { value: "20/10/2026" } });
    fireEvent.blur(start);
    fireEvent.change(end, { target: { value: "2026-10-12" } });
    fireEvent.blur(end);
    expect(screen.getByRole("alert").textContent).toContain("The end date must be the same as or after the start date.");
    expect(end.getAttribute("aria-invalid")).toBe("true");
    expect(onValueChange).toHaveBeenLastCalledWith({ start: "2026-10-20", end: "2026-10-12" }, { error: "The end date must be the same as or after the start date." });
    fireEvent.change(end, { target: { value: "27/10/2026" } });
    fireEvent.blur(end);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("applies a preset, closes the dialog and returns focus to the button", async () => {
    const onValueChange = vi.fn();
    const { container } = render(<DateRangePicker label="Report period" locale="en-GB" today="2026-10-28" onValueChange={onValueChange} />);
    const button = screen.getByRole("button", { name: "Choose dates" });
    fireEvent.click(button);
    const dialog = screen.getByRole("dialog", { name: "Report period" });
    const presets = within(dialog).getByRole("group", { name: "Quick ranges" });
    expect(within(presets).getAllByRole("button").map((b) => b.textContent)).toEqual(["Today", "Last 7 days", "Last 30 days", "This month"]);
    expect(dialog.contains(document.activeElement)).toBe(true);
    expect(await axeViolations(container)).toEqual([]);
    fireEvent.click(within(presets).getByRole("button", { name: "Last 7 days" }));
    expect(onValueChange).toHaveBeenLastCalledWith({ start: "2026-10-22", end: "2026-10-28" }, { error: null });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(button);
    expect((screen.getByRole("textbox", { name: "Start date" }) as HTMLInputElement).value).toBe("22/10/2026");
  });

  it("selects a range in the calendar", () => {
    const onValueChange = vi.fn();
    render(<DateRangePicker label="Report period" locale="en-GB" today="2026-10-28" presets={false} onValueChange={onValueChange} />);
    fireEvent.click(screen.getByRole("button", { name: "Choose dates" }));
    const dialog = screen.getByRole("dialog");
    fireEvent.click(within(dialog).getByRole("button", { name: /^Monday,? 5 October 2026/ }));
    expect(screen.getByRole("dialog")).toBeTruthy();
    expect(within(dialog).getByRole("button", { name: /^Monday,? 5 October 2026, range start$/ })).toBeTruthy();
    fireEvent.click(within(dialog).getByRole("button", { name: /^Friday,? 9 October 2026/ }));
    expect(onValueChange).toHaveBeenLastCalledWith({ start: "2026-10-05", end: "2026-10-09" }, { error: null });
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("keeps picks as a draft until Apply when confirmSelection is on; Cancel and Escape discard them", () => {
    const onValueChange = vi.fn();
    render(<DateRangePicker label="Report period" locale="en-GB" today="2026-10-28" confirmSelection onValueChange={onValueChange} />);
    const button = screen.getByRole("button", { name: "Choose dates" });
    fireEvent.click(button);
    fireEvent.click(screen.getByRole("button", { name: "Last 30 days" }));
    expect(screen.getByRole("button", { name: "Last 30 days" }).getAttribute("aria-pressed")).toBe("true");
    expect(onValueChange).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(onValueChange).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(button);
    fireEvent.click(button);
    fireEvent.click(screen.getByRole("button", { name: "This month" }));
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    expect(onValueChange).not.toHaveBeenCalled();
    fireEvent.click(button);
    fireEvent.click(screen.getByRole("button", { name: "This month" }));
    fireEvent.click(screen.getByRole("button", { name: "Apply" }));
    expect(onValueChange).toHaveBeenLastCalledWith({ start: "2026-10-01", end: "2026-10-28" }, { error: null });
  });

  it("shows two months when asked (or when the container is wide)", () => {
    render(<DateRangePicker label="Report period" locale="en-GB" today="2026-10-28" months={2} defaultOpen />);
    expect(within(screen.getByRole("dialog")).getAllByRole("grid")).toHaveLength(2);
  });

  it("computes default presets relative to today", () => {
    expect(getDefaultDateRangePresets("2026-03-02").map((p) => p.range)).toEqual([
      { start: "2026-03-02", end: "2026-03-02" },
      { start: "2026-02-24", end: "2026-03-02" },
      { start: "2026-02-01", end: "2026-03-02" },
      { start: "2026-03-01", end: "2026-03-02" },
    ]);
  });

  it("can be controlled", () => {
    function Controlled() {
      const [range, setRange] = useState<DateRangeValue>({ start: "2026-10-01", end: "2026-10-07" });
      return (
        <>
          <DateRangePicker label="Report period" locale="en-GB" today="2026-10-28" value={range} onValueChange={setRange} />
          <button type="button" onClick={() => setRange({ start: "2026-09-01", end: "2026-09-30" })}>
            September
          </button>
        </>
      );
    }
    render(<Controlled />);
    expect((screen.getByRole("textbox", { name: "Start date" }) as HTMLInputElement).value).toBe("01/10/2026");
    fireEvent.click(screen.getByRole("button", { name: "September" }));
    expect((screen.getByRole("textbox", { name: "End date" }) as HTMLInputElement).value).toBe("30/09/2026");
  });
});

describe("SettingsSection", () => {
  it("is a region named by its heading with rows whose controls are named by the row label", async () => {
    const { container } = render(<SettingsSection />);
    const region = screen.getByRole("region", { name: "Notifications" });
    expect(within(region).getByRole("heading", { level: 2, name: "Notifications" })).toBeTruthy();
    const updates = within(region).getByRole("switch", { name: "Product updates" });
    expect(updates.getAttribute("aria-checked")).toBe("true");
    expect(updates.getAttribute("aria-describedby")).toBeTruthy();
    expect(document.getElementById(updates.getAttribute("aria-describedby")!.split(" ")[0]!)?.textContent).toContain("New features");
    expect(within(region).getByRole("combobox", { name: "Activity digest" })).toBeTruthy();
    expect(within(region).getByRole("status").textContent).toBe("");
    expect(await axeViolations(container)).toEqual([]);
  });

  it("shows the save bar after a change and saves with a busy state, then focuses the heading", async () => {
    let resolve: () => void = () => undefined;
    const onSave = vi.fn(() => new Promise<void>((r) => (resolve = r)));
    const { container } = render(<SettingsSection onSave={onSave} />);
    fireEvent.click(screen.getByRole("switch", { name: "Comments and mentions" }));
    expect(screen.getByRole("status").textContent).toBe("You have unsaved changes");
    expect(await axeViolations(container)).toEqual([]);
    const save = screen.getByRole("button", { name: "Save" });
    fireEvent.click(save);
    expect(onSave).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("button", { name: "Save" }).getAttribute("aria-busy")).toBe("true");
    expect((screen.getByRole("button", { name: "Discard" }) as HTMLButtonElement).disabled).toBe(true);
    await act(async () => resolve());
    expect(screen.getByRole("status").textContent).toBe("Changes saved");
    expect(screen.queryByRole("button", { name: "Save" })).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole("heading", { name: "Notifications" }));
  });

  it("discards uncontrolled changes by restoring the controls", () => {
    const onDiscard = vi.fn();
    render(<SettingsSection onDiscard={onDiscard} />);
    fireEvent.click(screen.getByRole("switch", { name: "Product updates" }));
    expect(screen.getByRole("switch", { name: "Product updates" }).getAttribute("aria-checked")).toBe("false");
    fireEvent.change(screen.getByRole("combobox", { name: "Activity digest" }), { target: { value: "daily" } });
    fireEvent.click(screen.getByRole("button", { name: "Discard" }));
    expect(onDiscard).toHaveBeenCalled();
    expect(screen.getByRole("switch", { name: "Product updates" }).getAttribute("aria-checked")).toBe("true");
    expect((screen.getByRole("combobox", { name: "Activity digest" }) as HTMLSelectElement).value).toBe("weekly");
    expect(screen.getByRole("status").textContent).toBe("");
  });

  it("falls back to the default rows when generic renderers pass an empty children array", () => {
    render(<SettingsSection>{[]}</SettingsSection>);
    expect(screen.getByRole("switch", { name: "Product updates" })).toBeTruthy();
  });

  it("accepts SettingsRow children, render-function controls and a controlled dirty state", () => {
    render(
      <SettingsSection title="Profile" headingLevel="h3" description="" dirty onSave={() => undefined}>
        <SettingsRow label="Display name" description="Shown on comments." control={<Input defaultValue="Layla" />} />
        <SettingsRow label="Time zone">{({ labelId }) => <input aria-labelledby={labelId} defaultValue="Asia/Beirut" />}</SettingsRow>
        <SettingsRow label="Two-factor authentication" control={<Switch />} />
      </SettingsSection>,
    );
    expect(screen.getByRole("heading", { level: 3, name: "Profile" })).toBeTruthy();
    expect(screen.getByRole("textbox", { name: "Display name" })).toBeTruthy();
    expect(screen.getByRole("textbox", { name: "Time zone" })).toBeTruthy();
    expect(screen.getByRole("switch", { name: "Two-factor authentication" })).toBeTruthy();
    expect(screen.getByRole("status").textContent).toBe("You have unsaved changes");
  });
});

describe("CreateEditForm", () => {
  it("renders a titled create form with sections and required markers", async () => {
    const { container } = render(<CreateEditForm locale="en-GB" today="2026-10-28" />);
    const form = screen.getByRole("form", { name: "Create project" });
    expect(within(form).getByRole("group", { name: "Project details" })).toBeTruthy();
    expect(within(form).getByRole("heading", { level: 3, name: "Access and schedule" })).toBeTruthy();
    expect(within(form).getByRole("textbox", { name: /Project name/ }).getAttribute("aria-required")).toBe("true");
    expect(within(form).getByText("Fields marked with an asterisk (*) are required.")).toBeTruthy();
    expect(within(form).getByRole("button", { name: "Create project" }).getAttribute("type")).toBe("submit");
    expect(await axeViolations(container)).toEqual([]);
  });

  it("shows a focused error summary whose links focus each invalid field", async () => {
    const onSubmit = vi.fn();
    const onInvalidSubmit = vi.fn();
    const { container } = render(<CreateEditForm locale="en-GB" today="2026-10-28" onSubmit={onSubmit} onInvalidSubmit={onInvalidSubmit} />);
    fireEvent.click(screen.getByRole("button", { name: "Create project" }));
    const summary = screen.getAllByRole("alert").find((el) => el.classList.contains("uxms-create-edit-form__summary"))!;
    expect(summary.textContent).toContain("There are 2 problems");
    expect(document.activeElement).toBe(summary);
    expect(onSubmit).not.toHaveBeenCalled();
    expect(onInvalidSubmit).toHaveBeenCalledWith([
      { name: "name", message: "Enter a project name" },
      { name: "ownerEmail", message: "Enter the project owner's email address" },
    ]);
    const name = screen.getByRole("textbox", { name: /Project name/ });
    expect(name.getAttribute("aria-invalid")).toBe("true");
    fireEvent.click(within(summary).getByRole("link", { name: "Enter a project name" }));
    expect(document.activeElement).toBe(name);
    fireEvent.click(within(summary).getByRole("link", { name: "Enter the project owner's email address" }));
    expect(document.activeElement).toBe(screen.getByRole("textbox", { name: /Owner email/ }));
    expect(await axeViolations(container)).toEqual([]);
    // Fixing a field clears its inline error straight away.
    fireEvent.change(name, { target: { value: "Atlas" } });
    expect(name.getAttribute("aria-invalid")).toBeNull();
  });

  it("validates email format and typed dates, and links radio problems to the selected option", () => {
    render(
      <CreateEditForm
        locale="en-GB"
        today="2026-10-28"
        defaultValues={{ name: "Atlas", ownerEmail: "layla", visibility: "" }}
        sections={[
          {
            id: "s",
            title: "Details",
            fields: [
              { name: "name", label: "Project name", type: "text", required: true },
              { name: "ownerEmail", label: "Owner email", type: "email", required: true },
              { name: "visibility", label: "Visibility", type: "radio", required: true, options: [{ value: "private", label: "Private" }, { value: "team", label: "Team" }] },
              { name: "dueDate", label: "Due date", type: "date" },
            ],
          },
        ]}
      />,
    );
    const due = screen.getByRole("textbox", { name: /Due date/ });
    fireEvent.change(due, { target: { value: "45/45/2026" } });
    fireEvent.blur(due);
    fireEvent.click(screen.getByRole("button", { name: "Create project" }));
    const summary = document.activeElement as HTMLElement;
    expect(summary.textContent).toContain("There are 3 problems");
    const links = within(summary).getAllByRole("link");
    expect(links.map((l) => l.textContent)).toEqual(["Enter an email address in the format name@example.com", "Choose visibility", "Enter a real date in the format DD/MM/YYYY."]);
    fireEvent.click(links[1]!);
    expect(document.activeElement).toBe(screen.getByRole("radio", { name: "Private" }));
  });

  it("submits valid values with a saving state, then confirms success", async () => {
    let resolve: () => void = () => undefined;
    const onSubmit = vi.fn(() => new Promise<void>((r) => (resolve = r)));
    render(<CreateEditForm locale="en-GB" today="2026-10-28" onSubmit={onSubmit} />);
    fireEvent.change(screen.getByRole("textbox", { name: /Project name/ }), { target: { value: "Atlas website" } });
    fireEvent.change(screen.getByRole("textbox", { name: /Owner email/ }), { target: { value: "layla@example.com" } });
    fireEvent.click(screen.getByRole("radio", { name: /Team/ }));
    fireEvent.click(screen.getByRole("button", { name: "Create project" }));
    expect(onSubmit).toHaveBeenCalledWith({ name: "Atlas website", ownerEmail: "layla@example.com", description: "", visibility: "team", dueDate: "", notifications: true });
    expect(screen.getByRole("button", { name: "Create project" }).getAttribute("aria-busy")).toBe("true");
    expect((screen.getByRole("button", { name: "Cancel" }) as HTMLButtonElement).disabled).toBe(true);
    await act(async () => resolve());
    const heading = screen.getByRole("heading", { name: "Project created" });
    expect(document.activeElement).toBe(heading);
    expect(screen.getByText("Atlas website")).toBeTruthy();
  });

  it("shows an error alert when saving fails, and calls onSuccess instead of confirming", async () => {
    const failing = vi.fn(() => Promise.reject(new Error("offline")));
    const { unmount } = render(<CreateEditForm mode="edit" locale="en-GB" today="2026-10-28" onSubmit={failing} />);
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    await flush();
    await flush();
    expect(screen.getByRole("alert").textContent).toContain("The project couldn't be saved.");
    unmount();
    const onSuccess = vi.fn();
    render(<CreateEditForm mode="edit" locale="en-GB" today="2026-10-28" onSuccess={onSuccess} />);
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    expect(onSuccess).toHaveBeenCalledWith(expect.objectContaining({ name: "Atlas website redesign" }));
    expect(screen.queryByRole("heading", { name: "Changes saved" })).toBeNull();
  });

  it("restores the initial values on Cancel when there is no handler", () => {
    render(<CreateEditForm locale="en-GB" />);
    fireEvent.change(screen.getByRole("textbox", { name: /Project name/ }), { target: { value: "Draft" } });
    const due = screen.getByRole("textbox", { name: /Due date/ });
    fireEvent.change(due, { target: { value: "99/99/9999" } });
    fireEvent.blur(due);
    expect(screen.getByRole("alert").textContent).toContain("Enter a real date");
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect((screen.getByRole("textbox", { name: /Project name/ }) as HTMLInputElement).value).toBe("");
    expect((screen.getByRole("textbox", { name: /Due date/ }) as HTMLInputElement).value).toBe("");
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("uses the edit title, prefilled values and Cancel", () => {
    const onCancel = vi.fn();
    render(<CreateEditForm mode="edit" locale="en-GB" onCancel={onCancel} />);
    expect(screen.getByRole("form", { name: "Edit project" })).toBeTruthy();
    expect((screen.getByRole("textbox", { name: /Project name/ }) as HTMLInputElement).value).toBe("Atlas website redesign");
    expect((screen.getByRole("textbox", { name: /Due date/ }) as HTMLInputElement).value).toBe("15/12/2026");
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onCancel).toHaveBeenCalled();
  });
});

describe("Wizard", () => {
  const fillAccount = () => {
    fireEvent.change(screen.getByRole("textbox", { name: "Full name" }), { target: { value: "Layla Haddad" } });
    fireEvent.change(screen.getByRole("textbox", { name: "Work email" }), { target: { value: "layla@example.com" } });
  };

  it("renders the stepper, the first step and Next", async () => {
    const { container } = render(<Wizard />);
    expect(screen.getByRole("heading", { level: 2, name: "Set up your workspace" })).toBeTruthy();
    const progress = screen.getByRole("list", { name: "Progress" });
    expect(within(progress).getAllByRole("listitem")).toHaveLength(4);
    expect(within(progress).getAllByRole("listitem")[0]!.getAttribute("aria-current")).toBe("step");
    expect(screen.getByRole("heading", { level: 3, name: "Account" })).toBeTruthy();
    expect(screen.getByText("Step 1 of 4")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Back" })).toBeNull();
    expect(await axeViolations(container)).toEqual([]);
  });

  it("blocks Next with a message until the step is valid, then focuses the next heading and announces it", () => {
    const onStepChange = vi.fn();
    render(<Wizard onStepChange={onStepChange} />);
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(screen.getByRole("alert").textContent).toContain("Enter your full name and your work email address");
    expect(screen.getByRole("heading", { level: 3, name: "Account" })).toBeTruthy();
    expect(onStepChange).not.toHaveBeenCalled();
    fillAccount();
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    const heading = screen.getByRole("heading", { level: 3, name: "Workspace" });
    expect(document.activeElement).toBe(heading);
    expect(screen.getByRole("status").textContent).toBe("Step 2 of 4: Workspace");
    expect(onStepChange).toHaveBeenLastCalledWith(2);
    expect(screen.queryByRole("alert")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Back" }));
    expect(document.activeElement).toBe(screen.getByRole("heading", { name: "Account" }));
    expect((screen.getByRole("textbox", { name: "Full name" }) as HTMLInputElement).value).toBe("Layla Haddad");
  });

  it("summarises answers on the review step, edits via Change and finishes with a confirmation", async () => {
    const onFinish = vi.fn();
    const { container } = render(<Wizard onFinish={onFinish} />);
    fillAccount();
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    fireEvent.change(screen.getByRole("textbox", { name: /Workspace name/ }), { target: { value: "Acme Design" } });
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    fireEvent.change(screen.getByRole("textbox", { name: "Email addresses" }), { target: { value: "sam@example.com, nour@example" } });
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(screen.getByRole("alert").textContent).toContain("Check these email addresses: nour@example");
    fireEvent.change(screen.getByRole("textbox", { name: "Email addresses" }), { target: { value: "sam@example.com, nour@example.com" } });
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(screen.getByRole("heading", { name: "Review" })).toBeTruthy();
    expect(screen.getByText("Acme Design")).toBeTruthy();
    expect(screen.getByText("2 people")).toBeTruthy();
    expect(await axeViolations(container)).toEqual([]);
    fireEvent.click(screen.getByRole("button", { name: "Change workspace" }));
    expect(document.activeElement).toBe(screen.getByRole("heading", { name: "Workspace" }));
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    fireEvent.click(screen.getByRole("button", { name: "Finish" }));
    expect(onFinish).toHaveBeenCalledWith(expect.objectContaining({ fullName: "Layla Haddad", workspace: "Acme Design", teamSize: "2-10" }));
    expect(document.activeElement).toBe(screen.getByRole("heading", { name: "Your workspace is ready" }));
    expect(within(screen.getByRole("list", { name: "Progress" })).getAllByRole("listitem")[3]!.getAttribute("aria-current")).toBeNull();
  });

  it("starts on currentStep and supports custom steps with render functions", () => {
    render(
      <Wizard
        title="Book a room"
        currentStep={2}
        steps={[
          { id: "when", title: "When", content: <p>Pick dates</p> },
          { id: "who", title: "Who", content: ({ values, setValue }) => <Input label="Guests" value={String(values["guests"] ?? "")} onChange={(e) => setValue("guests", e.target.value)} />, validate: ({ values }) => (values["guests"] ? null : "Enter the number of guests") },
        ]}
      />,
    );
    expect(screen.getByRole("heading", { name: "Who" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Finish" }));
    expect(screen.getByRole("alert").textContent).toContain("Enter the number of guests");
  });
});

describe("range values are plain objects", () => {
  it("accepts CalendarRange as a type", () => {
    const range: CalendarRange = { start: "2026-01-01" };
    expect(range.end).toBeUndefined();
  });
});
