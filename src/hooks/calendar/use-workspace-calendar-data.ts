import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { useEffect, useMemo } from "react";
import { useSelector } from "react-redux";

import { permissionConstToUseWithHasPermission, resourceNameMapWithCamelCase } from "@/constants/statistics";
import { PersonAudience } from "@/lib/constants/calendar/workspace-event-type";
import { queryKeys } from "@/lib/queryKeys";
import { buildEventConfig, EVENT_SETTING_MODULES, type SavedEventSetting } from "@/lib/utils/calendar/workspace-event-config";
import {
  buildWorkspaceEvents, type WorkspaceCalendarRow, type WorkspaceContact, type WorkspaceEmployee, type WorkspaceEvent,
  type WorkspaceMeeting, type WorkspacePublicHoliday, type WorkspaceUser,
} from "@/lib/utils/calendar/workspace-events";
import type { RootState } from "@/redux/store";
import { fetchCalendarEvents } from "@/services/calendar";
import { getUpcomingContactsBirthdays } from "@/services/companies";
import { fetchBranchById, fetchConfiguration, fetchPublicHolidays } from "@/services/company";
import { fetchAllEmployees, getMeetings } from "@/services/employee";
import { fetchAllUsers } from "@/services/users";
import { hasPermission } from "@/utils/authAbac";
import { fetchColorAndStoreInSlice } from "@/utils/file";
import { safeJsonParse } from "@/utils/safeJson";
import { parseWorkingDays, type WorkingDaysMap } from "@/utils/workingDays";

const HOLIDAY_COUNTRY = "India";

interface WorkspaceSources {
  workingDays: WorkingDaysMap;
  calendarRows: WorkspaceCalendarRow[];
  users: WorkspaceUser[];
  employees: WorkspaceEmployee[];
  settings: Record<string, SavedEventSetting>;
  hasFailed: boolean;
}

const NO_EVENTS: { holidays: WorkspaceEvent[]; calendarEvents: WorkspaceEvent[] } = { holidays: [], calendarEvents: [] };
const NO_MEETINGS: WorkspaceMeeting[] = [];

/** 403: this person may not see that list, so nothing is missing for them. */
const isMissing = (error: unknown) => !isAxiosError(error) || error.response?.status !== 403;

/** A failed request empties only its own part. A module nobody configured answers 400. */
async function loadSources(employeeId: string, branchId: string, canSeeOthers: boolean): Promise<WorkspaceSources> {
  let hasFailed = false;
  const onFailure = (error: unknown) => {
    if (isMissing(error)) hasFailed = true;
    return null;
  };
  const [branch, rows, users, employees, ...settings] = await Promise.all([
    fetchBranchById(branchId).catch(onFailure),
    fetchCalendarEvents(employeeId).catch(onFailure),
    canSeeOthers ? fetchAllUsers().catch(onFailure) : null,
    canSeeOthers ? fetchAllEmployees(true).catch(onFailure) : null,
    ...EVENT_SETTING_MODULES.map((module) => fetchConfiguration(module).catch(() => null)),
  ]);

  return {
    workingDays: parseWorkingDays(branch?.data?.branch?.workingAndOffDays),
    calendarRows: rows?.data?.calendarEvents || [],
    users: users?.data?.users || [],
    employees: employees?.data?.employees || [],
    settings: Object.fromEntries(
      EVENT_SETTING_MODULES.map((module, index) => [module, safeJsonParse(settings[index]?.data?.configuration?.configuration)]),
    ),
    hasFailed,
  };
}

async function loadMeetings(employeeId: string): Promise<WorkspaceMeeting[]> {
  const response = await getMeetings(employeeId);
  const meetings = response?.data?.meetings || response?.meetings || response?.data || response;
  return Array.isArray(meetings) ? meetings : [];
}

