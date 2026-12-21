import type { EventApi, MoreLinkHandler } from '@fullcalendar/react'
import { CalendarDaysIcon } from 'lucide-react'
import type { MouseEvent, ReactNode } from 'react'

import { FormDialog } from './form-dialog'
import { ItemCard } from './item-card'
import { ItemGroup } from '@/ds/ui/item'

import { useHourCycle } from '@/ds/hooks/use-hour-cycle'
import { formatTwelveHour, HourCycle } from '@/ds/lib/iso-time'

export type MoreLinkClickInfo = Parameters<MoreLinkHandler>[0]

const LOCALE = 'en-GB'
const ITEM_ICON_PX = 32
const DAY_TITLE_FORMAT: Intl.DateTimeFormatOptions = { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }

export interface EventCalendarDayDialogProps {
  open: boolean
  day: MoreLinkClickInfo | null
  onClose: () => void
  onEventClick: (event: EventApi, clickEvent: MouseEvent<HTMLElement>) => void
  /** Leading visual of each row; defaults to a dot in the event's colour. */
  eventIcon?: (event: EventApi, size: number) => ReactNode
  /** Row heading in place of the event's title, which then follows the time. */
  eventTitle?: (event: EventApi) => string | null | undefined
}

/** A "+more" day: every event of that day in the kit's read-only FormDialog. Each row opens its event. */
export function EventCalendarDayDialog({ open, day, onClose, onEventClick, eventIcon, eventTitle }: EventCalendarDayDialogProps) {
  const hour12 = useHourCycle() === HourCycle.TWELVE
  const timeOf = (date: Date) => hour12
    ? formatTwelveHour(date.getHours(), date.getMinutes())
    : date.toLocaleTimeString(LOCALE, { hour: 'numeric', minute: '2-digit', hour12 })
  const whenOf = (event: EventApi) => {
    if (event.allDay || !event.start) return 'All day'
    return event.end ? `${timeOf(event.start)} – ${timeOf(event.end)}` : timeOf(event.start)
  }
  const count = day?.allSegs.length ?? 0

  return (
    <FormDialog
      open={open}
      onOpenChange={(isOpen) => !isOpen && onClose()}
      title={day?.date.toLocaleDateString(LOCALE, DAY_TITLE_FORMAT)}
      description={`${count} ${count === 1 ? 'event' : 'events'}`}
      icon={<CalendarDaysIcon />}
      size="sm"
      footer={null}
    >
      <ItemGroup>
        {day?.allSegs.map(({ event }, index) => (
          <div role="listitem" key={event.id || index}>
            <ItemCard
              avatar={eventIcon?.(event, ITEM_ICON_PX)
                ?? <span aria-hidden className="size-2.5 rounded-full bg-primary" style={event.color ? { backgroundColor: event.color } : undefined} />}
              title={eventTitle?.(event) || event.title}
              description={eventTitle?.(event) ? `${whenOf(event)} · ${event.title}` : whenOf(event)}
              onClick={(clickEvent) => onEventClick(event, clickEvent)}
            />
          </div>
        ))}
      </ItemGroup>
    </FormDialog>
  )
}
