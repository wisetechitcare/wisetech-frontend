import type { DatesSetInfo, EventApi } from '@fullcalendar/react';
import { PartyPopper, Plus, TriangleAlert } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useSelector } from 'react-redux';
import { useLocation, useNavigate } from 'react-router-dom';

import ApplyLeave from './attendance/personal/views/my-leaves/ApplyLeave';
import WorkspaceDayPanel, { Ico, resolveAvatarUrl, type BirthdayCardTarget } from './calendar/workspace/WorkspaceDayPanel';
import { matchesLegendKey, WorkspaceLegend } from './calendar/workspace/WorkspaceLegend';
import WorkspaceSummaryCards from './calendar/workspace/WorkspaceSummaryCards';
import MeetingDialog from './MeetingDialog';
import PublicHoliday from '@/app/pages/company/PublicHoliday';
import BirthdayCardDialog from '@/app/pages/employee/components/birthdaycard/BirthdayCardDialog';
import Button from '@/components/common/button/Button';
import IconButton from '@/components/common/button/IconButton';
import { EventCalendar } from '@/ds/patterns/event-calendar';
import { FormDialog } from '@/ds/patterns/form-dialog';
import { Alert, AlertAction, AlertDescription } from '@/ds/ui/alert';
import { DynamicIcon } from '@/ds/ui/dynamic-icon';
import { SmartAvatar } from '@/ds/ui/smart-avatar';

import { ButtonSize, ButtonVariant } from '@/components/common/button/button-variants';
import { useIsMobile } from '@/ds/hooks/use-mobile';
import { toneStyle } from '@/ds/lib/tone';
import { useWorkspaceCalendarData } from '@/hooks/calendar/use-workspace-calendar-data';
import { PERSON_EVENT_TYPES, WORKSPACE_LEGEND_KEYS, WorkspaceEventType } from '@/lib/constants/calendar/workspace-event-type';
import { MeetingLinkParam } from '@/lib/constants/meetings/meeting-link';
import { evDateOf, evType, meetingOf, type WorkspaceEvent, type WorkspaceMeeting, yearsToLoad } from '@/lib/utils/calendar/workspace-events';
import type { RootState } from '@/redux/store';
import { toWireDate } from '@/utils/dateFormats';
import { successConfirmation } from '@/utils/modal';
import './CustomCalendar.premium.css';

const HIDDEN_CATEGORIES_KEY = 'wt_calendar_hidden_cats';
/** Same width as the 760px rules in the stylesheet. */
const SHEET_QUERY = '(max-width: 760px)';

const readHiddenCategories = (): Set<string> => {
    try {
        const saved = JSON.parse(localStorage.getItem(HIDDEN_CATEGORIES_KEY) || '[]');
        const keys: string[] = Array.isArray(saved) ? saved : [];
        // Keys the legend no longer has hide nothing but would keep "Show All" permanently lit.
        return new Set(keys.filter((key) => WORKSPACE_LEGEND_KEYS.has(key)));
    } catch {
        return new Set();
    }
};

const filterKeyOf = (event: WorkspaceEvent) => event.extendedProps?.filterKey || evType(event);
const isWeeklyOff = (event: WorkspaceEvent) => evType(event) === WorkspaceEventType.WEEKEND;

const toWorkspaceEvent = (event: EventApi): WorkspaceEvent => ({
    title: event.title,
    start: event.start ?? undefined,
    color: event.color,
    extendedProps: event.extendedProps as WorkspaceEvent['extendedProps'],
});

/** A person's photo. Anything else, a holiday among them, starts its Badge with a dot. */
const eventIcon = (event: EventApi, size: number) => {
    if (!PERSON_EVENT_TYPES.includes(evType(toWorkspaceEvent(event)))) return null;
    const { user, contact } = event.extendedProps;
    return (
        <SmartAvatar
            name={user?.name || contact?.name || event.title}
            seed={user?.id || contact?.id}
            src={resolveAvatarUrl(user?.avatar || contact?.profilePhoto)}
            size={size}
            decorative
        />
    );
};

