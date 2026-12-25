import dayjs from "dayjs";
import { useEffect, useMemo, useState } from "react";

import LeadProgressChart from "./LeadProgressChart";
import LeadTargetCard from "./LeadTargetCard";

import { useMonthlyLeads, useMonthlyLeadTargets } from "@/hooks/leads/use-lead-overview";
import { LeadValueType } from "@/lib/constants/leads/lead-value-type";
import { buildLeadProgress } from "@/lib/utils/leads/lead-progress";
import { formatCurrency } from "@/utils/currency";
import { getCalendarYear, LEAD_VALUE_OPTIONS, LEAD_VALUES } from "./lead-values";

interface YearlyPerformanceAnalyticsProps {
  startYear: number;
}

/** The year's inquiry or received value, month by month, against its cumulative targets. */
const YearlyPerformanceAnalytics = ({ startYear }: YearlyPerformanceAnalyticsProps) => {
  const [year, setYear] = useState<number>(startYear);
  const [valueType, setValueType] = useState<LeadValueType>(LeadValueType.INQUIRY);
  const leads = useMonthlyLeads(getCalendarYear(year));
  const targets = useMonthlyLeadTargets(year, valueType);

  useEffect(() => setYear(startYear), [startYear]);

  const isInquiry = valueType === LeadValueType.INQUIRY;
  const goal = (targets.data ?? []).reduce((sum, target) => sum + target, 0);
  const points = useMemo(() => {
    let targetSoFar = 0;
    const steps = (leads.data ?? []).map((month, index) => ({
      label: dayjs(`${month.month}-01`).format("MMM"),
      value: Number(isInquiry ? month.inquiryValue : month.receivedValue) || 0,
      count: Number(isInquiry ? month.inquiryCount : month.receivedCount) || 0,
      isActive: Number(month.inquiryCount) > 0 || Number(month.receivedCount) > 0,
      target: (targetSoFar += targets.data?.[index] ?? 0),
    }));
    return buildLeadProgress(steps, goal);
  }, [leads.data, targets.data, isInquiry, goal]);

  const { label, tone, targetLabel } = LEAD_VALUES[valueType];
  const title = "Yearly Value Performance Trend";
  // The gap is the year's value minus its goal.
  const gap = points[points.length - 1]?.gap ?? 0;
  const realized = goal + gap;

  const handleReload = () => {
    void leads.refetch();
    void targets.refetch();
  };

  return (
    <LeadTargetCard
      title={title}
      targetType={valueType}
      targetLabel={isInquiry ? "Set Inquiry Goal" : "Set Received Goal"}
      year={year}
      period={{ label: String(year), unit: "year", onStep: (step) => setYear((current) => current + step) }}
      toggle={{ label: "Value shown", options: LEAD_VALUE_OPTIONS, value: valueType, onChange: setValueType }}
      isLoading={leads.isPending || targets.isPending}
      isError={!leads.data || !targets.data}
      isEmpty={points.length === 0}
      onReload={handleReload}
      footer={
        <p className="m-0 text-xs">
          For {year}, you have realized <strong className="text-foreground">{formatCurrency(realized)}</strong>
          {goal > 0 ? (
            <>
              {" "}
              ({Math.round((realized / goal) * 100)}% of yearly goal path) out of{" "}
              <strong className="text-foreground">{formatCurrency(goal)}</strong> {valueType} target.
              {gap < 0 && (
                <>
                  {" "}
                  Current gap to target path is{" "}
                  <strong className="text-destructive">{formatCurrency(-gap)}</strong>.
                </>
              )}
            </>
          ) : (
            ` against the current ${valueType} landscape.`
          )}
        </p>
      }
    >
      {(height) => (
        <LeadProgressChart
          title={title}
          valueLabel={label}
          tone={tone}
          points={points}
          goal={goal}
          targetLine={`${targetLabel} Goal Path`}
          goalLabel="Yearly Goal"
          paceLabel="Required Monthly Pace"
          formatPoint={(month) => `${month} ${year}`}
          height={height}
        />
      )}
    </LeadTargetCard>
  );
};

export default YearlyPerformanceAnalytics;
