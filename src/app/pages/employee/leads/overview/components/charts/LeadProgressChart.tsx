import { useMemo, useState } from "react";

import { CartesianChart, SeriesCurve, SeriesMark } from "@/ds/patterns/cartesian-chart";
import { DescriptionList } from "@/ds/patterns/description-list";

import type { LeadProgressPoint } from "@/lib/utils/leads/lead-progress";
import { formatCurrency, formatCurrencyCompact } from "@/utils/currency";

interface LeadProgressChartProps {
  title: string;
  /** What the running total counts, e.g. "Inquiries". */
  valueLabel: string;
  tone: string;
  points: LeadProgressPoint[];
  goal: number;
  /** The target line in the legend, and the goal in the figures. */
  targetLine: string;
  goalLabel: string;
  paceLabel: string;
  /** Names a point in full, e.g. "20 December 2026". */
  formatPoint: (label: string) => string;
  height: number;
}

/** The running value against its target, with a forecast. Selecting a point lists its figures below. */
const LeadProgressChart = ({
  title,
  valueLabel,
  tone,
  points,
  goal,
  targetLine,
  goalLabel,
  paceLabel,
  formatPoint,
  height,
}: LeadProgressChartProps) => {
  const [selectedLabel, setSelectedLabel] = useState<string>("");

  const series = useMemo(
    () => [
      {
        field: "actual" as const,
        label: `Actual ${valueLabel} (Cumul.)`,
        mark: SeriesMark.LINE,
        curve: SeriesCurve.SMOOTH,
        tone,
      },
      ...(goal > 0
        ? [{ field: "target" as const, label: targetLine, mark: SeriesMark.LINE, dashed: true, tone: "danger" }]
        : []),
      { field: "forecast" as const, label: "Smart Forecast", mark: SeriesMark.LINE, dashed: true, tone: "purple" },
    ],
    [valueLabel, tone, goal, targetLine],
  );

  const active = points.filter(({ actual }) => actual !== null);
  const point = points.find(({ label }) => label === selectedLabel) ?? active[active.length - 1] ?? points[0];

  return (
    <div className="space-y-4">
      <CartesianChart
        aria-label={title}
        data={points}
        x="label"
        series={series}
        formatValue={formatCurrencyCompact}
        height={height}
        onSelect={({ label }) => setSelectedLabel(label)}
      />
      <section aria-live="polite" className="space-y-3 border-t pt-4">
        <h3 className="text-sm font-semibold">{formatPoint(point.label)}</h3>
        <DescriptionList
          columns="auto"
          rows={[
            {
              label: "Actual (Cumul.)",
              value: point.actual !== null && `${formatCurrency(point.actual)} · ${point.count} leads till date`,
            },
            { label: goalLabel, value: formatCurrency(goal) },
            { label: paceLabel, value: formatCurrency(point.requiredPace) },
            { label: "Smart Forecast", value: point.forecast !== null && formatCurrency(point.forecast) },
            {
              label: "Gap to Goal",
              value: (
                <span className={point.gap >= 0 ? "text-success" : "text-destructive"}>
                  {point.gap > 0 && "+"}
                  {formatCurrency(point.gap)}
                </span>
              ),
            },
          ]}
        />
      </section>
    </div>
  );
};

export default LeadProgressChart;
