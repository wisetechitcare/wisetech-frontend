import type { CalendarController } from '@fullcalendar/react'
import type { ReactNode } from 'react'

import { PeriodNavigator, type PeriodUnit } from './period-navigator'
import { Tabs, TabsTrigger, TOGGLE_TAB, ToggleList } from '@/ds/ui/tabs'

import { EventCalendarView } from '@/ds/lib/event-calendar-view'
import type { IsoDate } from '@/ds/lib/iso-date'
import { twoDigits } from '@/ds/lib/iso-time'
import { cn } from '@/ds/lib/utils'
import type { CalendarGranularity } from '@/ds/ui/calendar'

interface ViewPeriod {
  unit: PeriodUnit
  pick: CalendarGranularity
}

const VIEW_PERIOD: Record<string, ViewPeriod> = {
  [EventCalendarView.DAY]: { unit: 'day', pick: 'day' },
  [EventCalendarView.WEEK]: { unit: 'week', pick: 'day' },
  [EventCalendarView.MONTH]: { unit: 'month', pick: 'month' },
  [EventCalendarView.YEAR]: { unit: 'year', pick: 'year' },
}
const OTHER_VIEW: ViewPeriod = { unit: 'period', pick: 'day' }

const toIsoDate = (date: Date): IsoDate => [
  date.getFullYear(),
  twoDigits(date.getMonth() + 1),
  twoDigits(date.getDate()),
].join('-')

export interface EventCalendarToolbarProps {
  className?: string
  controller: CalendarController
  availableViews: string[]
  actions?: ReactNode
}

/** The view tabs, then the kit PeriodNavigator (‹ label ›, the label jumps) and the page's actions; on a phone the navigator goes below. */
export function EventCalendarToolbar({
  className,
  controller,
  availableViews,
  actions,
}: EventCalendarToolbarProps) {
  const buttons = controller.getButtonState()
  const date = controller.getDate()
  const viewType = controller.view?.type ?? availableViews[0]
  const period = VIEW_PERIOD[viewType] ?? OTHER_VIEW

  return (
    <div className={cn('flex items-center justify-between flex-wrap gap-3', className)}>
      {availableViews.length > 1 && (
        <Tabs value={viewType} onValueChange={(value) => controller.changeView(String(value))}>
          <ToggleList aria-label="Calendar view">
            {availableViews.map((availableView) => (
              <TabsTrigger
                key={availableView}
                value={availableView}
                aria-label={buttons[availableView]?.hint}
                className={TOGGLE_TAB}
              >{buttons[availableView]?.text}</TabsTrigger>
            ))}
          </ToggleList>
        </Tabs>
      )}
      {/* On a phone the actions join the tabs' row, so the navigator gets a row of its own and its label never wraps. */}
      <div className="contents sm:flex sm:items-center sm:flex-wrap sm:gap-3">
        <PeriodNavigator
          className="max-sm:order-last"
          label={controller.view?.title ?? ''}
          unit={period.unit}
          onPrevious={() => controller.prev()}
          onNext={() => controller.next()}
          disablePrevious={buttons.prev.isDisabled}
          disableNext={buttons.next.isDisabled}
          onPick={(value) => controller.gotoDate(value)}
          pickValue={date ? toIsoDate(date) : undefined}
          pickGranularity={period.pick}
          labelClassName="min-w-40"
        />
        {actions}
      </div>
    </div>
  )
}
