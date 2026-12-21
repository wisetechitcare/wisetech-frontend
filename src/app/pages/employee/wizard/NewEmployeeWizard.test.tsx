// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import axios, { type InternalAxiosRequestConfig } from "axios";
import { Provider } from "react-redux";
import { MemoryRouter, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { closeDialog, DialogServiceHost } from "@app/modules/common/components/ui/dialogService";
import NewEmployeeWizard from "./NewEmployeeWizard";

import { store } from "@redux/store";
import type { WizardValues } from "./hire-payload";

/** The whole form with a fake server: what goes over the network is what is tested. */

interface Call { method: string; path: string; body: Record<string, any> }
let calls: Call[];
let refuse: Record<string, { status: number; code?: string }>;

const answer = (path: string): unknown => {
  if (path.endsWith("/onboarding-documents")) return { documents: [{ id: "pan-type", fieldName: "PAN Card", isEnabled: true }] };
  if (path.endsWith("/files/upload")) return { path: "https://files/pan.pdf", previewUrl: "https://files/pan.pdf?signed" };
  if (path.endsWith("/draft")) return { id: "case", revision: 7 };
  if (path.endsWith("/activate")) return { id: "emp-1", userId: "user-1", warnings: [] };
  if (path === "/api/onboarding/cases") return { case: { id: "case", revision: 0, draft: null } };
  return {};
};

const server = async (config: InternalAxiosRequestConfig) => {
  const path = new URL(String(config.url), "http://api.test").pathname.replace(/^\/undefined/, "");
  calls.push({ method: String(config.method), path, body: typeof config.data === "string" ? JSON.parse(config.data) : {} });
  const refusal = Object.entries(refuse).find(([end]) => path.endsWith(end))?.[1];
  const response = { status: refusal?.status ?? 200, statusText: "", headers: {}, config, data: { data: answer(path), meta: { code: refusal?.code } } };
  if (refusal) throw Object.assign(new Error("refused"), { isAxiosError: true, response });
  return response;
};

const sent = (end: string) => calls.filter(({ path }) => path.endsWith(end));

let address = "";
const Address = () => { const { pathname, search } = useLocation(); address = pathname + search; return null; };

const show = (initialCase?: { id: string; revision: number; values: WizardValues }) => render(
  <Provider store={store}>
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={["/employees/create-new"]}>
        <Address />
        <DialogServiceHost />
        <NewEmployeeWizard editMode={false} openModal initialCase={initialCase} />
      </MemoryRouter>
    </QueryClientProvider>
  </Provider>,
);

const firstName = () => screen.findByRole("textbox", { name: /first name/i });

beforeEach(() => {
  calls = [];
  refuse = {};
  axios.defaults.adapter = server as never;
  Element.prototype.scrollTo ??= () => {};
  window.matchMedia ??= (() => ({ matches: false, addEventListener() {}, removeEventListener() {} })) as never;
});
afterEach(() => {
  // The dialog service outlives a test: an open notice would hide the next form.
  for (let i = 0; i < 5; i += 1) act(() => closeDialog());
  cleanup();
});

describe("the create form and its onboarding case", () => {
  it("saves nothing for a form nobody typed in, and closing it asks nothing", async () => {
    show();
    await firstName();
    await act(() => new Promise((resolve) => setTimeout(resolve, 1800)));
    fireEvent.click(screen.getByRole("button", { name: "Close onboarding" }));
    await waitFor(() => expect(address).toBe("/employees"));
    expect(sent("/cases")).toHaveLength(0);
  });

  it("opens a case with the first change, puts it in the address and saves what was typed", async () => {
    show();
    await userEvent.type(await firstName(), "Ashaa");
    await waitFor(() => expect(sent("/draft")).toHaveLength(1), { timeout: 4000 });
    expect(sent("/draft")[0].body).toMatchObject({ revision: 0, personName: "Ashaa", draft: { values: { firstName: "Ashaa" } } });
    await waitFor(() => expect(address).toMatch(/^\/employees\/create-new\?case=/));
    expect(sessionStorage.getItem("employee-onboarding-draft")).toBeNull();
  });

  it("saves the last letters before it closes", async () => {
    show({ id: "case-9", revision: 3, values: { firstName: "Ashaa" } });
    await userEvent.type(await firstName(), "b");
    fireEvent.click(screen.getByRole("button", { name: "Close onboarding" }));
    await waitFor(() => expect(address).toBe("/employees"));
    expect(sent("/cases/case-9/draft")[0].body).toMatchObject({ revision: 3, personName: "Ashaab" });
  });

  it("does not close, and says why, when the last change cannot be saved", async () => {
    refuse = { "/draft": { status: 409, code: "CASE_CLOSED" } };
    show({ id: "case-9", revision: 3, values: { firstName: "Ashaa" } });
    await userEvent.type(await firstName(), "b");
    fireEvent.click(screen.getByRole("button", { name: "Close onboarding" }));
    expect(await screen.findByText("This Onboarding Is Closed")).toBeTruthy();
    expect(address).toBe("/employees/create-new");
  });

  const filled: WizardValues = {
    firstName: "Ashaa", lastName: "Raoji", gender: "1", dateOfBirth: "1998-04-02", personalEmailId: "asha@example.com",
    personalPhoneNumber: "9876543210", dateOfJoining: "2026-12-20", organizationId: "org-1", designationId: "d", departmentId: "dep",
    branchId: "b", teamId: "team", employeeTypeId: "t", employeeTypeConfigId: "t", workingMethodId: "w", employeeStatusId: "s", employeeStatusConfigId: "s",
    companyEmailId: "asha@wisetech.example", sourceOfHireId: "src", ctcInLpa: "600000", appRole: "role-1",
    addressInfo: {
      permanentAddressLine1: "1 Road", permanentCountry: "IN", permanentState: "MH", permanentCity: "Pune", permanentPostalCode: "411001",
      presentAddressLine1: "1 Road", presentCountry: "IN", presentState: "MH", presentCity: "Pune", presentPostalCode: "411001",
    },
    familyInfo: [{ name: "Ravi", relationship: "Father", mobileNumber: "9876543211" }],
    emergencyDetails: { emergencyContactName: "Ravi", emergencyContactNumber: "9876543211" },
    approvalChains: { attendance: ["boss"], leave: ["boss"], reimbursement: ["boss"] },
  };
  const submit = async () => {
    await firstName();
    fireEvent.keyDown(window, { key: "Enter", ctrlKey: true });
  };

  it("hires with one request, then gives the role, and leaves the form", async () => {
    show({ id: "case-9", revision: 3, values: filled });
    await submit();
    await waitFor(() => expect(sent("/activate")).toHaveLength(1), { timeout: 4000 });
    expect(sent("/activate")[0].body).toMatchObject({
      employee: { companyId: "org-1", dateOfJoining: "2026-12-20", newUser: { firstName: "Ashaa" } },
      details: { address: { permanentCity: "Pune" }, emergencyContacts: [{ name: "Ravi" }] },
      approvalChains: { leave: [{ level: 1, approverId: "boss" }] },
    });
    await waitFor(() => expect(address).toBe("/employees"));
    const writes = calls.filter(({ method, path }) => method !== "get" && !path.includes("/onboarding/"));
    expect(writes.map(({ body }) => body)).toEqual([{ roleIds: ["role-1"] }]);
  });

  it("keeps the form open when the server refuses the hire", async () => {
    refuse = { "/activate": { status: 409, code: "DUPLICATE_VALUE" } };
    show({ id: "case-9", revision: 3, values: filled });
    await submit();
    await waitFor(() => expect(sent("/activate")).toHaveLength(1), { timeout: 4000 });
    expect(address).toBe("/employees/create-new");
    expect(calls.filter(({ body }) => body.roleIds)).toHaveLength(0);
  });

  it("does not hire while a file shows as attached but was never stored", async () => {
    show({ id: "case-9", revision: 3, values: { ...filled, bankInfo: { fileName: "passbook.pdf", filePath: "" } } });
    await submit();
    await waitFor(() => expect(document.body.textContent).toMatch(/some files were not uploaded.*passbook\.pdf/i), { timeout: 4000 });
    expect(sent("/activate")).toHaveLength(0);
  });

  describe("documents", () => {
    const pick = async (name: string) => {
      await firstName();
      fireEvent.click(screen.getByRole("button", { name: /documents\s*\d\s*\/\s*\d/i }));
      fireEvent.click(await screen.findByRole("button", { name: /^upload documents/i }));
      await waitFor(() => expect(document.querySelector(".ob-doc-card input[type=file]")).toBeTruthy());
      await userEvent.upload(document.querySelector(".ob-doc-card input[type=file]") as HTMLInputElement, new File(["%PDF-1.4"], name, { type: "application/pdf" }));
    };
    const draftRow = () => sent("/draft").at(-1)?.body.draft.values.documentInfo[0];

    it("stores a picked file at once and saves its path, never the signed link", async () => {
      show({ id: "case-9", revision: 3, values: filled });
      await pick("pan.pdf");
      await waitFor(() => expect(draftRow()).toMatchObject({ documentId: "pan-type", path: "https://files/pan.pdf", fileName: "pan.pdf" }), { timeout: 5000 });
      expect(draftRow()).not.toHaveProperty("previewUrl");
      expect(sent("/files/upload")).toHaveLength(1);
    });

    it("does not leave the old file under the name of one that failed to upload", async () => {
      refuse = { "/files/upload": { status: 500 } };
      const old = { documentId: "pan-type", path: "https://files/old.pdf", fileName: "old.pdf" };
      show({ id: "case-9", revision: 3, values: { ...filled, documentInfo: [old] } });
      await pick("new.pdf");
      expect(await screen.findByText(/not uploaded\. attach the file again/i)).toBeTruthy();
      await waitFor(() => expect(draftRow()).toMatchObject({ path: "", fileName: "new.pdf" }), { timeout: 5000 });
    });
  });
});
