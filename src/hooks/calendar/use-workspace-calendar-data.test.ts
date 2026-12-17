// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { AxiosError, type AxiosResponse } from "axios";
import { createElement, type ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import { useWorkspaceCalendarData } from "./use-workspace-calendar-data";
import { getUpcomingContactsBirthdays } from "@/services/companies";
import { fetchPublicHolidays } from "@/services/company";
import { fetchAllEmployees, getMeetings } from "@/services/employee";
import { fetchAllUsers } from "@/services/users";
import { hasPermission } from "@/utils/authAbac";

const STATE = {
  auth: { currentUser: { id: "me", firstName: "Asha", lastName: "Rao", dateOfBirth: "1990-01-02" } },
  employee: { currentEmployee: { id: "e1", branchId: "b1" } },
};

vi.mock("react-redux", () => ({ useSelector: (select: (state: typeof STATE) => unknown) => select(STATE) }));
vi.mock("@/utils/authAbac", () => ({ hasPermission: vi.fn() }));
vi.mock("@/utils/file", () => ({ fetchColorAndStoreInSlice: vi.fn() }));
vi.mock("@/services/calendar", () => ({ fetchCalendarEvents: async () => null }));
vi.mock("@/services/companies", () => ({ getUpcomingContactsBirthdays: vi.fn(async () => ({ allContacts: [] })) }));
vi.mock("@/services/company", () => ({
  fetchBranchById: async () => null,
  // Contact dates are switched on, so only the permission can hold them back.
  fetchConfiguration: async () => ({ data: { configuration: { configuration: '{"enabled":true}' } } }),
  fetchPublicHolidays: vi.fn(async (year: string) => ({
    data: { publicHolidays: [{ date: `${year}-01-01`, holiday: { name: "New Year" } }] },
  })),
}));
vi.mock("@/services/employee", () => ({
  fetchAllEmployees: vi.fn(async () => null),
  getMeetings: vi.fn(async () => ({ data: { meetings: [] } })),
}));
vi.mock("@/services/users", () => ({ fetchAllUsers: vi.fn(async () => null) }));

const renderData = (years = [2026]) => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) =>
    createElement(QueryClientProvider, { client }, children);
  return renderHook(() => useWorkspaceCalendarData(years), { wrapper });
};

describe("useWorkspaceCalendarData", () => {
  beforeEach(() => vi.mocked(hasPermission).mockReturnValue(true));
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  test("without permission, only the viewer's own dates are asked for and shown", async () => {
    vi.mocked(hasPermission).mockReturnValue(false);
    const { result } = renderData();

    await waitFor(() => expect(result.current.calendarEvents.map((e) => e.title)).toEqual(["Asha Rao's Birthday"]));
    expect(fetchAllUsers).not.toHaveBeenCalled();
    expect(fetchAllEmployees).not.toHaveBeenCalled();
    expect(getUpcomingContactsBirthdays).not.toHaveBeenCalled();
  });

  test("with permission, everyone's dates are asked for", async () => {
    renderData();

    await waitFor(() => expect(getUpcomingContactsBirthdays).toHaveBeenCalledWith("2026-01-01", "2026-12-31"));
    expect(fetchAllUsers).toHaveBeenCalledOnce();
    expect(fetchAllEmployees).toHaveBeenCalledOnce();
  });

  test("the holidays of every year are loaded", async () => {
    const { result } = renderData([2026, 2027]);

    await waitFor(() => expect(result.current.holidays.map((h) => h.date)).toEqual(
      expect.arrayContaining(["2026-01-01", "2027-01-01"]),
    ));
  });

  test("reloading the meetings asks for nothing else", async () => {
    const { result } = renderData();
    await waitFor(() => expect(getUpcomingContactsBirthdays).toHaveBeenCalled());

    await act(async () => { await result.current.reloadMeetings(); });

    expect(getMeetings).toHaveBeenCalledTimes(2);
    expect(fetchAllUsers).toHaveBeenCalledOnce();
    expect(fetchPublicHolidays).toHaveBeenCalledOnce();
  });

  test("a failed list is reported, a list this person may not see is not", async () => {
    const forbidden = new AxiosError("Forbidden", undefined, undefined, undefined, { status: 403 } as AxiosResponse);
    vi.mocked(fetchAllUsers).mockRejectedValueOnce(forbidden);
    vi.mocked(getUpcomingContactsBirthdays).mockRejectedValueOnce(forbidden);
    const { result } = renderData();
    await waitFor(() => expect(getUpcomingContactsBirthdays).toHaveBeenCalled());
    await act(() => new Promise<void>((resolve) => { setTimeout(resolve, 20); }));
    expect(result.current.hasError).toBe(false);

    vi.mocked(fetchAllUsers).mockRejectedValueOnce(new Error("offline"));
    act(() => result.current.reload());
    await waitFor(() => expect(result.current.hasError).toBe(true));
  });
});
