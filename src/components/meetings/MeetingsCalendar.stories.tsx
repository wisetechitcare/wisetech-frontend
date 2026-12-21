import type { Meta, StoryObj } from "@storybook/react-vite";
import dayjs from "dayjs";
import { MemoryRouter } from "react-router-dom";
import { expect, fireEvent, fn, screen, userEvent, waitFor, within } from "storybook/test";

import MeetingsCalendar from "./MeetingsCalendar";
import { MeetingsHeaderActions } from "./MeetingsHeaderActions";

import { animationsSettled } from "@/ds/lib/motion";
import { MeetingLifecycle, type MeetingRow, MeetingsLayout, movedToDay } from "@/lib/utils/meetings/meeting-row";
import portrait from "@/storybook/support/assets/portrait.svg";

const VIEWER = "emp-1";
const FOCUS_DATE = "2026-11-12";
const WEEKS_IN_NOVEMBER = 6;

const PEOPLE = [
  { id: VIEWER, name: "Aslam Khan", avatar: portrait, isOrganizer: true, pendingTimesheet: false },
  { id: "emp-2", name: "Meera Joshi", pendingTimesheet: true },
  { id: "emp-3", name: "Priya Nair", pendingTimesheet: false },
];

const meeting = (id: string, title: string, start: string, minutes: number, rest: Partial<MeetingRow> = {}): MeetingRow => ({
  id,
  title,
  startDate: dayjs(start).toISOString(),
  endDate: dayjs(start).add(minutes, "minute").toISOString(),
  isOnline: false,
  meetingMode: "OFFLINE",
  location: "Head office, Andheri East, Mumbai",
  meetingType: "GENERAL",
  lifecycle: MeetingLifecycle.SCHEDULED,
  employeeId: VIEWER,
  organizerName: "Aslam Khan",
  attendees: PEOPLE,
  ...rest,
});

const PROJECT: Partial<MeetingRow> = { meetingType: "PROJECT", projectId: "p-1", projectName: "Lotus Tower HVAC" };
const SITE_VISIT: Partial<MeetingRow> = {
  ...PROJECT, meetingType: "SITE_VISIT", visitNo: 3, location: "Lotus Tower, Lower Parel, Mumbai",
};
const ONLINE: Partial<MeetingRow> = { meetingMode: "ONLINE", meetingLink: "https://meet.example.com/abc" };
const HELD: Partial<MeetingRow> = { lifecycle: MeetingLifecycle.COMPLETED, loggedMinutes: 90, pendingTimesheetNames: ["Meera Joshi"] };

const DESIGN_REVIEW = meeting("m-1", "Design review", "2026-11-12T10:00", 60, {
  ...PROJECT, ...ONLINE, externalAttendees: [{ id: "c-1", name: "Rohan Mehta" }],
});
const BUDGET_REVIEW = meeting("m-4", "Budget review", "2026-11-17T14:00", 45, {
  lifecycle: MeetingLifecycle.CANCELLED, cancelReason: "Client asked to move it to December",
});
const OTHERS_MEETING = meeting("m-8", "Vendor call", "2026-11-20T16:30", 30, { employeeId: "emp-2", organizerName: "Meera Joshi" });

const PENDING_DAY = "2026-11-10";
const PENDING_MEETINGS = [
  meeting("t-1", "Client walkthrough", `${PENDING_DAY}T10:00`, 60, {
    ...PROJECT,
    lifecycle: MeetingLifecycle.COMPLETED,
    loggedMinutes: 0,
    pendingTimesheetNames: PEOPLE.map((person) => person.name),
    attendees: PEOPLE.map((person) => ({ ...person, pendingTimesheet: true })),
  }),
  meeting("t-2", "Site measurement", `${PENDING_DAY}T15:00`, 90, { ...SITE_VISIT, ...HELD }),
];

const MEETINGS: MeetingRow[] = [
  meeting("m-5", "Kick-off", "2026-11-03T09:30", 90, { ...PROJECT, ...HELD }),
  meeting("m-6", "Duct route inspection", "2026-11-05T11:00", 120, { ...SITE_VISIT, ...HELD, pendingTimesheetNames: [] }),
  DESIGN_REVIEW,
  meeting("m-2", "Lower Parel site visit", "2026-11-12T10:30", 90, SITE_VISIT),
  meeting("m-3", "Team sync", "2026-11-12T15:00", 30, { ...ONLINE, seriesId: "s-1" }),
  BUDGET_REVIEW,
  OTHERS_MEETING,
  meeting("m-7", "Vendor summit", "2026-11-24T10:00", 3 * 24 * 60, PROJECT),
];

