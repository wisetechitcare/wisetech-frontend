import dayjs from "dayjs";

/** A month of the monthly analytics: the leads, or the referrals, behind each status or source. */
export interface LeadTrendMonth {
  /** YYYY-MM */
  month: string;
  data: { name: string; color?: string | null; leads?: object[]; referrals?: object[] }[];
}

export interface LeadTrendRow {
  label: string;
  /** The month's full name, which the leads list filters by. */
  month: string;
  [count: `count:${string}`]: number;
}

export interface LeadTrend {
  rows: LeadTrendRow[];
  groups: { name: string; color?: string }[];
}

const MONTHS_IN_YEAR = 12;

/** One row per month with every group's count. A group missing from a month counts 0 there. */
export const toLeadTrend = (months: LeadTrendMonth[]): LeadTrend => {
  // Month names repeat after a year, and the chart needs one name per month.
  const labelFormat = months.length > MONTHS_IN_YEAR ? "MMM YYYY" : "MMM";
  const colors = new Map<string, string | undefined>();
  for (const { data } of months) {
    for (const { name, color } of data) {
      const group = name.trim();
      colors.set(group, colors.get(group) ?? color ?? undefined);
    }
  }
  const groups = Array.from(colors, ([name, color]) => ({ name, color }));

  const rows = months.map(({ month, data }) => {
    const date = dayjs(`${month}-01`);
    const row: LeadTrendRow = { label: date.format(labelFormat), month: date.format("MMMM") };
    for (const { name } of groups) row[`count:${name}`] = 0;
    for (const { name, leads, referrals } of data) {
      row[`count:${name.trim()}`] += (leads ?? referrals ?? []).length;
    }
    return row;
  });
  return { rows, groups };
};
