import type { ReactNode } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, waitFor, screen } from "storybook/test";
import { Form, Formik } from "formik";

import DropDownInput from "./DropdownInput";

/** A tiny inline photo so the stories never depend on the network. */
const photo = (fill: string) =>
  `data:image/svg+xml;utf8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><rect width="64" height="64" fill="${fill}"/><circle cx="32" cy="26" r="12" fill="white" opacity=".85"/><rect x="12" y="44" width="40" height="20" rx="10" fill="white" opacity=".85"/></svg>`,
  )}`;

/** What the lead form passes: `avatar: x.profilePhoto || null` — a URL, or null for "use initials". */
const PEOPLE = [
  { value: "1", label: "A Hannan Gojaria -A/C", avatar: null },
  { value: "2", label: "A M Haidery", avatar: photo("#2563eb") },
  { value: "3", label: "A Qaiyum Bahisht.", avatar: null },
  { value: "4", label: "A Y Retiwalla", avatar: photo("#16a34a") },
];

const STATUSES = [
  { value: "open", label: "Open", color: "#16a34a" },
  { value: "won", label: "Won", color: "#2563eb" },
  { value: "lost", label: "Lost", color: "#dc2626" },
];

const PLAIN = [
  { value: "mumbai", label: "Mumbai" },
  { value: "pune", label: "Pune" },
  { value: "delhi", label: "Delhi" },
];

/** DropDownInput reads Formik context, so every story needs a form around it. */
function InForm({
  initial = "",
  children,
}: {
  initial?: string;
  children: ReactNode;
}) {
  return (
    <Formik initialValues={{ field: initial }} onSubmit={() => {}}>
      <Form className="w-80">{children}</Form>
    </Formik>
  );
}

const meta = {
  title: "Feedback & Overlays/Dropdown Input (Formik)",
  component: DropDownInput,
  parameters: {
    docs: {
      description: {
        component:
          "The Formik-bound dropdown used across the CRM forms (lead wizard, companies, contacts).\n\n" +
          "**Option rows are chosen by the options themselves:**\n" +
          "- an option with an `avatar` key (URL, or `null` for initials) renders a photo/initials row — also in the closed control;\n" +
          "- an option with `color` + the `showColor` prop renders a colour dot;\n" +
          "- anything else is a plain label.\n\n" +
          "`showAvatar` forces avatar rows for options that don't carry the key.",
      },
    },
  },
} satisfies Meta<typeof DropDownInput>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Plain: Story = {
  args: {
    formikField: "field",
    inputLabel: "City",
    options: PLAIN,
    isRequired: false,
  },
  render: (args) => (
    <InForm>
      <DropDownInput {...args} />
    </InForm>
  ),
};

/** Lead form → Contact Person / Referring Contact: options carry `avatar`, so faces show with no extra prop. */
export const WithAvatars: Story = {
  args: {
    formikField: "field",
    inputLabel: "Contact Person",
    options: PEOPLE,
    isRequired: false,
  },
  render: (args) => (
    <InForm>
      <DropDownInput {...args} />
    </InForm>
  ),
  play: async ({ canvasElement }) => {
    const input = canvasElement.querySelector("input")!;
    await userEvent.click(input);
    // Photo-less people fall back to initials, not a grey dot.
    await waitFor(() =>
      expect(
        screen.getByRole("option", { name: /A Hannan Gojaria/ }),
      ).toBeVisible(),
    );
    const row = screen.getByRole("option", { name: /A Hannan Gojaria/ });
    await expect(row.querySelector("[data-slot=avatar]")).not.toBeNull();
  },
};

/** The picked person's face stays in the closed control. */
export const AvatarSelected: Story = {
  args: {
    formikField: "field",
    inputLabel: "Contact Person",
    options: PEOPLE,
    isRequired: false,
  },
  render: (args) => (
    <InForm initial="2">
      <DropDownInput {...args} />
    </InForm>
  ),
};

/** Companies pass `avatar: x.logo || null` together with `showColor` — the avatar wins over the dot. */
export const AvatarWithShowColor: Story = {
  args: {
    formikField: "field",
    inputLabel: "Referring Company",
    options: PEOPLE,
    showColor: true,
    isRequired: false,
  },
  render: (args) => (
    <InForm>
      <DropDownInput {...args} />
    </InForm>
  ),
};

export const WithColorDots: Story = {
  args: {
    formikField: "field",
    inputLabel: "Status",
    options: STATUSES,
    showColor: true,
    isRequired: false,
  },
  render: (args) => (
    <InForm initial="won">
      <DropDownInput {...args} />
    </InForm>
  ),
};

/** `showAvatar` forces avatar rows even when the options have no `avatar` key (initials from the label). */
export const ForcedAvatars: Story = {
  args: {
    formikField: "field",
    inputLabel: "City",
    options: PLAIN,
    showAvatar: true,
    isRequired: false,
  },
  render: (args) => (
    <InForm>
      <DropDownInput {...args} />
    </InForm>
  ),
};

export const Required: Story = {
  args: {
    formikField: "field",
    inputLabel: "Contact Person",
    options: PEOPLE,
    isRequired: true,
  },
  render: (args) => (
    <InForm>
      <DropDownInput {...args} />
    </InForm>
  ),
};