async function loadHolidays(years: number[]): Promise<WorkspacePublicHoliday[]> {
  const responses = await Promise.all(years.map((year) => fetchPublicHolidays(String(year), HOLIDAY_COUNTRY)));
  return responses.flatMap((response) => response?.data?.publicHolidays || []);
}

/** Everything the workspace calendar draws. Keep the same `years` array until a year changes. */
export function useWorkspaceCalendarData(years: number[]) {
  const queryClient = useQueryClient();
  const user = useSelector((state: RootState) => state.auth.currentUser);
  const employee = useSelector((state: RootState) => state.employee.currentEmployee);
  const momentColors = useSelector((state: RootState) => state.customColors?.momentsThatMatter);
  const { id: employeeId, branchId } = employee;
  const isReady = Boolean(employeeId && branchId);

  // Without one of these, a person sees only their own dates, which come from their profile.
  const canSeeOthers =
    hasPermission(resourceNameMapWithCamelCase.employee, permissionConstToUseWithHasPermission.readOthers)
    || hasPermission(resourceNameMapWithCamelCase.holiday, permissionConstToUseWithHasPermission.editOthers);

  useEffect(() => {
    fetchColorAndStoreInSlice();
  }, []);

  // staleTime 0 on every query: a change made on another screen has to show on the way back here.
  const sources = useQuery({
    queryKey: queryKeys.workspaceCalendar.sources(employeeId, branchId, canSeeOthers),
    queryFn: () => loadSources(employeeId, branchId, canSeeOthers),
    enabled: isReady,
    staleTime: 0,
  });
  const meetings = useQuery({
    queryKey: queryKeys.workspaceCalendar.meetings(employeeId),
    queryFn: () => loadMeetings(employeeId),
    enabled: isReady,
    staleTime: 0,
  });
  const publicHolidays = useQuery({
    queryKey: queryKeys.workspaceCalendar.holidays(years),
    queryFn: () => loadHolidays(years),
    enabled: isReady,
    staleTime: 0,
    placeholderData: keepPreviousData,
  });

  const config = useMemo(
    () => sources.data && buildEventConfig(sources.data.settings, momentColors),
    [sources.data, momentColors],
  );
  const hasContactDates = !!config && Object.values(config.people).some((kind) => kind[PersonAudience.EXTERNAL].enabled);
  const contacts = useQuery({
    queryKey: queryKeys.workspaceCalendar.contacts(years),
    queryFn: async (): Promise<WorkspaceContact[]> =>
      (await getUpcomingContactsBirthdays(`${years[0]}-01-01`, `${years[years.length - 1]}-12-31`))?.allContacts || [],
    enabled: isReady && canSeeOthers && hasContactDates,
    staleTime: 0,
    placeholderData: keepPreviousData,
  });

  const events = useMemo(() => {
    if (!sources.data || !config) return NO_EVENTS;
    return buildWorkspaceEvents(
      {
        ...sources.data,
        years,
        meetings: meetings.data ?? NO_MEETINGS,
        publicHolidays: publicHolidays.data ?? [],
        contacts: (canSeeOthers && contacts.data) || [],
        own: {
          userId: user?.id,
          name: [user?.firstName, user?.lastName].filter(Boolean).join(" ").trim(),
          avatar: employee.avatar || null,
          dateOfBirth: user?.dateOfBirth,
          dateOfJoining: employee.dateOfJoining,
          marriageDate: employee.anniversary,
        },
      },
      config,
    );
  }, [sources.data, meetings.data, config, years, publicHolidays.data, canSeeOthers, contacts.data, user, employee]);

  return {
    ...events,
    meetings: meetings.data ?? NO_MEETINGS,
    hasError: !!sources.data?.hasFailed || [sources, meetings, publicHolidays, contacts].some((query) => query.isError && isMissing(query.error)),
    reload: () => void queryClient.invalidateQueries({ queryKey: queryKeys.workspaceCalendar.all }),
    reloadMeetings: meetings.refetch,
    reloadHolidays: publicHolidays.refetch,
  };
}