function CustomCalendar() {
    // The server checks this too; here it only decides whether the button shows.
    const isAdmin = useSelector((state: RootState) => state?.auth?.currentUser?.isAdmin);
    const [year, setYear] = useState<number>(new Date().getFullYear());
    const [years, setYears] = useState<number[]>([year]);
    const { holidays, calendarEvents, meetings, config, hasError, reload, reloadHolidays, reloadMeetings } = useWorkspaceCalendarData(years);

    const [birthdayCardTarget, setBirthdayCardTarget] = useState<BirthdayCardTarget | null>(null);
    const [hiddenCats, setHiddenCats] = useState<Set<string>>(readHiddenCategories);
    const [legendPick, setLegendPick] = useState<string | null>(null);
    const [showOptionsModal, setShowOptionsModal] = useState<boolean>(false);
    const [showHolidayForm, setShowHolidayForm] = useState<boolean>(false);
    const [showMeetingsForm, setShowMeetingsForm] = useState<boolean>(false);
    const [showLeaveRequestForm, setShowLeaveRequestForm] = useState<boolean>(false);
    // An object: the forms opened from here read it again whenever its identity changes.
    const [selectedDateTimeInfo, setSelectedDateTimeInfo] = useState<{ startStr: string } | undefined>(undefined);
    const [panelDate, setPanelDate] = useState<Date>(new Date());
    const isMobile = useIsMobile(SHEET_QUERY);
    const [panelSheetOpen, setPanelSheetOpen] = useState<boolean>(false);
    const [mobileFilters, setMobileFilters] = useState<boolean>(false);
    // Null shows the whole day.
    const [focusedEvent, setFocusedEvent] = useState<WorkspaceEvent | null>(null);
    const location = useLocation();
    const navigate = useNavigate();

    const openDaySheet = () => { setMobileFilters(false); setPanelSheetOpen(true); };
    const openFilters = () => { setShowOptionsModal(false); setMobileFilters(true); setPanelSheetOpen(true); };

    const openCreateFor = (date: Date) => {
        setSelectedDateTimeInfo({ startStr: toWireDate(date) });
        setShowOptionsModal(true);
        if (isMobile) openDaySheet();
    };

    // From the mobile "+" menu. Clearing the state stops a refresh from opening it again.
    useEffect(() => {
        if (location.state?.quickAction !== 'newEvent') return;
        openCreateFor(new Date());
        navigate(location.pathname, { replace: true, state: {} });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    useEffect(() => {
        if (!isMobile || !panelSheetOpen) return;
        const prevOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        const onKeyDown = (e: KeyboardEvent) => { if (e.key === 'Escape') setPanelSheetOpen(false); };
        window.addEventListener('keydown', onKeyDown);
        return () => {
            document.body.style.overflow = prevOverflow;
            window.removeEventListener('keydown', onKeyDown);
        };
    }, [isMobile, panelSheetOpen]);

    const mergedEvents = useMemo(() => [...holidays, ...calendarEvents], [holidays, calendarEvents]);
    const visibleEvents = useMemo(
        () => mergedEvents.filter((event) => !hiddenCats.has(filterKeyOf(event)) && matchesLegendKey(filterKeyOf(event), legendPick)),
        [mergedEvents, hiddenCats, legendPick],
    );
    // As in Storybook, a weekly off is only its tent in the day's corner, never a badge.
    const gridEvents = useMemo(() => visibleEvents.filter((event) => !isWeeklyOff(event)), [visibleEvents]);

    // The icons set in Calendar → Configure, or their defaults, in their event's colour; a holiday has none.
    const iconsByDay = useMemo(() => {
        const days = new Map<string, Map<string, { icon: string; color?: string }>>();
        visibleEvents.forEach((event) => {
            const icon = event.extendedProps?.icon;
            if (!icon) return;
            // Weekends stay grey: they repeat on every Saturday and Sunday.
            const color = event.extendedProps?.type === WorkspaceEventType.WEEKEND ? undefined : event.color;
            const day = toWireDate(evDateOf(event));
            days.set(day, (days.get(day) ?? new Map()).set(`${icon} ${color ?? ''}`, { icon, color }));
        });
        return days;
    }, [visibleEvents]);
    const dayIcons = (date: Date) =>
        Array.from(iconsByDay.get(toWireDate(date)) ?? [], ([key, { icon, color }]) => (
            <DynamicIcon
                key={key}
                name={icon}
                className={color ? 'text-tone-strong dark:text-(--tone-ink)' : undefined}
                style={color ? toneStyle(color) : undefined}
            />
        ));

    const saveHiddenCats = (next: Set<string>) => {
        localStorage.setItem(HIDDEN_CATEGORIES_KEY, JSON.stringify(Array.from(next)));
        setHiddenCats(next);
        // The pick may have just been hidden, leaving the legend with no entry to undo it.
        setLegendPick(null);
    };
    const toggleCats = (keys: string[]) => {
        const next = new Set(hiddenCats);
        const allHidden = keys.every((key) => next.has(key));
        keys.forEach((key) => (allHidden ? next.delete(key) : next.add(key)));
        saveHiddenCats(next);
    };

    const showDay = (date: Date) => {
        setSelectedDateTimeInfo({ startStr: toWireDate(date) });
        setFocusedEvent(null);
        setPanelDate(date);
        if (isMobile) openDaySheet();
    };

    /** Opens the meeting on the Meetings tab. The path is spelled out: `useTabRoute` rewrites `?tab=` only when the path names no tab. */
    const openMeeting = (meeting: WorkspaceMeeting) => {
        const params = new URLSearchParams(location.search);
        params.delete('tab');
        params.set(MeetingLinkParam.DATE, toWireDate(meeting.startDate));
        params.set(MeetingLinkParam.MEETING, meeting.id);
        navigate({ pathname: '/employees/calendar/meetings', search: params.toString() });
    };

    const showEvent = (event: WorkspaceEvent) => {
        const meeting = meetingOf(event);
        if (meeting) { openMeeting(meeting); return; }
        setFocusedEvent(event);
        setPanelDate(new Date(evDateOf(event)));
        if (isMobile) openDaySheet();
    };

    const showYears = ({ view }: DatesSetInfo) => {
        const next = yearsToLoad(view.activeStart, view.activeEnd);
        setYear(view.currentStart.getFullYear());
        setYears((previous) => (previous.join() === next.join() ? previous : next));
    };

    const openForm = (show: (open: boolean) => void) => {
        setShowOptionsModal(false);
        show(true);
    };

    return (
        <>
            <div className="mrd">
                {hasError && (
                    <Alert variant="warning" className="mb-4">
                        <TriangleAlert aria-hidden />
                        <AlertDescription>Some events could not be loaded, so the calendar may be incomplete.</AlertDescription>
                        <AlertAction>
                            <Button variant={ButtonVariant.OUTLINE} size={ButtonSize.XS} onClick={reload}>Try again</Button>
                        </AlertAction>
                    </Alert>
                )}

                <div className="mrd-main">
                    <EventCalendar
                        events={gridEvents}
                        eventIcon={eventIcon}
                        dayIcons={dayIcons}
                        displayEventTime
                        selectable
                        select={({ start }) => showDay(start)}
                        dateClick={({ date }) => showDay(date)}
                        eventClick={({ event }) => showEvent(toWorkspaceEvent(event))}
                        datesSet={showYears}
                        legend={config && (
                            <WorkspaceLegend config={config} hiddenCats={hiddenCats} value={legendPick} onValueChange={setLegendPick} />
                        )}
                        actions={isMobile ? (
                            // The legend is always visible on a larger screen, and "New" is in the bottom nav here.
                            <IconButton
                                variant={hiddenCats.size ? ButtonVariant.TINTED : ButtonVariant.OUTLINE}
                                className="relative"
                                label="Filter what shows on the calendar"
                                icon={<><Ico n="filter" cls="sm" />{hiddenCats.size > 0 && <span className="mrd-btn__dot" />}</>}
                                onClick={openFilters}
                            />
                        ) : (
                            <Button startIcon={<Plus aria-hidden />} onClick={() => openCreateFor(panelDate)}>New</Button>
                        )}
                    />

                    <WorkspaceDayPanel
                        isMobile={isMobile}
                        sheetOpen={panelSheetOpen}
                        onCloseSheet={() => setPanelSheetOpen(false)}
                        showFilters={isMobile && mobileFilters}
                        panelDate={panelDate}
                        onPanelDateChange={(date) => { setFocusedEvent(null); setPanelDate(date); }}
                        focusedEvent={focusedEvent}
                        onClearFocus={() => setFocusedEvent(null)}
                        events={visibleEvents}
                        chooserOpen={showOptionsModal}
                        chooserDate={selectedDateTimeInfo?.startStr}
                        onCloseChooser={() => setShowOptionsModal(false)}
                        onCreateHoliday={() => openForm(setShowHolidayForm)}
                        onCreateLeave={() => openForm(setShowLeaveRequestForm)}
                        onCreateMeeting={() => openForm(setShowMeetingsForm)}
                        onCreateEvent={openCreateFor}
                        onShowEvent={showEvent}
                        onOpenMeeting={openMeeting}
                        hiddenCats={hiddenCats}
                        onToggleCats={toggleCats}
                        onShowAllCats={() => saveHiddenCats(new Set())}
                        canIssueBirthdayCard={!!isAdmin}
                        onBirthdayCard={setBirthdayCardTarget}
                    />
                </div>

                <FormDialog
                    open={showHolidayForm}
                    onOpenChange={(open) => !open && setShowHolidayForm(false)}
                    title="Create New Holiday"
                    description="Add a public holiday on the selected day"
                    icon={<PartyPopper aria-hidden />}
                    size="lg"
                >
                    <PublicHoliday
                        onClose={() => setShowHolidayForm(false)}
                        setShowNewHolidayForm={undefined}
                        selectedDateTimeInfo={selectedDateTimeInfo}
                        setRefetch={() => void reloadHolidays()}
                        sendNotification={() => successConfirmation('Holiday added.')}
                    />
                </FormDialog>

                {showLeaveRequestForm && (
                    <div
                        data-wt-control="backdrop"
                        className="fixed inset-0 z-1050 flex items-end justify-center overflow-y-auto bg-slate-900/45 md:items-center md:p-6"
                        onClick={(e) => { if (e.target === e.currentTarget) setShowLeaveRequestForm(false); }}
                    >
                        <ApplyLeave initialDate={selectedDateTimeInfo?.startStr} onClose={() => setShowLeaveRequestForm(false)} />
                    </div>
                )}

                <MeetingDialog
                    open={showMeetingsForm}
                    onClose={() => setShowMeetingsForm(false)}
                    onSaved={() => void reloadMeetings()}
                    selectedDateTimeInfo={selectedDateTimeInfo}
                />

                <WorkspaceSummaryCards
                    events={mergedEvents}
                    visibleEvents={visibleEvents}
                    meetings={meetings}
                    holidays={holidays}
                    year={year}
                    onOpenMeeting={openMeeting}
                />
            </div>

            {birthdayCardTarget && (
                <BirthdayCardDialog
                    open
                    kind={birthdayCardTarget.kind}
                    personId={birthdayCardTarget.id}
                    personName={birthdayCardTarget.name}
                    onClose={() => setBirthdayCardTarget(null)}
                />
            )}
        </>
    );
}

export default CustomCalendar;
