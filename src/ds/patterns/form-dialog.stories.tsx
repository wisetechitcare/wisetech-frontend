import * as React from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, fn, screen, userEvent, waitFor } from 'storybook/test'
import { Building2 } from 'lucide-react'
import { animationsSettled } from '@/ds/lib/motion'
import { Button } from '@/ds/ui/button'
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
        dirty={name.length > 0}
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
 * The dialog shell for creating or editing a record. The header is Patterns/Brand Header (the live
 * `GlassHeader`: navy gradient, crimson rule, frosted icon). Replaces `GlassDialog` + `GlassDialogActions`
 * and `UnsavedChangesModal`. The Save button submits the body's `<form>`.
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

/** Fill in and Save: the form submits through the footer button. */
export const Submit: Story = {
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Add Branch' }))
    const dialog = await screen.findByRole('dialog', { name: 'Add Branch' })
    await waitFor(() => expect(dialog).toBeVisible())
    await userEvent.type(screen.getByLabelText('Branch Name'), 'Pune')
    await userEvent.click(screen.getAllByRole('button', { name: 'Add Branch' }).at(-1)!)
    await waitFor(() => expect(onSave).toHaveBeenCalledWith('Pune'))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    await animationsSettled()
  },
}

function FocusElsewhere() {
  const [open, setOpen] = React.useState(false)
  const field = React.useRef<HTMLInputElement>(null)
  return (
    <div className="flex items-center gap-2">
      <Input aria-label="Unit" ref={field} />
      <Button onClick={() => setOpen(true)}>New unit</Button>
      <FormDialog open={open} onOpenChange={setOpen} title="New unit" finalFocus={field}>
        <p>Closing this returns to the field the new entry is for.</p>
      </FormDialog>
    </div>
  )
}

/** `finalFocus`: opened by an "add to this list" button, it hands focus back to the list's field. */
export const ReturnsFocusToAField: Story = {
  render: () => <FocusElsewhere />,
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'New Unit' }))
    await screen.findByRole('dialog', { name: 'New Unit' })
    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(canvas.getByLabelText('Unit')).toHaveFocus())
    await animationsSettled()
  },
}
