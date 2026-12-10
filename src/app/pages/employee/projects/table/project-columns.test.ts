import { describe, test, vi } from "vitest";
import assert from "node:assert/strict";
import { buildProjectColumns, managerNamesLookup, type ProjectRow } from "./ProjectColumns";

vi.mock("@utils/can", () => ({ canViewCommercial: () => false }));

const employees = [
  { employeeId: "e1", employeeName: "Zara Khan" },
  { employeeId: "e2", employeeName: "Amit Rao" },
];

const row = (over: Partial<ProjectRow>): ProjectRow => ({
  id: "p1",
  projectName: "Tower",
  projectPrefix: "P-1",
  coverImageUrl: null,
  client: "N/A",
  contact: "N/A",
  category: "N/A",
  subCategory: "N/A",
  service: "N/A",
  projectStatus: null,
  poStatus: null,
  projectTeamName: "N/A",
  projectIsLive: false,
  duration: "N/A",
  ...over,
});

const columns = buildProjectColumns({
  categories: [
    { id: "c1", name: "MOEF" },
    { id: "c2", name: "CRZ" },
  ],
  subcategories: [],
  services: [],
  poStatuses: [
    { value: "Received", label: "Received", color: "#107E3E" },
    { value: "Pending", label: "Pending" },
  ],
  pmNames: managerNamesLookup(employees),
});
const column = (id: string) => columns.find((c) => c.id === id || ("accessorKey" in c && c.accessorKey === id));

describe("managerNamesLookup", () => {
  test("lists the roster in order, skipping the N/A placeholder and unknown ids", () => {
    const names = managerNamesLookup(employees);
    assert.deepEqual(names({ projectManagerIds: ["e2", "N/A", "x", "e1"] }), ["Amit Rao", "Zara Khan"]);
  });

  test("falls back to the primary manager when there is no roster", () => {
    assert.deepEqual(managerNamesLookup(employees)({ projectManagerId: "e1", projectManagerIds: [] }), ["Zara Khan"]);
    assert.deepEqual(managerNamesLookup(employees)({ projectManagerId: "N/A" }), []);
  });
});

describe("buildProjectColumns", () => {
  test("a project in several categories filters by each, shows them joined", () => {
    const meta = column("category")?.meta;
    const r = row({ categoryIds: ["c1", "c2"] });
    assert.equal(meta?.exportValue?.(r), "MOEF, CRZ");
    assert.deepEqual(meta?.facetValues?.(r), ["MOEF", "CRZ"]);
    assert.deepEqual(meta?.facet, { chips: false });
  });

  test("the legacy scalar category stands in when the list is empty", () => {
    assert.equal(column("category")?.meta?.exportValue?.(row({ category: "c2", categoryIds: [] })), "CRZ");
  });

  test("Project Manager offers each manager, not the joined pair", () => {
    const meta = column("projectManagerId")?.meta;
    assert.deepEqual(meta?.facetValues?.(row({ projectManagerIds: ["e1", "e2"] })), ["Zara Khan", "Amit Rao"]);
  });

  test("dates show and filter in the company format", () => {
    const meta = column("projectEndDate")?.meta as { exportValue?: (r: Record<string, unknown>) => unknown };
    assert.equal(meta.exportValue?.({ projectEndDate: "2026-11-03T00:00:00" }), "2026.11.03");
    assert.equal(meta.exportValue?.({ projectEndDate: "N/A" }), "N/A");
  });

  test("PO Status draws the configured colour, matched case-insensitively; none configured means none invented", () => {
    const cell = column("poStatus")?.cell as (ctx: { row: { original: ProjectRow } }) => { props: { name: string; color?: string } } | string;
    const shown = (poStatus: string | null) => cell({ row: { original: row({ poStatus }) } });
    assert.deepEqual((shown("received") as { props: object }).props, { name: "received", color: "#107E3E" });
    assert.equal((shown("Pending") as { props: { color?: string } }).props.color, undefined);
    assert.equal(shown(null), "N/A");
  });

  test("project status tints the row in its configured colour", () => {
    const tone = column("projectStatus")?.meta?.tone as (r: ProjectRow) => string | undefined;
    assert.equal(tone(row({ projectStatus: { name: "Live", color: "#0EA5E9" } })), "#0EA5E9");
    assert.equal(tone(row({ projectStatus: null })), undefined);
  });

  test("commercial columns are dropped for people who cannot view commercials", () => {
    for (const id of ["projectCost", "totalCost", "projectRate"]) assert.equal(column(id), undefined);
    assert.ok(column("projectArea"));
  });
});
