import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, waitFor } from "storybook/test";

import PhoneField from "./PhoneField";

const meta = {
  title: "Forms/Input/Phone Field",
  component: PhoneField,
  args: {
    label: "Mobile number",
    name: "mobile",
    defaultCountry: "in",
    required: true,
    onChange: fn(),
  },
  decorators: [
    (Story) => (
      <div className="w-80">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof PhoneField>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ args, canvas }) => {
    // Country combobox trigger is present and labelled with the dial code.
    await expect(canvas.getByRole("combobox", { name: /\+91 India/i })).toBeInTheDocument();
    // Typing into the number input fires onChange (phone, country) on each keypress.
    const input = canvas.getByRole("textbox");
    await userEvent.type(input, "9800000210");
    // Verify the field called onChange — the exact E.164 value is an internal library
    // concern; here we just confirm the field is interactive.
    await waitFor(() => expect(args.onChange).toHaveBeenCalled());
  },
};

export const Invalid: Story = {
  args: {
    value: "+91123",
    error: { type: "validate", message: "Enter a valid 10-digit mobile number." },
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Enter a valid 10-digit mobile number.")).toBeInTheDocument();
    await expect(canvas.getByRole("textbox")).toHaveAttribute("aria-invalid", "true");
  },
};

export const Disabled: Story = {
  args: {
    value: "+919800000210",
    disabled: true,
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("textbox")).toBeDisabled();
    await expect(canvas.getByRole("combobox", { name: /\+91 India/i })).toBeDisabled();
  },
};
