// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import AnalyticsTabs, { type AnalyticsTab } from "./AnalyticsTabs";

const viewport = vi.hoisted(() => ({ isPhone: false }));
vi.mock("@mui/material", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@mui/material")>()),
  useMediaQuery: () => viewport.isPhone,
}));

const STORAGE_KEY = "analytics-tabs-test";

const tabs: AnalyticsTab[] = [
  { id: "summary", label: "Summary", icon: "bi-speedometer2", accent: "#6366F1", content: <p>summary content</p> },
  { id: "sources", label: "Sources", icon: "bi-broadcast", accent: "#0EA5E9", content: <p>sources content</p> },
  { id: "location", label: "Location", icon: "bi-geo-alt", accent: "#14B8A6", content: null },
];

const drawTabs = () => render(<AnalyticsTabs tabs={tabs} storageKey={STORAGE_KEY} />);

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  viewport.isPhone = false;
});

describe("AnalyticsTabs", () => {
  it("switches the content, colours the selected tab and hides a tab without content", () => {
    drawTabs();
    expect(screen.queryByRole("tab", { name: "Location" })).toBeNull();

    const sources = screen.getByRole("tab", { name: "Sources" });
    expect(sources.style.getPropertyValue("--primary-foreground")).toBe("");
    fireEvent.click(sources);

    expect(sources.getAttribute("aria-selected")).toBe("true");
    expect(sources.style.getPropertyValue("--primary-foreground")).toBe("#0EA5E9");
    expect(screen.getByText("sources content")).toBeTruthy();
    expect(screen.queryByText("summary content")).toBeNull();
  });

  it("opens on the remembered tab", () => {
    drawTabs();
    fireEvent.click(screen.getByRole("tab", { name: "Sources" }));
    cleanup();
    drawTabs();
    expect(screen.getByRole("tab", { name: "Sources" }).getAttribute("aria-selected")).toBe("true");
  });

  it("names only the selected tab on phones, and keeps the other names for screen readers", () => {
    viewport.isPhone = true;
    drawTabs();
    expect(screen.getByRole("tab", { name: "Summary" }).textContent).toBe("Summary");
    expect(screen.getByRole("tab", { name: "Sources" }).textContent).toBe("");
  });
});
