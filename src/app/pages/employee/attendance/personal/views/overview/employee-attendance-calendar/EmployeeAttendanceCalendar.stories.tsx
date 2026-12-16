import type { Meta, StoryObj } from "@storybook/react-vite";
import { useEffect, useState } from "react";
import { expect, fn, mocked, screen, userEvent, waitFor, within } from "storybook/test";

import EmployeeAttendanceCalendar, { type EmployeeAttendanceCalendarProps } from "./EmployeeAttendanceCalendar";

import {
  ABSENT, attendanceMonth, BOTH_TIMES_PENDING, CASUAL_LEAVE, CHECK_OUT_PENDING, COMPANY_APPEARANCE, DAY_OFF, HALF_DAY, HOLIDAY, late,
  MISSING_CHECK_OUT, MONTH, ORDINARY_DAYS, punches, REGULARISED, RENAMED_APPEARANCE, REQUEST_REJECTED, TODAY,
} from "./employee-attendance-calendar.fixtures";
import { animationsSettled } from "@/ds/lib/motion";
import { CorrectionRefusal, DayModifier, DayStatus } from "@/types/attendance/attendance-calendar";

const LOAD_MS = 300;

/** Like the real query, keeps the last month on screen while the next one loads. */
function AttendancePage(args: EmployeeAttendanceCalendarProps) {
  const [month, setMonth] = useState<string>(args.month);
  const [loadedMonth, setLoadedMonth] = useState<string>(args.month);

  useEffect(() => {
    const timer = setTimeout(() => setLoadedMonth(month), LOAD_MS);
    return () => clearTimeout(timer);
  }, [month]);

  return (
    <EmployeeAttendanceCalendar
      {...args}
      month={month}
      onMonthChange={(next) => {
        args.onMonthChange(next);
        setMonth(next);
      }}
      data={loadedMonth === args.month ? args.data : attendanceMonth(loadedMonth)}
      isLoading={args.isLoading || loadedMonth !== month}
    />
  );
}

/**
 * The attendance calendar of one employee, on the Attendance page.
 *
 * - **A day** is a circle in the colour of its state, with a dot under it for each mark (late, remote…). The legend names them.
 * - **A day off** (holiday, weekend, weekly off) is a light circle in the colour set for Sunday.
 * - **Today** has a blinking ring, green while the employee is at work.
 * - **Hover or focus** previews a day. **A click** opens it, with the correction request where the server allows one.
 * - **Keys:** arrows by day and week, Home / End in the week, Page Up / Down by month, with Shift by year.
 */
const meta = {
  title: "Components/Calendar/Employee Attendance Calendar",
  component: EmployeeAttendanceCalendar,
  args: {
    month: MONTH,
    today: TODAY,
    data: attendanceMonth(MONTH),
    appearance: COMPANY_APPEARANCE,
    onMonthChange: fn(),
    onRetry: fn(),
    onRaiseRequest: fn(),
  },
  parameters: {
    // A custom Badge always has white text: how that reads on a light configured colour is the admin's call (see the Badge
    // stories). Everything else is still checked.
    a11y: { config: { rules: [{ id: "color-contrast", selector: ":not([data-slot='badge'][data-variant='custom'], [data-slot='badge'][data-variant='custom'] *)" }] } },
  },
  render: (args) => <AttendancePage {...args} />,
} satisfies Meta<typeof EmployeeAttendanceCalendar>;

export default meta;
type Story = StoryObj<typeof meta>;
type Canvas = ReturnType<typeof within>;

const dayButton = (canvas: Canvas, name: RegExp) => canvas.getByRole("button", { name });

const openedDay = async () => {
  const dialog = await screen.findByRole("dialog");
  await animationsSettled();
  return within(dialog);
};

const openDay = async (canvas: Canvas, name: RegExp) => {
  await userEvent.click(dayButton(canvas, name));
  return openedDay();
};

const dayClosed = () => waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());

/** The focus goes back to the day, which brings its preview back. */
const closeDay = async () => {
  await userEvent.keyboard("{Escape}");
  await dayClosed();
  await waitFor(() => expect(document.querySelector('[data-slot="attendance-preview-date"]')).toBeInTheDocument());
  await animationsSettled();
};

