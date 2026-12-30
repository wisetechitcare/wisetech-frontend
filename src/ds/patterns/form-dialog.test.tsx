// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest"
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react"

import Button from "@/components/common/button/Button"
import { FormDialog } from "./form-dialog"

afterEach(cleanup)

const button = (name: string) => screen.getByRole<HTMLButtonElement>("button", { name })
const question = () => screen.queryByRole("dialog", { name: "Discard unsaved changes?" })

function clickBackdrop() {
  const backdrop = document.querySelector<HTMLElement>('[data-slot="dialog-overlay"]')!
  fireEvent.pointerDown(backdrop)
  fireEvent.mouseDown(backdrop)
  fireEvent.click(backdrop)
}

const WAYS_OUT: Array<[string, () => void]> = [
  ["the Cancel button", () => fireEvent.click(button("Cancel"))],
  ["the close button", () => fireEvent.click(button("Close"))],
  ["Escape", () => fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" })],
  ["a click outside", clickBackdrop],
]

function renderDialog(props: Partial<React.ComponentProps<typeof FormDialog>> = {}) {
  const onOpenChange = vi.fn()
  render(
    <FormDialog open onOpenChange={onOpenChange} title="Add branch" formId="add-branch" {...props}>
      <form id="add-branch" />
    </FormDialog>,
  )
  return onOpenChange
}

describe("FormDialog", () => {
  it.each(WAYS_OUT)("closes at once with %s when nothing changed", (_way, leave) => {
    const onOpenChange = renderDialog()
    leave()
    expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(false)
    expect(question()).toBeNull()
  })

  it.each(WAYS_OUT)("asks before %s discards unsaved changes", (_way, leave) => {
    const onOpenChange = renderDialog({ hasUnsavedChanges: true })
    leave()
    expect(question()).toBeTruthy()
    expect(onOpenChange).not.toHaveBeenCalled()
  })

  it("keeps the form open on Keep Editing and closes it on Discard", async () => {
    const onOpenChange = renderDialog({ hasUnsavedChanges: true })
    fireEvent.click(button("Cancel"))
    fireEvent.click(button("Keep Editing"))
    await waitFor(() => expect(question()).toBeNull())
    expect(onOpenChange).not.toHaveBeenCalled()

    fireEvent.click(button("Cancel"))
    fireEvent.click(button("Discard"))
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(false))
  })

  it("goes back to the form when Escape closes the question", async () => {
    const onOpenChange = renderDialog({ hasUnsavedChanges: true })
    fireEvent.click(button("Cancel"))
    fireEvent.keyDown(question()!, { key: "Escape" })
    await waitFor(() => expect(question()).toBeNull())
    expect(onOpenChange).not.toHaveBeenCalled()
  })

  it.each(WAYS_OUT)("ignores %s while saving", (_way, leave) => {
    const onOpenChange = renderDialog({ hasUnsavedChanges: true, submitting: true })
    leave()
    expect(question()).toBeNull()
    expect(onOpenChange).not.toHaveBeenCalled()
  })

  it("guards the close that a custom footer gets", () => {
    const onOpenChange = renderDialog({
      hasUnsavedChanges: true,
      footer: (requestClose) => <Button onClick={requestClose}>Leave Wizard</Button>,
    })
    fireEvent.click(button("Leave Wizard"))
    expect(question()).toBeTruthy()
    expect(onOpenChange).not.toHaveBeenCalled()
  })

  it("shows only the header's close button when there is nothing to save", () => {
    const onOpenChange = renderDialog({ formId: undefined })
    expect(screen.getAllByRole("button")).toEqual([button("Close")])
    fireEvent.click(button("Close"))
    expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(false)
  })

  it("stays open on a click outside with modal={false}", () => {
    const onOpenChange = renderDialog({ modal: false })
    clickBackdrop()
    expect(onOpenChange).not.toHaveBeenCalled()
  })
})
