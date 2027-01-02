// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import dayjs from "dayjs";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { useStoredDate, useStoredOptionalDate } from "./use-stored-date";

vi.mock("react-redux", () => ({ useSelector: () => "emp-1" }));

describe("useStoredDate", () => {
  beforeEach(() => sessionStorage.clear());

  it("keeps the chosen date when the screen is left and opened again", () => {
    const first = renderHook(() => useStoredDate("t:month", dayjs("2027-01-01")));
    act(() => first.result.current[1]((previous) => previous.subtract(1, "month")));
    first.unmount();

    const again = renderHook(() => useStoredDate("t:month", dayjs("2027-01-01")));
    expect(again.result.current[0].format("YYYY-MM")).toBe("2026-12");
  });

  it("returns the same date between renders, so effects that depend on it do not re-run", () => {
    // A fresh `dayjs()` each render, as the pages pass it.
    const { result, rerender } = renderHook(() => useStoredDate("t:day", dayjs()));
    const before = result.current[0];
    rerender();
    expect(result.current[0]).toBe(before);
  });

  it("stores an optional date and clears it back to the empty value", () => {
    const { result } = renderHook(() => useStoredOptionalDate("t:custom", undefined));
    expect(result.current[0]).toBeUndefined();
    act(() => result.current[1](dayjs("2026-12-05")));
    expect(result.current[0]?.format("YYYY-MM-DD")).toBe("2026-12-05");
    act(() => result.current[1](undefined));
    expect(result.current[0]).toBeUndefined();
  });
});
