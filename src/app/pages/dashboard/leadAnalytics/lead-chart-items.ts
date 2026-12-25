import type { BreakdownSegment } from "@/ds/patterns/breakdown-bar";
import { formatCurrencyCompact, formatCurrencyRounded } from "@/utils/currency";
import type { ChartDatum, ChartMetric } from "./leadAnalyticsUtils";

interface LeadChartItemOptions {
  metric: ChartMetric;
  /** Adds each row's value beside its count. In Amount mode the count always stands beside the value. */
  showValue?: boolean;
  /** One colour for every row, instead of each row's own. */
  tone?: string;
}

/** Leads rows as the items the shared charts draw, with both measures in the text. */
export const toLeadChartItems = (
  rows: ChartDatum[],
  { metric, showValue = false, tone }: LeadChartItemOptions,
): BreakdownSegment[] =>
  rows.map(({ label, value, color, totalCost, volumeValue = 0 }) => {
    const secondFigure =
      metric === "amount"
        ? `${volumeValue.toLocaleString()} ${volumeValue === 1 ? "Lead" : "Leads"}`
        : showValue && Number(totalCost) > 0 && formatCurrencyRounded(Number(totalCost));
    const figure = metric === "amount" ? formatCurrencyCompact(value) : value.toLocaleString();
    return {
      label,
      value,
      tone: tone ?? color,
      display: secondFigure ? `${figure} · ${secondFigure}` : figure,
    };
  });
