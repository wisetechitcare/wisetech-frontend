import dayjs, { type Dayjs } from "dayjs";
import { useEffect, useMemo, useState } from "react";

import LeadProgressChart from "./LeadProgressChart";
import LeadTargetCard from "./LeadTargetCard";

import { useDailyLeadProgress } from "@/hooks/leads/use-lead-overview";
import { LeadValueType } from "@/lib/constants/leads/lead-value-type";
import { buildLeadProgress } from "@/lib/utils/leads/lead-progress";
import { formatDateLong } from "@/utils/dateFormats";
import { LEAD_VALUE_OPTIONS, LEAD_VALUES } from "./lead-values";

interface MonthlyLeadsChartProps {
  startDate: string;
}

/** The month's inquiry or received value, day by day, against the monthly target. */
const MonthlyLeadsChart = ({ startDate }: MonthlyLeadsChartProps) => {
  const [month, setMonth] = useState<Dayjs>(dayjs(startDate));
  const [valueType, setValueType] = useState<LeadValueType>(LeadValueType.INQUIRY);
  const { data, isPending, isError, refetch } = useDailyLeadProgress(month.year(), month.month() + 1);

  useEffect(() => setMonth(dayjs(startDate)), [startDate]);

  const isInquiry = valueType === LeadValueType.INQUIRY;
  const goal = Number(isInquiry ? data?.monthlyTargetInquiry : data?.monthlyTargetReceived) || 0;
  const points = useMemo(
    () =>
      buildLeadProgress(
        (data?.data ?? []).map((day) => ({
          label: String(day.day),
          value: Number(isInquiry ? day.inquiry : day.received),
          count: isInquiry ? day.inquiryCount : day.receivedCount,
          isActive: day.inquiryCount > 0 || day.receivedCount > 0,
          target: goal,
        })),
        goal,
      ),
    [data, isInquiry, goal],
  );

  const { label, tone, targetLabel } = LEAD_VALUES[valueType];
  const title = isInquiry ? "Daily Inquiry Trend" : "Daily Received Trend";

  return (
    <LeadTargetCard
      title={title}
      targetType={valueType}
      year={month.year()}
      period={{
        label: month.format("MMMM YYYY"),
        unit: "month",
        onStep: (step) => setMonth((current) => current.add(step, "month")),
      }}
      toggle={{ label: "Value shown", options: LEAD_VALUE_OPTIONS, value: valueType, onChange: setValueType }}
      isLoading={isPending}
      isError={isError && !data}
      isEmpty={points.length === 0}
      onReload={refetch}
    >
      {(height) => (
        <LeadProgressChart
          title={title}
          valueLabel={label}
          tone={tone}
          points={points}
          goal={goal}
          targetLine={`${targetLabel} Target`}
          goalLabel="Monthly Target"
          paceLabel="Required Daily Pace"
          formatPoint={(day) => formatDateLong(month.date(Number(day)))}
          height={height}
        />
      )}
    </LeadTargetCard>
  );
};

export default MonthlyLeadsChart;
