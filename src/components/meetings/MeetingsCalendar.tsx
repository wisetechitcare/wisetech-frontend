import type {
  CalendarRef,
  DateClickInfo,
  DatesSetInfo,
  EventApi,
  EventClickInfo,
  EventDropInfo,
  EventInput,
} from "@fullcalendar/react";
import dayjs from "dayjs";
import { CircleX } from "lucide-react";
import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";

import { DayMark, MeetingIcon } from "./MeetingMarks";
import { MeetingsDayDialog } from "./MeetingsDayDialog";
import { MeetingsDayPanel } from "./MeetingsDayPanel";
import Button from "@/components/common/button/Button";
import RadioField from "@/components/form/radio-field/RadioField";
import { EventCalendar } from "@/ds/patterns/event-calendar";
import { FilterSheet, FilterSheetButton } from "@/ds/patterns/filter-sheet";
import { SectionHeader } from "@/ds/patterns/section-header";
import { Badge } from "@/ds/ui/badge";
import { DynamicIcon } from "@/ds/ui/dynamic-icon";

import {
  canManageMeetingRow,
  type MeetingActionHandlers,
} from "@/app/modules/common/components/meeting-actions";
import {
  kindOfExisting,
  MEETING_KIND_META,
  MEETING_KINDS,
  type MeetingKind,
} from "@/lib/utils/meetings/meeting-types";
import { ButtonVariant } from "@/components/common/button/button-variants";
import { useIsMobile as useIsSmallScreen } from "@/components/navigation/BottomNavigation/useIsMobile";
import { useIsMobile } from "@/ds/hooks/use-mobile";
import { EventCalendarView } from "@/ds/lib/event-calendar-view";
import {
  CANCELLED_TONE,
  DEFAULT_HALF_COLORS,
  DEFAULT_HALF_LABELS,
  type HalfColors,
  type HalfLabels,
  LIFECYCLE_DEFAULT_COLORS,
  type LifecycleColors,
  MEETING_KIND_TONES,
} from "@/lib/constants/meetings/meeting-colors";
import {
  DayHalf,
  dayKey,
  dayTimesheetMarker,
  isCancelled,
  meetingCountLabel,
  type MeetingRow,
  meetingsByDay,
  meetingToneOf,
  movedToDay,
  NEXT_DAY_HOUR,
  splitHalves,
  TimesheetState,
} from "@/lib/utils/meetings/meeting-row";

const VIEWS = [
  EventCalendarView.DAY,
  EventCalendarView.WEEK,
  EventCalendarView.MONTH,
];
const PHONE_QUERY = "(max-width: 600px)";
const DIALOG_ICON_PX = 32;
const TIME_AXIS_HEIGHT_PX = 720;
const CALENDAR_SETTLE_MS = 1000;
// shortcut: FullCalendar 7 scrolls before a phone's shorter hour rows are measured, so Week opens near 9:30 there; drop when fixed upstream.
const TIME_AXIS_START = "07:30:00";

enum MeetingFilter {
  ALL = "ALL",
  ORGANIZED = "ORGANIZED",
  INVITED = "INVITED",
}

type Filter = MeetingFilter | MeetingKind;

const FILTER_LABELS: Record<MeetingFilter, string> = {
  [MeetingFilter.ALL]: "All",
  [MeetingFilter.ORGANIZED]: "Organized",
  [MeetingFilter.INVITED]: "Invited",
};

interface FilterState {
  shown: Filter;
}

const NO_FILTER: FilterState = { shown: MeetingFilter.ALL };

interface Selection {
  day: string;
  meetingId?: string;
  /** Picked by the viewer: opens the day dialog, or moves to the day panel on a small screen. */
  isPicked: boolean;
  /** The dialog went back from `meetingId` to the day's list. */
  isListOpen?: boolean;
}

interface Period {
  title: string;
  view: string;
  start: Date;
  end: Date;
}

