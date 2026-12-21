import {
  type CalendarOptions,
  type CalendarRef,
  type DayCellInfo,
  type EventApi,
  type EventClickInfo,
  type EventDisplayInfo,
  type FormatterInput,
  type MoreLinkSimpleAction,
  useCalendarController,
} from '@fullcalendar/react'
import dayGridPlugin from '@fullcalendar/react/daygrid'
import interactionPlugin from '@fullcalendar/react/interaction'
import enGbLocale from '@fullcalendar/react/locales/en-gb'
import multiMonthPlugin from '@fullcalendar/react/multimonth'
import timeGridPlugin from '@fullcalendar/react/timegrid'
import { type CSSProperties, type MouseEvent, type ReactNode, type Ref, useState } from 'react'

import { EventCalendarDayDialog, type MoreLinkClickInfo } from './event-calendar-day-dialog'
import { EventCalendarToolbar } from './event-calendar-toolbar'
import { EventCalendarViews } from './event-calendar-views'
import { Badge } from '@/ds/ui/badge'
import { Separator } from '@/ds/ui/separator'

import { useHourCycle } from '@/ds/hooks/use-hour-cycle'
import { useIsMobile } from '@/ds/hooks/use-mobile'
import { EventCalendarView, EventCalendarViewFamily } from '@/ds/lib/event-calendar-view'
import { formatTwelveHour, HourCycle } from '@/ds/lib/iso-time'
import { cn } from '@/ds/lib/utils'

const PLUGINS = [
  dayGridPlugin,
  timeGridPlugin,
  interactionPlugin,
  multiMonthPlugin,
]
const DEFAULT_AVAILABLE_VIEWS = [
  EventCalendarView.DAY,
  EventCalendarView.WEEK,
  EventCalendarView.MONTH,
  EventCalendarView.YEAR,
]
const MONDAY = 1
const MOBILE_MONTH_ASPECT_RATIO = 0.7
const EVENT_TONE = { '--tone': 'var(--fc-event-color)' } as CSSProperties
const BADGE_ICON_PX = 16
const MULTI_DAY_MS = 36 * 60 * 60 * 1000 // more than one day, give or take a DST hour
// shortcut: FullCalendar 7 skips both its popover and its zoom for a non-text value, which its types don't list;
// on an upgrade the Month and Year stories fail if that changes.
const NO_MORE_LINK_ACTION = true as unknown as MoreLinkSimpleAction
// FullCalendar always writes the 12-hour clock as "8am", so "8 AM" is written here.
const TWELVE_HOUR_FORMAT: FormatterInput = ({ start, end }) => {
  const startText = formatTwelveHour(start.hour, start.minute)
  return end ? `${startText} – ${formatTwelveHour(end.hour, end.minute)}` : startText
}
const TWENTY_FOUR_HOUR_FORMAT: FormatterInput = { hour: 'numeric', minute: '2-digit', omitZeroMinute: true, hour12: false }

export interface EventCalendarProps extends Omit<CalendarOptions, 'class' | 'className' | 'contentHeight' | 'headerToolbar' | 'footerToolbar'> {
  className?: string
  availableViews?: string[]
  /** Page buttons shown at the start of the toolbar (e.g. filters, New). */
  actions?: ReactNode
  /** What the colours and icons mean, shown between the toolbar and the days. */
  legend?: ReactNode
  /**
   * Leading visual of an event (a person's photo, a category icon), `size` px: 16 in its Badge, 32 in the "+more" day dialog.
   * An event without one starts its Badge with a dot.
   */
  eventIcon?: (event: EventApi, size: number) => ReactNode
  /** Heading of an event's row in the "+more" day dialog, in place of its title. */
  eventTitle?: (event: EventApi) => string | null | undefined
  /** Decorative icons in the corner of a day cell (e.g. a cake on a birthday, a tent on a weekly off); not in Year. */
  dayIcons?: (date: Date) => ReactNode[]
  /** Opens your own view of a full day. Without it "+more" opens the built-in day dialog. */
  onMoreDay?: (date: Date) => void
  ref?: Ref<CalendarRef>
}

