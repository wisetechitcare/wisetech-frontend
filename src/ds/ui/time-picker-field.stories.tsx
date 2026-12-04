import type { Meta, StoryObj } from '@storybook/react-vite'
import { useState } from 'react'
import { expect, fn, screen, userEvent, waitFor, within } from 'storybook/test'

import { DatePickerField } from './date-picker-field'
import { TimePickerField, type TimePickerFieldProps } from './time-picker-field'

import { animationsSettled } from '@/ds/lib/motion'
import type { IsoDate } from '@/ds/lib/iso-date'
import { HourCycle, type IsoTime } from '@/ds/lib/iso-time'

function TimeDemo({ value, onChange, ...props }: TimePickerFieldProps) {
  const [time, setTime] = useState<IsoTime>(value ?? '')
  return (
    <div className="w-60">
      <TimePickerField
        {...props}
        value={time}
        onChange={(next) => {
          setTime(next)
          onChange(next)
        }}
      />
    </div>
  )
}

/**
 * The time field used across the app, `"HH:mm"` (24-hour) in and out, `''` when cleared. Type into the
 * segments, or open the clock button: drag or tap the dial (hours, then minutes), set AM / PM, or switch to
 * keyboard mode. The dialog edits a draft — only OK reports it. 12- or 24-hour follows the user's setting
 * through KitProvider; `hourCycle` overrides it.
 */
const meta = {
  title: 'Forms/Date & Time/Time Picker Field',
  component: TimePickerField,
  args: { label: 'Check-in', value: '09:30', onChange: fn() },
  render: (args) => <TimeDemo {...args} />,
} satisfies Meta<typeof TimePickerField>

export default meta
type Story = StoryObj<typeof meta>

const openDialog = async (canvas: ReturnType<typeof within>) => {
  await userEvent.click(canvas.getByRole('button', { name: /choose time/i }))
  const dialog = await screen.findByRole('dialog')
  await animationsSettled()
  return dialog
}

/** OK, then wait for the dialog to finish leaving, so the a11y check sees the settled page, not a fade. */
const confirm = async (dialog: HTMLElement) => {
  await userEvent.click(within(dialog).getByRole('button', { name: 'OK' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  await animationsSettled()
}

/** Taps the dial where a number sits, as a finger would. */
const tapDial = async (dialog: HTMLElement, dial: 'Hours' | 'Minutes', label: string) => {
  const face = within(dialog).getByRole('listbox', { name: dial })
  const { left, top, width, height } = within(face).getByRole('option', { name: label }).getBoundingClientRect()
  await userEvent.pointer({ keys: '[MouseLeft]', target: face, coords: { clientX: left + width / 2, clientY: top + height / 2 } })
}

/** 12-hour, the default setting: tap an hour, the dial moves to minutes; set PM; OK reports `"HH:mm"`. */
export const Default: Story = {
  play: async ({ args, canvas }) => {
    const dialog = await openDialog(canvas)
    await tapDial(dialog, 'Hours', '10')
    await waitFor(() => expect(within(dialog).getByRole('listbox', { name: 'Minutes' })).toBeInTheDocument())
    await animationsSettled()
    await tapDial(dialog, 'Minutes', '45')
    await userEvent.click(within(dialog).getByRole('button', { name: 'PM' }))
    await expect(args.onChange).not.toHaveBeenCalled()
    await confirm(dialog)
    await expect(args.onChange).toHaveBeenLastCalledWith('22:45')
  },
}

/** `hourCycle={HourCycle.TWENTY_FOUR}`: 1–12 round the outside, 00 and 13–23 inside, no AM/PM. Typed digits fill hour then minute. */
export const TwentyFourHour: Story = {
  args: { label: 'Shift start', value: '', hourCycle: HourCycle.TWENTY_FOUR },
  play: async ({ args, canvas }) => {
    await userEvent.click(canvas.getAllByRole('spinbutton')[0])
    await userEvent.keyboard('1745')
    await waitFor(() => expect(args.onChange).toHaveBeenLastCalledWith('17:45'))

    const dialog = await openDialog(canvas)
    await expect(within(within(dialog).getByRole('listbox', { name: 'Hours' })).getAllByRole('option')).toHaveLength(24)
    await expect(within(dialog).queryByRole('button', { name: 'PM' })).not.toBeInTheDocument()
  },
}

/** `minuteStep={15}`: the dial stops on :00 :15 :30 :45. Typing still takes any minute. */
export const MinuteStep: Story = {
  args: { label: 'Send at', value: '09:00', minuteStep: 15 },
  play: async ({ args, canvas }) => {
    const dialog = await openDialog(canvas)
    await userEvent.click(within(dialog).getByRole('button', { name: /^minute/i }))
    within(dialog).getByRole('listbox', { name: 'Minutes' }).focus()
    await userEvent.keyboard('{ArrowUp}{ArrowUp}{ArrowUp}')
    await confirm(dialog)
    await expect(args.onChange).toHaveBeenLastCalledWith('09:45')
  },
}

/** `isInvalid` with `errorMessage`: the form decides what is wrong, the field shows it. */
export const Invalid: Story = {
  args: { label: 'Check-out', value: '08:00', isInvalid: true, errorMessage: 'Check-out must be after check-in.' },
  play: async ({ canvas }) => {
    await expect(canvas.getByText('Check-out must be after check-in.')).toBeInTheDocument()
  },
}

export const Disabled: Story = {
  args: { label: 'Check-in', isDisabled: true },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('button', { name: /choose time/i })).toBeDisabled()
  },
}

/** `isReadOnly`: the value shows, but neither typing nor the dialog changes it. */
export const ReadOnly: Story = {
  args: { label: 'Check-in', isReadOnly: true },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('button', { name: /choose time/i })).toBeDisabled()
  },
}

export const WithDescription: Story = {
  args: { label: 'Cutoff time', value: '10:00', description: 'Leave applied after this time counts as same-day.' },
}

function DateAndTimeDemo() {
  const [date, setDate] = useState<IsoDate>('2026-10-28')
  const [time, setTime] = useState<IsoTime>('14:30')
  return (
    <div className="grid w-96 gap-3">
      <div className="grid grid-cols-2 gap-3">
        <DatePickerField label="Interview date" value={date} onChange={setDate} />
        <TimePickerField label="Start time" value={time} onChange={setTime} />
      </div>
      <p className="text-sm text-muted-foreground">
        Saved as <code>{date && time ? `${date}T${time}` : '—'}</code>
      </p>
    </div>
  )
}

/** A date + time is two fields: DatePickerField for the day and TimePickerField for the time, joined on save. */
export const DateAndTime: Story = {
  render: () => <DateAndTimeDemo />,
  play: async ({ canvas }) => {
    await expect(canvas.getByText('2026-10-28T14:30')).toBeInTheDocument()
  },
}
