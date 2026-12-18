import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";

import ApplyLeaveCalendar, { type ApplyLeaveCalendarProps } from "./ApplyLeaveCalendar";

import {
  COMPANY_APPEARANCE, FISCAL_YEAR_START, HOLIDAYS, MONTH, NO_SELECTION, previewLeave, TODAY, WEDNESDAYS_OFF,
} from "./apply-leave-calendar.fixtures";
import type { LeaveSelection } from "./leave-day";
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
 * Leave out `onSelectionChange` to show a saved request. The leave types, the sandwich days and the chargeable days come from the
 * caller: here a fixture gives two casual, one sick, one floater and one annual day, and the rest is unpaid.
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
const feedback = (canvas: Canvas) => canvas.getByRole("status");
const bandOf = (day: HTMLElement) => day.querySelector('[data-slot="leave-range"]');
const isFilled = (day: HTMLElement) => !!day.querySelector("[data-range-end]");
const fillOf = (day: HTMLElement) => getComputedStyle(day.querySelector('[data-slot="leave-day-circle"]')!).backgroundColor;
const legendFill = (canvas: Canvas, label: string) =>
  getComputedStyle(within(canvas.getByRole("list", { name: "Legend" })).getByText(label)).backgroundColor;
const dotIn = (day: HTMLElement) => day.querySelector('[data-slot="leave-day-mark"]');
const quickPick = (canvas: Canvas, name: string) => within(canvas.getByRole("group", { name: "Quick pick" })).getByRole("button", { name });
const legendOf = (canvas: Canvas) =>
  within(canvas.getByRole("list", { name: "Legend" })).getAllByRole("listitem").map((entry) => entry.textContent);

/** Press Today or Tomorrow for one day, or click two days for a range. The same day again clears it, and a third pick starts over. */
export const ApplyLeave: Story = {
  play: async ({ args, canvas }) => {
    await expect(feedback(canvas)).toHaveTextContent("Pick a start date, then an end date.");
    await expect(legendOf(canvas)).toEqual(["Today", "Charged", "Team off", "Holiday"]);

    await press(canvas.getByRole("button", { name: "Next month" }));
    await press(quickPick(canvas, "Tomorrow"));
    await expect(args.onMonthChange).toHaveBeenLastCalledWith(MONTH);
    await expect(args.onSelectionChange).toHaveBeenLastCalledWith({ from: "2026-11-05", to: "2026-11-05" });
    await expect(quickPick(canvas, "Tomorrow")).toHaveAttribute("aria-pressed", "true");
    await expect(feedback(canvas)).toHaveTextContent("Chargeable: 1 day");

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
    await expect(feedback(canvas)).toHaveTextContent("2026.11.23 – 2026.11.25");
    await animationsSettled();
  },
};

/** Every day has its legend entry's colour: today, charged, unpaid and sandwich. Other days off are not charged. */
export const DateRange: Story = {
  args: { selection: { from: "2026-11-12", to: "2026-11-23" } },
  play: async ({ canvas }) => {
    const start = dayButton(canvas, /^12 November 2026, Start date · Casual Leaves$/);
    const end = dayButton(canvas, /^23 November 2026, End date · Unpaid Leaves$/);
    await expect([start, end].map(isFilled)).toEqual([true, true]);
    await expect(bandOf(dayButton(canvas, /^14 November 2026, In range · Saturday — not charged$/))).toBeInTheDocument();
    await expect(dayButton(canvas, /^21 November 2026, In range · Sandwich — excluded from salary/)).toBeVisible();
    await expect(bandOf(dayButton(canvas, /^24 November/))).not.toBeInTheDocument();

    await expect(feedback(canvas)).toHaveTextContent("Chargeable: 8 days");
    await expect(canvas.getByRole("note")).toHaveTextContent("2 days of weekend/holiday between your dates");
    await expect(legendOf(canvas)).toEqual(["Today", "Charged", "Team off", "Holiday", "Unpaid leave", "Sandwich · Unpaid"]);
    await expect(fillOf(dayButton(canvas, /^19 November/))).toBe(legendFill(canvas, "Unpaid leave"));
    await expect(fillOf(end)).toBe(legendFill(canvas, "Unpaid leave"));
    await expect(fillOf(dayButton(canvas, /^21 November/))).toBe(legendFill(canvas, "Sandwich · Unpaid"));
    const band = bandOf(dayButton(canvas, /^13 November/))!;
    await expect(getComputedStyle(band).backgroundColor).toBe(legendFill(canvas, "Charged"));
    await expect(fillOf(start)).toBe(legendFill(canvas, "Charged"));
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

/** Days before joining, days of another leave, and today once it is worked. The line under the calendar says why. */
export const UnavailableDates: Story = {
  args: { blockedDates: new Set(["2026-11-18", "2026-11-19"]), dateOfJoining: "2026-11-03", isTodayWorked: true },
  play: async ({ args, canvas }) => {
    await expect(quickPick(canvas, "Today")).toBeDisabled();
    await pick(canvas, /^2 November/);
    await expect(feedback(canvas)).toHaveTextContent("2026.11.02: Before joining date.");
    await pick(canvas, /^4 November/);
    await expect(feedback(canvas)).toHaveTextContent("nothing left to take as leave");
    await pick(canvas, /^18 November/);
    await expect(feedback(canvas)).toHaveTextContent("2026.11.18: Already have a leave here.");
    await expect(args.onSelectionChange).not.toHaveBeenCalled();

    await pick(canvas, /^16 November/);
    await pick(canvas, /^20 November/);
    await expect(feedback(canvas)).toHaveTextContent("This range overlaps a leave you already have (2026.11.18, 2026.11.19).");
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