/**
 * The app's event calendar: FullCalendar v7 in the official shadcn registry's Monarch flavor, with the view toggle,
 * the kit PeriodNavigator and the page's actions as its toolbar, and the kit FormDialog for a day's "+more" events.
 * Every FullCalendar option passes through and wins over the defaults. `displayEventTime` adds each event's start time
 * to its Badge in the day rows (Month), where there is room for it; Week and Day always show times.
 */
export function EventCalendar({
  availableViews = DEFAULT_AVAILABLE_VIEWS,
  actions,
  legend,
  eventIcon,
  eventTitle,
  dayIcons,
  onMoreDay,
  className,
  height = 'auto',
  plugins: userPlugins = [],
  views,
  eventClick,
  ...restOptions
}: EventCalendarProps) {
  const controller = useCalendarController()
  const isMobile = useIsMobile()
  const hour12 = useHourCycle() === HourCycle.TWELVE
  const [moreDay, setMoreDay] = useState<MoreLinkClickInfo | null>(null)
  const [isMoreDayOpen, setIsMoreDayOpen] = useState<boolean>(false)

  const hasBorderX = !(restOptions.borderlessX ?? restOptions.borderless)
  const hasBorderTop = !(restOptions.borderlessTop ?? restOptions.borderless)
  const hasBorderBottom = !(restOptions.borderlessBottom ?? restOptions.borderless)
  const timeFormat = hour12 ? TWELVE_HOUR_FORMAT : TWENTY_FOUR_HOUR_FORMAT

  const renderEventContent = (info: EventDisplayInfo) => {
    const isColumn = !info.event.allDay && info.view.type.startsWith(EventCalendarViewFamily.TIME_GRID)
    const leading = eventIcon?.(info.event, BADGE_ICON_PX)
    // A phone-width cell has room for the title or a photo, not both: the title wins; the dialog still shows the photo.
    const icon = !info.isNarrow && leading
    const iconNode = icon && (
      <span data-icon='inline-start' className={cn('flex shrink-0 *:size-4 *:text-current', isColumn && 'me-1')}>{icon}</span>
    )
    if (isColumn) {
      return (
        <>
          {iconNode}
          {info.timeText && <span className={info.timeClass}>{info.timeText}</span>}
          <span className={info.titleClass}>{info.event.title}</span>
        </>
      )
    }
    const { start, end } = info.event
    const isBar = !info.isStart || !info.isEnd || (!!start && !!end && end.getTime() - start.getTime() > MULTI_DAY_MS)
    return (
      <Badge
        variant='custom'
        dot={!leading}
        style={EVENT_TONE}
        className={cn(
          isBar ? 'w-full justify-start' : 'max-w-full',
          'before:shrink-0',
          info.isNarrow && 'h-4 gap-0.5 px-1 text-2xs',
          !info.isStart && 'rounded-s-none',
          !info.isEnd && 'rounded-e-none',
        )}
      >
        {iconNode}
        {restOptions.displayEventTime && !info.isNarrow && info.timeText && <span className='shrink-0 tabular'>{info.timeText}</span>}
        <span className='min-w-0 truncate'>{info.event.title}</span>
      </Badge>
    )
  }

  const renderDayCellTop = (info: DayCellInfo) => {
    const icons = dayIcons && !info.view.type.startsWith(EventCalendarViewFamily.MULTI_MONTH) ? dayIcons(info.date) : []
    return (
      <>
        {info.text && (
          <span
            className={cn(
              'flex shrink-0 items-center justify-center rounded-full whitespace-nowrap',
              info.isNarrow ? 'h-5 min-w-5 px-0.5' : 'h-7 min-w-7 px-1',
              info.isToday && 'bg-primary text-primary-foreground',
              info.isOther && 'text-muted-foreground',
            )}
          >{info.text}</span>
        )}
        {icons.length > 0 && (
          <span
            data-slot="event-calendar-day-icons"
            aria-hidden
            className={cn(
              'flex min-w-0 flex-wrap justify-end pointer-events-none text-muted-foreground',
              info.isNarrow ? 'gap-px *:size-4' : 'gap-1 *:size-6',
            )}
          >{icons}</span>
        )}
      </>
    )
  }

  const openMoreDay = (info: MoreLinkClickInfo) => {
    if (onMoreDay) {
      onMoreDay(info.date)
    } else {
      setMoreDay(info)
      setIsMoreDayOpen(true)
    }
    return NO_MORE_LINK_ACTION
  }

  const openMoreDayEvent = (event: EventApi, clickEvent: MouseEvent<HTMLElement>) => {
    setIsMoreDayOpen(false)
    if (moreDay) {
      eventClick?.({ event: event as EventClickInfo['event'], el: clickEvent.currentTarget, jsEvent: clickEvent.nativeEvent, view: moreDay.view })
    }
  }

  return (
    <div
      data-slot="event-calendar"
      className={cn(
        className,
        'flex flex-col bg-background overflow-clip',
        hasBorderX && 'border-x',
        hasBorderTop && 'border-t',
        hasBorderBottom && 'border-b',
        (hasBorderTop && hasBorderX) && 'rounded-t-2xl',
        (hasBorderBottom && hasBorderX) && 'rounded-b-2xl',
      )}
      style={{ height }}
      dir={restOptions.direction === 'rtl' ? 'rtl' : undefined}
    >
      <EventCalendarToolbar
        className='p-4'
        controller={controller}
        availableViews={availableViews}
        actions={actions}
      />
      {legend && (
        <>
          <div className='px-4 pb-4'>{legend}</div>
          <Separator />
        </>
      )}
      <div className='grow min-h-0'>
        <EventCalendarViews
          controller={controller}
          height={height === 'auto' ? 'auto' : '100%'}
          initialView={availableViews.includes(EventCalendarView.MONTH) ? EventCalendarView.MONTH : availableViews[0]}
          navLinkDayClick={EventCalendarView.DAY}
          navLinkWeekClick={EventCalendarView.WEEK}
          plugins={[...PLUGINS, ...userPlugins]}
          locale={enGbLocale}
          firstDay={MONDAY}
          dayMaxEvents
          fixedWeekCount={false}
          eventTimeFormat={timeFormat}
          slotHeaderFormat={timeFormat}
          eventClick={eventClick}
          eventContent={renderEventContent}
          dayCellTopContent={renderDayCellTop}
          moreLinkClick={openMoreDay}
          views={{
            ...views,
            [EventCalendarView.MONTH]: {
              // Month rows are width / aspectRatio / 6 tall: FullCalendar's 1.35 leaves a phone ~40px rows, too short for one event.
              ...(isMobile && { aspectRatio: MOBILE_MONTH_ASPECT_RATIO }),
              ...views?.[EventCalendarView.MONTH],
            },
            [EventCalendarView.WEEK]: {
              titleFormat: { day: 'numeric', month: 'short', year: 'numeric' },
              ...views?.[EventCalendarView.WEEK],
            },
            [EventCalendarView.YEAR]: {
              fixedWeekCount: true,
              multiMonthMaxColumns: isMobile ? 1 : 2,
              singleMonthMinWidth: isMobile ? 250 : 300,
              ...views?.[EventCalendarView.YEAR],
            },
          }}
          {...restOptions}
        />
      </div>
      <EventCalendarDayDialog
        open={isMoreDayOpen}
        day={moreDay}
        onClose={() => setIsMoreDayOpen(false)}
        onEventClick={openMoreDayEvent}
        eventIcon={eventIcon}
        eventTitle={eventTitle}
      />
    </div>
  )
}
