import * as React from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, fn, userEvent, within } from 'storybook/test'
import { Button } from '@/ds/ui/button'
import { FullscreenWizard } from './fullscreen-wizard'
import { FormDialogActions } from './form-dialog'
import { Stepper } from './stepper'

/**
 * Viewport-sized wizard host for Lead / company / onboarding. Not Patterns/Form Dialog —
 * that stays for centred create/edit. Nested config dialogs need `modal={false}` on this host.
 */
const meta = {
  title: 'Patterns/Fullscreen Wizard',
  component: FullscreenWizard,
  parameters: { layout: 'fullscreen' },
  args: {
    open: false,
    onOpenChange: () => {},
    closeLabel: 'Close demo wizard',
    children: null,
  },
} satisfies Meta<typeof FullscreenWizard>

export default meta
type Story = StoryObj<typeof meta>

function DemoWizard() {
  const [open, setOpen] = React.useState(false)
  const [step, setStep] = React.useState(0)
  const steps = [
    { label: 'Basics' },
    { label: 'Details' },
    { label: 'Review' },
  ]

  return (
    <div className="p-6">
      <Button onClick={() => setOpen(true)}>Open wizard</Button>
      <FullscreenWizard
        open={open}
        onOpenChange={(next) => {
          setOpen(next)
          if (!next) setStep(0)
        }}
        closeLabel="Close demo wizard"
        title="Add record"
        className="bg-muted/30"
      >
        <div className="flex h-full min-h-0 flex-col bg-background">
          <header className="flex h-[92px] shrink-0 items-center border-b border-border bg-primary px-6 text-primary-foreground">
            <div>
              <p className="m-0 text-xs font-semibold uppercase tracking-wide opacity-80">Demo</p>
              <h2 className="m-0 text-lg font-semibold">Add Record</h2>
            </div>
          </header>
          <div className="border-b border-border px-6 py-3">
            <Stepper
              steps={steps}
              activeStep={step}
              onStepClick={setStep}
            />
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">
            <p className="text-sm text-muted-foreground">
              Step {step + 1}: {steps[step]?.label}. The close control floats over the brand header.
            </p>
          </div>
          <footer className="shrink-0 border-t border-border px-6 py-4">
            <FormDialogActions onCancel={() => setOpen(false)}>
              {step > 0 ? (
                <Button type="button" variant="outline" onClick={() => setStep((s) => s - 1)}>
                  Back
                </Button>
              ) : null}
              {step < steps.length - 1 ? (
                <Button type="button" onClick={() => setStep((s) => s + 1)}>
                  Continue
                </Button>
              ) : (
                <Button type="button" onClick={() => setOpen(false)}>
                  Finish
                </Button>
              )}
            </FormDialogActions>
          </footer>
        </div>
      </FullscreenWizard>
    </div>
  )
}

/** Open, close via the header X (aria-label), reopen. */
export const OpenAndClose: Story = {
  render: () => <DemoWizard />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.click(canvas.getByRole('button', { name: 'Open Wizard' }))
    const close = await within(document.body).findByRole('button', { name: 'Close demo wizard' })
    await expect(close).toBeVisible()
    await userEvent.click(close)
    await expect(canvas.getByRole('button', { name: 'Open Wizard' })).toBeVisible()
  },
}

/** While work is in flight the X is disabled and Escape does nothing. */
export const CloseDisabled: Story = {
  args: { open: true, closeDisabled: true, onOpenChange: fn(), children: <p className="p-6">Saving…</p> },
  play: async ({ args }) => {
    const page = within(document.body)
    const close = await page.findByRole('button', { name: 'Close demo wizard' })
    await expect(close).toBeDisabled()
    await userEvent.keyboard('{Escape}')
    await expect(args.onOpenChange).not.toHaveBeenCalled()
  },
}
