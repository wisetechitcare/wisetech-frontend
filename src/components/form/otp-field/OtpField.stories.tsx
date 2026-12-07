import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, waitFor } from "storybook/test";

import OtpField, { OtpLength } from "./OtpField";

const meta = {
  title: "Forms/Input/OTP Field",
  component: OtpField,
  args: {
    label: "Verification code",
    name: "otp",
    length: OtpLength.SIX,
    required: true,
    hint: "Enter the 6-digit code sent to your phone.",
    onChange: fn(),
    onComplete: fn(),
  },
  argTypes: {
    length: {
      control: "radio",
      options: [OtpLength.THREE, OtpLength.SIX],
    },
  },
  decorators: [
    (Story) => (
      <div className="w-80">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof OtpField>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ args, canvas }) => {
    // input-otp intercepts paste events natively — paste is more reliable than
    // typing char-by-char which can outpace the library's internal state machine.
    const input = canvas.getByRole("textbox");
    await userEvent.click(input);
    await userEvent.paste("482913");
    await waitFor(() => expect(args.onComplete).toHaveBeenCalledWith("482913"), { timeout: 5000 });
  },
};

export const ThreeDigits: Story = {
  args: {
    label: "OTP",
    length: OtpLength.THREE,
    hint: "Enter the 3-digit code.",
  },
  play: async ({ args, canvas }) => {
    const input = canvas.getByRole("textbox");
    await userEvent.click(input);
    await userEvent.paste("482");
    await waitFor(() => expect(args.onComplete).toHaveBeenCalledWith("482"), { timeout: 5000 });
  },
};

export const Invalid: Story = {
  args: {
    value: "123",
    error: { type: "validate", message: "Enter the complete code." },
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Enter the complete code.")).toBeInTheDocument();
  },
};

/** A security PIN hides each digit. The value is still the digits. */
export const SecurityPin: Story = {
  args: {
    label: "Security PIN",
    hint: "Enter your 6-digit security PIN.",
    masked: true,
    value: "482913",
  },
  play: async ({ canvas }) => {
    await expect(canvas.getAllByText("•")).toHaveLength(6);
    await expect(canvas.queryByText("482913")).not.toBeInTheDocument();
  },
};

/** No digit is ever painted while a PIN is typed or deleted, not even for an animation frame. */
export const SecurityPinTyping: Story = {
  args: {
    label: "Security PIN",
    hint: "Enter your 6-digit security PIN.",
    masked: true,
  },
  play: async ({ args, canvas, canvasElement }) => {
    const painted: string[] = [];
    const observer = new MutationObserver(() => painted.push(canvasElement.innerText));
    observer.observe(canvasElement, { childList: true, subtree: true, characterData: true });
    await userEvent.click(canvas.getByRole("textbox"));
    await userEvent.keyboard("48291");
    await userEvent.keyboard("{Backspace}");
    await userEvent.keyboard("13");
    await waitFor(() => expect(args.onComplete).toHaveBeenCalledWith("482913"), { timeout: 5000 });
    observer.disconnect();
    await expect(painted.length).toBeGreaterThan(0);
    await expect(painted.filter((text) => /\d/.test(text.replace(/6-digit/g, "")))).toEqual([]);
  },
};

export const Disabled: Story = {
  args: {
    value: "482913",
    disabled: true,
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("textbox")).toBeDisabled();
  },
};
