// @vitest-environment jsdom
import { useState } from "react"
import { afterEach, describe, expect, it } from "vitest"
import { cleanup, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"

import { SecretField } from "./secret-field"

afterEach(cleanup)

function ControlledSecret() {
  const [code, setCode] = useState<string>("")
  return (
    <>
      <SecretField id="code" value={code} onValueChange={setCode} />
      <output>{code}</output>
    </>
  )
}

const input = () => screen.getByRole("textbox") as HTMLInputElement
const realValue = () => screen.getByRole("status").textContent

describe("SecretField", () => {
  it("shows * while typing and keeps the real value", async () => {
    const user = userEvent.setup()
    render(<ControlledSecret />)
    await user.type(input(), "a1b2")
    expect(input().value).toBe("****")
    expect(input().type).toBe("text")
    expect(realValue()).toBe("a1b2")
  })

  it("edits in the middle without moving the caret", async () => {
    const user = userEvent.setup()
    render(<ControlledSecret />)
    await user.type(input(), "abcd")
    await user.type(input(), "x", { initialSelectionStart: 2, initialSelectionEnd: 2 })
    expect(realValue()).toBe("abxcd")
    expect(input().selectionStart).toBe(3)
    await user.keyboard("{Backspace}")
    expect(realValue()).toBe("abcd")
  })

  it("Delete removes the character after the caret", async () => {
    const user = userEvent.setup()
    render(<ControlledSecret />)
    await user.type(input(), "abcd")
    await user.type(input(), "{Delete}", { initialSelectionStart: 1, initialSelectionEnd: 1 })
    expect(realValue()).toBe("acd")
    expect(input().selectionStart).toBe(1)
  })

  it("replaces a selection with text that starts with *", async () => {
    const user = userEvent.setup()
    render(<ControlledSecret />)
    await user.type(input(), "abcd")
    await user.type(input(), "*x", { initialSelectionStart: 1, initialSelectionEnd: 3 })
    expect(realValue()).toBe("a*xd")
    expect(input().value).toBe("****")
    expect(input().selectionStart).toBe(3)
  })

  it("pastes several characters in the middle and keeps the caret after them", async () => {
    const user = userEvent.setup()
    render(<ControlledSecret />)
    await user.type(input(), "abcd")
    await user.type(input(), "{ArrowLeft}{ArrowLeft}")
    await user.paste("1*3")
    expect(realValue()).toBe("ab1*3cd")
    expect(input().selectionStart).toBe(5)
  })

  it("takes a paste while masked", async () => {
    const user = userEvent.setup()
    render(<ControlledSecret />)
    await user.click(input())
    await user.paste("aabb-ccdd-eeff")
    expect(realValue()).toBe("aabb-ccdd-eeff")
    expect(input().value).toBe("**************")
  })

  it("keeps autofill off, links its error and disables the eye button with the field", () => {
    render(<SecretField id="code" value="" onValueChange={() => {}} invalid aria-describedby="code-error" disabled />)
    expect(input().getAttribute("autocomplete")).toBe("off")
    expect(input().getAttribute("aria-invalid")).toBe("true")
    expect(input().getAttribute("aria-describedby")).toBe("code-error")
    expect(input().disabled).toBe(true)
    expect((screen.getByRole("button", { name: "Show code" }) as HTMLButtonElement).disabled).toBe(true)
  })

  it("reveals and hides the same value", async () => {
    const user = userEvent.setup()
    render(<ControlledSecret />)
    await user.type(input(), "a1b2")
    await user.click(screen.getByRole("button", { name: "Show code" }))
    expect(input().value).toBe("a1b2")
    await user.click(screen.getByRole("button", { name: "Hide code" }))
    expect(input().value).toBe("****")
  })
})
