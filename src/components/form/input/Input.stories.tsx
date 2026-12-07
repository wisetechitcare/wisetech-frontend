import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent } from "storybook/test";

import { animationsSettled } from "@/ds/lib/motion";

import Input, { type InputProps } from "./Input";

function ControlledInput(args: InputProps) {
  const [value, setValue] = React.useState<string>((args.value as string) ?? "");
  return <Input {...args} value={value} onChange={(e) => setValue(e.target.value)} />;
}

const meta = {
  title: "Forms/Input/Input Field",
  component: Input,
  args: {
    label: "Full name",
    placeholder: "Enter your name",
  },
} satisfies Meta<typeof Input>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Uncontrolled: typing, full deletion, and re-typing all work. */
export const Default: Story = {
  play: async ({ canvas }) => {
    const input = canvas.getByPlaceholderText("Enter your name");

    await userEvent.type(input, "Aarav Sharma");
    await expect(input).toHaveValue("Aarav Sharma");

    // Real Backspace presses down to empty — the first character included.
    await userEvent.keyboard("{Backspace>12/}");
    await expect(input).toHaveValue("");

    // Field must be usable again after a full clear.
    await userEvent.type(input, "Priya");
    await expect(input).toHaveValue("Priya");
  },
};

export const Invalid: Story = {
  args: {
    type: "email",
    label: "Email",
    placeholder: "name@example.com",
    defaultValue: "aarav@",
    error: { type: "validate", message: "Enter a complete email address." },
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Enter a complete email address.")).toBeInTheDocument();
  },
};

export const Disabled: Story = {
  args: {
    label: "Employee ID",
    defaultValue: "E-1042",
    disabled: true,
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByDisplayValue("E-1042")).toBeDisabled();
  },
};

/** Controlled (`value` + `onChange`), as with React Hook Form's `Controller` or `useState`. */
export const Controlled: Story = {
  render: (args) => <ControlledInput {...args} />,
  args: {
    label: "Branch name",
    placeholder: "e.g. Mumbai HQ",
    value: "Edit me",
  },
  play: async ({ canvas }) => {
    const input = canvas.getByPlaceholderText("e.g. Mumbai HQ");

    // Backspace through the controlled value — the first character included.
    await userEvent.click(input);
    await userEvent.keyboard("{End}{Backspace>7/}");
    await expect(input).toHaveValue("");

    // Field must be usable after clearing in controlled mode.
    await userEvent.type(input, "Pune");
    await expect(input).toHaveValue("Pune");
  },
};

export const Password: Story = {
  args: {
    type: "password",
    label: "Password",
    autoComplete: "new-password",
  },
  play: async ({ canvas }) => {
    const input = canvas.getByLabelText("Password");
    await expect(input).toHaveAttribute("type", "password");

    await userEvent.click(canvas.getByRole("button", { name: "Show password" }));
    await expect(input).toHaveAttribute("type", "text");

    await userEvent.click(canvas.getByRole("button", { name: "Hide password" }));
    await expect(input).toHaveAttribute("type", "password");
    // Let the toggle's tooltip finish closing before the axe check measures it mid-fade.
    await animationsSettled();
  },
};
