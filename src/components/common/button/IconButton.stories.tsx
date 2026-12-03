import type { Meta, StoryObj } from "@storybook/react-vite";
import { Check, CloudUpload, Copy, Download, Pencil, Plus, Settings, Trash2, type LucideIcon } from "lucide-react";
import { expect, fn, userEvent, waitFor } from "storybook/test";

import IconButton from "./IconButton";

import { ButtonSize, ButtonVariant } from "./button-variants";
import { animationsSettled } from "@/ds/lib/motion";

const ICON_EXAMPLES: Array<{ variant: ButtonVariant; icon: LucideIcon; label: string }> = [
  { variant: ButtonVariant.GHOST, icon: Settings, label: "Settings" },
  { variant: ButtonVariant.OUTLINE, icon: Download, label: "Download" },
  { variant: ButtonVariant.SECONDARY, icon: Copy, label: "Copy" },
  { variant: ButtonVariant.TINTED, icon: Pencil, label: "Edit" },
  { variant: ButtonVariant.INVERTED, icon: CloudUpload, label: "Upload" },
  { variant: ButtonVariant.PRIMARY, icon: Plus, label: "Add" },
  { variant: ButtonVariant.DESTRUCTIVE, icon: Trash2, label: "Delete" },
  { variant: ButtonVariant.SUCCESS, icon: Check, label: "Approve" },
];

const STATES = ["rest", "hover", "focus", "active", "disabled"] as const;

const nameOf = (values: Record<string, string>) =>
  Object.fromEntries(Object.entries(values).map(([name, value]) => [value, name]));
const VARIANT_NAMES = nameOf(ButtonVariant);

const meta = {
  title: "Components/Buttons/Icon Button",
  component: IconButton,
  args: { icon: <Pencil />, label: "Edit", onClick: fn() },
  argTypes: {
    variant: {
      control: { type: "select", labels: VARIANT_NAMES },
      options: ICON_EXAMPLES.map(({ variant }) => variant),
    },
    size: { control: { type: "select", labels: nameOf(ButtonSize) }, options: Object.values(ButtonSize) },
    tooltip: { control: "boolean" },
    loading: { control: "boolean" },
    disabled: { control: "boolean" },
    icon: { control: false },
  },
} satisfies Meta<typeof IconButton>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ args, canvas }) => {
    const button = canvas.getByRole("button", { name: "Edit" });
    await userEvent.click(button);
    await expect(args.onClick).toHaveBeenCalledTimes(1);
    await userEvent.keyboard("{Enter}");
    await expect(button).toHaveFocus();
    await expect(args.onClick).toHaveBeenCalledTimes(2);
  },
};

export const Variants: Story = {
  render: () => (
    <div className="flex flex-wrap items-center gap-3">
      {ICON_EXAMPLES.map(({ variant, icon: Icon, label }) => (
        <IconButton key={variant} variant={variant} icon={<Icon />} label={label} tooltip />
      ))}
    </div>
  ),
};

export const Sizes: Story = {
  render: () => (
    <div className="flex flex-wrap items-center gap-3">
      {Object.entries(ButtonSize).map(([name, size]) => (
        <IconButton key={size} variant={ButtonVariant.OUTLINE} size={size} icon={<Pencil />} label={`Edit (${name})`} />
      ))}
    </div>
  ),
  play: async ({ canvas }) => {
    const buttons = canvas.getAllByRole("button");
    await expect(buttons).toHaveLength(4);
    for (const button of buttons) await expect(button).toHaveAccessibleName();
  },
};

export const WithTooltip: Story = {
  args: { icon: <Settings />, label: "Settings", tooltip: true },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("button", { name: "Settings" })).toBeInTheDocument();
    await userEvent.tab();
    await waitFor(() =>
      expect(document.querySelector('[data-slot="tooltip-content"]')).toHaveTextContent("Settings"),
    );
    await animationsSettled();
  },
};

export const Disabled: Story = {
  args: { disabled: true },
  play: async ({ args, canvas }) => {
    const button = canvas.getByRole("button", { name: "Edit" });
    await expect(button).toBeDisabled();
    await userEvent.click(button, { pointerEventsCheck: 0 });
    await expect(args.onClick).not.toHaveBeenCalled();
  },
};

export const Loading: Story = {
  args: { loading: true, variant: ButtonVariant.TINTED },
  play: async ({ canvas }) => {
    const button = canvas.getByRole("button", { name: "Edit" });
    await expect(button).toBeDisabled();
    await expect(button).toHaveAttribute("aria-busy", "true");
    await expect(button.querySelector(".lucide-pencil")).toBeNull();
  },
};

export const States: Story = {
  parameters: {
    pseudo: {
      hover: ['[data-state-demo="hover"]'],
      focusVisible: ['[data-state-demo="focus"]'],
      active: ['[data-state-demo="active"]'],
    },
  },
  render: () => (
    <table className="border-separate border-spacing-x-4 border-spacing-y-3 text-left text-xs text-muted-foreground">
      <thead>
        <tr>
          <th scope="col">Variant</th>
          {STATES.map((state) => (
            <th key={state} scope="col" className="capitalize">
              {state}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {ICON_EXAMPLES.map(({ variant, icon: Icon, label }) => (
          <tr key={variant}>
            <th scope="row">{VARIANT_NAMES[variant]}</th>
            {STATES.map((state) => (
              <td key={state}>
                <IconButton
                  variant={variant}
                  icon={<Icon />}
                  label={`${label} (${state})`}
                  data-state-demo={state}
                  disabled={state === "disabled"}
                />
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  ),
};

export const StatesDark: Story = { ...States, globals: { mode: "dark" } };