const BUSY_DAY = "2026-11-25";
const BUSY_DAY_MEETINGS = ["Stand-up", "Tender review", "BOQ walkthrough", "Client call", "Shop drawings", "Safety briefing", "Handover"]
  .map((title, index) => meeting(`b-${index}`, title, `${BUSY_DAY}T${String(9 + index).padStart(2, "0")}:00`, 45, index % 2 ? PROJECT : {}));

const HANDLERS = {
  onCreate: fn(),
  onEdit: fn(),
  onCancel: fn(),
  onDelete: fn(),
  onLogTime: fn(),
  onRemind: fn(),
  onAttendance: fn(),
  onRecords: fn(),
  onReschedule: fn(),
};

const NO_HANDLERS = Object.fromEntries(Object.keys(HANDLERS).map((name) => [name, undefined]));

/**
 * The meetings calendar of the employee, project and contact screens. A page passes it the meetings and the handlers
 * the viewer may use; a missing handler hides or blocks its action.
 *
 * - **Colours and icons** are the meeting's category. A cancelled meeting is grey and struck out.
 * - **`appearance`** is what Meetings → Configure saved (`useMeetingAppearance`): each category's colour and icon, the
 *   half-day and timesheet marks. Left out, the built-in defaults show.
 * - **Filters** opens the kit's Filter Sheet. With an `ownerId` it also offers the meetings that person organized or was
 *   invited to.
 * - **`headerActions`** is the page's `MeetingsHeaderActions`: the Calendar / Table switch and Schedule Meeting.
 * - **A picked meeting** opens alone in a dialog, with the Join link and the details.
 * - **A picked day**, or its "+N more", lists several meetings by time in that dialog. Each opens its details, and Back
 *   to List returns. Schedule Meeting is on the list and on a day without meetings, not on a meeting's details.
 * - **On a small screen** (under 992px) there is no dialog: the whole day is below the calendar.
 * - **Free time is not shown:** the list holds only some meetings, so it says "no meetings", never "free".
 */
const meta = {
  title: "Components/Calendar/Meetings Calendar",
  component: MeetingsCalendar,
  decorators: [(Story) => <MemoryRouter><Story /></MemoryRouter>],
  args: {
    meetings: MEETINGS,
    viewerEmployeeId: VIEWER,
    focusDate: FOCUS_DATE,
    ...HANDLERS,
  },
  render: (args) => (
    <MeetingsCalendar
      {...args}
      headerActions={<MeetingsHeaderActions layout={MeetingsLayout.CALENDAR} onLayoutChange={fn()} onCreate={args.onCreate} />}
    />
  ),
} satisfies Meta<typeof MeetingsCalendar>;

export default meta;
type Story = StoryObj<typeof meta>;

interface Point {
  clientX: number;
  clientY: number;
}

/** Drags with real mouse events: FullCalendar reads the drop target from the pointer's position. */
const dragTo = (event: HTMLElement, to: Point) => {
  const { left, top, height } = event.getBoundingClientRect();
  const from: Point = { clientX: left + 20, clientY: top + height / 2 };
  fireEvent.mouseDown(event, from);
  fireEvent.mouseMove(document, { clientX: from.clientX + 10, clientY: from.clientY + 10 });
  fireEvent.mouseMove(document, to);
  fireEvent.mouseUp(document, to);
};

/** Picks a day and returns the dialog it opens. */
const openDay = async (canvas: ReturnType<typeof within>, link: string) => {
  await userEvent.click(await canvas.findByRole("link", { name: link }));
  const dialog = within(await screen.findByRole("dialog"));
  await animationsSettled();
  return dialog;
};

const centerOf = (element: HTMLElement): Point => {
  const { left, top, width, height } = element.getBoundingClientRect();
  return { clientX: left + width / 2, clientY: top + height / 2 };
};