/** Today is offered only away from the current month. */
export const Month: Story = {
  play: async ({ args, canvas }) => {
    await expect(canvas.getByRole("grid", { name: "Attendance for November 2026" })).toBeVisible();
    await expect(canvas.getAllByRole("columnheader").map((header) => header.getAttribute("aria-label")))
      .toEqual(["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]);
    await expect(dayButton(canvas, /^26 November, Present, Currently working, in 9:26 AM$/)).toHaveAttribute("aria-current", "date");
    await expect(canvas.queryByRole("button", { name: "Today" })).not.toBeInTheDocument();

    await userEvent.click(canvas.getByRole("button", { name: "Next month" }));
    await expect(args.onMonthChange).toHaveBeenLastCalledWith("2026-12");
    await expect(canvas.getByRole("grid", { name: "Attendance for December 2026" })).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "Today" }));
    await expect(args.onMonthChange).toHaveBeenLastCalledWith(MONTH);
    await waitFor(() => expect(dayButton(canvas, /^5 November, Absent$/)).toBeVisible());
  },
};

const todayRing = (today: HTMLElement) => today.querySelector('[data-slot="attendance-today-ring"]');
const blinks = (ring: Element | null) => waitFor(() => expect(ring?.getAnimations()[0]?.effect?.getTiming().iterations).toBe(Infinity));

export const NotCheckedInToday: Story = {
  args: { data: attendanceMonth(MONTH, { ...ORDINARY_DAYS, [TODAY]: { status: DayStatus.PENDING, actual: punches(null, null), workMode: null } }) },
  play: async ({ canvas }) => {
    await blinks(todayRing(dayButton(canvas, /^26 November, No check-in yet$/)));
  },
};

/** The ring is green from check-in to check-out. */
export const CurrentlyWorking: Story = {
  play: async ({ canvas }) => {
    const today = dayButton(canvas, /^26 November, Present, Currently working/);
    await blinks(todayRing(today));
    await expect(within(today).getByText("26").getAnimations()).toHaveLength(0);
    await expect(canvas.getByRole("button", { name: "Currently working 1 day" })).toBeVisible();
  },
};

/** The 25th is a weekday the branch has off: it looks like a weekend. */
export const DayStates: Story = {
  args: {
    data: attendanceMonth(MONTH, {
      "2026-11-02": { status: DayStatus.NOT_EMPLOYED, actual: punches(null, null), workMode: null, canRaiseCorrection: false },
      "2026-11-05": ABSENT,
      "2026-11-10": HOLIDAY,
      "2026-11-17": CASUAL_LEAVE,
      "2026-11-20": HALF_DAY,
      "2026-11-25": DAY_OFF,
      [TODAY]: { status: DayStatus.PENDING, actual: punches(null, null), workMode: null },
    }),
  },
  play: async ({ canvas }) => {
    const names = [
      /^2 November, Not employed$/,
      /^3 November, Present, in 9:27 AM, out 6:34 PM$/,
      /^5 November, Absent$/,
      /^10 November, Holiday, Diwali Padwa$/,
      /^14 November, Weekly off$/,
      /^25 November, Weekly off$/,
      /^17 November, On leave, Casual Leave$/,
      /^20 November, Half day, Casual Leave, half day, in 2:00 PM, out 6:35 PM$/,
      /^26 November, No check-in yet$/,
      /^27 November, Upcoming$/,
    ];
    for (const name of names) await expect(dayButton(canvas, name)).toBeVisible();
  },
};

