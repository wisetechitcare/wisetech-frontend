import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, fn, userEvent } from 'storybook/test'
import { Check, X } from 'lucide-react'

import { SlideChoice, SlideChoiceSide } from './slide-choice'

/**
 * Slide to answer a two-way question that shouldn't be answered by a stray tap: "Did you attend?",
 * "Approve this?". A glass pill rests in the middle with chevrons rippling outward; drag it towards
 * the negative answer (left, red) or the positive one (right, green) and that word fades onto the
 * pill. A release short of 60% glides back. ← / Home and → / End answer from the keyboard.
 *
 * It fills its container in thirds, so it fits any width. Touch screens get a 36px track, mouse
 * screens 32px; label icons show from 16rem up.
 */
const meta = {
  title: 'Components/Slide Choice',
  component: SlideChoice,
  args: {
    value: null,
    onValueChange: fn(),
    'aria-label': 'Did you attend?',
    negative: { label: 'Absent', icon: <X aria-hidden /> },
    positive: { label: 'Present', icon: <Check aria-hidden /> },
  },
  decorators: [(Story) => <div className="w-full max-w-sm">{Story()}</div>],
} satisfies Meta<typeof SlideChoice>

export default meta
type Story = StoryObj<typeof meta>

/** Unanswered: the pill waits in the middle. Slide it, or focus it and press an arrow key. */
export const Attendance: Story = {
  render: function Render(args) {
    const [value, setValue] = useState<SlideChoiceSide | null>(args.value)
    return (
      <SlideChoice
        {...args}
        value={value}
        onValueChange={(side) => {
          setValue(side)
          args.onValueChange(side)
        }}
      />
    )
  },
  play: async ({ args, canvas }) => {
    const thumb = canvas.getByRole('slider', { name: 'Did you attend?' })
    await expect(thumb).toHaveAttribute('aria-valuetext', 'Not answered')
    thumb.focus()
    await userEvent.keyboard('{ArrowRight}')
    await expect(args.onValueChange).toHaveBeenCalledWith(SlideChoiceSide.POSITIVE)
    await expect(thumb).toHaveAttribute('aria-valuetext', 'Present')
    await userEvent.keyboard('{ArrowLeft}')
    await expect(args.onValueChange).toHaveBeenLastCalledWith(SlideChoiceSide.NEGATIVE)
    await expect(thumb).toHaveAttribute('aria-valuetext', 'Absent')
  },
}

/** Answered "Absent": the pill sits on Absent, track washed red. Sliding right changes the answer. */
export const Absent: Story = { args: { value: SlideChoiceSide.NEGATIVE } }

/** Answered "Present": the pill sits on Present, track washed green. */
export const Present: Story = { args: { value: SlideChoiceSide.POSITIVE } }

/** Not answerable yet (say the meeting hasn't ended): nothing moves, and the keys do nothing. */
export const Disabled: Story = {
  args: { disabled: true },
  play: async ({ args, canvas }) => {
    const thumb = canvas.getByRole('slider')
    await expect(thumb).toHaveAttribute('aria-disabled', 'true')
    thumb.focus()
    await userEvent.keyboard('{ArrowRight}')
    await expect(args.onValueChange).not.toHaveBeenCalled()
  },
}

/** Fills whatever width it is given; the narrow one drops the label icons. */
export const Widths: Story = {
  render: (args) => (
    <div className="flex flex-col gap-4">
      {['w-48', 'w-72', 'w-full'].map((width) => (
        <div key={width} className={width}>
          <SlideChoice {...args} />
        </div>
      ))}
    </div>
  ),
}

export const Dark: Story = { ...Absent, globals: { mode: 'dark' } }
