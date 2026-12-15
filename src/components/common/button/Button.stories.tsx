import type { Meta, StoryObj } from "@storybook/react-vite";
import { ArrowRight, ChevronDown, Download, Plus, Send } from "lucide-react";
import { expect, fn, userEvent } from "storybook/test";

import Button from "./Button";

import { ButtonSize, ButtonVariant } from "./button-variants";

const VARIANT_EXAMPLES: Array<{ variant: ButtonVariant; label: string }> = [
  { variant: ButtonVariant.PRIMARY, label: "Save Changes" },
  { variant: ButtonVariant.SECONDARY, label: "Save Draft" },
  { variant: ButtonVariant.OUTLINE, label: "Cancel" },
  { variant: ButtonVariant.GHOST, label: "Load More" },
  { variant: ButtonVariant.TINTED, label: "Share" },
  { variant: ButtonVariant.INVERTED, label: "Choose Image" },
  { variant: ButtonVariant.DESTRUCTIVE, label: "Delete" },
  { variant: ButtonVariant.SUCCESS, label: "Approve" },
  { variant: ButtonVariant.LINK, label: "View Policy" },
];

const STATES = ["rest", "hover", "focus", "active", "disabled"] as const;

const nameOf = (values: Record<string, string>) =>
  Object.fromEntries(Object.entries(values).map(([name, value]) => [value, name]));
const VARIANT_NAMES = nameOf(ButtonVariant);

const meta = {
  title: "Components/Buttons/Button",
  component: Button,
  args: { children: "Save Changes", onClick: fn() },
  argTypes: {
    variant: { control: { type: "select", labels: VARIANT_NAMES }, options: Object.values(ButtonVariant) },
    size: { control: { type: "select", labels: nameOf(ButtonSize) }, options: Object.values(ButtonSize) },
    loading: { control: "boolean" },
    disabled: { control: "boolean" },
    startIcon: { control: false },
    endIcon: { control: false },
  },
} satisfies Meta<typeof Button>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ args, canvas }) => {
    const button = canvas.getByRole("button", { name: "Save Changes" });
    await userEvent.click(button);
    await expect(args.onClick).toHaveBeenCalledTimes(1);
    await userEvent.keyboard("{Enter}");
    await expect(button).toHaveFocus();
    await expect(getComputedStyle(button).outlineStyle).toBe("solid");
    await expect(args.onClick).toHaveBeenCalledTimes(2);
  },
};

export const Variants: Story = {
  render: () => (
    <div className="flex flex-wrap items-center gap-3">
      {VARIANT_EXAMPLES.map(({ variant, label }) => (
        <Button key={variant} variant={variant}>
          {label}
        </Button>
      ))}
    </div>
  ),
};

export const Sizes: Story = {
  render: () => (
    <div className="flex flex-wrap items-center gap-3">
      {Object.entries(ButtonSize).map(([name, size]) => (
        <Button key={size} size={size} startIcon={<Plus />}>
          {name}
        </Button>
      ))}
    </div>
  ),
};

export const WithIcons: Story = {
  render: () => (
    <div className="flex flex-wrap items-center gap-3">
      <Button startIcon={<Plus />}>Add Employee</Button>
      <Button variant={ButtonVariant.OUTLINE} endIcon={<ArrowRight />}>
        Next
      </Button>
      <Button variant={ButtonVariant.OUTLINE} startIcon={<Download />} endIcon={<ChevronDown />}>
        Export
      </Button>
    </div>
  ),
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("button", { name: "Add Employee" }).querySelectorAll("svg")).toHaveLength(1);
    await expect(canvas.getByRole("button", { name: "Export" }).querySelectorAll("svg")).toHaveLength(2);
  },
};

export const Loading: Story = {
  render: () => (
    <div className="flex flex-wrap items-center gap-3">
      <Button startIcon={<Send />} loading>
        Sending
      </Button>
      <Button loading>Saving Changes</Button>
      <Button>Saving Changes</Button>
    </div>
  ),
  play: async ({ canvas }) => {
    const [busy, idle] = canvas.getAllByRole("button", { name: "Saving Changes" });
    await expect(busy).toBeDisabled();
    await expect(busy).toHaveAttribute("aria-busy", "true");
    await expect(busy.offsetWidth).toBe(idle.offsetWidth);
    await expect(canvas.getByRole("button", { name: "Sending" }).querySelector(".lucide-send")).toBeNull();
  },
};

export const Disabled: Story = {
  args: { disabled: true },
  play: async ({ args, canvas }) => {
    const button = canvas.getByRole("button", { name: "Save Changes" });
    await expect(button).toBeDisabled();
    await userEvent.click(button, { pointerEventsCheck: 0 });
    await expect(args.onClick).not.toHaveBeenCalled();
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
        {VARIANT_EXAMPLES.map(({ variant, label }) => (
          <tr key={variant}>
            <th scope="row">{VARIANT_NAMES[variant]}</th>
            {STATES.map((state) => (
              <td key={state}>
                <Button variant={variant} data-state-demo={state} disabled={state === "disabled"}>
                  {label}
                </Button>
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  ),
};

export const StatesDark: Story = { ...States, globals: { mode: "dark" } };

export const AsLink: Story = {
  name: "Rendered as a link",
  render: () => (
    // `render` + `nativeButton={false}` merges the button's look and behaviour (including
    // title-casing) onto another element — here a plain anchor; a router Link works the same way.
    // Base UI keeps the accessible role as "button" regardless of the host tag, so this is still
    // found by role "button"; the underlying node is a real `<a href>`, so browser link affordances
    // (open in new tab, copy link, etc.) keep working.
    <Button nativeButton={false} render={<a href="/employees/notifications" />}>
      View All Notifications
    </Button>
  ),
  play: async ({ canvas, canvasElement }) => {
    const button = canvas.getByRole("button", { name: "View All Notifications" });
    await expect(button.tagName).toBe("A");
    await expect(button).toHaveAttribute("href", "/employees/notifications");
    await expect(canvasElement.querySelector("a[href]")).not.toBeNull();
  },
};
