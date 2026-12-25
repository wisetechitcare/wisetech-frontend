import { useMemo, useState } from "react";

import { CartesianChart, SeriesCurve, SeriesMark } from "@/ds/patterns/cartesian-chart";
import { ChartCard, ChartCardStatus } from "@/ds/patterns/chart-card";
import { ChartDialogModal } from "../ChartDialogModal";

import { type LeadTrendMonth, toLeadTrend } from "@/lib/utils/leads/lead-trend";

interface LeadTrendCardProps {
  title: string;
  months: LeadTrendMonth[];
  isLoading?: boolean;
  isError?: boolean;
  onRetry?: () => void;
  /** A click opens that month's leads in that status. Only for a trend by lead status. */
  opensLeads?: boolean;
}

/** Leads per month, stacked by status or source. */
const LeadTrendCard = ({
  title,
  months,
  isLoading = false,
  isError = false,
  onRetry,
  opensLeads = false,
}: LeadTrendCardProps) => {
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const [selected, setSelected] = useState<{ month: string; status: string } | null>(null);

  const { rows, series } = useMemo(() => {
    const { rows, groups } = toLeadTrend(months);
    return {
      rows,
      series: groups.map(({ name, color }) => ({
        field: `count:${name}` as const,
        label: name,
        // An area needs two months to have a shape.
        mark: rows.length > 1 ? SeriesMark.AREA : SeriesMark.BAR,
        curve: SeriesCurve.SMOOTH,
        tone: color,
        stack: "leads",
      })),
    };
  }, [months]);

  const getStatus = () => {
    if (isLoading) return ChartCardStatus.LOADING;
    if (isError) return ChartCardStatus.ERROR;
    const hasLeads = rows.some((row) => series.some(({ field }) => row[field] > 0));
    return hasLeads ? undefined : ChartCardStatus.EMPTY;
  };

  return (
    <>
      <ChartCard
        title={title}
        status={getStatus()}
        message={isError ? "Check your connection and try again." : "Data will appear here once available."}
        onRetry={onRetry}
      >
        <CartesianChart
          aria-label={title}
          data={rows}
          x="label"
          series={series}
          height={360}
          onSelect={
            opensLeads
              ? // Enter picks a whole month, but the leads list opens on one status.
                ({ month }, selection) => {
                  if (!selection) return;
                  setSelected({ month, status: selection.series.label });
                  setIsOpen(true);
                }
              : undefined
          }
        />
      </ChartCard>
      {opensLeads && (
        <ChartDialogModal
          open={isOpen}
          onClose={() => setIsOpen(false)}
          title={selected ? `${selected.status} · ${selected.month}` : undefined}
          monthlyStatusName={selected?.month}
          monthlyStatusId={selected?.status}
        />
      )}
    </>
  );
};

export default LeadTrendCard;
