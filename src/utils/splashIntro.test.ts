// @vitest-environment jsdom
import { readFileSync } from "node:fs"
import { afterEach, beforeEach, expect, test, vi } from "vitest"

// Runs index.html's own inline splash script: it decides when the intro plays and what a stuck startup shows.
const html = readFileSync("index.html", "utf8")
const body = new DOMParser().parseFromString(html, "text/html").body
const script = [...body.querySelectorAll("script")].find((s) => s.textContent?.includes("wtSplashStart"))!.textContent!

const open = () => {
  document.body.innerHTML = body.querySelector("#splash-screen")!.outerHTML + body.querySelector("#splash-notice")!.outerHTML
  new Function(script)()
}
const playsIntro = () => !document.getElementById("splash-screen")!.classList.contains("splash--bar")
const notice = () => document.getElementById("splash-notice")!
const canReload = () => !notice().querySelector("button")!.hidden

beforeEach(() => {
  vi.useFakeTimers({ now: new Date(2026, 0, 5, 9) })
  localStorage.clear()
  delete (window as { wtAppStarted?: boolean }).wtAppStarted
})
afterEach(() => { vi.useRealTimers(); document.body.innerHTML = "" })

test("the intro plays on the first open of the day only", () => {
  open()
  expect(playsIntro()).toBe(true)
  vi.advanceTimersByTime(3000)
  open()
  expect(playsIntro()).toBe(false)
  vi.setSystemTime(new Date(2026, 0, 6, 9))
  open()
  expect(playsIntro()).toBe(true)
})

test("a slow start says so without offering a reload, then offers one after a minute", () => {
  open()
  vi.advanceTimersByTime(19_000)
  expect(notice().hidden).toBe(true)
  vi.advanceTimersByTime(2_000)
  expect(notice().hidden).toBe(false)
  expect(canReload()).toBe(false)
  vi.advanceTimersByTime(40_000)
  expect(canReload()).toBe(true)
})

test("a failed download offers the reload at once; an app that started never does", () => {
  open()
  const app = Object.assign(document.createElement("script"), { type: "module" })
  document.body.append(app)
  ;(window as { wtAppStarted?: boolean }).wtAppStarted = true
  app.dispatchEvent(new Event("error"))
  vi.advanceTimersByTime(61_000)
  expect(canReload()).toBe(false)
  delete (window as { wtAppStarted?: boolean }).wtAppStarted
  app.dispatchEvent(new Event("error"))
  expect(canReload()).toBe(true)
})