/** The late dot grows with how late it was. The server does not send Early Check-out, Late Check-out or Overtime yet. */
export const PunchMarks: Story = {
  args: {
    data: attendanceMonth(MONTH, {
      "2026-11-03": late("09:51", 11),
      "2026-11-04": late("10:12", 32),
      "2026-11-05": late("11:05", 85),
      "2026-11-09": { modifiers: [DayModifier.EARLY_IN], actual: punches("08:55", "18:32") },
      "2026-11-10": { modifiers: [DayModifier.EARLY_OUT], actual: punches("09:29", "17:05") },
      "2026-11-11": { modifiers: [DayModifier.LATE_OUT], actual: punches("09:29", "20:10") },
      "2026-11-12": { modifiers: [DayModifier.OVERTIME], actual: punches("09:29", "21:30") },
      "2026-11-16": MISSING_CHECK_OUT,
      "2026-11-17": { ...MISSING_CHECK_OUT, modifiers: [DayModifier.MISSING_CHECK_IN], actual: punches(null, "18:31") },
      "2026-11-18": { modifiers: [DayModifier.LATE_NIGHT_WAIVER], actual: punches("11:10", "19:30") },
    }),
  },
  play: async ({ canvas }) => {
    await expect(dayButton(canvas, /^10 November, Present, Early check-out/)).toBeVisible();
    await expect(dayButton(canvas, /^17 November, Present, Check-in missing, out 6:31 PM$/)).toBeVisible();
    const day = await openDay(canvas, /^5 November, Present, Late check-in/);
    await expect(day.getByText(/^Late by 85m · severely late$/)).toBeVisible();
    await expect(day.getByText("11:05 AM")).toBeVisible();
    await expect(day.getAllByText(/^expected/)).toHaveLength(2);
  },
};

export const SeveralMarksOnADay: Story = {
  args: {
    data: attendanceMonth(MONTH, {
      "2026-11-11": { ...late("10:12", 32), modifiers: [DayModifier.LATE_IN, DayModifier.REMOTE], workMode: "Remote" },
      "2026-11-12": { ...REGULARISED, ...late("10:12", 32), modifiers: [DayModifier.LATE_IN, DayModifier.REGULARIZED, DayModifier.ON_SITE], workMode: "On-site" },
      "2026-11-14": {
        ...MISSING_CHECK_OUT,
        ...late("11:05", 85),
        status: DayStatus.PRESENT,
        modifiers: [DayModifier.LATE_IN, DayModifier.WORKED_ON_OFF_DAY, DayModifier.ON_SITE, DayModifier.MISSING_CHECK_OUT],
        actual: punches("11:05", null),
        workMode: "On-site",
      },
    }),
  },
  play: async ({ canvas }) => {
    const day = await openDay(
      canvas,
      /^14 November, Present, Late check-in, Worked on an off day, On-site, Check-out missing, in 11:05 AM$/,
    );
    for (const mark of ["Late check-in", "Worked on an off day", "On-site", "Check-out missing"]) {
      await expect(day.getAllByText(mark)[0]).toBeVisible();
    }
  },
};

/** Waiting for approval on the 5th, regularised on the 6th, rejected on the 12th. */
export const Corrections: Story = {
  args: {
    data: attendanceMonth(MONTH, {
      "2026-11-05": CHECK_OUT_PENDING,
      "2026-11-06": REGULARISED,
      "2026-11-12": REQUEST_REJECTED,
    }),
  },
  play: async ({ canvas }) => {
    const pending = await openDay(canvas, /^5 November, Present, Approval pending/);
    await expect(pending.getByText("requested 6:40 PM")).toBeVisible();
    await expect(pending.getByText("Check-out · pending · Reporting manager")).toBeVisible();
    await closeDay();
    const regularised = await openDay(canvas, /^6 November, Present, Regularised/);
    await expect(regularised.getByText("Check-out · approved")).toBeVisible();
  },
};

/** Closing the day gives the focus back to its cell. */
export const SelectedDay: Story = {
  play: async ({ canvas }) => {
    const cell = dayButton(canvas, /^20 November, Half day/);
    const day = await openDay(canvas, /^20 November, Half day/);
    await expect(day.getByRole("heading", { name: "Friday, 20 November 2026" })).toBeVisible();
    await expect(day.getByText("Casual Leave · half day (1st half)")).toBeVisible();
    await expect(day.getByText("2:00 PM")).toBeVisible();
    await expect(day.getByText("4h 35m")).toBeVisible();
    await closeDay();
    await expect(canvas.getByRole("gridcell", { selected: true })).toContainElement(cell);
    await waitFor(() => expect(cell).toHaveFocus());
  },
};

