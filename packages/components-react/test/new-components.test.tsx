// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import axe from "axe-core";
import { useState } from "react";
import { Button, Calendar, Checkbox, DataTable, Dialog, Select, Tabs, addMonths } from "@uxms/components-react";

afterEach(cleanup);

async function axeViolations(container: HTMLElement) {
  const result = await axe.run(container, { rules: { "color-contrast": { enabled: false }, region: { enabled: false } } });
  return result.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html).join(", ")}`);
}

describe("Checkbox", () => {
  it("labels, toggles, describes and exposes the mixed state", () => {
    const onChange = vi.fn();
    render(<Checkbox label="Subscribe" description="Monthly at most" onChange={onChange} />);
    const box = screen.getByRole("checkbox", { name: "Subscribe" }) as HTMLInputElement;
    expect(box.getAttribute("aria-describedby")).toBeTruthy();
    fireEvent.click(box);
    expect(box.checked).toBe(true);
    expect(onChange).toHaveBeenCalled();
    cleanup();
    render(<Checkbox label="All" indeterminate />);
    expect((screen.getByRole("checkbox") as HTMLInputElement).indeterminate).toBe(true);
  });

  it("links an error message and marks the field invalid", () => {
    render(<Checkbox label="Accept" status="error" message="Required to continue" />);
    const box = screen.getByRole("checkbox");
    expect(box.getAttribute("aria-invalid")).toBe("true");
    expect(screen.getByRole("alert").textContent).toContain("Required to continue");
  });
});

describe("Select", () => {
  it("renders a labelled native select with options and status", () => {
    render(<Select label="Country" placeholder="Choose…" options={[{ value: "lb", label: "Lebanon" }, { value: "ae", label: "UAE" }]} status="warning" message="Check shipping" />);
    const select = screen.getByRole("combobox", { name: "Country" }) as HTMLSelectElement;
    expect([...select.options].map((o) => o.textContent)).toEqual(["Choose…", "Lebanon", "UAE"]);
    expect(screen.getByRole("status").textContent).toContain("Check shipping");
  });
});

describe("Dialog", () => {
  function Harness({ dismissible = true }: { dismissible?: boolean }) {
    const [open, setOpen] = useState(false);
    return (
      <>
        <Button label="Open" onClick={() => setOpen(true)} />
        <Dialog open={open} onClose={() => setOpen(false)} title="Publish changes?" description="Everyone sees them." dismissible={dismissible} actions={<Button label="Publish" onClick={() => setOpen(false)} />} />
      </>
    );
  }

  it("opens modally with an accessible name and returns focus on close", () => {
    render(<Harness />);
    const trigger = screen.getByRole("button", { name: "Open" });
    trigger.focus();
    fireEvent.click(trigger);
    const dialog = document.querySelector("dialog")!;
    expect(dialog.open).toBe(true);
    expect(document.getElementById(dialog.getAttribute("aria-labelledby")!)?.textContent).toBe("Publish changes?");
    fireEvent.click(within(dialog).getByRole("button", { name: "Close" }));
    expect(dialog.open).toBe(false);
    expect(document.activeElement).toBe(trigger);
  });

  it("closes on Escape itself and returns focus, even when the browser skips its close watcher", () => {
    render(<Harness />);
    const trigger = screen.getByRole("button", { name: "Open" });
    trigger.focus();
    fireEvent.click(trigger);
    const dialog = document.querySelector("dialog")!;
    fireEvent.keyDown(dialog, { key: "Escape" });
    expect(dialog.open).toBe(false);
    expect(document.activeElement).toBe(trigger);
  });

  it("ignores Escape and the backdrop when not dismissible", () => {
    render(<Harness dismissible={false} />);
    fireEvent.click(screen.getByRole("button", { name: "Open" }));
    const dialog = document.querySelector("dialog")!;
    const cancel = new Event("cancel", { cancelable: true });
    dialog.dispatchEvent(cancel);
    expect(cancel.defaultPrevented).toBe(true);
    fireEvent.click(dialog);
    fireEvent.keyDown(dialog, { key: "Escape" });
    expect(dialog.open).toBe(true);
    expect(within(dialog).queryByRole("button", { name: "Close" })).toBeNull();
  });
});

describe("Tabs", () => {
  const items = [
    { id: "a", label: "Overview", content: "Overview panel" },
    { id: "b", label: "Usage", content: "Usage panel" },
    { id: "c", label: "Archive", content: "Archive panel", disabled: true },
    { id: "d", label: "Settings", content: "Settings panel" },
  ];

  it("uses roving focus, skips disabled tabs and wraps with arrow keys", () => {
    render(<Tabs items={items} label="Project" adaptive={false} />);
    const tabs = screen.getAllByRole("tab");
    expect(tabs.map((t) => t.tabIndex)).toEqual([0, -1, -1, -1]);
    expect(screen.getByRole("tabpanel").textContent).toBe("Overview panel");
    fireEvent.keyDown(tabs[0]!, { key: "ArrowRight" });
    expect(screen.getByRole("tab", { name: "Usage" }).getAttribute("aria-selected")).toBe("true");
    fireEvent.keyDown(tabs[1]!, { key: "ArrowRight" });
    expect(screen.getByRole("tab", { name: "Settings" }).getAttribute("aria-selected")).toBe("true");
    expect(document.activeElement).toBe(screen.getByRole("tab", { name: "Settings" }));
    fireEvent.keyDown(tabs[3]!, { key: "ArrowRight" });
    expect(screen.getByRole("tab", { name: "Overview" }).getAttribute("aria-selected")).toBe("true");
    fireEvent.keyDown(tabs[0]!, { key: "End" });
    expect(screen.getByRole("tabpanel").textContent).toBe("Settings panel");
  });

  it("renders an adaptive select bound to the same selection", () => {
    const onChange = vi.fn();
    render(<Tabs items={items} label="Project" adaptive onChange={onChange} />);
    fireEvent.change(screen.getByRole("combobox", { name: "Project" }), { target: { value: "b" } });
    expect(onChange).toHaveBeenCalledWith("b");
    expect(screen.getByRole("tab", { name: "Usage" }).getAttribute("aria-selected")).toBe("true");
  });
});

describe("DataTable", () => {
  const rows = [
    { name: "Beta", revenue: 120, region: "EU" },
    { name: "alpha", revenue: 300, region: "MENA" },
    { name: "Gamma", revenue: 45, region: "US" },
  ];
  const columns = [
    { key: "name" as const, header: "Product", rowHeader: true },
    { key: "revenue" as const, header: "Revenue", align: "end" as const, format: (v: unknown) => `$${String(v)}k` },
    { key: "region" as const, header: "Region", sortable: false },
  ];

  it("sorts with aria-sort, numerically and case-insensitively", () => {
    render(<DataTable caption="Sales" columns={columns} rows={rows} locale="en" />);
    expect(screen.getByRole("region", { name: "Sales" })).toBeTruthy();
    const names = () => screen.getAllByRole("rowheader").map((c) => c.textContent);
    fireEvent.click(screen.getByRole("button", { name: "Product" }));
    expect(names()).toEqual(["alpha", "Beta", "Gamma"]);
    expect(screen.getByRole("columnheader", { name: "Product" }).getAttribute("aria-sort")).toBe("ascending");
    fireEvent.click(screen.getByRole("button", { name: "Revenue" }));
    fireEvent.click(screen.getByRole("button", { name: "Revenue" }));
    expect(names()).toEqual(["alpha", "Beta", "Gamma"]);
    expect(screen.getByRole("columnheader", { name: "Revenue" }).getAttribute("aria-sort")).toBe("descending");
    expect(screen.queryByRole("button", { name: "Region" })).toBeNull();
    expect(screen.getByText("$300k")).toBeTruthy();
  });

  it("shows an empty state", () => {
    render(<DataTable caption="Sales" columns={columns} rows={[]} emptyMessage="Nothing yet" />);
    expect(screen.getByText("Nothing yet")).toBeTruthy();
  });
});

describe("Calendar", () => {
  it("clamps month arithmetic", () => {
    expect(addMonths("2024-01-31", 1)).toBe("2024-02-29");
    expect(addMonths("2023-03-31", -1)).toBe("2023-02-28");
  });

  it("starts weeks on the configured day and marks today and the selection", () => {
    render(<Calendar label="Delivery date" locale="en-GB" today="2024-05-15" defaultValue="2024-05-20" firstDayOfWeek="sunday" />);
    expect(screen.getAllByRole("columnheader").map((h) => h.textContent)[0]).toBe("Sun");
    expect(screen.getByRole("button", { name: /15 May 2024/ }).getAttribute("aria-current")).toBe("date");
    expect(screen.getByRole("button", { name: /20 May 2024/ }).getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByText("May 2024")).toBeTruthy();
  });

  it("navigates by keyboard across months and respects limits", () => {
    const onChange = vi.fn();
    render(<Calendar label="Delivery date" locale="en-GB" today="2024-05-15" min="2024-05-10" max="2024-06-30" onChange={onChange} />);
    const start = screen.getByRole("button", { name: /15 May 2024/ });
    expect(start.tabIndex).toBe(0);
    fireEvent.keyDown(start, { key: "ArrowDown" });
    expect(document.activeElement?.getAttribute("aria-label")).toMatch(/22 May 2024/);
    fireEvent.keyDown(document.activeElement!, { key: "PageDown" });
    expect(screen.getByText("June 2024")).toBeTruthy();
    expect(document.activeElement?.getAttribute("aria-label")).toMatch(/22 June 2024/);
    fireEvent.keyDown(document.activeElement!, { key: "PageDown" });
    expect(document.activeElement?.getAttribute("aria-label")).toMatch(/30 June 2024/);
    fireEvent.click(document.activeElement!);
    expect(onChange).toHaveBeenCalledWith("2024-06-30");
    expect((screen.getByRole("button", { name: "Next month" }) as HTMLButtonElement).disabled).toBe(true);
  });
});

describe("accessibility", () => {
  it("has no axe violations across the new components", async () => {
    const { container } = render(
      <div>
        <Checkbox label="Subscribe" description="Monthly" />
        <Select label="Country" options={[{ value: "lb", label: "Lebanon" }]} />
        <Tabs label="Project" items={[{ id: "a", label: "One", content: "1" }, { id: "b", label: "Two", content: "2" }]} />
        <DataTable caption="Sales" columns={[{ key: "n", header: "Name", rowHeader: true }]} rows={[{ n: "A" }]} />
        <Calendar label="Date" locale="en" today="2024-05-15" />
      </div>,
    );
    expect(await axeViolations(container)).toEqual([]);
  });
});
