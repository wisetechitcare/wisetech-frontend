// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import ContactsOverview from "./ContactsOverview";

import type { ContactRolesOverviewProps } from "@/components/contacts/ContactRolesOverview";
import { EVENT_KEYS } from "@constants/eventKeys";
import { getContactCountByRoles } from "@services/companies";
import eventBus from "@utils/EventBus";

vi.mock("@services/companies", () => ({ getContactCountByRoles: vi.fn() }));

vi.mock("@/components/contacts/ContactRolesOverview", () => ({
  default: ({ roles, errorMessage, onRetry, onSelectRole }: ContactRolesOverviewProps) => (
    <>
      {errorMessage && <button onClick={onRetry}>{errorMessage}</button>}
      {roles?.map((role) => (
        <button key={role.id} onClick={() => onSelectRole(role)}>
          {`${role.name} ${role.contactCount}`}
        </button>
      ))}
    </>
  ),
}));

vi.mock("@pages/employee/companies/companyOverview/components/CompanyDialogModal", () => ({
  CompanyDialogModal: ({ open, contactByRolesId }: { open: boolean; contactByRolesId?: string }) =>
    open ? <p>{`Contacts of ${contactByRolesId}`}</p> : null,
}));

const getCounts = vi.mocked(getContactCountByRoles);

const rolesWith = (consultants: number) => ({
  contactCountByRole: [
    { id: "r1", name: "Consultant", contactCount: consultants },
    { id: "r2", name: "Consultant", contactCount: 3 },
  ],
});

const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity, retry: false } } });

const openPage = () =>
  render(
    <QueryClientProvider client={client}>
      <ContactsOverview />
    </QueryClientProvider>,
  );

beforeEach(() => {
  client.clear();
  getCounts.mockReset();
});
afterEach(cleanup);

it("opens the contacts of the picked role, even when two roles share a name", async () => {
  getCounts.mockResolvedValue(rolesWith(8));
  openPage();
  fireEvent.click(await screen.findByText("Consultant 3"));
  expect(screen.getByText("Contacts of r2")).toBeTruthy();
});

it("shows new counts after a contact changes, and on every visit", async () => {
  getCounts.mockResolvedValueOnce(rolesWith(8)).mockResolvedValueOnce(rolesWith(7)).mockResolvedValueOnce(rolesWith(6));
  const { unmount } = openPage();
  await screen.findByText("Consultant 8");

  act(() => eventBus.emit(EVENT_KEYS.clientContactUpdated, { id: "c1" }));
  await screen.findByText("Consultant 7");

  unmount();
  openPage();
  await screen.findByText("Consultant 6");
});

it("says when the counts cannot be loaded, and Retry loads them", async () => {
  getCounts.mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce(rolesWith(8));
  openPage();
  fireEvent.click(await screen.findByText("Check your connection and try again."));
  await screen.findByText("Consultant 8");
});