/** The summary counts the visible period. No day is open yet. */
export const Month: Story = {
  play: async ({ args, canvas }) => {
    await expect(await canvas.findByText("November 2026 · 8 meetings", { exact: false })).toHaveTextContent("1 cancelled");
    await expect(await canvas.findByRole("button", { name: /10 AM Design review/ })).toBeVisible();
    await expect(screen.queryByRole("article")).not.toBeInTheDocument();
    await userEvent.click(canvas.getByRole("button", { name: "Schedule Meeting" }));
    await expect(args.onCreate).toHaveBeenCalledWith();
  },
};

/** "+N more" lists the full day. A meeting that started on an earlier day opens on this one too, and Back returns to its row. */
export const DenseMonth: Story = {
  args: { meetings: [...MEETINGS, ...BUSY_DAY_MEETINGS] },
  play: async ({ canvas }) => {
    await userEvent.click(await canvas.findByRole("button", { name: /\d more/ }));
    const dialog = within(await screen.findByRole("dialog", { name: /25 November 2026/ }));
    await expect(dialog.getAllByRole("listitem")).toHaveLength(BUSY_DAY_MEETINGS.length + 1);
    await userEvent.click(dialog.getByRole("button", { name: "Vendor summit" }));
    await expect(dialog.getByRole("article", { name: "Vendor summit" })).toHaveFocus();
    await expect(dialog.queryByRole("button", { name: "Schedule Meeting" })).not.toBeInTheDocument();
    await expect(screen.getByRole("dialog", { name: /25 November 2026/ })).toBeVisible();
    await userEvent.click(dialog.getByRole("button", { name: "Back to List" }));
    await expect(dialog.queryByRole("article")).not.toBeInTheDocument();
    await expect(dialog.getAllByRole("listitem")).toHaveLength(BUSY_DAY_MEETINGS.length + 1);
    await expect(dialog.getByRole("button", { name: "Vendor summit" })).toHaveFocus();
    await expect(dialog.getByRole("button", { name: "Schedule Meeting" })).toBeVisible();
    await animationsSettled();
  },
};

/** A free slot books a meeting at that time. */
export const Week: Story = {
  play: async ({ args, canvas }) => {
    await userEvent.click(await canvas.findByRole("tab", { name: /week/i }));
    const event = await canvas.findByRole("button", { name: /^(?!Actions).*Lower Parel site visit/ });
    // Clicks again until the grid, which first measures its hours, knows which slot is under the pointer.
    await waitFor(() => {
      const { right, width, top } = event.getBoundingClientRect();
      const nextDay: Point = { clientX: right + width / 2, clientY: top + 5 };
      const slot = document.elementFromPoint(nextDay.clientX, nextDay.clientY)!;
      fireEvent.mouseDown(slot, nextDay);
      fireEvent.mouseUp(slot, nextDay);
      expect(args.onCreate).toHaveBeenLastCalledWith(dayjs("2026-11-13T10:30").toISOString());
    });
  },
};

export const Day: Story = {
  args: { meetings: BUSY_DAY_MEETINGS, focusDate: BUSY_DAY },
  play: async ({ canvas }) => {
    await userEvent.click(await canvas.findByRole("tab", { name: /day/i }));
    await expect(await canvas.findByText("25 November 2026 · 7 meetings")).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: /^(?!Actions).*Handover/ }));
    await waitFor(() => expect(screen.getByRole("article", { name: "Handover" })).toHaveFocus());
    await animationsSettled();
  },
};

/** A cancelled meeting stays on the calendar with its reason in the dialog, and can't be moved. */
export const Cancelled: Story = {
  args: { focusDate: "2026-11-17" },
  play: async ({ args, canvas, canvasElement }) => {
    const event = await canvas.findByRole("button", { name: /2 PM Budget review/ });
    await expect(within(event).getByRole("img", { name: "Cancelled" })).toBeVisible();
    dragTo(event, centerOf(canvasElement.querySelector<HTMLElement>('[data-date="2026-11-19"]')!));
    await expect(args.onReschedule).not.toHaveBeenCalled();
    const dialog = await openDay(canvas, "17 November 2026, 1 meeting");
    await expect(dialog.getByText("Reason: Client asked to move it to December")).toBeVisible();
  },
};

