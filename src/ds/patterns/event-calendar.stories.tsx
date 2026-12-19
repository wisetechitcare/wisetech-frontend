import type { EventApi } from '@fullcalendar/react'
import { Cake, type LucideIcon, PartyPopper, Plus, TentTree } from 'lucide-react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, fn, mocked, screen, userEvent, waitFor, within } from 'storybook/test'

import { EventCalendar } from './event-calendar'
import Button from '@/components/common/button/Button'
import { SmartAvatar } from '@/ds/ui/smart-avatar'

import { EventCalendarView } from '@/ds/lib/event-calendar-view'
import portrait from '@/storybook/support/assets/portrait.svg'

const BIRTHDAY = '2026-11-24'
const WEEKEND_BIRTHDAY = '2026-11-28'
const SUNDAY = 0
const SATURDAY = 6
const OTHER_MONTH_DAY = '2026-12-02'

const EVENTS = [
  { title: 'Diwali', start: '2026-11-08', allDay: true, color: 'var(--tone-amber-strong)', extendedProps: { icon: PartyPopper } },
  { title: 'Design review', start: '2026-11-10T10:00:00', end: '2026-11-10T11:00:00' },
  { title: 'Offsite', start: '2026-11-17', end: '2026-11-20', allDay: true, color: 'var(--tone-purple-strong)' },
  { title: "Aslam's birthday", start: BIRTHDAY, allDay: true, color: 'var(--tone-green-strong)', extendedProps: { person: 'Aslam Khan', photo: portrait } },
  { title: "Meera's birthday", start: WEEKEND_BIRTHDAY, allDay: true, color: 'var(--tone-green-strong)', extendedProps: { person: 'Meera Joshi' } },
  { title: 'Sprint planning', start: '2026-11-24T09:30:00', end: '2026-11-24T10:30:00' },
  { title: 'Payroll cut-off', start: '2026-11-24T17:00:00', color: 'var(--destructive-strong)' },
  { title: 'Town hall', start: '2026-11-24T15:00:00', end: '2026-11-24T16:00:00' },
]
const OTHER_MONTH_EVENTS = ['Audit prep', 'Vendor call', 'Training', 'Interviews', 'Release', 'Retro', 'Budget review', 'Demo day']
  .map((title) => ({ title, start: OTHER_MONTH_DAY, allDay: true }))

function eventIcon(event: EventApi, size: number) {
  const { person, photo } = event.extendedProps
  if (person) return <SmartAvatar name={person} src={photo} size={size} decorative />
  const Icon: LucideIcon | undefined = event.extendedProps.icon
  return Icon ? <Icon aria-hidden /> : null
}

const dayIcons = (date: Date) => [
  ...([BIRTHDAY, WEEKEND_BIRTHDAY].includes(date.toLocaleDateString('en-CA')) ? [<Cake key="birthday" />] : []),
  ...([SATURDAY, SUNDAY].includes(date.getDay()) ? [<TentTree key="weekend" />] : []),
]

/** FullCalendar v7 in the registry's Monarch flavor: the view toggle, the kit PeriodNavigator and a + New action. */
const meta = {
  title: 'Components/Calendar/Event Calendar',
  component: EventCalendar,
  args: {
    initialDate: '2026-11-12',
    events: EVENTS,
    selectable: true,
    eventClick: fn(),
    datesSet: fn(),
    eventIcon,
    dayIcons,
    actions: <Button startIcon={<Plus aria-hidden />}>New</Button>,
  },
} satisfies Meta<typeof EventCalendar>

export default meta
type Story = StoryObj<typeof meta>

/**
 * A person's event carries their photo and the day a cake; weekly offs carry a tent (`eventIcon`, `dayIcons`).
 * The view toggle switches views: Week places the timed event by the hour. "+more" on a greyed December day opens
 * that day's dialog and the calendar stays on November, without reporting December through `datesSet`.
 */
export const Month: Story = {
  args: { events: [...EVENTS, ...OTHER_MONTH_EVENTS] },
  play: async ({ args, canvas, canvasElement }) => {
    await waitFor(() => expect(canvasElement.querySelector(`img[src="${portrait}"]`)).toBeInTheDocument())
    await expect(canvasElement.querySelectorAll('[data-slot="event-calendar-day-icons"]').length).toBeGreaterThan(0)
    await userEvent.click(canvas.getByRole('tab', { name: /week/i }))
    await waitFor(() => expect(canvas.getByRole('tab', { name: /week/i })).toHaveAttribute('aria-selected', 'true'))
    await expect(await canvas.findByText('Design review')).toBeVisible()
    await userEvent.click(canvas.getByRole('tab', { name: /month/i }))
    await waitFor(() => expect(canvas.getByRole('tab', { name: /month/i })).toHaveAttribute('aria-selected', 'true'))
    const otherMonthMoreLink = (await canvas.findAllByRole('button', { name: /\d+ more/i })).at(-1)!
    mocked(args.datesSet!).mockClear()
    await userEvent.click(otherMonthMoreLink)
    await expect(await screen.findByRole('dialog')).toHaveTextContent(/2 December 2026/)
    await expect(args.datesSet).not.toHaveBeenCalled()
    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    await expect(canvas.getByRole('button', { name: /choose a month/i })).toHaveTextContent('November 2026')
  },
}

/** `displayEventTime` puts the start time before the title, for calendars whose events are mostly timed. */
export const WithTimes: Story = {
  args: { displayEventTime: true },
  play: async ({ canvas }) => {
    await waitFor(() => expect(canvas.getByText('10 AM')).toBeVisible())
  },
}

export const Week: Story = {
  args: { initialView: EventCalendarView.WEEK, initialDate: '2026-11-24' },
}

/** "+more" opens the day in the kit's FormDialog without moving the calendar; a row opens its event and closes the dialog. */
export const Year: Story = {
  args: { initialView: EventCalendarView.YEAR },
  play: async ({ args, canvas }) => {
    const moreLink = await canvas.findByRole('button', { name: /3 more/i })
    mocked(args.datesSet!).mockClear()
    await userEvent.click(moreLink)
    const dialog = within(await screen.findByRole('dialog'))
    await expect(args.datesSet).not.toHaveBeenCalled()
    await expect(dialog.getAllByRole('listitem')).toHaveLength(4)
    await userEvent.click(dialog.getByRole('button', { name: /payroll cut-off/i }))
    await waitFor(() => expect(args.eventClick).toHaveBeenCalledTimes(1))
    await expect(mocked(args.eventClick!).mock.lastCall?.[0].event.title).toBe('Payroll cut-off')
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  },
}
