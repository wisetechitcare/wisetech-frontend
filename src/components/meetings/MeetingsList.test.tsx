// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, expect, test, vi } from "vitest";

import MeetingsList from "./MeetingsList";

import { type MeetingRow, MeetingsMode } from "@/lib/utils/meetings/meeting-row";
import { getMeetingsByEmployee } from "@/services/employee";

interface CalendarProps {
  meetings: MeetingRow[];
  ownerId?: string;
  headerActions?: ReactNode;
}

vi.mock("./MeetingsCalendar", () => ({
  default: ({ meetings, ownerId, headerActions }: CalendarProps) => (
    <>
      {headerActions}
      <ul aria-label={ownerId}>{meetings.map((m) => <li key={m.id}>{m.title}</li>)}</ul>
    </>
  ),
}));
vi.mock("./ProjectMeetingAnalytics", () => ({ ProjectMeetingAnalytics: () => null }));
vi.mock("@/hooks/meetings/use-meeting-appearance", () => ({ useMeetingAppearance: () => ({ stateColors: {} }) }));
vi.mock("@/services/employee", () => ({
  getMeetingsByProject: vi.fn(),
  getMeetingsByContact: vi.fn(),
  getMeetingsByEmployee: vi.fn(),
}));

const MEETINGS = [
  { id: "1", title: "Design review", employeeId: "sam", startDate: "2026-12-17T10:00:00", endDate: "2026-12-17T11:00:00" },
  { id: "2", title: "Client call", employeeId: "admin", startDate: "2026-12-18T10:00:00", endDate: "2026-12-18T11:00:00" },
];

const renderSamsMeetings = () => render(
  <MemoryRouter>
    <MeetingsList mode={MeetingsMode.EMPLOYEE} targetId="sam" viewerEmployeeId="admin" />
  </MemoryRouter>,
);

afterEach(cleanup);

test("on a profile, Organized and Invited are about that employee, not the viewer", async () => {
  vi.mocked(getMeetingsByEmployee).mockResolvedValue({ data: MEETINGS });
  renderSamsMeetings();

  expect(await screen.findByRole("list", { name: "sam" })).toBeTruthy();
});

test("the Table view takes the calendar's place, Calendar brings the same one back, and the focus stays on the switch", async () => {
  vi.mocked(getMeetingsByEmployee).mockResolvedValue({ data: MEETINGS });
  renderSamsMeetings();

  const calendar = await screen.findByRole("list", { name: "sam" });
  await userEvent.click(screen.getByRole("button", { name: "Table" }));
  expect(screen.getByRole("cell", { name: "Client call" })).toBeTruthy();
  expect(screen.queryByRole("list")).toBeNull();
  expect(document.activeElement).toBe(screen.getByRole("button", { name: "Table" }));

  await userEvent.click(screen.getByRole("button", { name: "Calendar" }));
  expect(screen.getByRole("list", { name: "sam" })).toBe(calendar);
  expect(screen.queryByRole("table")).toBeNull();
  expect(document.activeElement).toBe(screen.getByRole("button", { name: "Calendar" }));
});

test("a failed load says so and can be tried again", async () => {
  vi.mocked(getMeetingsByEmployee).mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce({ data: MEETINGS });
  renderSamsMeetings();

  expect(await screen.findByText(/couldn't load the meetings/i)).toBeTruthy();
  expect(screen.queryByRole("list")).toBeNull();

  await userEvent.click(screen.getByRole("button", { name: /try again/i }));
  expect(await screen.findByText("Design review")).toBeTruthy();
});
