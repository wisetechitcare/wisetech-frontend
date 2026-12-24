import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";

import ComboboxField, {
  type ComboboxFieldProps,
  type ComboboxOption,
} from "./ComboboxField";

import { animationsSettled } from "@/ds/lib/motion";

const BRANCHES: ComboboxOption[] = [
  { value: "andheri", label: "Mumbai — Andheri" },
  { value: "bkc", label: "Mumbai — BKC" },
  { value: "pune", label: "Pune" },
  { value: "bengaluru", label: "Bengaluru" },
];

function ControlledCombobox({
  initialValue = [],
  ...args
}: ComboboxFieldProps & { initialValue?: string[] }) {
  const [value, setValue] = useState<string[]>(initialValue);
  return (
    <ComboboxField
      {...args}
      value={value}
      onChange={(next) => {
        setValue(next);
        args.onChange?.(next);
      }}
    />
  );
}

/** Stands in for a server search: the field shows whatever the search returned. */
function ServerSearchCombobox(args: ComboboxFieldProps) {
  const [value, setValue] = useState<string[]>([]);
  const [query, setQuery] = useState<string>("");
  const chosen = BRANCHES.filter((branch) => value.includes(branch.value));
  const found = BRANCHES.filter(
    (branch) => !value.includes(branch.value) && branch.label.toLowerCase().includes(query.toLowerCase())
  );
  return (
    <ComboboxField
      {...args}
      options={[...chosen, ...found]}
      value={value}
      onChange={setValue}
      onSearchChange={setQuery}
    />
  );
}

const meta = {
  title: "Forms/Select/Combobox Field",
  component: ComboboxField,
  args: {
    label: "Branches",
    options: BRANCHES,
    placeholder: "Select options",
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
} satisfies Meta<typeof ComboboxField>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: (args) => (
    <ControlledCombobox {...args} initialValue={["pune", "bengaluru"]} />
  ),
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Pune")).toBeInTheDocument();
    await expect(canvas.getByText("Bengaluru")).toBeInTheDocument();
  },
};

export const Invalid: Story = {
  args: {
    value: [],
    error: { type: "validate", message: "Choose at least one branch." },
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Choose at least one branch.")).toBeInTheDocument();
  },
};

export const Disabled: Story = {
  render: (args) => (
    <ControlledCombobox {...args} initialValue={["pune", "bkc"]} disabled />
  ),
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("combobox")).toBeDisabled();
  },
};

export const ServerSearch: Story = {
  render: (args) => <ServerSearchCombobox {...args} />,
  play: async ({ canvas }) => {
    const page = within(document.body);
    await userEvent.type(canvas.getByRole("combobox"), "pune");
    const option = await page.findByRole("option", { name: "Pune" });
    // The popup fades in.
    await waitFor(() => expect(option).toBeVisible());
    await expect(page.queryByRole("option", { name: "Bengaluru" })).toBeNull();
    await userEvent.keyboard("{Escape}");
    // The accessibility check runs after `play`: a popup still fading out reads as low contrast.
    await waitFor(() => expect(page.queryByRole("option")).toBeNull());
    await animationsSettled();
  },
};
