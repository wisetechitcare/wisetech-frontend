import { safeJsonParse } from '@utils/safeJson';
import { T as UiTokens } from '@app/modules/common/components/ui/tokens';
import { useEffect, useRef, useState } from 'react';
import { parseWorkingDays } from '@utils/workingDays';
import { FormDialog } from '@/ds/patterns/form-dialog';
import { PartyPopper, Plus } from 'lucide-react';

import dayjs from 'dayjs';
import FullCalendar from '@fullcalendar/react-v6';
import dayGridPlugin from '@fullcalendar/daygrid';
import interactionPlugin from '@fullcalendar/interaction';
import multiMonthPlugin from '@fullcalendar/multimonth';
import type { EventApi, MoreLinkArg, MoreLinkSimpleAction } from '@fullcalendar/core';
import enGbLocale from '@fullcalendar/core/locales/en-gb';
import { PageTitle } from '@metronic/layout/core';
import { fetchBranchById, fetchConfiguration, fetchPublicHolidays } from '@services/company';
import { fetchCalendarEvents } from '@services/calendar';
import { successConfirmation } from '@utils/modal';
import { useSelector } from 'react-redux';
import { RootState } from '@redux/store';
import PublicHoliday from '@app/pages/company/PublicHoliday';
import { KTIcon } from '@metronic/helpers';
import ApplyLeave from './attendance/personal/views/my-leaves/ApplyLeave';
import './CustomCalendar.premium.css';
import MeetingDialog from './MeetingDialog';
import SmartAvatar from '@app/modules/common/components/SmartAvatar';
import { Badge } from '@/ds/ui/badge';
import { Button } from '@/ds/ui/button';
import { hasPermission } from '@utils/authAbac';
import { permissionConstToUseWithHasPermission, resourceNameMapWithCamelCase } from '@constants/statistics';
import { fetchAllUsers } from '@services/users';
import { fetchAllEmployees, getMeetings } from '@services/employee';
import { 
  SHOW_BIRTHDAYS_INTERNAL, 
  SHOW_BIRTHDAYS_INTERNAL_INACTIVE,
  SHOW_BIRTHDAYS_EXTERNAL, 
  SHOW_ANNIVERSARIES_INTERNAL,
  SHOW_ANNIVERSARIES_INTERNAL_INACTIVE,
  SHOW_ANNIVERSARIES_EXTERNAL,
  SHOW_MARRIAGE_ANNIVERSARY_INTERNAL,
  SHOW_MARRIAGE_ANNIVERSARY_INTERNAL_INACTIVE,
  SHOW_MARRIAGE_ANNIVERSARY_EXTERNAL,
  SHOW_SATURDAY_ON_CALENDAR,
  SHOW_SUNDAY_ON_CALENDAR,
  SHOW_MEETINGS_ON_CALENDAR,
  SHOW_HOLIDAYS_ON_CALENDAR
} from '@constants/configurations-key';
import { getUpcomingContactsBirthdays } from '@services/companies';
import BirthdayCardDialog from '@pages/employee/components/birthdaycard/BirthdayCardDialog';
import { fetchColorAndStoreInSlice } from '@utils/file';
import PeriodNavigator from '@app/modules/common/components/PeriodNavigator';
import PeriodTabs from '@app/modules/common/components/PeriodTabs';
import { useLocation, useNavigate } from 'react-router-dom';
import { getTimeTokens } from '@utils/timeFormat';
import {
    ALL_DAY_EVENT_TYPES,
    PERSON_EVENT_TYPES,
    PersonAudience,
    PersonDateKind,
    WORKSPACE_LEGEND_KEYS,
} from '@/lib/constants/calendar/workspace-event-type';
import {
    buildWorkspaceEvents,
    eventsOn,
    evDateOf,
    evType,
    meetingOf,
    type WorkspaceEvent,
    type WorkspaceEventConfig,
    type WorkspaceMeeting,
} from './calendar/workspace/workspace-events';
import WorkspaceDayPanel, { Ico, resolveAvatarUrl, type BirthdayCardTarget } from './calendar/workspace/WorkspaceDayPanel';
import WorkspaceMorePopover, { type WorkspaceMoreDay } from './calendar/workspace/WorkspaceMorePopover';
import WorkspaceSummaryCards from './calendar/workspace/WorkspaceSummaryCards';

// View options shown in the shared PeriodTabs (same control used app-wide).
const CALENDAR_VIEW_OPTIONS = [
    { label: 'Day', value: 'dayGridDay' },
    { label: 'Week', value: 'dayGridWeek' },
    { label: 'Month', value: 'dayGridMonth' },
    { label: 'Year', value: 'multiMonthYear' },
];

const calendarBreadcrumbs = [
    {
        title: 'Employees',
        path: '/employees',
        isSeparator: false,
        isActive: false,
    },
    {
        title: '',
        path: '',
        isSeparator: true,
        isActive: false,
    },
]

