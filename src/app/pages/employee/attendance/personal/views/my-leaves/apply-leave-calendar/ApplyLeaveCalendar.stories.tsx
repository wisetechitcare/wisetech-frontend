import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";

import ApplyLeaveCalendar, { type ApplyLeaveCalendarProps } from "./ApplyLeaveCalendar";

import {
  COMPANY_APPEARANCE, COMPANY_LEAVE_TYPE_COLORS, FISCAL_YEAR_START, HOLIDAYS, MONTH, NO_SELECTION, previewLeave, TODAY, WEDNESDAYS_OFF,
} from "./apply-leave-calendar.fixtures";
import { CHARGED_LABEL, type LeaveSelection } from "./leave-day";
import { animationsSettled } from "@/ds/lib/motion";

/** Holds the month and the selection, and previews the leave, as the Apply Leave form would. */
function LeavePage(args: ApplyLeaveCalendarProps) {
  const [month, setMonth] = useState<string>(args.month);
  const [selection, setSelection] = useState<LeaveSelection>(args.selection);

  return (
    <ApplyLeaveCalendar
      {...previewLeave(selection, args)}
      {...args}
      month={month}
      onMonthChange={(next) => {
        args.onMonthChange(next);
        setMonth(next);
      }}
      selection={selection}
      onSelectionChange={args.onSelectionChange && ((next) => {
        args.onSelectionChange?.(next);
        setSelection(next);
      })}
    />
  );
}

/**
 * Picks the days of a leave request, in the Apply Leave dialog.
 *
 * Leave out `onSelectionChange` to show a saved request. The leave types and the sandwich days come from the caller: here a fixture gives two casual, one sick, one floater and one annual day, and the rest is unpaid.
 */
const meta = {
  title: "Components/Calendar/Apply Leave Calendar",
  component: ApplyLeaveCalendar,
  args: {
    month: MONTH,
    today: TODAY,
    fiscalYearStart: FISCAL_YEAR_START,
    selection: NO_SELECTION,
    holidays: HOLIDAYS,
    appearance: COMPANY_APPEARANCE,
    leaveTypeColors: COMPANY_LEAVE_TYPE_COLORS,
    onMonthChange: fn(),
    onSelectionChange: fn(),
  },
  parameters: {
    // A custom Badge always has white text: how that reads on a light configured colour is the admin's call (see the Badge
    // stories). Everything else is still checked.
    a11y: { config: { rules: [{ id: "color-contrast", selector: ":not([data-slot='badge'][data-variant='custom'], [data-slot='badge'][data-variant='custom'] *)" }] } },
  },
  render: (args) => <LeavePage {...args} />,
} satisfies Meta<typeof ApplyLeaveCalendar>;

export default meta;
type Story = StoryObj<typeof meta>;
type Canvas = ReturnType<typeof within>;

const dayButton = (canvas: Canvas, name: RegExp) => canvas.getByRole("button", { name });
/** The accessibility check must not see a tooltip or a pressed button half faded. */
const press = async (button: HTMLElement) => {
  await userEvent.click(button);
  await animationsSettled();
};
const pick = (canvas: Canvas, name: RegExp) => press(dayButton(canvas, name));
const bandOf = (day: HTMLElement) => day.querySelector('[data-slot="leave-range"]');
const isFilled = (day: HTMLElement) => !!day.querySelector("[data-range-end]");
const fillOf = (day: HTMLElement) => getComputedStyle(day.querySelector('[data-slot="leave-day-circle"]')!).backgroundColor;
const bandFill = (day: HTMLElement) => getComputedStyle(bandOf(day)!).backgroundColor;
const rgbOf = (hex: string) => `rgb(${hex.match(/\w\w/g)!.map((pair) => parseInt(pair, 16)).join(", ")})`;
const legendFill = (canvas: Canvas, label: string) =>
  getComputedStyle(within(canvas.getByRole("list", { name: "Legend" })).getByText(label)).backgroundColor;
