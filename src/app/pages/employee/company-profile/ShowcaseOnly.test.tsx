// @vitest-environment jsdom
import { afterEach, describe, expect, test, vi } from "vitest"
import { cleanup, render, screen } from "@testing-library/react"
import { MemoryRouter, Route, Routes } from "react-router-dom"
import { ShowcaseOnly } from "./ShowcaseOnly"

// Company Showcase is still WiseTech's own brochure, so only WiseTech's organization may open it.
const home = vi.hoisted(() => ({ id: null as string | null }))
vi.mock("@hooks/useRootOrgNames", () => ({ useHomeRootOrg: () => home }))

const WISETECH = "9226049e-fb24-4ea4-be9e-b49f137b8a2d"

const open = (id: string | null) => {
  home.id = id
  return render(
    <MemoryRouter initialEntries={["/company-profile"]}>
      <Routes>
        <Route path="/company-profile" element={<ShowcaseOnly><p>brochure</p></ShowcaseOnly>} />
        <Route path="/dashboard" element={<p>dashboard</p>} />
      </Routes>
    </MemoryRouter>,
  )
}

afterEach(cleanup)

describe("Company Showcase access", () => {
  test("WiseTech's organization sees it", () => {
    open(WISETECH)
    expect(screen.queryByText("brochure")).not.toBeNull()
  })

  test("any other company is sent to the dashboard", () => {
    open("d3a4d7ca-0e08-4e5d-b7ed-9c0bf8fdd1a1")
    expect(screen.queryByText("brochure")).toBeNull()
    expect(screen.queryByText("dashboard")).not.toBeNull()
  })

  test("nothing is shown, and nobody is redirected, until the company is known", () => {
    open(null)
    expect(screen.queryByText("brochure")).toBeNull()
    expect(screen.queryByText("dashboard")).toBeNull()
  })
})
