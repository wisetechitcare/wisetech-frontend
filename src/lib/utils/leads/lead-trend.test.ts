import { describe, expect, it } from "vitest";

import { toLeadTrend } from "./lead-trend";

const leads = (count: number) => Array.from({ length: count }, () => ({}));

describe("toLeadTrend", () => {
  it("keeps a status in its own month when it first appears later", () => {
    const { rows, groups } = toLeadTrend([
      { month: "2026-04", data: [{ name: "Pending", color: "#f59e0b", leads: leads(3) }] },
      { month: "2026-05", data: [{ name: "Received ", color: null, leads: leads(2) }] },
    ]);

    expect(groups).toEqual([{ name: "Pending", color: "#f59e0b" }, { name: "Received", color: undefined }]);
    expect(rows).toEqual([
      { label: "Apr", month: "April", "count:Pending": 3, "count:Received": 0 },
      { label: "May", month: "May", "count:Pending": 0, "count:Received": 2 },
    ]);
  });

  it("counts referrals, and names the year when months repeat", () => {
    const months = Array.from({ length: 13 }, (_, index) => ({
      month: index < 12 ? `2025-${String(index + 1).padStart(2, "0")}` : "2026-01",
      data: [{ name: "Client", referrals: leads(index) }],
    }));

    const { rows } = toLeadTrend(months);
    expect(rows[0]).toMatchObject({ label: "Jan 2025", month: "January", "count:Client": 0 });
    expect(rows[12]).toMatchObject({ label: "Jan 2026", month: "January", "count:Client": 12 });
  });
});