const dotIn = (day: HTMLElement) => day.querySelector('[data-slot="leave-day-mark"]');
const quickPick = (canvas: Canvas, name: string) => within(canvas.getByRole("group", { name: "Quick pick" })).getByRole("button", { name });
const legendOf = (canvas: Canvas) =>
  within(canvas.getByRole("list", { name: "Legend" })).getAllByRole("listitem").map((entry) => entry.textContent);

/** Press Today or Tomorrow for one day, or click two days for a range. The same day again clears it, and a third pick starts over. */
export const ApplyLeave: Story = {
  play: async ({ args, canvas }) => {
    await expect(legendOf(canvas)).toEqual(["Today", CHARGED_LABEL, "Team off", "Holiday"]);

    await press(canvas.getByRole("button", { name: "Next month" }));
    await press(quickPick(canvas, "Tomorrow"));
    await expect(args.onMonthChange).toHaveBeenLastCalledWith(MONTH);
    await expect(args.onSelectionChange).toHaveBeenLastCalledWith({ from: "2026-11-05", to: "2026-11-05" });
    await expect(quickPick(canvas, "Tomorrow")).toHaveAttribute("aria-pressed", "true");

    await pick(canvas, /^3 November/);
    await expect(args.onSelectionChange).toHaveBeenLastCalledWith({ from: "2026-11-03", to: "2026-11-05" });
    await pick(canvas, /^23 November/);
    await expect(args.onSelectionChange).toHaveBeenLastCalledWith({ from: "2026-11-23", to: "2026-11-23" });

    await userEvent.hover(dayButton(canvas, /^25 November/));
    await waitFor(() => expect(bandOf(dayButton(canvas, /^24 November/))).toBeInTheDocument());
    await waitFor(() => expect(document.querySelector('[data-slot="tooltip-content"]')).toHaveTextContent("2026.11.25 · Available"));
    await pick(canvas, /^23 November/);
    await expect(args.onSelectionChange).toHaveBeenLastCalledWith(NO_SELECTION);

    quickPick(canvas, "Tomorrow").focus();
    await userEvent.tab();
    await waitFor(() => expect(dayButton(canvas, /^23 November/)).toHaveFocus());
    await userEvent.keyboard("{Enter}{ArrowRight}{ArrowRight}");
    await waitFor(() => expect(dayButton(canvas, /^25 November/)).toHaveFocus());
    await userEvent.keyboard(" ");
    await expect(args.onSelectionChange).toHaveBeenLastCalledWith({ from: "2026-11-23", to: "2026-11-25" });
    await animationsSettled();
  },
};

/** The range runs on as one ribbon, each day in its legend entry's colour, the start and the end filled. A free day off carries on the leave around it. */
export const DateRange: Story = {
  args: { selection: { from: "2026-11-12", to: "2026-11-23" } },
  play: async ({ canvas }) => {
    const start = dayButton(canvas, /^12 November 2026, Start date · Casual Leaves$/);
    const end = dayButton(canvas, /^23 November 2026, End date · Unpaid Leaves$/);
    await expect([start, end].map(isFilled)).toEqual([true, true]);
    await expect(bandOf(dayButton(canvas, /^14 November 2026, In range · Saturday — not charged$/))).toBeInTheDocument();
    await expect(dayButton(canvas, /^21 November 2026, In range · Sandwich — excluded from salary/)).toBeVisible();
    await expect(bandOf(dayButton(canvas, /^24 November/))).not.toBeInTheDocument();

    await expect(canvas.getByRole("note")).toHaveTextContent("Sandwich rule · 2026.11.21, 2026.11.22: a weekend or holiday between your leave days is unpaid");
    await expect(legendOf(canvas)).toEqual([
      "Today", "Casual Leaves", "Sick Leaves", "Floater Leaves", "Annual Leaves", "Unpaid Leaves", "Sandwich · Unpaid weekend/holiday", "Team off", "Holiday",
    ]);
    await expect(bandFill(start)).toBe(legendFill(canvas, "Casual Leaves"));
    await expect(bandFill(dayButton(canvas, /^18 November/))).toBe(legendFill(canvas, "Annual Leaves"));
    await expect(bandFill(dayButton(canvas, /^14 November/))).toBe(bandFill(dayButton(canvas, /^13 November/)));
    await expect(fillOf(start)).toBe(rgbOf(COMPANY_LEAVE_TYPE_COLORS.casualLeaveColor));
    await expect(fillOf(end)).toBe(rgbOf(COMPANY_LEAVE_TYPE_COLORS.unpaidLeaveColor));
    await expect(fillOf(dayButton(canvas, /^22 November/))).toBe(legendFill(canvas, "Sandwich · Unpaid weekend/holiday"));
    await expect(fillOf(dayButton(canvas, /^4 November/))).toBe(legendFill(canvas, "Today"));
  },
};

