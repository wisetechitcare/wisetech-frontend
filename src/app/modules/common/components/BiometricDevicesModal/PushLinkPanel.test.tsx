// @vitest-environment jsdom
const api = vi.hoisted(() => ({
  fetchPushSecretStatus: vi.fn(),
  createPushSecret: vi.fn(),
  confirmDialog: vi.fn(),
  toast: vi.fn(),
  allowed: new Set<string>(),
}));
vi.mock("@services/biometric", () => ({
  fetchPushSecretStatus: api.fetchPushSecretStatus,
  createPushSecret: api.createPushSecret,
  pushLinkFor: (secret: string) => `https://api.example.test/api/biometric/webhook?secret=${secret}`,
}));
vi.mock("@hooks/usePermission", () => ({ usePermission: (key: string) => api.allowed.has(key) }));
vi.mock("@app/modules/common/components/ui/feedback", () => ({ toast: api.toast, confirmDialog: api.confirmDialog }));

import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { PushLinkPanel } from "./PushLinkPanel";

afterEach(() => { cleanup(); vi.clearAllMocks(); api.allowed.clear(); });

const renderPanel = () => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <PushLinkPanel />
  </QueryClientProvider>,
);
const asAdmin = () => { api.allowed.add("settings.manage.all"); api.allowed.add("attendance.manage.all"); };

describe("PushLinkPanel", () => {
  it("an organization on the shared link can create its own, and sees it once", async () => {
    asAdmin();
    api.fetchPushSecretStatus.mockResolvedValueOnce({ configured: false }).mockResolvedValue({ configured: true });
    api.confirmDialog.mockResolvedValue(true);
    api.createPushSecret.mockResolvedValue("abc123");
    renderPanel();

    expect(await screen.findByText(/still push with the shared link/i)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Create Push Link" }));
    await waitFor(() => expect(api.createPushSecret).toHaveBeenCalledTimes(1));

    const field = (await screen.findByLabelText("New Push Link")) as HTMLInputElement;
    expect(field.value).toBe("https://api.example.test/api/biometric/webhook?secret=abc123");
    expect(screen.getByText(/not shown again/i)).toBeTruthy();
  });

  it("nothing is created when the confirmation is declined", async () => {
    asAdmin();
    api.fetchPushSecretStatus.mockResolvedValue({ configured: false });
    api.confirmDialog.mockResolvedValue(false);
    renderPanel();
    fireEvent.click(await screen.findByRole("button", { name: "Create Push Link" }));
    await waitFor(() => expect(api.confirmDialog).toHaveBeenCalled());
    expect(api.createPushSecret).not.toHaveBeenCalled();
  });

  it("an organization with its own link can replace it", async () => {
    asAdmin();
    api.fetchPushSecretStatus.mockResolvedValue({ configured: true });
    renderPanel();
    expect(await screen.findByText(/has its own push link/i)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Replace Link" })).toBeTruthy();
  });

  it("without both permissions there is no action, only the state", async () => {
    api.allowed.add("attendance.manage.all");
    api.fetchPushSecretStatus.mockResolvedValue({ configured: false });
    renderPanel();
    expect(await screen.findByText(/still push with the shared link/i)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Create Push Link" })).toBeNull();
  });

  it("when the state cannot be read (no access), the panel stays out of the way", async () => {
    api.fetchPushSecretStatus.mockRejectedValue(new Error("403"));
    const { container } = renderPanel();
    await waitFor(() => expect(api.fetchPushSecretStatus).toHaveBeenCalled());
    await waitFor(() => expect(container.textContent).toBe(""));
  });
});
