import * as React from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, fn, screen, userEvent, waitFor, within } from 'storybook/test'
import { Building2 } from 'lucide-react'
import { animationsSettled } from '@/ds/lib/motion'
import Button from '@/components/common/button/Button'
import { Field, FieldDescription, FieldGroup, FieldLabel } from '@/ds/ui/field'
import { Input } from '@/ds/ui/input'
import { Textarea } from '@/ds/ui/textarea'
import { FormDialog } from './form-dialog'

const onSave = fn()

function AddBranch() {
  const [open, setOpen] = React.useState(false)
  const [name, setName] = React.useState('')
  const [saving, setSaving] = React.useState(false)
  return (
    <>
      <Button onClick={() => setOpen(true)}>Add branch</Button>
      <FormDialog
        open={open}
        onOpenChange={(o) => {
          setOpen(o)
          if (!o) setName('')
        }}
        title="Add branch"
        description="Employees, holidays and the check-in radius are set per branch."
        icon={<Building2 />}
        formId="add-branch"
        submitLabel="Add branch"
        submitting={saving}
        hasUnsavedChanges={name.length > 0}
      >
        <form
          id="add-branch"
          onSubmit={async (e) => {
            e.preventDefault()
            setSaving(true)
            onSave(name)
            setSaving(false)
            setOpen(false)
            setName('')
          }}
        >
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="branch-name">Branch name</FieldLabel>
              <Input id="branch-name" required value={name} onChange={(e) => setName(e.target.value)} />
            </Field>
            <Field>
              <FieldLabel htmlFor="branch-address">Address</FieldLabel>
              <Textarea id="branch-address" />
              <FieldDescription>Used for the office check-in radius.</FieldDescription>
            </Field>
          </FieldGroup>
        </form>
      </FormDialog>
    </>
  )
}

/**
 * The dialog for creating or editing a record: the shared Modal (Feedback & Overlays/Modal/Modal) with Cancel /
 * Save buttons and the "Discard unsaved changes?" question. Replaces `GlassDialog` + `GlassDialogActions` and
 * `UnsavedChangesModal`. The Save button submits the body's `<form>`.
 *
 * Fullscreen multi-step wizards (Lead, New Company, Onboarding) do **not** use FormDialog —
 * they use Patterns/Fullscreen Wizard (`modal={false}` for nested config dialogs).
 */
const meta = {
  title: 'Feedback & Overlays/Modal/Form Dialog',
  component: FormDialog,
  args: { open: false, onOpenChange: fn(), title: '', children: null },
  render: () => <AddBranch />,
  beforeEach: () => {
    onSave.mockReset()
  },
} satisfies Meta<typeof FormDialog>

export default meta
type Story = StoryObj<typeof meta>

/** Fill in and Save: the form submits through the footer button. Opened with the keyboard, one Escape closes it. Cancel and Save are equally wide. */
export const Submit: Story = {
  play: async ({ canvas }) => {
    const trigger = canvas.getByRole('button', { name: 'Add Branch' })
    trigger.focus()
    await userEvent.keyboard('{Enter}')
    await waitFor(() => expect(screen.getByRole('dialog').contains(document.activeElement)).toBe(true))
    await animationsSettled()
    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())

    await userEvent.click(trigger)
    const dialog = await screen.findByRole('dialog', { name: 'Add Branch' })
    await waitFor(() => expect(dialog).toBeVisible())
    await animationsSettled()
    const [cancel, save] = ['Cancel', 'Add Branch'].map((name) => within(dialog).getByRole('button', { name }).offsetWidth)
    expect(cancel).toBe(save)
    await userEvent.type(screen.getByLabelText('Branch Name'), 'Pune')
    await userEvent.click(screen.getAllByRole('button', { name: 'Add Branch' }).at(-1)!)
    await waitFor(() => expect(onSave).toHaveBeenCalledWith('Pune'))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    await animationsSettled()
  },
}
