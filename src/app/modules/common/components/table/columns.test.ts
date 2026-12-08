import { describe, test } from "vitest";
import assert from "node:assert/strict";
import { dateColumn, NOT_AVAILABLE, textColumn } from "./columns";

type Lead = { status?: { name: string }; assignedTo?: string };

const employees = new Map([
  ["e1", "Zara Khan"],
  ["e2", "Amit Rao"],
]);

const statusColumn = textColumn<Lead>({
  id: "status",
  header: "Lead Status",
  text: (r) => r.status?.name,
  options: ["Received", "Pending", "Received", "", undefined],
});

const assigneeColumn = textColumn<Lead>({
  id: "assignedTo",
  header: "Assigned To",
  text: (r) => employees.get(r.assignedTo ?? ""),
  options: employees.values(),
});

/** The value the table sorts, filters and searches by. */
const valueOf = (col: typeof statusColumn, row: Lead) =>
  "accessorFn" in col && col.accessorFn ? col.accessorFn(row, 0) : undefined;

describe("textColumn", () => {
  test("one text drives the value the table sorts and filters by, and the export", () => {
    assert.equal(valueOf(statusColumn, { status: { name: "Pending" } }), "Pending");
    assert.equal(statusColumn.meta?.exportValue?.({ status: { name: "Pending" } }), "Pending");
  });

  test("a blank text reads as the shared fallback everywhere", () => {
    assert.equal(valueOf(statusColumn, {}), NOT_AVAILABLE);
    assert.equal(statusColumn.meta?.exportValue?.({}), NOT_AVAILABLE);
  });

  test("options become one sorted, de-duplicated dropdown list without blanks", () => {
    assert.deepEqual(statusColumn.meta?.facet, {
      options: [
        { value: "Pending", label: "Pending" },
        { value: "Received", label: "Received" },
      ],
    });
  });

  test("an id resolved to a name filters and exports by the name", () => {
    assert.equal(assigneeColumn.meta?.exportValue?.({ assignedTo: "e2" }), "Amit Rao");
    assert.deepEqual(
      (assigneeColumn.meta?.facet as { options: { value: string }[] }).options.map((o) => o.value),
      ["Amit Rao", "Zara Khan"],
    );
  });

  test("a row holding several values shows them joined and filters by each one", () => {
    const categories = textColumn<{ cats: string[] }>({
      id: "category",
      header: "Category",
      text: (r) => r.cats,
      options: "rows",
    });
    const row = { cats: ["MOEF", "", "CRZ"] };
    assert.equal(categories.meta?.exportValue?.(row), "MOEF, CRZ");
    assert.deepEqual(categories.meta?.facetValues?.(row), ["MOEF", "CRZ"]);
    assert.deepEqual(categories.meta?.facetValues?.({ cats: [] }), [NOT_AVAILABLE]);
  });

  test('options "rows" asks the table to derive the dropdown from its rows, without chips', () => {
    const city = textColumn<{ city?: string }>({
      id: "city",
      header: "City",
      text: (r) => r.city,
      options: "rows",
    });
    assert.deepEqual(city.meta?.facet, { chips: false });
  });

  test("no options means a free-text filter, not a dropdown", () => {
    const city = textColumn<{ city?: string }>({ id: "city", header: "City", text: (r) => r.city });
    assert.equal(city.meta?.facet, undefined);
  });

  test("the column keeps its id and label, and caller meta wins", () => {
    const col = textColumn<Lead>({
      id: "status",
      header: "Lead Status",
      text: (r) => r.status?.name,
      meta: { defaultVisible: false },
    });
    assert.equal(col.id, "status");
    assert.equal(col.meta?.label, "Lead Status");
    assert.equal(col.meta?.defaultVisible, false);
  });
});

describe("dateColumn", () => {
  test("filters and exports by the formatted date the cell shows", () => {
    const col = dateColumn({ accessorKey: "receivedDate", header: "Received Date" });
    assert.equal(col.meta.exportValue?.({ receivedDate: "2026-11-03T00:00:00" }), "2026.11.03");
    assert.equal(col.meta.exportValue?.({ receivedDate: null }), NOT_AVAILABLE);
  });

  test("keeps the caller's meta alongside the shown text", () => {
    const col = dateColumn({
      accessorKey: "createdAt",
      header: "Created",
      meta: { defaultVisible: false },
    });
    assert.equal(col.meta.defaultVisible, false);
    assert.equal(typeof col.meta.exportValue, "function");
  });
});
