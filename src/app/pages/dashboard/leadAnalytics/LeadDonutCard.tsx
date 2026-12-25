import { ChartCard, ChartCardStatus } from "@/ds/patterns/chart-card";
import { DonutChart, DonutChartVariant } from "@/ds/patterns/donut-chart";

import { formatCurrencyCompact } from "@/utils/currency";
import { toLeadChartItems } from "./lead-chart-items";
import { type ChartDatum, type ChartMetric, toRanked } from "./leadAnalyticsUtils";

interface LeadDonutCardProps {
  title: string;
  description?: string;
  data: ChartDatum[];
  metric?: ChartMetric;
  /** Shows each part's value beside its count. Only for users who may see it. */
  showValue?: boolean;
  /** Draws only the largest parts. */
  limit?: number;
  variant?: DonutChartVariant;
  emptyMessage: string;
  action?: React.ReactNode;
  onSelect?: (label: string) => void;
}

/** How leads split by status, service or source, with their total in the middle of a donut. */
const LeadDonutCard = ({
  title,
  description,
  data,
  metric = "count",
  showValue,
  limit,
  variant = DonutChartVariant.DONUT,
  emptyMessage,
  action,
  onSelect,
}: LeadDonutCardProps) => {
  const rows = toRanked(data, limit);
  const total = rows.reduce((sum, { value }) => sum + value, 0);
  const isAmount = metric === "amount";

  return (
    <ChartCard
      title={title}
      description={description}
      action={action}
      status={rows.length === 0 ? ChartCardStatus.EMPTY : undefined}
      message={emptyMessage}
    >
      <DonutChart
        aria-label={title}
        items={toLeadChartItems(rows, { metric, showValue })}
        variant={variant}
        centerValue={
          isAmount ? <span className="text-base">{formatCurrencyCompact(total)}</span> : total.toLocaleString()
        }
        centerLabel={isAmount ? "Total Value" : "Total Leads"}
        onSelect={onSelect && ((item) => onSelect(String(item.label)))}
      />
    </ChartCard>
  );
};

export default LeadDonutCard;
