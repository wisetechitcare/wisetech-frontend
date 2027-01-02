// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import PeriodTabs from "./PeriodTabs";

import { PeriodMode } from "@/constants/common";

const labels = () => screen.getAllByRole("tab").map((tab) => tab.textContent);

afterEach(cleanup);

describe("PeriodTabs", () => {
  it("shows Daily, Weekly, Monthly and Yearly by default, and Custom only when asked", () => {
    const { rerender } = render(<PeriodTabs value={PeriodMode.MONTHLY} onChange={vi.fn()} />);
    expect(labels()).toEqual(["Daily", "Weekly", "Monthly", "Yearly"]);

    rerender(<PeriodTabs value={PeriodMode.MONTHLY} onChange={vi.fn()} showCustom />);
    expect(labels()).toEqual(["Daily", "Weekly", "Monthly", "Yearly", "Custom"]);
  });

  it("takes a shorter list of periods and reports the clicked one", () => {
    const onChange = vi.fn();
    render(<PeriodTabs value="monthly" options={[PeriodMode.MONTHLY, PeriodMode.YEARLY]} onChange={onChange} />);

    expect(labels()).toEqual(["Monthly", "Yearly"]);
    expect(screen.getByRole("tab", { name: "Monthly" }).getAttribute("aria-selected")).toBe("true");

    fireEvent.click(screen.getByRole("tab", { name: "Yearly" }));
    expect(onChange).toHaveBeenCalledExactlyOnceWith("yearly");
  });

  it("takes a screen's own options", () => {
    render(
      <PeriodTabs
        value="count"
        options={[
          { label: "Number", value: "count" },
          { label: "Amount", value: "amount" },
        ]}
        onChange={vi.fn()}
      />,
    );

    expect(labels()).toEqual(["Number", "Amount"]);
  });
});