interface MeetingsCalendarProps extends MeetingActionHandlers<MeetingRow> {
  meetings: MeetingRow[];
  viewerEmployeeId?: string;
  /** The employee whose meetings these are. Adds Organized and Invited to the filter. */
  ownerId?: string;
  /** Opens on this day (`YYYY-MM-DD`), and follows it when it changes. */
  focusDate?: string;
  /** Opens this meeting of `focusDate` as if the viewer had picked it: for a link to a meeting. */
  focusMeetingId?: string;
  /** Receives the start time when a half day or a time slot was picked. */
  onCreate?: (startIso?: string) => void;
  /** Dragging, in Month, for the meetings the viewer manages. */
  onReschedule?: (
    meeting: MeetingRow,
    next: { startDate: string; endDate: string },
  ) => void;
  halfColors?: HalfColors;
  halfLabels?: HalfLabels;
  stateColors?: LifecycleColors;
  /** Shown beside Filters: the page's `MeetingsHeaderActions`. */
  headerActions?: ReactNode;
}

const meetingOf = (event: EventApi): MeetingRow => event.extendedProps.meeting;

const matchesFilter = (
  meeting: MeetingRow,
  filter: Filter,
  ownerId?: string,
) => {
  if (filter === MeetingFilter.ALL) return true;
  if (filter === MeetingFilter.ORGANIZED) return meeting.employeeId === ownerId;
  if (filter === MeetingFilter.INVITED) return meeting.employeeId !== ownerId;
  return kindOfExisting(meeting) === filter;
};

const eventIcon = (event: EventApi, size: number) => (
  <MeetingIcon meeting={meetingOf(event)} isBoxed={size >= DIALOG_ICON_PX} />
);