/** Today keeps the brand colour when it is picked. Its ring shows that it is charged. */
export const TodayPicked: Story = {
  args: { selection: { from: TODAY, to: TODAY } },
  play: async ({ canvas }) => {
    await expect(fillOf(dayButton(canvas, /^4 November 2026, Selected/))).toBe(legendFill(canvas, "Today"));
  },
};

/** Days before joining, days of another leave, and today once it is worked. Each day says why it cannot be picked. */
export const UnavailableDates: Story = {
  args: { blockedDates: new Set(["2026-11-18", "2026-11-19"]), dateOfJoining: "2026-11-03", isTodayWorked: true },
  play: async ({ args, canvas }) => {
    await expect(quickPick(canvas, "Today")).toBeDisabled();
    await pick(canvas, /^2 November 2026, Before joining date$/);
    await expect(canvas.getByRole("status")).toHaveTextContent("2026.11.02: Before joining date.");
    await pick(canvas, /^4 November 2026, .*nothing left to take as leave$/);
    await pick(canvas, /^18 November 2026, Already have a leave here$/);
    await expect(args.onSelectionChange).not.toHaveBeenCalled();

    await pick(canvas, /^16 November/);
    await pick(canvas, /^20 November/);
    await expect(args.onSelectionChange).toHaveBeenLastCalledWith({ from: "2026-11-16", to: "2026-11-20" });
    await expect(bandOf(dayButton(canvas, /^18 November/))).toHaveAttribute("data-invalid");
  },
};

/** This branch has every Wednesday off. */
export const TeamOffDays: Story = {
  args: { workingAndOffDays: WEDNESDAYS_OFF, selection: { from: "2026-11-16", to: "2026-11-19" } },
  play: async ({ canvas }) => {
    await expect(dotIn(dayButton(canvas, /^11 November 2026, Team off — not charged$/))).toBeInTheDocument();
    await expect(dotIn(dayButton(canvas, /^18 November 2026, In range · Team off — not charged$/))).not.toBeInTheDocument();
  },
};

/** A saved request over the end of the fiscal year. Its days cannot be picked, and a click on one still to come starts the edit. */
export const ViewRequest: Story = {
  args: {
    month: "2027-03",
    today: "2027-04-01",
    fiscalYearStart: "2027-04-01",
    selection: { from: "2027-03-30", to: "2027-04-02" },
    onSelectionChange: undefined,
    onEditRequest: fn(),
  },
  play: async ({ args, canvas }) => {
    await expect(canvas.getByText("FY 2026-27 · Apr–Mar")).toBeVisible();
    await expect(dayButton(canvas, /^30 March 2027, Start date · Casual Leaves$/)).toBeVisible();
    await expect(canvas.queryByRole("group", { name: "Quick pick" })).not.toBeInTheDocument();

    await pick(canvas, /^31 March/);
    await expect(args.onEditRequest).not.toHaveBeenCalled();
    await pick(canvas, /^2 April/);
    await expect(args.onEditRequest).toHaveBeenCalledOnce();
  },
};
