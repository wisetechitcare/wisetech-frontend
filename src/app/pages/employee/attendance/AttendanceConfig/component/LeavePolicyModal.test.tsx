// @vitest-environment jsdom
const api = vi.hoisted(() => ({
  fetchConfiguration: vi.fn(),
  createNewConfiguration: vi.fn(),
  updateConfigurationById: vi.fn(),
}));
vi.mock("@services/company", () => api);
// The Conversion tile's currency glyph reads the branch from the store; the policy logic does not.
vi.mock("@hooks/useCurrency", async () => {
  const { getCurrencySymbol } = await import("@utils/currency");
  return { useCurrency: () => ({ code: "INR", symbol: getCurrencySymbol("INR") }) };
});
vi.mock("@utils/modal", () => ({ successConfirmation: vi.fn(async () => {}), errorConfirmation: vi.fn(async () => {}) }));

import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { LeavePolicyModal } from "./LeavePolicyModal";

afterEach(() => { cleanup(); vi.clearAllMocks(); });

beforeAll(() => {
  globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} } as unknown as typeof ResizeObserver;
  if (!window.matchMedia) {
    Object.defineProperty(window, "matchMedia", {
      writable: true,
      value: (query: string) => ({
        matches: false, media: query, onchange: null,
        addListener: () => {}, removeListener: () => {}, addEventListener: () => {}, removeEventListener: () => {}, dispatchEvent: () => false,
      }),
    });
  }
});

const SAVE = /Save Auto-Allocation Policy/i;

describe("LeavePolicyModal (LF-3)", () => {
  it("does not offer Save when the policy could not be read, and says why", async () => {
    api.fetchConfiguration.mockRejectedValue({ response: { status: 500, data: { detail: "Database unavailable" } } });
    render(<LeavePolicyModal open onClose={() => {}} />);

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain("Database unavailable");
    expect(screen.queryByRole("button", { name: SAVE })).toBeNull();
    expect(api.createNewConfiguration).not.toHaveBeenCalled();
    expect(api.updateConfigurationById).not.toHaveBeenCalled();
  });

  it("Retry reads again and brings the form back", async () => {
    api.fetchConfiguration
      .mockRejectedValueOnce({ response: { status: 500, data: { detail: "Database unavailable" } } })
      .mockResolvedValueOnce({ data: { configuration: null } });
    render(<LeavePolicyModal open onClose={() => {}} />);

    fireEvent.click(await screen.findByRole("button", { name: /Retry/i }));
    await screen.findByRole("button", { name: SAVE });
    expect(api.fetchConfiguration).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("treats a policy that does not exist yet as defaults, not an error", async () => {
    api.fetchConfiguration.mockResolvedValue({ data: { configuration: null } });
    render(<LeavePolicyModal open onClose={() => {}} />);

    await screen.findByRole("button", { name: SAVE });
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("keeps the blocks it does not edit when it saves", async () => {
    api.fetchConfiguration.mockResolvedValue({
      data: { configuration: { id: "cfg-1", configuration: JSON.stringify({ leaveInLieu: { enabled: true, expiryDays: 60 } }) } },
    });
    api.updateConfigurationById.mockResolvedValue({ data: {} });
    render(<LeavePolicyModal open onClose={() => {}} />);

    fireEvent.click(await screen.findByRole("button", { name: SAVE }));
    await waitFor(() => expect(api.updateConfigurationById).toHaveBeenCalledTimes(1));
    const [, payload] = api.updateConfigurationById.mock.calls[0];
    expect(payload.configuration.leaveInLieu).toEqual({ enabled: true, expiryDays: 60 });
  });
});
