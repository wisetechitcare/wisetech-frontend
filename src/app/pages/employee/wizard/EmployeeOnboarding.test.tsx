// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import EmployeeOnboarding from "./EmployeeOnboarding";

import { cancelOnboarding, fetchOnboarding, fetchOpenOnboardings, OnboardingState, type OpenOnboarding } from "@services/onboarding";
import OnboardingsInProgress from "../components/OnboardingsInProgress";

vi.mock("@services/onboarding", async (original) => ({
  ...(await original<typeof import("@services/onboarding")>()),
  fetchOnboarding: vi.fn(),
  fetchOpenOnboardings: vi.fn(),
  cancelOnboarding: vi.fn(),
}));

const navigate = vi.hoisted(() => vi.fn());
vi.mock("react-router-dom", async (original) => ({ ...(await original<typeof import("react-router-dom")>()), useNavigate: () => navigate }));

const wizard = vi.hoisted(() => vi.fn());
vi.mock("./NewEmployeeWizard", () => ({ default: (props: unknown) => { wizard(props); return <p>The form</p>; } }));

const show = (ui: React.ReactElement, address = "/employees/create-new") => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter initialEntries={[address]}>{ui}</MemoryRouter>
  </QueryClientProvider>,
);

const person = (over: Partial<OpenOnboarding> = {}): OpenOnboarding => ({
  id: "case-1", state: OnboardingState.DRAFT, personName: "Asha Rao", expectedJoiningDate: "2026-12-20", applicationId: null,
  updatedAt: "2026-12-17T10:00:00.000Z", updatedByName: "Meera Shah", ...over,
});

beforeEach(() => vi.clearAllMocks());
afterEach(cleanup);

describe("EmployeeOnboarding", () => {
  it("opens a blank form when the address names no onboarding", () => {
    show(<EmployeeOnboarding />);
    expect(screen.getByText("The form")).toBeTruthy();
    expect(fetchOnboarding).not.toHaveBeenCalled();
  });

  it("opens the saved form with fresh links to its files", async () => {
    vi.mocked(fetchOnboarding).mockResolvedValue({
      case: {
        id: "case-1", state: OnboardingState.DRAFT, revision: 4, employeeId: null,
        draft: { schemaVersion: 1, savedBy: "x", values: { firstName: "Asha", bankInfo: { filePath: "p" } } },
      },
      previews: { p: "https://signed" },
    });
    show(<EmployeeOnboarding />, "/employees/create-new?case=case-1");
    await screen.findByText("The form");
    expect(wizard.mock.calls.at(-1)?.[0]).toMatchObject({
      initialCase: { id: "case-1", revision: 4, values: { firstName: "Asha", bankInfo: { filePath: "p", previewUrl: "https://signed" } } },
    });
  });

  it("says so when the person has already joined, and does not open the form", async () => {
    vi.mocked(fetchOnboarding).mockResolvedValue({
      case: { id: "case-1", state: OnboardingState.JOINED, revision: 5, employeeId: "emp-9", draft: null }, previews: {},
    });
    show(<EmployeeOnboarding />, "/employees/create-new?case=case-1");
    await userEvent.click(await screen.findByRole("button", { name: "Open Employee" }));
    expect(navigate).toHaveBeenCalledWith("/employees/emp-9", { replace: true });
    expect(wizard).not.toHaveBeenCalled();
  });

  it("never falls back to a blank form when loading fails", async () => {
    vi.mocked(fetchOnboarding).mockRejectedValue(new Error("offline"));
    show(<EmployeeOnboarding />, "/employees/create-new?case=case-1");
    await screen.findByRole("button", { name: "Try Again" });
    expect(wizard).not.toHaveBeenCalled();
  });
});

describe("OnboardingsInProgress", () => {
  it("is not shown when nobody is being onboarded", async () => {
    vi.mocked(fetchOpenOnboardings).mockResolvedValue([]);
    show(<OnboardingsInProgress />);
    await waitFor(() => expect(fetchOpenOnboardings).toHaveBeenCalled());
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("lists the people joining and continues one", async () => {
    vi.mocked(fetchOpenOnboardings).mockResolvedValue([person(), person({ id: "case-2", personName: null, applicationId: "a" })]);
    show(<OnboardingsInProgress />);
    await userEvent.click(await screen.findByRole("button", { name: "In Progress (2)" }));
    expect(await screen.findByText("Asha Rao")).toBeTruthy();
    expect(screen.getByText("Name Not Entered Yet")).toBeTruthy();
    expect(screen.getByText("Recruitment")).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Continue onboarding Asha Rao" }));
    expect(navigate).toHaveBeenCalledWith("/employees/create-new?case=case-1", expect.anything());
  });

  it("asks before it cancels an onboarding", async () => {
    vi.mocked(fetchOpenOnboardings).mockResolvedValue([person()]);
    vi.mocked(cancelOnboarding).mockResolvedValue();
    show(<OnboardingsInProgress />);
    await userEvent.click(await screen.findByRole("button", { name: "In Progress (1)" }));
    await userEvent.click(await screen.findByRole("button", { name: "Cancel onboarding of Asha Rao" }));
    expect(cancelOnboarding).not.toHaveBeenCalled();
    await userEvent.click(await screen.findByRole("button", { name: /^cancel onboarding$/i }));
    await waitFor(() => expect(cancelOnboarding).toHaveBeenCalledWith("case-1"));
  });
});
