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
  default: ({ focusDate }: { focusDate?: string }) => <output>{focusDate ?? "no day"}</output>,
}));
vi.mock("@/hooks/meetings/use-meeting-actions", () => ({ useMeetingActions: () => ({ dialog: null }) }));
vi.mock("@/services/employee", () => ({ setMeetingAttendance: vi.fn() }));
vi.mock("@/utils/authAbac", () => ({ hasPermission: () => true }));

const Query = () => <p data-testid="query">{useLocation().search}</p>;

afterEach(cleanup);

test("a link opens its day once: the list gets the date, and the URL keeps only the rest", () => {
  render(
    <StrictMode>
      <MemoryRouter initialEntries={["/employees/calendar/meetings?date=2026-11-12&records=mom"]}>
        <Meetings />
        <Query />
      </MemoryRouter>
    </StrictMode>,
  );

  expect(screen.getByRole("status").textContent).toBe("2026-11-12");
  expect(screen.getByTestId("query").textContent).toBe("?records=mom");
});
