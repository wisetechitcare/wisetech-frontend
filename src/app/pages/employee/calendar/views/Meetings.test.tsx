// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { StrictMode } from "react";
import { MemoryRouter, useLocation } from "react-router-dom";
import { afterEach, expect, test, vi } from "vitest";

import Meetings from "./Meetings";

vi.mock("react-redux", () => ({ useSelector: () => "sam" }));
vi.mock("@/app/pages/employee/MeetingDialog", () => ({ default: () => null }));
vi.mock("@/app/pages/employee/timesheet/employeetimesheet/component/NewTimeLogForm", () => ({ default: () => null }));
vi.mock("@/app/pages/employee/MeetingRemindersDialog", () => ({ default: () => null }));
vi.mock("@/components/meetings/MeetingsList", () => ({
  default: ({ focusDate, focusMeetingId }: { focusDate?: string; focusMeetingId?: string }) => (
    <output>{focusDate} {focusMeetingId}</output>
  ),
}));
vi.mock("@/hooks/meetings/use-meeting-actions", () => ({ useMeetingActions: () => ({ dialog: null }) }));
vi.mock("@/services/employee", () => ({ setMeetingAttendance: vi.fn() }));
vi.mock("@/utils/authAbac", () => ({ hasPermission: () => true }));

const Query = () => <p data-testid="query">{useLocation().search}</p>;

afterEach(cleanup);

test("a link opens its meeting once: the list gets the day and the meeting, and the URL keeps only the rest", () => {
  render(
    <StrictMode>
      <MemoryRouter initialEntries={["/employees/calendar/meetings?date=2026-11-12&focusMeeting=m-1&records=mom"]}>
        <Meetings />
        <Query />
      </MemoryRouter>
    </StrictMode>,
  );

  expect(screen.getByRole("status").textContent).toBe("2026-11-12 m-1");
  expect(screen.getByTestId("query").textContent).toBe("?records=mom");
});
