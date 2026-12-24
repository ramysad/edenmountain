// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import axe from "axe-core";
import { createElement, useState } from "react";
import {
  ActivityFeed,
  COMPLEX_DATA_RENDERERS,
  DataTable,
  FilterBar,
  SAMPLE_PROJECT_COLUMNS,
  SAMPLE_PROJECT_FILTERS,
  SAMPLE_PROJECTS,
  TableWithFilters,
  Timeline,
  filterTableRows,
  formatRelativeTime,
  type ActivityItem,
  type FilterBarValue,
} from "@uxms/components-react";
import { COMPLEX_DATA } from "@uxms/component-registry";
import { createDefaultStudioContext } from "@uxms/configuration-compiler";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

async function axeViolations(container: HTMLElement) {
  const result = await axe.run(container, { rules: { "color-contrast": { enabled: false }, region: { enabled: false } } });
  return result.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html).join(", ")}`);
}

/** Reports a narrow (320px) width to every observed element, like a phone-width container. */
class NarrowResizeObserver {
  constructor(private readonly callback: ResizeObserverCallback) {}
  observe() {
    this.callback([{ contentRect: { width: 320 } } as ResizeObserverEntry], this as unknown as ResizeObserver);
  }
  unobserve() {}
  disconnect() {}
}

type Item = { name: string; n: number };
const ITEMS: Item[] = [
  { name: "Alpha", n: 1 },
  { name: "Beta", n: 2 },
  { name: "Gamma", n: 3 },
];
const ITEM_COLUMNS = [
  { key: "name" as const, header: "Name", rowHeader: true },
  { key: "n" as const, header: "Count", align: "end" as const },
];
const rowOf = (name: string) => screen.getByRole("checkbox", { name: `Select ${name}` }).closest("tr")!;
const rowHeaders = () => screen.getAllByRole("rowheader").map((cell) => cell.textContent);
const searchField = () => screen.getByRole("searchbox", { name: "Search" }) as HTMLInputElement;

describe("registry", () => {
  const ctx = createDefaultStudioContext();
  it("declares every complex-data component at the complex level with a renderer that renders its defaults", () => {
    expect(COMPLEX_DATA.map((d) => d.id)).toEqual(["filter-bar", "table-with-filters", "timeline", "activity-feed"]);
    for (const def of COMPLEX_DATA) {
      expect(def.level, def.id).toBe("complex");
      expect(def.family, def.id).toBe("data");
      const { container, unmount } = render(createElement(COMPLEX_DATA_RENDERERS[def.id]!, ctx.components.defaults(def.id)));
      expect(container.firstElementChild, def.id).toBeTruthy();
      unmount();
    }
  });

  it("adds selection, pagination, density and loading to the core table", () => {
    const table = ctx.components.require("table");
    expect(table.properties.map((p) => p.property)).toEqual(expect.arrayContaining(["selectable", "pageSize", "tableDensity", "loading"]));
    expect(ctx.components.defaults("table")).toMatchObject({ selectable: false, pageSize: 0, tableDensity: "comfortable", loading: false });
  });
});

describe("DataTable selection", () => {
  it("selects rows, exposes aria-selected and makes Select all mixed when some rows are selected", () => {
    const onSelectionChange = vi.fn();
    render(<DataTable caption="Items" columns={ITEM_COLUMNS} rows={ITEMS} rowKey={(row) => row.name} selectable onSelectionChange={onSelectionChange} />);
    const all = screen.getByRole("checkbox", { name: "Select all" }) as HTMLInputElement;
    expect(screen.getByRole("columnheader", { name: "Select all" })).toBeTruthy();
    expect(all.checked).toBe(false);
    expect(all.indeterminate).toBe(false);
    expect(rowOf("Alpha").getAttribute("aria-selected")).toBe("false");

    fireEvent.click(screen.getByRole("checkbox", { name: "Select Beta" }));
    expect(onSelectionChange).toHaveBeenLastCalledWith(["Beta"]);
    expect(rowOf("Beta").getAttribute("aria-selected")).toBe("true");
    expect(all.checked).toBe(false);
    expect(all.indeterminate).toBe(true);

    fireEvent.click(all);
    expect([...onSelectionChange.mock.lastCall![0]].sort()).toEqual(["Alpha", "Beta", "Gamma"]);
    expect(all.checked).toBe(true);
    expect(all.indeterminate).toBe(false);
    expect(ITEMS.every((item) => rowOf(item.name).getAttribute("aria-selected") === "true")).toBe(true);

    fireEvent.click(all);
    expect(onSelectionChange).toHaveBeenLastCalledWith([]);
    expect(all.checked).toBe(false);
  });

  it("supports controlled selection and a custom row name", () => {
    function Harness() {
      const [keys, setKeys] = useState<string[]>(["1"]);
      return (
        <>
          <DataTable caption="Items" columns={ITEM_COLUMNS} rows={ITEMS} rowKey={(row) => String(row.n)} rowLabel={(row) => `item ${row.n}`} selectable selectedKeys={keys} onSelectionChange={setKeys} />
          <output>{keys.join(",")}</output>
        </>
      );
    }
    render(<Harness />);
    expect((screen.getByRole("checkbox", { name: "Select item 1" }) as HTMLInputElement).checked).toBe(true);
    fireEvent.click(screen.getByRole("checkbox", { name: "Select item 3" }));
    expect(screen.getByRole("status").textContent).toBe("1,3");
  });
});

describe("DataTable pagination", () => {
  const many: Item[] = Array.from({ length: 12 }, (_, i) => ({ name: `Item ${i + 1}`, n: i + 1 }));

  it("shows one page, a range summary and announces page changes", () => {
    const onPageChange = vi.fn();
    render(<DataTable caption="Items" columns={ITEM_COLUMNS} rows={many} pageSize={5} onPageChange={onPageChange} selectable />);
    const range = () => document.querySelector(".uxms-table__range")?.textContent;
    expect(rowHeaders()).toEqual(["Item 1", "Item 2", "Item 3", "Item 4", "Item 5"]);
    expect(range()).toBe("Showing 1–5 of 12");
    const nav = screen.getByRole("navigation", { name: "Items, pages" });
    expect(screen.getByRole("checkbox", { name: "Select all" }).getAttribute("aria-describedby")).toContain(document.querySelector(".uxms-table__range")!.id);

    fireEvent.click(within(nav).getByRole("button", { name: "Next page" }));
    expect(onPageChange).toHaveBeenLastCalledWith(2);
    expect(rowHeaders()).toEqual(["Item 6", "Item 7", "Item 8", "Item 9", "Item 10"]);
    expect(range()).toBe("Showing 6–10 of 12");
    expect(screen.getByRole("status").textContent).toBe("Showing 6–10 of 12");

    fireEvent.click(within(nav).getByRole("button", { name: "Page 3" }));
    expect(rowHeaders()).toEqual(["Item 11", "Item 12"]);
    expect(range()).toBe("Showing 11–12 of 12");
    expect(within(nav).getByRole("button", { name: "Page 3" }).getAttribute("aria-current")).toBe("page");
  });

  it("selects only the current page with Select all and keeps other pages' selection", () => {
    const onSelectionChange = vi.fn();
    render(<DataTable caption="Items" columns={ITEM_COLUMNS} rows={many} rowKey={(row) => row.name} pageSize={5} selectable defaultSelectedKeys={["Item 12"]} onSelectionChange={onSelectionChange} />);
    const all = screen.getByRole("checkbox", { name: "Select all" }) as HTMLInputElement;
    expect(all.indeterminate).toBe(false);
    fireEvent.click(all);
    expect(onSelectionChange.mock.lastCall![0]).toEqual(["Item 12", "Item 1", "Item 2", "Item 3", "Item 4", "Item 5"]);
  });

  it("returns to the first page when the sort changes", () => {
    render(<DataTable caption="Items" columns={ITEM_COLUMNS} rows={many} pageSize={5} defaultPage={3} locale="en" />);
    expect(rowHeaders()).toEqual(["Item 11", "Item 12"]);
    fireEvent.click(screen.getByRole("button", { name: "Count" }));
    fireEvent.click(screen.getByRole("button", { name: "Count" }));
    expect(screen.getByRole("columnheader", { name: "Count" }).getAttribute("aria-sort")).toBe("descending");
    expect(rowHeaders()).toEqual(["Item 12", "Item 11", "Item 10", "Item 9", "Item 8"]);
  });

  it("hides the pagination landmark when everything fits on one page", () => {
    render(<DataTable caption="Items" columns={ITEM_COLUMNS} rows={ITEMS} pageSize={5} />);
    expect(screen.queryByRole("navigation")).toBeNull();
    expect(document.querySelector(".uxms-table__range")?.textContent).toBe("Showing 1–3 of 3");
  });
});

describe("DataTable states and actions", () => {
  it("marks the region busy and shows skeleton rows while loading", () => {
    const { container } = render(<DataTable caption="Items" columns={ITEM_COLUMNS} rows={ITEMS} loading selectable />);
    expect(screen.getByRole("region", { name: "Items" }).getAttribute("aria-busy")).toBe("true");
    expect(container.querySelectorAll("tbody tr[data-skeleton]").length).toBe(3);
    expect(screen.queryByText("Alpha")).toBeNull();
    expect(screen.getByText("Loading rows…")).toBeTruthy();
    expect((screen.getByRole("checkbox", { name: "Select all" }) as HTMLInputElement).disabled).toBe(true);
  });

  it("renders the empty state slot in one full-width cell and keeps the default message otherwise", () => {
    const { unmount } = render(<DataTable caption="Items" columns={ITEM_COLUMNS} rows={[]} selectable emptyState={<p>Nothing here yet</p>} />);
    expect(screen.getByText("Nothing here yet").closest("td")!.getAttribute("colspan")).toBe("3");
    unmount();
    render(<DataTable caption="Items" columns={ITEM_COLUMNS} rows={[]} />);
    expect(screen.getByText("No rows to show.").closest("td")!.getAttribute("colspan")).toBe("2");
  });

  it("opens an \"Actions for <row>\" menu and reports the chosen action with its row", () => {
    const onRowAction = vi.fn();
    render(
      <DataTable
        caption="Items"
        columns={ITEM_COLUMNS}
        rows={ITEMS}
        rowActions={(row) => [{ id: "edit", label: `Edit ${row.name}` }, { id: "delete", label: "Delete", danger: true }]}
        onRowAction={onRowAction}
      />,
    );
    expect(screen.getByRole("columnheader", { name: "Actions" })).toBeTruthy();
    const trigger = screen.getByRole("button", { name: "Actions for Beta" });
    expect(trigger.getAttribute("aria-haspopup")).toBe("menu");
    fireEvent.click(trigger);
    expect(trigger.getAttribute("aria-expanded")).toBe("true");
    fireEvent.click(within(screen.getByRole("menu")).getByRole("menuitem", { name: "Edit Beta" }));
    expect(onRowAction).toHaveBeenCalledWith("edit", ITEMS[1], expect.objectContaining({ id: "edit" }));
    expect(screen.queryByRole("menu")).toBeNull();
  });

  it("applies the density to the table region", () => {
    render(<DataTable caption="Items" columns={ITEM_COLUMNS} rows={ITEMS} tableDensity="compact" />);
    expect(screen.getByRole("region", { name: "Items" }).getAttribute("data-density")).toBe("compact");
  });

  it("has no axe violations with selection, pagination and row actions", async () => {
    const { container } = render(
      <DataTable caption="Items" columns={ITEM_COLUMNS} rows={[...ITEMS, ...ITEMS.map((i) => ({ ...i, name: `${i.name} 2` }))]} rowKey={(r) => r.name} selectable pageSize={5} defaultSelectedKeys={["Beta"]} rowActions={() => [{ id: "edit", label: "Edit" }]} />,
    );
    expect(await axeViolations(container)).toEqual([]);
  });
});

describe("FilterBar", () => {
  it("is a labelled search region with search, select and multi-select filters and a polite result count", () => {
    render(<FilterBar label="Filter projects" resultCount={24} />);
    const region = screen.getByRole("group", { name: "Filter projects" });
    expect(within(region).getByRole("searchbox", { name: "Search" })).toBeTruthy();
    expect(within(region).getByRole("combobox", { name: "Status" }).tagName).toBe("SELECT");
    expect(within(region).getByRole("combobox", { name: "Owner" }).tagName).toBe("SELECT");
    expect(within(region).getByRole("combobox", { name: "Tags" }).tagName).toBe("INPUT");
    const count = screen.getByText("24 results");
    expect(count.getAttribute("role")).toBe("status");
    expect(count.getAttribute("aria-live")).toBe("polite");
  });

  it("shows active filters as removable tags, moves focus after removal and clears everything", () => {
    const onValueChange = vi.fn();
    function Harness() {
      const [value, setValue] = useState<FilterBarValue>({ query: "", filters: {} });
      return (
        <FilterBar
          value={value}
          onValueChange={(next) => {
            onValueChange(next);
            setValue(next);
          }}
        />
      );
    }
    render(<Harness />);
    expect(screen.queryByRole("group", { name: "Active filters" })).toBeNull();
    fireEvent.change(screen.getByRole("combobox", { name: "Status" }), { target: { value: "active" } });
    expect(onValueChange).toHaveBeenLastCalledWith({ query: "", filters: { status: "active" } });
    fireEvent.change(screen.getByRole("combobox", { name: "Owner" }), { target: { value: "Lina Saab" } });
    const group = screen.getByRole("group", { name: "Active filters" });
    expect(within(group).getByText("Status: Active")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Remove filter Status: Active" }));
    expect(onValueChange).toHaveBeenLastCalledWith({ query: "", filters: { owner: "Lina Saab" } });
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Remove filter Owner: Lina Saab" }));
    expect((screen.getByRole("combobox", { name: "Status" }) as HTMLSelectElement).value).toBe("");

    fireEvent.change(searchField(), { target: { value: "audit" } });
    expect(onValueChange).toHaveBeenLastCalledWith({ query: "audit", filters: { owner: "Lina Saab" } });
    fireEvent.click(screen.getByRole("button", { name: "Clear all" }));
    expect(onValueChange).toHaveBeenLastCalledWith({ query: "", filters: {} });
    expect(document.activeElement).toBe(searchField());
    expect(screen.queryByRole("group", { name: "Active filters" })).toBeNull();
  });

  it("removes one value of a multi-select filter and falls back to the search field", () => {
    const onValueChange = vi.fn();
    render(<FilterBar defaultValue={{ query: "", filters: { tags: ["design", "launch"] } }} onValueChange={onValueChange} />);
    fireEvent.click(screen.getByRole("button", { name: "Remove filter Tags: Design" }));
    expect(onValueChange).toHaveBeenLastCalledWith({ query: "", filters: { tags: ["launch"] } });
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Remove filter Tags: Launch" }));
    fireEvent.click(screen.getByRole("button", { name: "Remove filter Tags: Launch" }));
    expect(onValueChange).toHaveBeenLastCalledWith({ query: "", filters: {} });
    expect(document.activeElement).toBe(searchField());
  });

  it("collapses the controls behind a \"Filters (N)\" disclosure button when narrow", () => {
    vi.stubGlobal("ResizeObserver", NarrowResizeObserver);
    render(<FilterBar defaultValue={{ query: "", filters: { status: "active", tags: ["design"] } }} />);
    const toggle = screen.getByRole("button", { name: "Filters (2)" });
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    const controls = document.getElementById(toggle.getAttribute("aria-controls")!)!;
    expect(controls.hidden).toBe(true);
    expect(screen.getByText("Status: Active")).toBeTruthy();
    fireEvent.click(toggle);
    expect(toggle.getAttribute("aria-expanded")).toBe("true");
    expect(controls.hidden).toBe(false);
    expect(within(controls).getByRole("combobox", { name: "Status" })).toBeTruthy();
  });

  it("keeps the controls visible when wide, when collapsing is off, or without ResizeObserver", () => {
    const { unmount } = render(<FilterBar />);
    expect(screen.queryByRole("button", { name: /^Filters/ })).toBeNull();
    unmount();
    vi.stubGlobal("ResizeObserver", NarrowResizeObserver);
    render(<FilterBar collapseFilters={false} />);
    expect(screen.queryByRole("button", { name: /^Filters/ })).toBeNull();
    expect(screen.getByRole("combobox", { name: "Status" })).toBeTruthy();
  });

  it("has no axe violations with active filters, wide and narrow", async () => {
    const { container, unmount } = render(<FilterBar defaultValue={{ query: "audit", filters: { status: "at-risk", tags: ["research"] } }} resultCount={1} />);
    expect(await axeViolations(container)).toEqual([]);
    unmount();
    vi.stubGlobal("ResizeObserver", NarrowResizeObserver);
    const narrow = render(<FilterBar defaultValue={{ query: "", filters: { owner: "Maya Haddad" } }} resultCount={3} />);
    expect(await axeViolations(narrow.container)).toEqual([]);
  });
});

describe("filterTableRows", () => {
  const ids = (value: FilterBarValue) => filterTableRows(SAMPLE_PROJECTS, { columns: SAMPLE_PROJECT_COLUMNS, filters: SAMPLE_PROJECT_FILTERS, value }).map((row) => row.id);

  it("matches every query word across columns and option labels, ignoring case and accents", () => {
    expect(ids({ query: "CHECKOUT", filters: {} })).toEqual(["PRJ-101"]);
    expect(ids({ query: "at risk", filters: {} })).toEqual(["PRJ-103", "PRJ-105", "PRJ-112"]);
    expect(ids({ query: "lina design", filters: {} })).toEqual(["PRJ-102", "PRJ-108"]);
    expect(ids({ query: "  ", filters: {} })).toHaveLength(SAMPLE_PROJECTS.length);
    const cafes = filterTableRows([{ name: "Café rénovation" }, { name: "Bakery" }], { columns: [{ key: "name", header: "Name" }], value: { query: "cafe renovation", filters: {} } });
    expect(cafes).toEqual([{ name: "Café rénovation" }]);
  });

  it("uses equals for selects and includes-any for multi-selects, combined with AND", () => {
    expect(ids({ query: "", filters: { status: "paused" } })).toEqual(["PRJ-106", "PRJ-111"]);
    expect(ids({ query: "", filters: { tags: ["accessibility"] } })).toEqual(["PRJ-103", "PRJ-109", "PRJ-112"]);
    expect(ids({ query: "", filters: { tags: ["accessibility", "research"] } })).toEqual(["PRJ-103", "PRJ-104", "PRJ-106", "PRJ-109", "PRJ-111", "PRJ-112", "PRJ-114"]);
    expect(ids({ query: "", filters: { owner: "Lina Saab", tags: ["launch"] } })).toEqual(["PRJ-112"]);
    expect(ids({ query: "dark", filters: { status: "completed" } })).toEqual([]);
  });
});

describe("TableWithFilters", () => {
  it("filters the sample projects, paginates and shows a no-results state with Clear filters", () => {
    render(<TableWithFilters />);
    expect(screen.getByRole("group", { name: "Filter Projects" })).toBeTruthy();
    expect(screen.getByRole("region", { name: "Projects" })).toBeTruthy();
    expect(rowHeaders()).toHaveLength(5);
    expect(screen.getByText("14 results")).toBeTruthy();
    expect(document.querySelector(".uxms-table__range")?.textContent).toBe("Showing 1–5 of 14");

    fireEvent.change(searchField(), { target: { value: "checkout" } });
    expect(rowHeaders()).toEqual(["Checkout redesign"]);
    expect(screen.getByText("1 result")).toBeTruthy();

    fireEvent.change(screen.getByRole("combobox", { name: "Status" }), { target: { value: "paused" } });
    expect(screen.queryAllByRole("rowheader")).toHaveLength(0);
    expect(screen.getByText("No results match your filters")).toBeTruthy();
    expect(screen.getByText("0 results")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));
    expect(rowHeaders()).toHaveLength(5);
    expect(screen.getByText("14 results")).toBeTruthy();
    expect(document.activeElement).toBe(searchField());
  });

  it("shows the bulk action bar for selected rows and drops rows hidden by the filters", () => {
    const onBulkAction = vi.fn();
    render(<TableWithFilters onBulkAction={onBulkAction} />);
    expect(screen.queryByRole("toolbar")).toBeNull();
    fireEvent.click(screen.getByRole("checkbox", { name: "Select Checkout redesign" }));
    const toolbar = screen.getByRole("toolbar", { name: "Bulk actions" });
    expect(within(toolbar).getByText("1 selected")).toBeTruthy();
    fireEvent.click(within(toolbar).getByRole("button", { name: "Export" }));
    expect(onBulkAction).toHaveBeenCalledWith("export", ["PRJ-101"], [expect.objectContaining({ id: "PRJ-101" })]);

    fireEvent.change(searchField(), { target: { value: "billing" } });
    expect(rowHeaders()).toEqual(["Billing migration"]);
    expect(screen.queryByRole("toolbar")).toBeNull();
    fireEvent.change(searchField(), { target: { value: "" } });
    expect((screen.getByRole("checkbox", { name: "Select Checkout redesign" }) as HTMLInputElement).checked).toBe(false);
  });

  it("applies a saved view's filters", () => {
    const onViewChange = vi.fn();
    render(<TableWithFilters onViewChange={onViewChange} />);
    const views = screen.getByRole("combobox", { name: /Saved view/ });
    fireEvent.click(views);
    fireEvent.click(within(screen.getByRole("listbox", { name: /Saved view/ })).getByRole("option", { name: /At risk/ }));
    expect(onViewChange).toHaveBeenCalledWith("at-risk", expect.objectContaining({ label: "At risk" }));
    expect(rowHeaders()).toEqual(["Accessibility audit", "Billing migration", "Arabic localisation"]);
    expect(screen.getByRole("button", { name: "Remove filter Status: At risk" })).toBeTruthy();
  });

  it("works with custom rows, columns and filters", () => {
    const rows = [
      { id: "t1", title: "Write docs", state: "open" },
      { id: "t2", title: "Fix bug", state: "closed" },
    ];
    render(
      <TableWithFilters
        label="Tasks"
        rows={rows}
        columns={[
          { key: "title", header: "Task", rowHeader: true },
          { key: "state", header: "State" },
        ]}
        filters={[{ id: "state", label: "State", type: "select", options: [{ value: "open", label: "Open" }, { value: "closed", label: "Closed" }] }]}
        showSavedViews={false}
        pageSize={0}
      />,
    );
    expect(screen.queryByRole("combobox", { name: /Saved view/ })).toBeNull();
    fireEvent.change(screen.getByRole("combobox", { name: "State" }), { target: { value: "closed" } });
    expect(rowHeaders()).toEqual(["Fix bug"]);
    expect(screen.queryByRole("navigation")).toBeNull();
  });

  it("has no axe violations", async () => {
    const { container } = render(<TableWithFilters defaultSelectedKeys={["PRJ-101"]} />);
    expect(await axeViolations(container)).toEqual([]);
  });
});

describe("Timeline", () => {
  it("groups events by day in an ordered list with headings, <time> elements and hidden status text", () => {
    render(<Timeline locale="en-GB" timeZone="UTC" />);
    const list = screen.getByRole("list", { name: "Incident timeline" });
    expect(list.tagName).toBe("OL");
    const headings = screen.getAllByRole("heading", { level: 3 });
    expect(headings.map((h) => h.textContent)).toEqual([expect.stringMatching(/27 October 2026/), expect.stringMatching(/28 October 2026/)]);
    expect(headings[0]!.querySelector("time")!.getAttribute("datetime")).toBe("2026-10-27");
    const day1 = screen.getByRole("list", { name: headings[0]!.textContent! });
    const events = within(day1).getAllByRole("listitem");
    expect(events).toHaveLength(4);
    expect(events[0]!.textContent).toMatch(/^Warning: Latency alert triggered21:41/);
    const time = events[0]!.querySelector("time")!;
    expect(time.getAttribute("datetime")).toBe("2026-10-27T21:41:00.000Z");
    expect(time.getAttribute("title")).toMatch(/27 October 2026/);
    expect(events[2]!.querySelector(".uxms-visually-hidden")!.textContent).toBe("Error: ");
    expect(events[1]!.querySelector(".uxms-visually-hidden")).toBeNull();
  });

  it("supports newest-first order, compact layout, heading levels, time zones and locales", () => {
    const events = [
      { id: "a", title: "First", time: "2026-03-01T23:30:00Z" },
      { id: "b", title: "Second", time: "2026-03-02T01:00:00Z", status: "success" as const },
    ];
    const { container, unmount } = render(<Timeline label="Log" compact headingLevel="h2" order="descending" timeZone="UTC" locale="en" events={events} />);
    expect(container.querySelector(".uxms-timeline")!.getAttribute("data-compact")).toBe("true");
    expect(screen.getAllByRole("heading", { level: 2 })).toHaveLength(2);
    expect(screen.getAllByRole("listitem").filter((li) => li.classList.contains("uxms-timeline__event")).map((li) => li.querySelector(".uxms-timeline__title")!.textContent)).toEqual(["Second", "First"]);
    unmount();
    render(<Timeline label="Log" timeZone="Asia/Beirut" locale="ar" events={events} />);
    expect(screen.getAllByRole("heading", { level: 3 })).toHaveLength(1);
    expect(screen.getAllByRole("heading", { level: 3 })[0]!.querySelector("time")!.getAttribute("datetime")).toBe("2026-03-02");
  });

  it("has no axe violations", async () => {
    const { container } = render(<Timeline locale="en-GB" timeZone="UTC" />);
    expect(await axeViolations(container)).toEqual([]);
  });
});

const FEED: ActivityItem[] = [
  { id: "1", actor: { name: "Maya Haddad" }, action: "commented on", object: { label: "Checkout redesign", href: "#checkout" }, time: "2026-10-29T11:48:00Z", comment: "Shipping today.", unread: true },
  { id: "2", actor: "Omar Khalil", action: "uploaded", object: "Audit plan", time: "2026-10-29T09:00:00Z", attachment: { name: "audit.pdf", size: "1 MB", href: "#audit" } },
  { id: "3", actor: "Lina Saab", action: "completed", object: "Token review", time: "2026-10-28T12:00:00Z" },
];
const NOW = "2026-10-29T12:00:00Z";

describe("formatRelativeTime", () => {
  it("picks the largest whole unit", () => {
    expect(formatRelativeTime("2026-10-29T09:00:00Z", NOW, "en")).toBe("3 hours ago");
    expect(formatRelativeTime("2026-10-29T11:48:00Z", NOW, "en")).toBe("12 minutes ago");
    expect(formatRelativeTime("2026-10-28T12:00:00Z", NOW, "en")).toBe("yesterday");
    expect(formatRelativeTime("2026-10-31T12:00:00Z", NOW, "en")).toBe("in 2 days");
    expect(formatRelativeTime(NOW, NOW, "en")).toBe("now");
  });
});

describe("ActivityFeed", () => {
  it("renders a labelled feed of articles with position, names, descriptions and relative times", () => {
    render(<ActivityFeed label="Team activity" items={FEED} now={NOW} locale="en" timeZone="UTC" />);
    const feed = screen.getByRole("feed", { name: "Team activity" });
    const articles = within(feed).getAllByRole("article");
    expect(articles).toHaveLength(3);
    expect(articles.map((a) => [a.getAttribute("aria-posinset"), a.getAttribute("aria-setsize")])).toEqual([
      ["1", "3"],
      ["2", "3"],
      ["3", "3"],
    ]);
    expect(screen.getByRole("article", { name: "Unread: Maya Haddad commented on Checkout redesign" })).toBe(articles[0]);
    expect(within(articles[0]!).getByRole("link", { name: "Checkout redesign" }).getAttribute("href")).toBe("#checkout");
    const time = within(articles[1]!).getByText("3 hours ago");
    expect(time.tagName).toBe("TIME");
    expect(time.getAttribute("datetime")).toBe("2026-10-29T09:00:00.000Z");
    expect(time.getAttribute("title")).toMatch(/Oct 29, 2026/);
    expect(articles[0]!.getAttribute("aria-describedby")!.split(" ").map((id) => document.getElementById(id)!.textContent)).toEqual(["12 minutes ago", "Shipping today."]);
    expect(within(articles[1]!).getByRole("link", { name: /audit\.pdf/ })).toBeTruthy();
    expect(articles[0]!.tabIndex).toBe(0);
    expect(screen.queryByRole("button", { name: "Load more" })).toBeNull();
  });

  it("moves focus between articles with Page Up / Page Down and leaves the feed with Ctrl+End", () => {
    render(<ActivityFeed items={FEED} now={NOW} onLoadMore={() => undefined} />);
    const articles = screen.getAllByRole("article");
    articles[0]!.focus();
    fireEvent.keyDown(articles[0]!, { key: "PageDown" });
    expect(document.activeElement).toBe(articles[1]);
    fireEvent.keyDown(articles[1]!, { key: "PageDown" });
    fireEvent.keyDown(articles[2]!, { key: "PageDown" });
    expect(document.activeElement).toBe(articles[2]);
    fireEvent.keyDown(articles[2]!, { key: "PageUp" });
    expect(document.activeElement).toBe(articles[1]);
    const link = within(articles[0]!).getByRole("link");
    link.focus();
    fireEvent.keyDown(link, { key: "PageDown" });
    expect(document.activeElement).toBe(articles[1]);
    fireEvent.keyDown(articles[1]!, { key: "End", ctrlKey: true });
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Load more" }));
    fireEvent.keyDown(articles[2]!, { key: "Home", ctrlKey: true });
    expect(document.activeElement).toBe(articles[0]);
    expect(articles.map((a) => a.getAttribute("aria-setsize"))).toEqual(["-1", "-1", "-1"]);
  });

  it("stays aria-busy while loading more, then announces how many activities arrived", async () => {
    function Harness() {
      const [items, setItems] = useState(FEED.slice(0, 1));
      return (
        <ActivityFeed
          items={items}
          now={NOW}
          hasMore={items.length < FEED.length}
          onLoadMore={() =>
            new Promise<void>((resolve) =>
              setTimeout(() => {
                setItems(FEED);
                resolve();
              }, 10),
            )
          }
        />
      );
    }
    render(<Harness />);
    const button = screen.getByRole("button", { name: "Load more" });
    button.focus();
    fireEvent.click(button);
    expect(screen.getByRole("feed").getAttribute("aria-busy")).toBe("true");
    expect(button.getAttribute("aria-busy")).toBe("true");
    await waitFor(() => expect(screen.getAllByRole("article")).toHaveLength(3));
    await waitFor(() => expect(screen.getByRole("feed").getAttribute("aria-busy")).toBeNull());
    expect(screen.getByText("2 more activities loaded").getAttribute("role")).toBe("status");
    expect(screen.queryByRole("button", { name: "Load more" })).toBeNull();
    expect(document.activeElement).toBe(screen.getAllByRole("article")[1]);
  });

  it("is busy with the loading property and shows an empty message without items", () => {
    const { unmount } = render(<ActivityFeed items={[]} loading />);
    expect(screen.getByRole("feed").getAttribute("aria-busy")).toBe("true");
    unmount();
    render(<ActivityFeed items={[]} />);
    expect(screen.getByText("No activity yet.")).toBeTruthy();
  });

  it("has no axe violations", async () => {
    const { container } = render(<ActivityFeed label="Team activity" items={FEED} now={NOW} onLoadMore={() => undefined} />);
    expect(await axeViolations(container)).toEqual([]);
  });
});
