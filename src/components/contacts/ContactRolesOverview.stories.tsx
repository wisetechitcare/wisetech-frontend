import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, screen, userEvent, waitFor } from "storybook/test";

import ContactRolesOverview, { type ContactRoleCount } from "./ContactRolesOverview";

import { animationsSettled } from "@/ds/lib/motion";

const SORT_STORAGE_KEY = "barchart-sort:contactsByRoles";

const role = ([name, contactCount, color]: [string, number, string?], index: number): ContactRoleCount => ({
  id: `role-${index + 1}`,
  name,
  color: color ?? null,
  contactCount,
});

const ALL_ROLES = (
  [
    ["Associates", 121, "#2323FF"],
    ["Engineer Plumbing", 0, "#0EA5E9"],
    ["IT Department", 5, "#1E3A8A"],
    ["Engineer Design", 0, "#14B8A6"],
    ["Account", 2, "#1D4ED8"],
    ["Operations Executive", 0, "#64748B"],
    ["Director", 452, "#22C55E"],
    ["Engineer Sr.", 17, "#B45309"],
    ["Maintenance Engineer", 0, "#A16207"],
    ["Site Manager", 9, "#92400E"],
    ["Admin", 6, "#3730A3"],
    ["Operations Manager", 0, "#475569"],
    ["Project Manager", 12, "#991B1B"],
    ["Sales Manager", 48, "#EF4444"],
    ["VP Operations", 3, "#6D28D9"],
    ["Engineer HVAC", 1, "#DC2626"],
    ["Project Engineer", 7, "#B45309"],
    ["MEP Design", 1, "#2563EB"],
    ["Engineer MEP", 8, "#9F1239"],
    ["Maintenance Manager", 2, "#1E40AF"],
    ["Purchase Manager", 7, "#9A3412"],
    ["Manager", 23, "#7F1D1D"],
    ["Purchase Engineer", 4, "#C2410C"],
    ["Account Jr.", 31, "#F43F5E"],
    ["Sales VP", 2, "#4338CA"],
    ["Planning Engineer", 1, "#0369A1"],
    ["Architect Interior", 20, "#A8554F"],
    ["Architect Sr.", 34, "#D946EF"],
    ["Sales", 25, "#3B82F6"],
    ["Account Manager", 22, "#A3544B"],
    ["Engineer Electrical", 1, "#E11D48"],
    ["Manager Sr.", 1, "#1D4ED8"],
    ["Architect", 198, "#9AA0DC"],
    ["Engineer", 104, "#B9853B"],
    ["VP", 8, "#7C3F3F"],
    ["Planning Manager", 0, "#0F766E"],
    ["Sales Business Development", 0, "#BE123C"],
    ["Site Engineer", 63, "#A05252"],
  ] satisfies [string, number, string][]
).map(role);

const LARGEST_ROLES = ["Director", "Architect", "Associates", "Engineer", "Site Engineer"];

const LABEL_TO_BAR = 10;

const barLabels = (canvasElement: HTMLElement) => [...canvasElement.querySelectorAll("[data-slot=bar-name]")];

const barNames = (canvasElement: HTMLElement) => barLabels(canvasElement).map((label) => label.textContent);

const isOnScreen = (element: Element) => {
  const { top, bottom } = element.getBoundingClientRect();
  return top >= 0 && bottom <= window.innerHeight;
};

const clickBar = async (canvasElement: HTMLElement, index: number) => {
  const label = barLabels(canvasElement)[index];
  const { right, top, height } = label.getBoundingClientRect();
  await userEvent.pointer({
    target: canvasElement.querySelector("[data-slot=cartesian-chart] svg")!,
    coords: { clientX: right + LABEL_TO_BAR, clientY: top + height / 2 },
    keys: "[MouseLeft]",
  });
};

const pickSort = async (trigger: HTMLElement, option: string) => {
  await userEvent.click(trigger);
  await userEvent.click(await screen.findByRole("option", { name: option }));
  await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
  await animationsSettled();
};

/**
 * Contacts → Overview: how many contacts each role has. The page loads the roles and opens the contacts behind a
 * picked role; the component adds up the totals, sorts the roles and remembers the sort.
 */
const meta = {
  title: "Components/Charts/Contact Roles Overview",
  component: ContactRolesOverview,
  args: {
    roles: ALL_ROLES,
    onRetry: fn(),
    onSelectRole: fn(),
  },
  beforeEach: () => {
    localStorage.removeItem(SORT_STORAGE_KEY);
  },
} satisfies Meta<typeof ContactRolesOverview>;