/** The page passes the meetings and the handlers the viewer may use: a missing handler hides or blocks its action. */
export default function MeetingsCalendar({
  meetings,
  viewerEmployeeId,
  ownerId,
  focusDate,
  focusMeetingId,
  onCreate,
  onReschedule,
  halfColors = DEFAULT_HALF_COLORS,
  halfLabels = DEFAULT_HALF_LABELS,
  stateColors = LIFECYCLE_DEFAULT_COLORS,
  headerActions,
  ...actions
}: MeetingsCalendarProps) {
  const isPhone = useIsMobile(PHONE_QUERY);
  const isSmallScreen = useIsSmallScreen();
  const calendarRef = useRef<CalendarRef>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const [period, setPeriod] = useState<Period | null>(null);
  const [filterState, setFilterState] = useState<FilterState>(NO_FILTER);
  const [isFilterOpen, setIsFilterOpen] = useState<boolean>(false);
  const [selection, setSelection] = useState<Selection>({
    day: dayKey(focusDate || dayjs()),
    isPicked: false,
  });
  const filter = filterState.shown;
  const view = period?.view ?? EventCalendarView.MONTH;
  const isDragOn =
    !!onReschedule && !isPhone && view === EventCalendarView.MONTH;

  useEffect(() => {
    if (!focusDate) return;
    calendarRef.current?.getApi().gotoDate(focusDate);
    setSelection({
      day: dayKey(focusDate),
      meetingId: focusMeetingId,
      isPicked: !!focusMeetingId,
    });
  }, [focusDate, focusMeetingId]);

  useEffect(() => {
    const panel = panelRef.current;
    if (!selection.isPicked || !panel?.parentElement) return;
    const target =
      panel.querySelector<HTMLElement>('[aria-current="true"]') ?? panel;
    target.focus({ preventScroll: true });
    const isReduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const showTarget = () => {
      const { top } = target.getBoundingClientRect();
      if (top >= 0 && top <= window.innerHeight / 2) return;
      target.scrollIntoView({
        block: "start",
        behavior: isReduced ? "auto" : "smooth",
      });
    };
    // Opened from a link, the calendar above takes its full height only now, and pushes the meeting down.
    const observer = new ResizeObserver(showTarget);
    observer.observe(panel.parentElement);
    setTimeout(() => observer.disconnect(), CALENDAR_SETTLE_MS);
    // The panel has shown the pick. Left on, it would open the dialog once the window gets wider.
    setSelection((current) => ({ ...current, isPicked: false }));
  }, [selection]);

  const isShown = (meeting: MeetingRow) =>
    matchesFilter(meeting, filter, ownerId);
  const byDay = useMemo(() => meetingsByDay(meetings), [meetings]);
  const meetingsOn = (day: string) => byDay.get(day) ?? [];
  const shownOn = (date: Date) => meetingsOn(dayKey(date)).filter(isShown);

  const events = useMemo<EventInput[]>(
    () => [
      ...(view === EventCalendarView.DAY
        ? []
        : [
            {
              start: selection.day,
              allDay: true,
              display: "background",
              color: "var(--primary)",
            },
          ]),
      ...meetings
        .filter((meeting) => matchesFilter(meeting, filter, ownerId))
        .map((meeting) => ({
          id: meeting.id,
          title: meeting.title,
          start: meeting.startDate,
          end: meeting.endDate,
          color: `var(--tone-${meetingToneOf(meeting)}-strong)`,
          class: isCancelled(meeting) ? "**:line-through" : undefined,
          startEditable:
            isDragOn &&
            !isCancelled(meeting) &&
            canManageMeetingRow(meeting, viewerEmployeeId),
          extendedProps: { meeting },
        })),
    ],
    [
      meetings,
      filter,
      ownerId,
      view,
      isDragOn,
      selection.day,
      viewerEmployeeId,
    ],
  );

  const inPeriod = meetings.filter(
    (m) =>
      period &&
      dayjs(m.startDate).isBefore(period.end) &&
      !dayjs(m.startDate).isBefore(period.start),
  );
  const countOf = (option: Filter) =>
    inPeriod.filter((m) => matchesFilter(m, option, ownerId)).length;
  const filterOptions = [
    ...Object.values(MeetingFilter)
      .filter((value) => value === MeetingFilter.ALL || !!ownerId)
      .map((value) => ({
        value,
        label: `${FILTER_LABELS[value]} (${countOf(value)})`,
      })),
    ...MEETING_KINDS.map((value) => ({
      value,
      label: `${MEETING_KIND_META[value].label} (${countOf(value)})`,
    })),
  ];
  const upcomingCount = inPeriod.filter(
    (m) => !isCancelled(m) && dayjs(m.startDate).isAfter(dayjs()),
  ).length;
  const cancelledCount = inPeriod.filter(isCancelled).length;
  const summary = [
    period?.title,
    meetingCountLabel(inPeriod.length),
    upcomingCount > 0 && `${upcomingCount} upcoming`,
    cancelledCount > 0 && `${cancelledCount} cancelled`,
  ]
    .filter(Boolean)
    .join(" · ");

  const pickDay = (date: Date, meetingId?: string) => {
    // Day and Week then open on the picked day. A greyed day of the next month is only selected: the month stays.
    if (period && date >= period.start && date < period.end)
      calendarRef.current?.getApi().gotoDate(date);
    setSelection({ day: dayKey(date), meetingId, isPicked: true });
  };

  const handleDatesSet = ({
    view: { type, title, currentStart, currentEnd },
  }: DatesSetInfo) => {
    setPeriod({ view: type, title, start: currentStart, end: currentEnd });
    if (type !== EventCalendarView.DAY) return;
    const day = dayKey(currentStart);
    // Picking a meeting in Day reports the same day again, which must not undo the pick.
    setSelection((current) =>
      current.day === day ? current : { day, isPicked: false },
    );
  };

  const handleDateClick = ({ date, allDay }: DateClickInfo) => {
    if (onCreate && !allDay) onCreate(date.toISOString());
    else pickDay(date);
  };

  const handleEventClick = ({ event }: EventClickInfo) => {
    if (event.start) pickDay(event.start, event.id);
  };

  const handleEventDrop = ({ event, revert }: EventDropInfo) => {
    const next = event.start && movedToDay(meetingOf(event), event.start);
    // The meeting stays where it is until the server has accepted the move and the list reloads.
    revert();
    if (next) onReschedule?.(meetingOf(event), next);
  };

  const goToToday = () => {
    calendarRef.current?.getApi().today();
    setSelection({ day: dayKey(dayjs()), isPicked: false });
  };

  const dayIcons = (date: Date) => {
    const shown = shownOn(date);
    const { am, pm } = splitHalves(shown);
    const timesheets = dayTimesheetMarker(shown, viewerEmployeeId);
    return [
      ...(timesheets
        ? [
            <DayMark
              key="timesheets"
              mark={timesheets}
              color={stateColors[timesheets]}
            />,
          ]
        : []),
      ...(am.length && !isPhone
        ? [<DayMark key="am" mark={DayHalf.AM} color={halfColors.am} />]
        : []),
      ...(pm.length && !isPhone
        ? [<DayMark key="pm" mark={DayHalf.PM} color={halfColors.pm} />]
        : []),
    ];
  };

  const dayProps = {
    day: selection.day,
    meetings: meetingsOn(selection.day),
    isShown,
    highlightedId: selection.meetingId,
    viewerEmployeeId,
    onCreate,
    halfColors,
    halfLabels,
    stateColors,
    ...actions,
  };

  const legend = (
    <ul
      data-slot="meetings-legend"
      aria-label="Legend"
      className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-foreground"
    >
      {MEETING_KINDS.map((value) => (
        <li key={value} data-slot="meetings-legend-item">
          <Badge variant={MEETING_KIND_TONES[value]}>
            <DynamicIcon name={MEETING_KIND_META[value].icon} aria-hidden />
            {MEETING_KIND_META[value].label}
          </Badge>
        </li>
      ))}
      <li data-slot="meetings-legend-item">
        <Badge variant={CANCELLED_TONE}>
          <CircleX aria-hidden />
          <span className="line-through">Cancelled</span>
        </Badge>
      </li>
      {[
        {
          label: `${halfLabels.am} meetings`,
          mark: <DayMark mark={DayHalf.AM} color={halfColors.am} />,
        },
        {
          label: `${halfLabels.pm} meetings`,
          mark: <DayMark mark={DayHalf.PM} color={halfColors.pm} />,
        },
        {
          label: "Timesheets filled",
          mark: (
            <DayMark
              mark={TimesheetState.FILLED}
              color={stateColors.filled}
            />
          ),
        },
        {
          label: "Timesheets pending",
          mark: (
            <DayMark
              mark={TimesheetState.PENDING}
              color={stateColors.pending}
            />
          ),
        },
      ].map(({ label, mark }) => (
        <li
          key={label}
          data-slot="meetings-legend-item"
          className="flex items-center gap-1.5"
        >
          {mark}
          {label}
        </li>
      ))}
    </ul>
  );

  return (
    <section
      data-slot="meetings-calendar"
      aria-label="Meetings Calendar"
      className="@container flex flex-col gap-4"
    >
      <SectionHeader
        title="Meetings Calendar"
        description={summary}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <FilterSheetButton
              iconOnly={isPhone}
              count={filter === MeetingFilter.ALL ? 0 : 1}
              onClick={() => setIsFilterOpen(true)}
            />
            {headerActions}
          </div>
        }
      />
      <FilterSheet
        open={isFilterOpen}
        onOpenChange={setIsFilterOpen}
        value={filterState}
        empty={NO_FILTER}
        title="Filter meetings"
        description={`Counts are for ${period?.title}.`}
        onApply={setFilterState}
      >
        {(draft, set) => (
          <RadioField
            className="px-2"
            label="Show"
            value={draft.shown}
            onValueChange={(next) => set("shown", next as Filter)}
            options={filterOptions}
          />
        )}
      </FilterSheet>
      <EventCalendar
        ref={calendarRef}
        legend={legend}
        availableViews={VIEWS}
        initialDate={focusDate}
        events={events}
        eventIcon={eventIcon}
        dayIcons={dayIcons}
        onMoreDay={isSmallScreen ? undefined : pickDay}
        displayEventTime
        nextDayThreshold={{ hours: NEXT_DAY_HOUR }}
        allDaySlot={false}
        nowIndicator
        // Month only: a Week header link is named by its date alone, so the weekday it shows would not match its name.
        navLinks={view === EventCalendarView.MONTH}
        navLinkHint={(day, date) =>
          `${day}, ${meetingCountLabel(shownOn(date).length)}`
        }
        navLinkDayClick={(date) => pickDay(date)}
        dateClick={handleDateClick}
        eventClick={handleEventClick}
        eventDrop={handleEventDrop}
        datesSet={handleDatesSet}
        height={view === EventCalendarView.MONTH ? "auto" : TIME_AXIS_HEIGHT_PX}
        scrollTime={TIME_AXIS_START}
        actions={
          <Button variant={ButtonVariant.OUTLINE} onClick={goToToday}>
            Today
          </Button>
        }
      />
      {isSmallScreen ? (
        <MeetingsDayPanel ref={panelRef} {...dayProps} />
      ) : (
        <MeetingsDayDialog
          open={selection.isPicked}
          onClose={() =>
            setSelection((current) => ({ ...current, isPicked: false }))
          }
          isListOpen={selection.isListOpen}
          onOpenMeeting={(meetingId) =>
            setSelection((current) => ({
              ...current,
              meetingId,
              isListOpen: false,
            }))
          }
          onBackToList={() =>
            setSelection((current) => ({ ...current, isListOpen: true }))
          }
          {...dayProps}
        />
      )}
    </section>
  );
}
