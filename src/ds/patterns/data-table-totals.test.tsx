// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react"
import { afterEach, describe, expect, it } from "vitest"

import { DataTable } from "./data-table"
import type { ColumnDef } from "./data-table-features"
import { sumShown } from "./data-table-totals"

interface Pay {
  name: string
  salary: number | string
}

const ROWS: Pay[] = [
  { name: "Irfan One", salary: 20000 },
  { name: "Irfan Two", salary: 19583.25 },
  { name: "Asha", salary: 50000 },
  { name: "Zoya", salary: "-" },
]

const COLUMNS: ColumnDef<Pay>[] = [
  { accessorKey: "name", header: "Name", footer: "Total" },
  { accessorKey: "salary", header: "Salary", footer: ({ table }) => `sum ${sumShown(table, (r) => r.salary)}` },
]

const footer = () => within(screen.getByText("Total").closest("tfoot")!)

describe("sumShown", () => {
  afterEach(cleanup)

  it("adds up every page, and only the matches while searching", async () => {
    render(<DataTable caption="Pay" columns={COLUMNS} data={ROWS} getRowId={(r) => r.name} initialPageSize={1} searchPlaceholder="Search pay" />)
    expect(footer().getByText("sum 89583.25")).toBeTruthy()

    const search = screen.getByPlaceholderText("Search pay")
    fireEvent.change(search, { target: { value: "irfan" } })
    await waitFor(() => expect(footer().getByText("sum 39583.25")).toBeTruthy())

    fireEvent.change(search, { target: { value: "" } })
    await waitFor(() => expect(footer().getByText("sum 89583.25")).toBeTruthy())
  })
})