/** One pending meeting is enough to mark the day. Someone on the meeting sees their own timesheet, everyone else the team's. */
export const TimesheetPending: Story = {
  args: { meetings: [...MEETINGS, ...PENDING_MEETINGS], focusDate: PENDING_DAY },
  play: async ({ canvas, canvasElement }) => {
    const markOn = (day: string, icon: string) => canvasElement.querySelector(`[data-date="${day}"] .lucide-${icon}`);
    await waitFor(() => expect(markOn(PENDING_DAY, "clock-alert")).toBeVisible());
    await expect(markOn("2026-11-05", "clock-check")).toBeVisible();
    await expect(markOn("2026-11-05", "clock-alert")).not.toBeInTheDocument();

    const dialog = await openDay(canvas, "10 November 2026, 2 meetings");
    await userEvent.click(dialog.getByRole("button", { name: "Client walkthrough" }));
    const untouched = within(dialog.getByRole("article", { name: "Client walkthrough" }));
    await expect(untouched.getByText("Awaiting Timesheets")).toBeVisible();
    await expect(untouched.getByText("Timesheets pending (3)")).toBeVisible();
    await userEvent.click(dialog.getByRole("button", { name: "Back to List" }));
    await userEvent.click(dialog.getByRole("button", { name: "Site measurement" }));
    const partlyLogged = within(dialog.getByRole("article", { name: "Site measurement" }));
    await expect(partlyLogged.queryByText("Awaiting Timesheets")).not.toBeInTheDocument();
    await expect(partlyLogged.getAllByRole("img", { name: "Timesheet not logged yet" })).toHaveLength(1);
  },
};

export const Empty: Story = {
  args: { meetings: [] },
  play: async ({ args, canvas }) => {
    await expect(await canvas.findByText("November 2026 · No meetings")).toBeVisible();
    const dialog = await openDay(canvas, "12 November 2026, No meetings");
    await expect(dialog.getByText("No Meetings Lined Up")).toBeVisible();
    await expect(dialog.queryByRole("heading", { name: /half/i })).not.toBeInTheDocument();
    await userEvent.click(dialog.getByRole("button", { name: "Schedule Meeting" }));
    await expect(args.onCreate).toHaveBeenCalledWith(dayjs("2026-11-12T09:00").toISOString());
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  },
};

/** The day dialog says how many meetings the filter hides. "Reset" shows all again. */
export const Filter: Story = {
  args: { ownerId: VIEWER },
  play: async ({ canvas }) => {
    const filterBy = async (option: string) => {
      await userEvent.click(canvas.getByRole("button", { name: /^Filters/ }));
      const sheet = within(await screen.findByRole("dialog", { name: "Filter Meetings" }));
      await userEvent.click(sheet.getByRole("radio", { name: option }));
      await userEvent.click(sheet.getByRole("button", { name: /^Apply/ }));
      await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    };

    await expect(await canvas.findByRole("button", { name: /10 AM Design review/ })).toBeVisible();
    await filterBy("Invited (1)");
    await expect(canvas.queryByRole("button", { name: /10 AM Design review/ })).not.toBeInTheDocument();
    await expect(canvas.getByRole("button", { name: /4:30 PM Vendor call/ })).toBeVisible();
    await filterBy("Organized (7)");
    await expect(canvas.getByRole("button", { name: /10 AM Design review/ })).toBeVisible();
    await expect(canvas.queryByRole("button", { name: /4:30 PM Vendor call/ })).not.toBeInTheDocument();
    await userEvent.click(canvas.getByRole("button", { name: /^Filters/ }));
    await userEvent.click(await screen.findByRole("button", { name: "Reset" }));
    await expect(await canvas.findByRole("button", { name: /4:30 PM Vendor call/ })).toBeVisible();

    await filterBy("Site Visit (2)");
    const dialog = await openDay(canvas, "12 November 2026, 1 meeting");
    await expect(dialog.getAllByRole("article")).toHaveLength(1);
    await expect(dialog.getByText("2 hidden by the filter")).toBeVisible();
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    const allHidden = await openDay(canvas, "17 November 2026, No meetings");
    await expect(allHidden.getByText("1 hidden by the filter")).toBeVisible();
    await expect(allHidden.queryByRole("heading", { name: /half/i })).not.toBeInTheDocument();
  },
};

