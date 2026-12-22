// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

import IconPickerModal from "./IconPickerModal";

vi.mock("@metronic/helpers", () => ({
  KTIcon: () => null,
}));

afterEach(cleanup);

beforeAll(() => {
  globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} } as unknown as typeof ResizeObserver;
  if (!window.matchMedia) {
    Object.defineProperty(window, "matchMedia", {
      writable: true,
      value: (query: string) => ({
        matches: false, media: query, onchange: null, addListener: () => {},
        removeListener: () => {}, addEventListener: () => {}, removeEventListener: () => {},
      }),
    });
  }
});

describe("IconPickerModal", () => {
  it("shows popular icons before a search is entered", async () => {
    render(<IconPickerModal show onHide={vi.fn()} onSelect={vi.fn()} />);

    expect(await screen.findByText("Popular icons")).toBeTruthy();
    expect(await screen.findByRole("button", { name: /House/, pressed: false })).toBeTruthy();
  });

  it("searches Lucide locally and saves a Lucide icon", async () => {
    const onSelect = vi.fn();
    render(<IconPickerModal show onHide={vi.fn()} onSelect={onSelect} />);

    fireEvent.change(await screen.findByLabelText(/Search Lucide icons/), { target: { value: "piggy" } });
    fireEvent.click(await screen.findByRole("button", { name: /Piggy Bank/, pressed: false }));
    fireEvent.click(screen.getByRole("button", { name: /Select This Icon/ }));

    expect(onSelect).toHaveBeenCalledWith("lucide:piggy-bank");
  });

  it("preserves a saved Lucide icon and color when reopened", async () => {
    render(
      <IconPickerModal
        show
        onHide={vi.fn()}
        onSelect={vi.fn()}
        value="lucide:wallet?color=%232563EB"
      />,
    );

    expect(await screen.findByText("Wallet")).toBeTruthy();
    expect(screen.getByTestId("selected-icon-preview").querySelector("svg")).not.toBeNull();
    expect(document.querySelector('[data-slot="selected-icon-preview"]')).not.toBeNull();
    expect(document.querySelector('[data-slot="selected-icon-preview-sticky"]')).toBeNull();
  });
});
