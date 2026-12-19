import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, screen, userEvent, waitFor } from "storybook/test";

import IconPickerModal from "./IconPickerModal";

/** Choose and optionally recolour a Lucide icon searched locally on the device. */
const meta = {
  title: "Forms/Select/Icon Picker",
  component: IconPickerModal,
  args: {
    show: true,
    onHide: fn(),
    onSelect: fn(),
  },
} satisfies Meta<typeof IconPickerModal>;

export default meta;
type Story = StoryObj<typeof meta>;

const selectIcon = async (name: RegExp) => {
  await userEvent.click(await screen.findByRole("button", { name, pressed: false }));
  await userEvent.click(screen.getByRole("button", { name: /Select This Icon/ }));
};

export const NoIconYet: Story = {
  play: async ({ args }) => {
    await expect(screen.getByRole("button", { name: /Select This Icon/ })).toBeDisabled();
    await expect(await screen.findByText("Popular icons")).toBeVisible();
    await selectIcon(/^House$/);
    await expect(args.onSelect).toHaveBeenCalledWith("lucide:house");
  },
};

export const SavedLucideIcon: Story = {
  args: { value: "lucide:wallet?color=%232563EB" },
  play: async ({ args }) => {
    await waitFor(() => expect(screen.getByTestId("selected-icon-preview").querySelector("svg.lucide")).not.toBeNull());
    await userEvent.type(await screen.findByRole("textbox", { name: /Search Lucide icons/ }), "piggy");
    await selectIcon(/Piggy Bank/);
    await expect(args.onSelect).toHaveBeenCalledWith("lucide:piggy-bank?color=%232563EB");
  },
};