/** Picking a meeting opens only that one, also on a day with more. An action closes the dialog before it runs. */
export const DayDetails: Story = {
  play: async ({ args, canvas }) => {
    await userEvent.click(await canvas.findByRole("button", { name: /10 AM Design review/ }));
    const dialog = within(await screen.findByRole("dialog", { name: /12 November 2026/ }));
    await expect(dialog.getAllByRole("article")).toHaveLength(1);
    const card = dialog.getByRole("article", { name: "Design review" });
    await waitFor(() => expect(card).toHaveFocus());
    await expect(within(card).getByRole("link", { name: "Join online" })).toHaveAttribute("href", ONLINE.meetingLink);
    await expect(within(card).getByRole("link", { name: "Lotus Tower HVAC" })).toHaveAttribute("href", "/project/p-1");

    await userEvent.click(within(card).getByRole("button", { name: "Actions for Design review" }));
    await userEvent.click(await screen.findByRole("menuitem", { name: "Edit" }));
    await expect(args.onEdit).toHaveBeenCalledWith(DESIGN_REVIEW);
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  },
};

/** Only meetings the viewer manages can be dragged, and they stay where they were until the list reloads. */
export const Reschedule: Story = {
  play: async ({ args, canvas, canvasElement }) => {
    const target = centerOf(await waitFor(() => canvasElement.querySelector<HTMLElement>('[data-date="2026-11-19"]')!));
    dragTo(await canvas.findByRole("button", { name: /4:30 PM Vendor call/ }), target);
    await expect(args.onReschedule).not.toHaveBeenCalled();

    dragTo(canvas.getByRole("button", { name: /10 AM Design review/ }), target);
    await waitFor(() => expect(args.onReschedule).toHaveBeenCalledTimes(1));
    await expect(args.onReschedule).toHaveBeenCalledWith(DESIGN_REVIEW, movedToDay(DESIGN_REVIEW, "2026-11-19"));
    await expect(canvas.getByRole("link", { name: "12 November 2026, 3 meetings" })).toBeVisible();
  },
};

/** Without handlers nothing can be booked or moved, and the ⋯ menu says why an action is blocked. */
export const ReadOnly: Story = {
  args: { ...NO_HANDLERS, focusDate: "2026-11-20" },
  play: async ({ canvas }) => {
    const dialog = await openDay(canvas, "20 November 2026, 1 meeting");
    await expect(dialog.getByRole("article", { name: OTHERS_MEETING.title })).toBeVisible();
    await expect(screen.queryByRole("button", { name: /schedule|book|new meeting/i })).not.toBeInTheDocument();
    await userEvent.click(dialog.getByRole("button", { name: "Actions for Vendor call" }));
    await expect(await screen.findByRole("menuitem", { name: "Edit" })).toHaveAttribute("aria-disabled", "true");
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("menu")).not.toBeInTheDocument());
  },
};

/** The picked day is below the calendar, not in a dialog. A link to a meeting scrolls down to it. */
export const Mobile: Story = {
  args: { focusDate: "2026-11-20", focusMeetingId: OTHERS_MEETING.id },
  globals: { viewport: { value: "mobile1" } },
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole("region", { name: "Meetings on Friday, 20 November 2026" })).toBeVisible();
    const lastWeek = canvas.getAllByRole("row").at(-1)!;
    await waitFor(() => expect(lastWeek.offsetHeight * WEEKS_IN_NOVEMBER).toBeGreaterThan(lastWeek.offsetWidth));
    const linked = canvas.getByRole("article", { name: OTHERS_MEETING.title });
    await waitFor(() => expect(linked.getBoundingClientRect().bottom).toBeLessThanOrEqual(window.innerHeight));
    await userEvent.click(canvas.getByRole("link", { name: "5 November 2026, 1 meeting" }));
    await waitFor(() => expect(canvas.getByRole("region", { name: "Meetings on Thursday, 5 November 2026" })).toHaveFocus());
    await userEvent.click(canvas.getByRole("button", { name: "Design review" }));
    await waitFor(() => expect(canvas.getByRole("article", { name: "Design review" })).toHaveFocus());
    await expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    await expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(window.innerWidth);
  },
};

/** Opened from a link to a meeting: its dialog is there without a click. */
export const Dark: Story = {
  tags: ["!autodocs"], // its open dialog would cover the docs page
  args: { focusMeetingId: DESIGN_REVIEW.id },
  globals: { mode: "dark" },
  play: async () => {
    const dialog = within(await screen.findByRole("dialog", { name: /12 November 2026/ }));
    await animationsSettled();
    await expect(dialog.getByRole("article", { name: "Design review" })).toBeVisible();
  },
};