function CustomCalendar() {
    const employeeId = useSelector((state: RootState) => state.employee.currentEmployee.id);
    // Who may issue a birthday card. Admin only, by request: a card is the company
    // wishing someone publicly, so who sends one is an HR call. `/birthday-card`
    // enforces the same thing server-side — this only decides whether the button draws.
    const isAdmin = useSelector((state: RootState) => state?.auth?.currentUser?.isAdmin);
    const branchId = useSelector((state:RootState)=>state?.employee?.currentEmployee?.branchId);  
    // const weekendColor =  useSelector((state:RootState) => state?.customColors?.attendanceCalendar?.weekendColor);
    const birthdaysColor = useSelector((state:RootState) => state?.customColors?.momentsThatMatter?.birthdaysColor);  
    const anniversariesColor = useSelector((state:RootState) => state?.customColors?.momentsThatMatter?.anniversariesColor);  


    const currentUser = useSelector((state: RootState) => state.auth.currentUser);
    const dateOfBirth = currentUser?.dateOfBirth;
    const currentEmployee = useSelector((state: RootState) => state.employee.currentEmployee);
    const anniversaryDate = currentEmployee?.anniversary;
    const dateOfJoining = currentEmployee?.dateOfJoining;
    const [holidays, setHolidays] = useState<WorkspaceEvent[]>([]);
    // console.log("hodlidays","holidays =>",holidays)
    const [calendarEvents, setCalendarEvents] = useState<WorkspaceEvent[]>([]);
    // console.log("calendarEvents=>",calendarEvents)
    const [meetings, setMeetings] = useState<WorkspaceMeeting[]>([]);
    /** The birthday event a card is open for, or null. */
    const [birthdayCardTarget, setBirthdayCardTarget] = useState<BirthdayCardTarget | null>(null);
    // Legend categories currently hidden from the calendar. Persisted so the
    // user's on/off choices survive reloads.
    const [hiddenCats, setHiddenCats] = useState<Set<string>>(() => {
        try {
            const saved = JSON.parse(localStorage.getItem('wt_calendar_hidden_cats') || '[]');
            // Keys the legend no longer has (it used to store bare event types) are
            // dropped: a stale entry hides nothing but keeps "Show All" permanently lit.
            const list: string[] = Array.isArray(saved) ? saved : [];
            return new Set(list.filter((key) => WORKSPACE_LEGEND_KEYS.has(key)));
        } catch { return new Set(); }
    });
    const [showOptionsModal, setShowOptionsModal] = useState(false);
    const [showHolidayForm, setShowHolidayForm] = useState(false);
    const [showMeetingsForm, setShowMeetingsForm] = useState(false);
    const [showLeaveRequestForm, setShowLeaveRequestForm] = useState(false);
    const [holidayRefresh, setHolidayRefresh] = useState(false);
    const [selectedDateTimeInfo, setSelectedDateTimeInfo] = useState<{ startStr: string } | undefined>(undefined);
    const calendarRef = useRef<FullCalendar | null>(null);
    const [currentYear, setCurrentYear] = useState(new Date().getFullYear() + '');
    // console.log("currentYear => =>",currentYear)
    const [selectedViewForCalendar, setSelectedViewForCalendar] = useState('dayGridMonth');
    // Title shown in the shared PeriodNavigator (e.g. "July 2026"). Kept in sync
    // with FullCalendar via datesSet.
    const [periodTitle, setPeriodTitle] = useState('');
    // Anchor for PeriodNavigator click-to-jump (calendar's current date as YYYY-MM-DD).
    const [periodPickValue, setPeriodPickValue] = useState(dayjs().format('YYYY-MM-DD'));
    const [selectedStartDate, setSelectedStartDate] = useState('');
    const [selectedEndDate, setSelectedEndDate] = useState('');
    const [maxColumns, setMaxColumns] = useState(2);
    // Day selected in the right-hand detail panel (independent of the create flow).
    const [panelDate, setPanelDate] = useState<Date>(new Date());
    // Below this width the day-detail panel (.mrd-panel) stops being an
    // always-stacked block and becomes an on-demand bottom sheet instead —
    // otherwise its five sections (timeline/create/upcoming/quick actions/
    // legend) would dump a very long scroll between the calendar and the
    // bento cards on every phone. Matches the existing 760px CSS breakpoint.
    const [isMobile, setIsMobile] = useState(false);
    const [panelSheetOpen, setPanelSheetOpen] = useState(false);
    // What the mobile bottom sheet is showing: the tapped day, or the filters.
    // On tablet+ the rail shows both at once and this is ignored.
    const [mobileFilters, setMobileFilters] = useState(false);
    // Set when a single event chip was clicked — the panel then shows just that
    // event instead of the whole day. Cleared by any day-level navigation.
    const [focusedEvent, setFocusedEvent] = useState<WorkspaceEvent | null>(null);
    const [moreDay, setMoreDay] = useState<WorkspaceMoreDay | null>(null);
    const [isMoreDayOpen, setIsMoreDayOpen] = useState<boolean>(false);
    const location = useLocation();
    const navigate = useNavigate();

       useEffect(() => {
            fetchColorAndStoreInSlice();
        }, []);
    

    // Drive FullCalendar from the shared Period toolbar controls.
    const handleViewChangeByValue = (value: string) => {
        setSelectedViewForCalendar(value);
        calendarRef?.current?.getApi()?.changeView(value);
    };
    const handlePrevPeriod = () => calendarRef?.current?.getApi()?.prev();
    const handleNextPeriod = () => calendarRef?.current?.getApi()?.next();
    const handleCloseHolidayForm = () => {
        setShowHolidayForm(false);
    };

    const handleShowHolidayForm = () => {
        setShowHolidayForm(true);
    };
    const handleCloseLeaveRequestForm = () => {
        setShowLeaveRequestForm(false);
    };

    const handleDateSelect = (selectInfo: any) => {
        setSelectedDateTimeInfo(selectInfo);
        showDay(new Date(selectInfo.startStr));
    };

    const handleShowLeaveRequestForm = () => {
        setShowLeaveRequestForm(true);
        setShowOptionsModal(false);
    };

    const handleCloseMeetingForm = () => {
        setShowMeetingsForm(false);
    };

    const handleshowMeetingForm = () => {
        setShowMeetingsForm(true);
        setShowOptionsModal(false);
    };

    const handleDatesSet = (e: any) => {
        setSelectedStartDate(e?.startStr);
        setSelectedEndDate(e?.endStr);
        const calendarApi = e?.view?.calendar || calendarRef.current?.getApi();
        if (!calendarApi) return;
        const currentYear = calendarApi.getDate().getFullYear();
        setCurrentYear(currentYear + "");
        setPeriodTitle(e?.view?.title || calendarApi.view?.title || "");
        setSelectedViewForCalendar(e?.view?.type || calendarApi.view?.type || selectedViewForCalendar);
        setPeriodPickValue(dayjs(calendarApi.getDate()).format('YYYY-MM-DD'));
    };

    useEffect(() => {
        async function getData() {
          if (!employeeId || !branchId) return;

          // Everyone else's birthdays / work / marriage anniversaries need People Read
          // (or Calendar Write for HR managing the board). Calendar Read alone is only
          // enough for this person's own dates from their profile.
          const canSeeOthersMoments =
            hasPermission(
              resourceNameMapWithCamelCase.employee,
              permissionConstToUseWithHasPermission.readOthers,
            )
            || hasPermission(
              resourceNameMapWithCamelCase.holiday,
              permissionConstToUseWithHasPermission.editOthers,
            );
      
          // Fetch data sequentially with individual await statements
          const holidaysRes = await fetchPublicHolidays(currentYear, "India").catch(() => null);
          const publicHolidays = holidaysRes?.data?.publicHolidays || [];
          
          const branchRes = await fetchBranchById(branchId).catch(() => null);
          const calendarRes = await fetchCalendarEvents(employeeId).catch(() => ({ data: { calendarEvents: [] } }));
          const [
            allUsers,
            showBirthdaysInternalRes,
            showBirthdaysInternalInactiveRes,
            showBirthdaysExternalRes,
            showAnniversariesInternalRes,
            showAnniversariesInternalInactiveRes,
            showAnniversariesExternalRes,
            showMarriageAnnyInternalRes,
            showMarriageAnnyInternalInactiveRes,
            showMarriageAnnyExternalRes,
            showSaturdayRes,
            showSundayRes,
            showMeetingsRes,
            showHolidaysRes,
            allEmployeeDateOfjoining,
            meetingsRes
          ] = await Promise.all([
            // Company-wide roster for moments — skipped when this person may only see their own.
            canSeeOthersMoments
              ? fetchAllUsers().catch(() => ({ data: { users: [] } }))
              : Promise.resolve({ data: { users: [] } }),
            // A not-yet-configured module makes the GET endpoint respond 400. Catch each
            // config request so one missing module can't reject the whole batch and blank
            // out birthdays / anniversaries / meetings / weekends on the calendar. A null
            // result simply parses to `{}` (defaults) downstream.
            fetchConfiguration(SHOW_BIRTHDAYS_INTERNAL).catch(() => null),
            fetchConfiguration(SHOW_BIRTHDAYS_INTERNAL_INACTIVE).catch(() => null),
            fetchConfiguration(SHOW_BIRTHDAYS_EXTERNAL).catch(() => null),
            fetchConfiguration(SHOW_ANNIVERSARIES_INTERNAL).catch(() => null),
            fetchConfiguration(SHOW_ANNIVERSARIES_INTERNAL_INACTIVE).catch(() => null),
            fetchConfiguration(SHOW_ANNIVERSARIES_EXTERNAL).catch(() => null),
            fetchConfiguration(SHOW_MARRIAGE_ANNIVERSARY_INTERNAL).catch(() => null),
            fetchConfiguration(SHOW_MARRIAGE_ANNIVERSARY_INTERNAL_INACTIVE).catch(() => null),
            fetchConfiguration(SHOW_MARRIAGE_ANNIVERSARY_EXTERNAL).catch(() => null),
            fetchConfiguration(SHOW_SATURDAY_ON_CALENDAR).catch(() => null),
            fetchConfiguration(SHOW_SUNDAY_ON_CALENDAR).catch(() => null),
            fetchConfiguration(SHOW_MEETINGS_ON_CALENDAR).catch(() => null),
            fetchConfiguration(SHOW_HOLIDAYS_ON_CALENDAR).catch(() => null),
            canSeeOthersMoments
              ? fetchAllEmployees(true).catch(() => ({ data: { employees: [] } }))
              : Promise.resolve({ data: { employees: [] } }),
            getMeetings(employeeId).catch(() => [])
          ]);
          const parsedConfig = (res: any) => safeJsonParse(res?.data?.configuration?.configuration || '{}');
          const bdayInt = parsedConfig(showBirthdaysInternalRes);
          const bdayIntInactive = parsedConfig(showBirthdaysInternalInactiveRes);
          const bdayExt = parsedConfig(showBirthdaysExternalRes);
          const annyInt = parsedConfig(showAnniversariesInternalRes);
          const annyIntInactive = parsedConfig(showAnniversariesInternalInactiveRes);
          const annyExt = parsedConfig(showAnniversariesExternalRes);
          const marriageInt = parsedConfig(showMarriageAnnyInternalRes);
          const marriageIntInactive = parsedConfig(showMarriageAnnyInternalInactiveRes);
          const marriageExt = parsedConfig(showMarriageAnnyExternalRes);
          const saturdayCfg = parsedConfig(showSaturdayRes);
          const sundayCfg = parsedConfig(showSundayRes);
          const meetingsCfg = parsedConfig(showMeetingsRes);
          const holidaysCfg = parsedConfig(showHolidaysRes);

          const eventConfig: WorkspaceEventConfig = {
            people: {
              [PersonDateKind.BIRTHDAY]: {
                [PersonAudience.ACTIVE]: { enabled: bdayInt.enabled ?? bdayInt.showBirthdaysInternal ?? true, color: bdayInt.color || birthdaysColor || '#E91E63', icon: bdayInt.icon },
                [PersonAudience.INACTIVE]: { enabled: bdayIntInactive.enabled ?? false, color: bdayIntInactive.color || '#E91E63', icon: bdayIntInactive.icon },
                [PersonAudience.EXTERNAL]: { enabled: bdayExt.enabled ?? bdayExt.showBirthdaysExternal ?? false, color: bdayExt.color || '#0288d1', icon: bdayExt.icon },
              },
              [PersonDateKind.ANNIVERSARY]: {
                [PersonAudience.ACTIVE]: { enabled: annyInt.enabled ?? annyInt.showAnniversariesInternal ?? true, color: annyInt.color || anniversariesColor || '#9C27B0', icon: annyInt.icon },
                [PersonAudience.INACTIVE]: { enabled: annyIntInactive.enabled ?? false, color: annyIntInactive.color || '#9C27B0', icon: annyIntInactive.icon },
                [PersonAudience.EXTERNAL]: { enabled: annyExt.enabled ?? annyExt.showAnniversariesExternal ?? false, color: annyExt.color || '#f57c00', icon: annyExt.icon },
              },
              [PersonDateKind.MARRIAGE]: {
                [PersonAudience.ACTIVE]: { enabled: marriageInt.enabled ?? true, color: marriageInt.color || '#E64980', icon: marriageInt.icon },
                [PersonAudience.INACTIVE]: { enabled: marriageIntInactive.enabled ?? false, color: marriageIntInactive.color || '#E64980', icon: marriageIntInactive.icon },
                [PersonAudience.EXTERNAL]: { enabled: marriageExt.enabled ?? false, color: marriageExt.color || '#AE3EC9', icon: marriageExt.icon },
              },
            },
            saturday: { enabled: saturdayCfg.enabled ?? false, color: saturdayCfg.color || '#FFB300', icon: saturdayCfg.icon },
            sunday: { enabled: sundayCfg.enabled ?? false, color: sundayCfg.color || '#F44336', icon: sundayCfg.icon },
            meetings: { enabled: meetingsCfg.enabled ?? true, color: meetingsCfg.color || '#2196F3', icon: meetingsCfg.icon },
            // Holidays default ON when never configured — they always showed historically.
            holidays: { enabled: holidaysCfg.enabled ?? true, color: holidaysCfg.color, icon: holidaysCfg.icon },
          };
          const { people } = eventConfig;

          const meetingsData = meetingsRes?.data?.meetings || meetingsRes?.meetings || meetingsRes?.data || meetingsRes || [];
          const finalMeetingsData = Array.isArray(meetingsData) ? meetingsData : [];
          setMeetings(finalMeetingsData);

          // External contacts are company-wide moments — same gate as colleagues.
          let allContacts: any[] = [];
          if (
            canSeeOthersMoments
            && (people.birthday.external.enabled || people.anniversary.external.enabled || people.marriage.external.enabled)
          ) {
            try {
              const contactsRes = await getUpcomingContactsBirthdays(`${currentYear}-01-01`, `${currentYear}-12-31`);
              allContacts = contactsRes?.allContacts || [];
            } catch (err) {
              console.error("Error fetching contacts birthdays:", err);
            }
          }

          const built = buildWorkspaceEvents(
            {
              year: Number(currentYear),
              publicHolidays,
              workingDays: parseWorkingDays(branchRes?.data?.branch?.workingAndOffDays),
              calendarRows: calendarRes?.data?.calendarEvents || [],
              users: allUsers?.data?.users || [],
              employees: allEmployeeDateOfjoining?.data?.employees || [],
              contacts: allContacts,
              meetings: finalMeetingsData,
              own: {
                userId: currentUser?.id,
                name: [currentUser?.firstName, currentUser?.lastName].filter(Boolean).join(' ').trim(),
                avatar: currentEmployee?.avatar || null,
                dateOfBirth,
                dateOfJoining,
                marriageDate: anniversaryDate,
              },
            },
            eventConfig,
          );
          setHolidays(built.holidays);
          setCalendarEvents(built.calendarEvents);
        }
      
        getData().catch((err) => {
          console.error('Failed to load calendar events:', err);
        });

        // console.log("=> => =>",currentYear, employeeId, branchId, dateOfBirth, anniversaryDate, holidayRefresh)
      }, [currentYear, employeeId, branchId, dateOfBirth, dateOfJoining, anniversaryDate, holidayRefresh, currentUser?.id, currentUser?.firstName, currentUser?.lastName, currentEmployee?.avatar]);

    function handleDayCellClassNames(arg: any) {
        const classNamesToAdd = [];
        if (arg.date.toDateString() === new Date().toDateString()) {
            classNamesToAdd.push('today-highlight');
        }
        return classNamesToAdd;
    }

    useEffect(() => {
        const updateColumns=() => {
            if(window.innerWidth < 768){
                setMaxColumns(1);
            }
            else {
                setMaxColumns(2);
            }
            setIsMobile(window.innerWidth <= 760);
        }
        updateColumns();
        window.addEventListener('resize', updateColumns);
        return () => window.removeEventListener('resize', updateColumns);
    }, []);

    /* Landed here from the mobile bottom-nav "+" quick-actions sheet — open the
       "Select Event Type" chooser on today straight away, and clear the nav state
       so a back/forward or refresh doesn't re-trigger it. Reads the width live
       rather than through `isMobile`: that state is still false on this first
       commit (its own effect above has run, but this render closed over the old
       value), and on a phone the chooser lives inside the bottom sheet. */
    useEffect(() => {
        if ((location.state as any)?.quickAction !== 'newEvent') return;
        setSelectedDateTimeInfo({ startStr: dayjs().format('YYYY-MM-DD') } as any);
        setShowOptionsModal(true);
        if (window.innerWidth <= 760) { setMobileFilters(false); setPanelSheetOpen(true); }
        navigate(location.pathname, { replace: true, state: {} });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // Lock background scroll while the mobile day-detail sheet is open, and
    // let Escape close it (the same affordance the backdrop/close button give).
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

    /* -----------------------------------------------------------------
       Derived, presentation-only data. Built entirely from state that is
       already fetched above (holidays / calendarEvents / meetings), so the
       premium panel + cards stay perfectly in sync with the calendar.
       ----------------------------------------------------------------- */
    const mergedEvents = [...holidays, ...calendarEvents];

    /**
     * The legend row an event belongs to.
     *
     * Person events carry an explicit `filterKey` because they split three ways
     * (internal active / internal inactive / external) while sharing one `type`;
     * anything without one falls back to its bare type.
     */
    const evFilterKey = (e: any): string => e.extendedProps?.filterKey || evType(e);
    // Events currently visible after applying the legend visibility toggles.
    const visibleEvents = mergedEvents.filter((e) => !hiddenCats.has(evFilterKey(e)));
    const toggleCat = (types: string[]) => setHiddenCats((prev) => {
        const next = new Set(prev);
        const allHidden = types.every((t) => next.has(t));
        types.forEach((t) => (allHidden ? next.delete(t) : next.add(t)));
        localStorage.setItem('wt_calendar_hidden_cats', JSON.stringify(Array.from(next)));
        return next;
    });
    const showAllCats = () => {
        localStorage.setItem('wt_calendar_hidden_cats', '[]');
        setHiddenCats(new Set());
    };

    /* Distinct configured category icons present on a given day. An event only
       carries an `icon` (in extendedProps) when that category has one selected
       in its "Configure …" modal, so we simply skip events without one. Icons
       are de-duplicated per category, so a day with e.g. a birthday + an
       anniversary shows the two icons side by side. */
    const iconsOn = (d: Date): string[] => {
        const seen = new Set<string>();
        const out: string[] = [];
        eventsOn(visibleEvents, d).forEach((e) => {
            const ic: string | undefined = e?.extendedProps?.icon;
            if (ic && !seen.has(ic)) { seen.add(ic); out.push(ic); }
        });
        return out;
    };
    const renderDayIcon = (icon: string, i: number) => (
        icon.startsWith('kt:')
            ? <span className="mrd-daybadge" key={i}><KTIcon iconName={icon.slice(3)} className="mrd-daybadge__kt" /></span>
            : <img className="mrd-daybadge mrd-daybadge__img" src={icon} alt="" key={i} />
    );
    // Rendered into FullCalendar's day-number anchor; the icon cluster is
    // absolutely positioned to the bottom-right of the cell frame via CSS.
    const renderDayCellContent = (arg: any) => {
        const vt: string = arg?.view?.type || '';
        const icons = vt.startsWith('multiMonth') ? [] : iconsOn(arg.date);   // skip the tiny year-view cells
        return (
            <>
                {arg.dayNumberText}
                {icons.length > 0 && (
                    <span className="mrd-daybadges">
                        {icons.slice(0, 4).map((ic, i) => renderDayIcon(ic, i))}
                        {icons.length > 4 && (
                            <Badge variant="secondary" className="mrd-daybadge mrd-daybadge__more">
                                +{icons.length - 4}
                            </Badge>
                        )}
                    </span>
                )}
            </>
        );
    };

    // The sheet is one surface with two modes — every day entry point resets it
    // to the day view so the filters never show up where they weren't asked for.
    const openDaySheet = () => { setMobileFilters(false); setPanelSheetOpen(true); };

    /* Two ways into the panel, deliberately different: tapping a day cell shows
       everything on that day, tapping one event chip narrows to that event.
       `focusedEvent` is what separates them; anything that moves off the day
       clears it. */
    const showDay = (d: Date) => { setFocusedEvent(null); setPanelDate(d); if (isMobile) openDaySheet(); };

    /**
     * A MEETING leaves this screen; everything else stays on it.
     *
     * The panel can describe a birthday or a holiday completely — a name and a date is the
     * whole record. A meeting is not like that: it has a roster, an agenda, a link, time to
     * log against it and an organizer who may need to move it, and none of that fits a chip.
     * So a meeting chip goes to the Meetings tab, which is the screen that owns all of it.
     *
     * The date rides along because the tab opens on the current month by default, and a
     * meeting clicked in November is not on it.
     *
     * The tab is a PATH segment (see `hooks/useTabRoute`), not `?tab=`, and it is written as
     * one here rather than left to the hook's legacy `?tab=` rewrite — that rewrite only fires
     * when the path names no tab, and this screen is reached at `/employees/calendar/calendar`
     * too (after the user clicks back onto the Calendar tab, which is precisely the re-click
     * case that has to keep working). The path is spelled out because the Meetings tab exists
     * on that one page; this component is only ever mounted as its Calendar tab.
     */
    const openMeetingsTab = (startIso: string) => {
        const params = new URLSearchParams(location.search);
        params.delete('tab');
        params.set('date', dayjs(startIso).format('YYYY-MM-DD'));
        navigate({ pathname: '/employees/calendar/meetings', search: params.toString() });
    };

    const showEvent = (e: any) => {
        const meeting = meetingOf(e);
        if (meeting) { openMeetingsTab(meeting.startDate); return; }
        setFocusedEvent(e); setPanelDate(new Date(evDateOf(e))); if (isMobile) openDaySheet();
    };
    const openMoreDay = (info: MoreLinkArg) => {
        setMoreDay({
            // FullCalendar 6 gives the day as UTC midnight, so read it back in UTC.
            date: info.date.toISOString().slice(0, 10),
            link: info.jsEvent.currentTarget as HTMLElement,
            events: info.allSegs.map(({ event }) => toWorkspaceEvent(event)),
        });
        setIsMoreDayOpen(true);
        // Any non-text value stops FullCalendar opening its own popover or changing view.
        return true as unknown as MoreLinkSimpleAction;
    };
    const openFilters = () => { setShowOptionsModal(false); setMobileFilters(true); setPanelSheetOpen(true); };
    // Filters replace the day view on mobile; on tablet+ the rail shows both.
    const sheetFilters = isMobile && mobileFilters;

    const openCreateFor = (d: Date) => {
        setSelectedDateTimeInfo({ startStr: dayjs(d).format('YYYY-MM-DD') } as any);
        setShowOptionsModal(true);
        // On mobile the "Select Event Type" chooser lives inside the day panel, which is a
        // bottom sheet translated off-screen until panelSheetOpen flips it into view — without
        // this the FAB/"New" button silently did nothing on mobile (desktop's panel is a
        // static rail with no sheet state, so it never needed this).
        if (isMobile) openDaySheet();
    };

    return (
        <>
            <div className="mrd">
                    <PageTitle breadcrumbs={calendarBreadcrumbs}>Calendar</PageTitle>

                    {/* Premium toolbar — reuses the shared PeriodTabs + PeriodNavigator
                        so behaviour stays consistent with the rest of the app. The
                        "Workspace calendar" title always sits on its own row; the view
                        tabs + date nav always share a single controls row below it, at
                        every viewport — a simpler, more predictable structure than
                        title/tabs and nav splitting left/right. */}
                    <div className="mrd-toolbar">
                        <div className="mrd-eyebrow mrd-toolbar__title">Workspace calendar</div>
                        <div className="mrd-toolbar__controls">
                            <PeriodTabs
                                value={selectedViewForCalendar}
                                options={CALENDAR_VIEW_OPTIONS}
                                onChange={handleViewChangeByValue}
                                ariaLabel="calendar view selection"
                            />
                            <span className="mrd-spacer" />
                            {/* PeriodNavigator goes width:100% on phones, so anything after it
                                is pushed to a row of its own. Pairing the two in one flex line
                                keeps the filter button beside the date instead of costing a
                                third toolbar row. */}
                            <div className="mrd-toolbar__nav">
                                <PeriodNavigator
                                    label={periodTitle}
                                    onPrevious={handlePrevPeriod}
                                    onNext={handleNextPeriod}
                                    previousTitle="Previous"
                                    nextTitle="Next"
                                    // 170px was tuned for desktop; on mobile that alone pushed the
                                    // navigator past what's left after the view tabs, wrapping it to
                                    // its own row. 108px still fits "July 2026" with room to spare
                                    // and keeps everything on one line.
                                    minWidth={isMobile ? 108 : 170}
                                    labelColor="var(--mrd-primary)"
                                    pickGranularity={
                                        selectedViewForCalendar === 'multiMonthYear' ? 'year'
                                            : selectedViewForCalendar === 'dayGridMonth' ? 'month'
                                                : 'day'
                                    }
                                    pickValue={periodPickValue}
                                    onPickDate={(v) => calendarRef?.current?.getApi()?.gotoDate(v)}
                                />
                                {/* Mobile-only. On tablet+ the same legend is always visible in the
                                    side rail, so a button for it would just be a second way in. */}
                                {isMobile && (
                                    <Button
                                        variant={hiddenCats.size ? 'tinted' : 'outline'}
                                        size="icon"
                                        className="relative"
                                        onClick={openFilters}
                                        aria-label="Filter what shows on the calendar"
                                        title="Filters"
                                    >
                                        <Ico n="filter" cls="sm" />
                                        {hiddenCats.size > 0 && <span className="mrd-btn__dot" />}
                                    </Button>
                                )}
                            </div>
                            {/* Hidden below 760px (mrd-btn--new) — on a phone the bottom nav's
                                "+" → Quick Actions → New Event lands here with the chooser
                                already open, so the compact toolbar stays uncluttered. */}
                            <Button className="mrd-btn--new" onClick={() => openCreateFor(panelDate)}>
                                <Plus data-icon="inline-start" aria-hidden />
                                New
                            </Button>
                        </div>
                    </div>


                    <div className="mrd-main">
                        {/* ---- Main calendar card (FullCalendar engine, restyled) ---- */}
                        <section className="mrd-card mrd-cal">
                            <FullCalendar
                                dayCellClassNames={(e) => handleDayCellClassNames(e)}
                                locale={enGbLocale}
                                // App standard: weeks start Monday (also set globally via configureWeekStart).
                                firstDay={1}
                                plugins={[dayGridPlugin, interactionPlugin, multiMonthPlugin]}
                                headerToolbar={false}
                                // "July 2026" vs "Jul 2026" — a few px that matter when the title
                                // sits in the same one-line row as the view tabs and the date
                                // navigator's two fixed-width icon buttons.
                                titleFormat={isMobile ? { month: 'short', year: 'numeric' } : { month: 'long', year: 'numeric' }}
                                views={{
                                    multiMonthYear: {
                                        type: "multiMonthYear",
                                        multiMonthMaxColumns: maxColumns,
                                        // 300px can exceed a 320-375px phone viewport once card
                                        // padding is subtracted, forcing horizontal scroll in Year
                                        // view. Narrower minimum on mobile keeps it in-bounds.
                                        multiMonthMinWidth: isMobile ? 250 : 300,
                                    },
                                }}
                                initialView="dayGridMonth"
                                weekends={true}
                                fixedWeekCount={false}
                                events={visibleEvents}
                                eventContent={renderEventContent}
                                dayCellContent={renderDayCellContent}
                                eventDisplay='block'
                                // A day column is only ~55px wide on a phone in Month/Week
                                // view — without a cap FullCalendar renders every event
                                // stacked full-height, which is what made cells unreadable.
                                // true = auto-fit to the cell's own height, collapsing the
                                // rest into the already-styled "+N more" popover link.
                                dayMaxEvents={true}
                                selectable={true}
                                // editable={true}
                                select={handleDateSelect}
                                dateClick={(info: any) => showDay(info.date)}
                                // Keep FullCalendar's default 1s long-press for touch selection.
                                // A 1ms delay made every finger-down start a date drag-select, so
                                // scrolling the month grid selected whatever cell you lifted off.
                                longPressDelay={1000}
                                /* Clicking a chip opens that one event. FullCalendar hands back an
                                   EventApi, not our source object, so rebuild the shape the panel
                                   renderers expect (title / start / extendedProps) — extendedProps
                                   is passed through untouched, which is where type, filterKey,
                                   user and contact live. */
                                eventClick={(info: any) => {
                                    info.jsEvent?.preventDefault();
                                    showEvent(toWorkspaceEvent(info.event));
                                }}
                                moreLinkClick={openMoreDay}
                                ref={calendarRef}
                                datesSet={handleDatesSet}
                                height={"auto"}
                                contentHeight={"auto"}
                            />
                        </section>

                        <WorkspaceMorePopover
                            day={moreDay}
                            open={isMoreDayOpen}
                            onOpenChange={setIsMoreDayOpen}
                            onShowEvent={showEvent}
                        />

                        <WorkspaceDayPanel
                            isMobile={isMobile}
                            sheetOpen={panelSheetOpen}
                            onCloseSheet={() => setPanelSheetOpen(false)}
                            showFilters={sheetFilters}
                            panelDate={panelDate}
                            onPanelDateChange={(d) => { setFocusedEvent(null); setPanelDate(d); }}
                            focusedEvent={focusedEvent}
                            onClearFocus={() => setFocusedEvent(null)}
                            events={visibleEvents}
                            chooserOpen={showOptionsModal}
                            chooserDate={selectedDateTimeInfo?.startStr}
                            onCloseChooser={() => setShowOptionsModal(false)}
                            onCreateHoliday={() => { setShowOptionsModal(false); handleShowHolidayForm(); }}
                            onCreateLeave={handleShowLeaveRequestForm}
                            onCreateMeeting={handleshowMeetingForm}
                            onCreateEvent={openCreateFor}
                            onShowEvent={showEvent}
                            onOpenMeeting={openMeetingsTab}
                            hiddenCats={hiddenCats}
                            onToggleCats={toggleCat}
                            onShowAllCats={showAllCats}
                            canIssueBirthdayCard={!!isAdmin}
                            onBirthdayCard={setBirthdayCardTarget}
                        />
                    </div>

            {/* Holiday Form Modal */}
            <FormDialog
                open={showHolidayForm}
                onOpenChange={(open) => {
                    if (!open) handleCloseHolidayForm();
                }}
                title="Create New Holiday"
                description="Add a public holiday on the selected day"
                icon={<PartyPopper aria-hidden />}
                size="lg"
            >
                <PublicHoliday
                    onClose={() => { setShowHolidayForm(false); }}
                    setShowNewHolidayForm={undefined}
                    selectedDateTimeInfo={selectedDateTimeInfo}
                    setRefetch={setHolidayRefresh}
                    sendNotification={() => successConfirmation('Holiday added.')}
                />
            </FormDialog>

            {/* Create Leave Request — the shared canonical ApplyLeave modal (apply mode), pre-selected
                to the clicked calendar day. It owns its own card chrome, so we provide the backdrop. */}
            {showLeaveRequestForm && (
                <div data-wt-control="backdrop"
                    onClick={(e) => { if (e.target === e.currentTarget) handleCloseLeaveRequestForm(); }}
                    style={{
                        position: 'fixed', inset: 0, zIndex: 1050, background: 'rgba(15,23,42,.45)', display: 'flex',
                        alignItems: (typeof window !== 'undefined' && window.innerWidth < 768) ? 'flex-end' : 'center',
                        justifyContent: 'center', padding: (typeof window !== 'undefined' && window.innerWidth < 768) ? 0 : 24, overflowY: 'auto',
                    }}
                >
                    <ApplyLeave mode="apply" initialDate={selectedDateTimeInfo?.startStr?.slice(0, 10)} onClose={handleCloseLeaveRequestForm} />
                </div>
            )}

                    {/* The SAME form the task dialog's "Meeting" choice opens — one body, one
                        look, one set of rules. It was a react-bootstrap modal wrapping a
                        differently-styled form, so scheduling a meeting from here and from the
                        board looked like two different products. */}
                    <MeetingDialog
                        open={showMeetingsForm}
                        onClose={handleCloseMeetingForm}
                        selectedDateTimeInfo={selectedDateTimeInfo}
                    />
                <WorkspaceSummaryCards
                    events={mergedEvents}
                    visibleEvents={visibleEvents}
                    meetings={meetings}
                    holidays={holidays}
                    year={currentYear}
                    onOpenMeeting={openMeetingsTab}
                />
            </div>

            {/* Mounted once for the whole calendar rather than per row: one open card at
                a time, and the rail re-renders on every day change. */}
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

const toWorkspaceEvent = (event: EventApi): WorkspaceEvent => ({
    title: event.title,
    start: event.start ?? undefined,
    color: event.backgroundColor,
    extendedProps: event.extendedProps as WorkspaceEvent['extendedProps'],
});

function renderEventContent(eventInfo: any) {
    const ev = eventInfo.event;
    const type: string = ev.extendedProps?.type || (ev.allDay ? 'holiday' : 'event');
    const dotColor = ev.backgroundColor || eventInfo.backgroundColor || UiTokens.color.brand;

    // Mobile Month/Week previously collapsed events to bare color dots; now every
    // viewport renders the same pill — the title wraps (.mrd-ev__t) and the cell
    // grows to fit (height:auto on the calendar), so the text stays readable even
    // in a narrow phone column.

    let time = '';
    if (ev.start && !ev.allDay && !ALL_DAY_EVENT_TYPES.includes(type)) {
        const d = dayjs(ev.start);
        if (d.isValid() && d.format('HH:mm') !== '00:00') time = d.format(getTimeTokens().TIME);
    }

    const isProfileEvent = PERSON_EVENT_TYPES.includes(type);
    let avatarNode = null;
    // Short mobile title: on a phone the pill tint already says birthday vs
    // anniversary, so just the person's name is what's actually relevant —
    // "Aslam Patel" instead of "Aslam Patel's Work Anniversary". Rendered
    // alongside the full title and toggled purely in CSS (≤760px media block).
    let shortTitle = '';
    if (isProfileEvent) {
        const user = ev.extendedProps?.user;
        const contact = ev.extendedProps?.contact;
        const name = user?.name || contact?.name || ev.title || '';
        const imageUrl = user?.avatar || contact?.profilePhoto || null;
        const id = user?.id || contact?.id || null;
        shortTitle = name;

        avatarNode = (
            // .mrd-ev__ava is a CSS hook: on phones the leading avatar is hidden
            // (the pill tint already signals the event type) so the whole ~50px
            // column width goes to the title text — see the ≤760px media block.
            <span className='mrd-ev__ava'>
                <SmartAvatar
                    name={name}
                    id={id}
                    imageUrl={resolveAvatarUrl(imageUrl)}
                    size={18}
                    shape="circle"
                    imageFit="cover"
                />
            </span>
        );
    } else {
        avatarNode = <span className='mrd-ev__dot' style={{ background: dotColor }} />;
    }

    return (
        <div 
            className='fullcalendar__event__wrapper'
            style={{
                ['--event-bg' as any]: `color-mix(in srgb, ${dotColor} 12%, transparent)`,
                ['--event-border' as any]: `color-mix(in srgb, ${dotColor} 20%, transparent)`,
                ['--event-hover-bg' as any]: `color-mix(in srgb, ${dotColor} 20%, transparent)`
            }}
        >
            {avatarNode}
            {time && <span className='mrd-ev__time'>{time}</span>}
            {/* Short variant first so the CSS can hide the full one that follows
                it (adjacent-sibling selector) — no JS viewport checks needed. */}
            <span className='mrd-ev__t'>
                {shortTitle && shortTitle !== ev.title && (
                    <span className='mrd-ev__t--short'>{shortTitle}</span>
                )}
                <span className='mrd-ev__t--full'>{ev.title}</span>
            </span>
        </div>
    );
}

export default CustomCalendar;