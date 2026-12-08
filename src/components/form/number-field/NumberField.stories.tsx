import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent } from "storybook/test";

import NumberField, { type NumberFieldProps } from "./NumberField";

const meta = {
  title: "Forms/Input/Number Field",
  component: NumberField,
  args: {
    label: "Notice period (days)",
    min: 0,
    step: 1,
    showSteppers: true,
    onChange: fn(),
  },
} satisfies Meta<typeof NumberField>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Type, delete every digit with Backspace (the first included), retype, Home/End, and step with − / +. */
export const Default: Story = {
  play: async ({ args, canvas }) => {
    const input = canvas.getByRole("textbox", { name: /Notice period/i });

    await userEvent.click(input);
    await userEvent.keyboard("30");
    await expect(input).toHaveValue("30");

    await userEvent.keyboard("{Backspace}{Backspace}");
    await expect(input).toHaveValue("");

    await userEvent.keyboard("5");
    await userEvent.tab();
    await expect(input).toHaveValue("5");
    await expect(args.onChange).toHaveBeenLastCalledWith(5);

    // Home/End move the caret like any text box — they never jump the value to `min`.
    await userEvent.click(input);
    await userEvent.keyboard("{Home}");
    await expect(input).toHaveValue("5");
    await expect((input as HTMLInputElement).selectionStart).toBe(0);

    await userEvent.click(canvas.getByRole("button", { name: /Increase/i }));
    await expect(input).toHaveValue("6");
    await userEvent.click(canvas.getByRole("button", { name: /Decrease/i }));
    await expect(input).toHaveValue("5");
  },
};

export const Invalid: Story = {
  args: {
    defaultValue: 120,
    max: 90,
    error: { type: "validate", message: "Notice period cannot exceed 90 days." },
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Notice period cannot exceed 90 days.")).toBeInTheDocument();
    await expect(canvas.getByRole("textbox", { name: /Notice period/i })).toHaveAttribute("aria-invalid", "true");
  },
};

export const Disabled: Story = {
  args: {
    defaultValue: 30,
    disabled: true,
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("textbox", { name: /Notice period/i })).toBeDisabled();
    await expect(canvas.getByRole("button", { name: /Increase/i })).toBeDisabled();
    await expect(canvas.getByRole("button", { name: /Decrease/i })).toBeDisabled();
  },
};

function ControlledNumber(args: NumberFieldProps) {
  const [value, setValue] = React.useState<number | null>(args.value ?? null);
  return (
    <div className="grid gap-2">
      <NumberField
        {...args}
        value={value}
        onChange={(next) => {
          setValue(next);
          args.onChange?.(next);
        }}
      />
      <p className="text-sm text-muted-foreground">Value: {value === null ? "empty" : value}</p>
    </div>
  );
}

/** Controlled with a `number | null` value, as with React Hook Form's `Controller`. Cleared → `null`. */
export const Controlled: Story = {
  render: (args) => <ControlledNumber {...args} />,
  args: { label: "Quantity", value: 10 },
  play: async ({ args, canvas }) => {
    const input = canvas.getByRole("textbox", { name: /Quantity/i });

    await userEvent.click(input);
    await userEvent.keyboard("{End}{Backspace}{Backspace}");
    await expect(input).toHaveValue("");
    await userEvent.tab();
    await expect(args.onChange).toHaveBeenLastCalledWith(null);
    await expect(canvas.getByText("Value: empty")).toBeInTheDocument();

    await userEvent.click(input);
    await userEvent.keyboard("7");
    await userEvent.tab();
    await expect(canvas.getByText("Value: 7")).toBeInTheDocument();
  },
};