export const DayPreview: Story = {
  play: async ({ canvas }) => {
    await userEvent.hover(dayButton(canvas, /^12 November, Present, Late check-in/));
    await screen.findByText("12 November 2026");
    await animationsSettled();
    await expect(screen.getByText("Late by 32m · moderately late")).toBeVisible();
    await expect(screen.getByText("Open the day to raise a request.")).toBeVisible();
    await expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  },
};

/** A day stays in colour when its state or any of its marks is picked. */
export const LegendFilter: Story = {
  play: async ({ canvas }) => {
    const legend = within(canvas.getByRole("group", { name: "Highlight days by category" }));
    await userEvent.click(legend.getByRole("button", { name: "Absent 1 day" }));
    await expect(canvas.getByText("1 day highlighted")).toBeVisible();
    await userEvent.click(legend.getByRole("button", { name: "Late check-in 3 days" }));
    await expect(legend.getByRole("button", { name: "Absent 1 day" })).toHaveAttribute("aria-pressed", "true");
    await expect(canvas.getByText("4 days highlighted")).toBeVisible();

    await userEvent.click(canvas.getByRole("button", { name: "Clear Filter" }));
    await expect(legend.getByRole("button", { name: "Absent 1 day" })).toHaveAttribute("aria-pressed", "false");
    await userEvent.click(legend.getByRole("button", { name: "Late check-in 3 days" }));
    await expect(canvas.getByText("3 days highlighted")).toBeVisible();
  },
};

export const UnusedCategories: Story = {
  args: { data: attendanceMonth(MONTH, {}) },
  play: async ({ canvas }) => {
    await expect(canvas.queryByRole("button", { name: "Regularised 0 days" })).not.toBeInTheDocument();
    await userEvent.click(canvas.getByRole("button", { name: "16 Unused" }));
    await expect(canvas.getByRole("button", { name: "Regularised 0 days" })).toBeDisabled();
    await expect(canvas.getByRole("button", { name: "Hide Unused" })).toHaveAttribute("aria-expanded", "true");
  },
};

export const ConfiguredColoursAndNames: Story = {
  args: {
    appearance: RENAMED_APPEARANCE,
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("button", { name: "Time off 1 day" })).toBeVisible();
    const day = await openDay(canvas, /^6 November, In office, Manually approved/);
    await expect(day.getByText("Manually approved")).toBeVisible();
  },
};

/** The day closes, and the page gets the day to open its form for. */
export const RaiseARequest: Story = {
  args: { onRaiseForEmployee: fn() },
  play: async ({ args, canvas }) => {
    const missing = await openDay(canvas, /^13 November, Present, Check-out missing/);
    await userEvent.click(missing.getByRole("button", { name: "Raise a Request" }));
    await expect(args.onRaiseRequest).toHaveBeenCalledWith(expect.objectContaining({ date: "2026-11-13" }));
    await dayClosed();

    const absent = await openDay(canvas, /^5 November, Absent/);
    await userEvent.click(absent.getByRole("button", { name: "Raise for Another Employee" }));
    await expect(args.onRaiseForEmployee).toHaveBeenCalledWith(expect.objectContaining({ date: "2026-11-05" }));
    await dayClosed();

    const onLeave = await openDay(canvas, /^17 November, On leave/);
    await expect(onLeave.queryByRole("button", { name: /raise/i })).not.toBeInTheDocument();
  },
};

export const ReadOnly: Story = {
  args: { onRaiseRequest: undefined },
  play: async ({ canvas }) => {
    const day = await openDay(canvas, /^5 November, Absent/);
    await expect(day.queryByRole("button", { name: /raise/i })).not.toBeInTheDocument();
    await expect(day.queryByRole("separator")).not.toBeInTheDocument();
  },
};

