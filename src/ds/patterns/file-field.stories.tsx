import * as React from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, userEvent, within } from 'storybook/test'

import { FileField } from './file-field'

/** A document chosen now and uploaded on save — resumes, identity documents. */
const meta = {
  title: 'Forms/File Field',
  component: FileField,
  args: { id: 'resume', label: 'Resume', accept: '.pdf', hint: 'PDF only', onPick: () => {} },
  render: function Render(args) {
    const [name, setName] = React.useState(args.fileName ?? null)
    return (
      <div className="w-full max-w-xl">
        <FileField {...args} fileName={name} onPick={(f) => setName(f.name)} onRemove={() => setName(null)} />
      </div>
    )
  },
} satisfies Meta<typeof FileField>

export default meta
type Story = StoryObj<typeof meta>

export const PickAndRemove: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.upload(canvas.getByLabelText('Resume', { selector: 'input' }), new File(['x'], 'cv.pdf', { type: 'application/pdf' }))
    await expect(canvas.getByText('cv.pdf')).toBeVisible()
    await userEvent.click(canvas.getByRole('button', { name: 'Remove Resume' }))
    await expect(canvas.getByText('No file chosen')).toBeVisible()
  },
}

export const Refused: Story = {
  args: { validate: () => 'That file is too large.' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.upload(canvas.getByLabelText('Resume', { selector: 'input' }), new File(['x'], 'cv.pdf', { type: 'application/pdf' }))
    await expect(canvas.getByRole('alert')).toHaveTextContent('too large')
    await expect(canvas.getByText('No file chosen')).toBeVisible()
  },
}