export default meta;
type Story = StoryObj<typeof meta>;

/** 38 roles before anyone picks a sort, so the largest come first: a few large roles and many small and unused ones. */
export const AllRoles: Story = {
  play: async ({ args, canvas, canvasElement }) => {
    await expect(canvas.getByText("1,238")).toBeVisible();
    await expect(canvas.getByText("31 in use")).toBeVisible();
    await expect(canvas.getByText("452 contacts · 37%")).toBeVisible();
    const chart = await canvas.findByRole("img", { name: "Contacts By Designation" });
    await waitFor(() => expect(barNames(canvasElement).slice(0, 5)).toEqual(LARGEST_ROLES));
    await expect(canvas.getByRole("combobox", { name: "Sort By" })).toHaveTextContent("Count (High → Low)");
    await animationsSettled();

    await clickBar(canvasElement, barNames(canvasElement).indexOf("Engineer Plumbing"));
    await expect(args.onSelectRole).not.toHaveBeenCalled();

    await clickBar(canvasElement, LARGEST_ROLES.indexOf("Architect"));
    await expect(args.onSelectRole).toHaveBeenLastCalledWith(expect.objectContaining({ name: "Architect" }));
    await waitFor(() => expect(canvas.getByRole("status")).toHaveTextContent(/^Architect19816%$/));

    await expect(chart).not.toHaveFocus();

    chart.focus();
    await userEvent.keyboard("{Home}");
    await waitFor(() => expect(isOnScreen(barLabels(canvasElement)[0])).toBe(true));
    await userEvent.keyboard("{End}");
    await waitFor(() => expect(isOnScreen(barLabels(canvasElement).at(-1)!)).toBe(true));
  },
};

/** The sort a person saved on the live chart still applies, and a new choice is saved in the same place. */
export const SavedSort: Story = {
  beforeEach: () => {
    localStorage.setItem(SORT_STORAGE_KEY, "title-asc");
  },
  play: async ({ canvas, canvasElement }) => {
    const sort = canvas.getByRole("combobox", { name: "Sort By" });
    await waitFor(() => expect(barNames(canvasElement)[0]).toBe("Account"));

    await pickSort(sort, "Title (Z → A)");
    await waitFor(() => expect(barNames(canvasElement)[0]).toBe("VP Operations"));
    await pickSort(sort, "Count (Low → High)");
    await waitFor(() => expect(barNames(canvasElement).at(-1)).toBe("Director"));
    await pickSort(sort, "Count (High → Low)");
    await waitFor(() => expect(barNames(canvasElement).slice(0, 5)).toEqual(LARGEST_ROLES));
    await expect(localStorage.getItem(SORT_STORAGE_KEY)).toBe("count-desc");
  },
};

/** A new organization: a few roles of similar size, one without a colour, two with the same name. */
export const FewRoles: Story = {
  args: {
    roles: (
      [
        ["Director", 14, "#22C55E"],
        ["Consultant", 11, "#3B82F6"],
        ["Site Engineer", 9],
        ["Consultant", 8, "#F59E0B"],
      ] satisfies [string, number, string?][]
    ).map(role),
  },
  play: async ({ args, canvas, canvasElement }) => {
    await canvas.findByRole("img", { name: "Contacts By Designation" });
    await waitFor(() => expect(barNames(canvasElement)).toEqual(["Director", "Consultant", "Site Engineer", "Consultant"]));
    await animationsSettled();
    await clickBar(canvasElement, 3);
    await expect(args.onSelectRole).toHaveBeenLastCalledWith(expect.objectContaining({ id: "role-4" }));
    await waitFor(() => expect(canvas.getByRole("status")).toHaveTextContent(/^Consultant819%$/));
    await animationsSettled();
  },
};

export const Loading: Story = {
  args: { roles: undefined },
};

/** Roles exist, but no contact has one yet. */
export const Empty: Story = {
  args: { roles: ALL_ROLES.map((item) => ({ ...item, contactCount: 0 })) },
};

/** A failed request says so and offers Retry. It never shows zeros. */
export const LoadError: Story = {
  args: { roles: undefined, errorMessage: "Check your connection and try again." },
  play: async ({ args, canvas }) => {
    await expect(canvas.queryByText("Largest Role")).toBeNull();
    await userEvent.click(canvas.getByRole("button", { name: "Retry" }));
    await expect(args.onRetry).toHaveBeenCalled();
  },
};
