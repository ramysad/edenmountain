// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { createDefaultStudioContext } from "@uxms/configuration-compiler";

/*
 * Several data components declare the same behaviour property (pageSize, selectable, ...). Each declaration is a copy of a
 * default, so a copy that quietly drifts shows a different value in Controls than the component really renders.
 * Intentional differences are listed here with the reason; any new difference fails until it is explained.
 */
const ctx = createDefaultStudioContext();
const DATA_PROPERTIES = ["pageSize", "selectable", "sortable", "striped", "stickyHeader", "tableDensity", "loading", "collapseFilters"] as const;
const INTENTIONAL: Record<string, { value: Record<string, unknown>; reason: string }> = {
  pageSize: { value: { table: 0, "table-with-filters": 5 }, reason: "A bare Data table shows every row; Table with filters is the paginated pattern and pages at 5." },
  selectable: { value: { table: false, "table-with-filters": true }, reason: "Bulk actions need selection, so the filtered table selects rows; the bare table does not." },
  stickyHeader: { value: { table: true, "table-with-filters": true }, reason: "Same everywhere." },
};

describe("registry default copies", () => {
  const rows = ctx.components.list().filter((definition) => ["table", "table-with-filters"].includes(definition.id));

  it("finds both data table definitions", () => {
    expect(rows.map((definition) => definition.id).sort()).toEqual(["table", "table-with-filters"]);
  });

  it.each(DATA_PROPERTIES)("%s defaults agree between Data table and Table with filters unless explained", (property) => {
    const values = Object.fromEntries(rows.flatMap((definition) => {
      const found = definition.properties.find((entry) => entry.property === property);
      return found ? [[definition.id, found.default]] : [];
    }));
    const distinct = new Set(Object.values(values).map((value) => JSON.stringify(value)));
    if (distinct.size <= 1) return;
    expect(INTENTIONAL[property], `${property} drifted between components: ${JSON.stringify(values)}. Align the copies or document why they differ.`).toBeDefined();
    expect(values).toEqual(INTENTIONAL[property]!.value);
  });

  it("resolved defaults match the registry copies", () => {
    expect(ctx.components.defaults("table")).toMatchObject({ pageSize: 0 });
    expect(ctx.components.defaults("table-with-filters")).toMatchObject({ pageSize: 5 });
  });
});
