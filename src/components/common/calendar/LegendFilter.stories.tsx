import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, userEvent } from "storybook/test";

import { LegendFilter } from "./LegendFilter";
import { Badge } from "@/ds/ui/badge";

const ENTRIES = [
  { value: "present", content: <Badge variant="success" dot>Present 13</Badge> },
  { value: "leave", content: <Badge variant="warning" dot>On leave 4</Badge> },
  { value: "absent", content: <Badge variant="danger" dot>Absent 0</Badge>, isUnused: true },
];

/** The legend of the Attendance, Event and Meetings calendars. It only reports the picks; the page filters by them. */
const meta = {
  title: "Components/Calendar/Legend Filter",
  component: LegendFilter,
  args: { label: "Highlight days by category", entries: ENTRIES, value: [], onValueChange: () => undefined },
  render: function Render(args) {
    const [picks, setPicks] = useState<string[]>([]);
    return <LegendFilter {...args} value={picks} onValueChange={setPicks} hint={`${picks.length} picked`} />;
  },
} satisfies Meta<typeof LegendFilter>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas }) => {
    const present = canvas.getByRole("button", { name: "Present 13" });
    await userEvent.click(present);
    await userEvent.click(canvas.getByRole("button", { name: "On leave 4" }));
    await expect(present).toHaveAttribute("aria-pressed", "true");
    await expect(canvas.getByText("2 picked")).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "Clear Filter" }));
    await expect(present).toHaveAttribute("aria-pressed", "false");
    await expect(present).toHaveFocus();
  },
};
