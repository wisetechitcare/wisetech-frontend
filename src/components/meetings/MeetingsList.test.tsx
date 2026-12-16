// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, expect, test, vi } from "vitest";

import MeetingsList from "./MeetingsList";

import { type MeetingRow, MeetingsMode } from "@/lib/utils/meetings/meeting-row";
import { getMeetingsByEmployee } from "@/services/employee";

interface CalendarProps {
  meetings: MeetingRow[];
  ownerId?: string;
}

vi.mock("./MeetingsCalendar", () => ({
  default: ({ meetings, ownerId }: CalendarProps) => <ul aria-label={ownerId}>{meetings.map((m) => <li key={m.id}>{m.title}</li>)}</ul>,
}));
vi.mock("./ProjectMeetingAnalytics", () => ({ ProjectMeetingAnalytics: () => null }));
vi.mock("@/hooks/meetings/use-meeting-appearance", () => ({ useMeetingAppearance: () => ({}) }));
vi.mock("@/services/employee", () => ({
  getMeetingsByProject: vi.fn(),
  getMeetingsByContact: vi.fn(),
  getMeetingsByEmployee: vi.fn(),
}));

const MEETINGS = [
  { id: "1", title: "Design review", employeeId: "sam" },
  { id: "2", title: "Client call", employeeId: "admin" },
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

test("a failed load says so and can be tried again", async () => {
  vi.mocked(getMeetingsByEmployee).mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce({ data: MEETINGS });
  renderSamsMeetings();

  expect(await screen.findByText(/couldn't load the meetings/i)).toBeTruthy();
  expect(screen.queryByRole("list")).toBeNull();

  await userEvent.click(screen.getByRole("button", { name: /try again/i }));
  expect(await screen.findByText("Design review")).toBeTruthy();
});
