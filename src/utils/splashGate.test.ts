// @vitest-environment node
import { describe, expect, test } from "vitest"

// splashGate is imported by apiClient, so it is pulled into every module that reaches the API client — including
// pure-logic tests that run without a DOM. Importing it must not need `document`.
describe("splashGate without a DOM", () => {
  test("can be imported, and reports no splash on screen", async () => {
    const gate = await import("./splashGate")
    expect(gate.isSplashShowing()).toBe(false)
  })

  test("hiding a splash that does not exist is a no-op", async () => {
    const gate = await import("./splashGate")
    expect(() => gate.hideSplash()).not.toThrow()
    expect(() => gate.showSplashAgain()).not.toThrow()
  })

  test("a hold released without a DOM does not throw", async () => {
    const gate = await import("./splashGate")
    const release = gate.holdSplash("request")
    expect(() => release()).not.toThrow()
  })
})