/** The company takes corrections from the 16th only. */
export const CorrectionWindowClosed: Story = {
  args: {
    data: attendanceMonth(MONTH, {
      "2026-11-05": {
        ...ABSENT,
        canRaiseCorrection: false,
        correctionRefusedReason: CorrectionRefusal.OUTSIDE_WINDOW,
        correctionEarliestDate: "2026-11-16",
      },
    }),
  },
  play: async ({ canvas }) => {
    const day = await openDay(canvas, /^5 November, Absent/);
    await expect(day.getByText(/Corrections can be raised for 16 November 2026 onwards/)).toBeVisible();
    await expect(day.queryByRole("button", { name: "Raise a Request" })).not.toBeInTheDocument();
  },
};

export const BothTimesAwaitingApproval: Story = {
  args: { data: attendanceMonth(MONTH, { "2026-11-05": BOTH_TIMES_PENDING }) },
  play: async ({ canvas }) => {
    const day = await openDay(canvas, /^5 November, Absent, Approval pending/);
    await expect(day.getByText("Both times awaiting approval")).toBeVisible();
    await expect(day.getByText("Check-in & check-out · pending · Reporting manager")).toBeVisible();
    await expect(day.queryByRole("button", { name: "Raise a Request" })).not.toBeInTheDocument();
  },
};

export const Empty: Story = {
  args: { data: { ...attendanceMonth(MONTH, {}), days: [], legend: [] } },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Nothing recorded in November 2026.")).toBeVisible();
    await userEvent.click(dayButton(canvas, /^5 November$/));
    await expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  },
};

export const Loading: Story = {
  args: { data: undefined, isLoading: true },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("status", { name: "Loading November 2026" })).toBeVisible();
    await expect(canvas.getByRole("grid")).toHaveAttribute("aria-busy", "true");
  },
};

export const LoadError: Story = {
  args: { data: undefined, isError: true },
  play: async ({ args, canvas }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Try Again" }));
    await expect(args.onRetry).toHaveBeenCalled();
    await expect(canvas.getByRole("button", { name: "Next month" })).toBeEnabled();
  },
};

/** Page Down keeps the focus on the same date of the next month, also while that month is still loading. */
export const Keyboard: Story = {
  play: async ({ args, canvas }) => {
    const focusIsOn = (name: RegExp) => waitFor(() => expect(dayButton(canvas, name)).toHaveFocus());
    const grid = within(canvas.getByRole("grid"));
    await expect(grid.getAllByRole("button").filter((day) => day.tabIndex === 0)).toHaveLength(1);

    canvas.getByRole("button", { name: "Next month" }).focus();
    await userEvent.tab();
    await focusIsOn(/^26 November/);
    await userEvent.keyboard("{ArrowUp}{ArrowLeft}");
    await focusIsOn(/^18 November/);
    await userEvent.keyboard("{Home}");
    await focusIsOn(/^16 November/);
    await userEvent.keyboard("{End}");
    await focusIsOn(/^22 November/);
    await userEvent.keyboard("{PageDown}");
    await focusIsOn(/^22 December, Upcoming/);
    await expect(args.onMonthChange).toHaveBeenLastCalledWith("2026-12");
    mocked(args.onMonthChange).mockClear();
    await userEvent.keyboard("{Shift>}{PageUp}{/Shift}");
    await expect(args.onMonthChange).toHaveBeenLastCalledWith("2025-12");
    await focusIsOn(/^22 December, Present/);

    await userEvent.keyboard("{Enter}");
    const day = await openedDay();
    await expect(day.getByRole("heading", { name: "Monday, 22 December 2025" })).toBeVisible();
    await closeDay();
    await focusIsOn(/^22 December/);
  },
};

export const Dark: Story = {
  args: { data: attendanceMonth(MONTH, { ...ORDINARY_DAYS, "2026-11-25": DAY_OFF }) },
  globals: { mode: "dark" },
};

export const Phone: Story = {
  globals: { viewport: { value: "mobile1" } },
  play: async ({ canvas }) => {
    const day = await openDay(canvas, /^17 November, On leave/);
    await expect(day.getByText("Casual Leave · full day")).toBeVisible();
    await closeDay();
  },
};

/** The column it has on the Attendance page: the calendar follows the space it is given, not the window. */
export const NarrowColumn: Story = {
  render: (args) => <div className="max-w-xl"><AttendancePage {...args} /></div>,
};
