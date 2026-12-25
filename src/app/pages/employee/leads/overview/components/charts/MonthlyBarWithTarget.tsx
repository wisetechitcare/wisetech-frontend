import dayjs from "dayjs";
import { useEffect, useMemo, useState } from "react";

import { CartesianChart, SeriesMark } from "@/ds/patterns/cartesian-chart";
import { DescriptionList } from "@/ds/patterns/description-list";
import LeadTargetCard from "./LeadTargetCard";

import { useMonthlyLeads } from "@/hooks/leads/use-lead-overview";
import { LeadValueType } from "@/lib/constants/leads/lead-value-type";
import { formatCurrency, formatCurrencyCompact, formatCurrencyRounded } from "@/utils/currency";
import { getCalendarYear, LEAD_VALUES } from "./lead-values";

enum AmountFormat {
  COMPACT = "compact",
  DIGITS = "digits",
}

const AMOUNT_FORMATS = [
  { value: AmountFormat.COMPACT, label: "Compact" },
  { value: AmountFormat.DIGITS, label: "Digits" },
];

const TITLE = "Inquiry vs Received Value Performance";

/** The received share of the inquiry value, in whole percent. */
const getEfficiency = (received: number, inquiry: number) =>
  inquiry > 0 ? Math.round((received / inquiry) * 100) : 0;

interface MonthlyBarWithTargetProps {
  startYear: number;
}

/** Each month's inquiry value beside the value received, with the received target. */
const MonthlyBarWithTarget = ({ startYear }: MonthlyBarWithTargetProps) => {
  const [year, setYear] = useState<number>(startYear);
  const [amountFormat, setAmountFormat] = useState<AmountFormat>(AmountFormat.COMPACT);
  const [selectedLabel, setSelectedLabel] = useState<string>("");
  const { data, isPending, refetch } = useMonthlyLeads(getCalendarYear(year));

  useEffect(() => setYear(startYear), [startYear]);

  const months = useMemo(
    () =>
      (data ?? []).map((month) => ({
        label: dayjs(`${month.month}-01`).format("MMM"),
        inquiry: Number(month.inquiryValue) || 0,
        received: Number(month.receivedValue) || 0,
        receivedTarget: Number(month.receivedTarget) || 0,
        inquiryCount: Number(month.inquiryCount) || 0,
        receivedCount: Number(month.receivedCount) || 0,
      })),
    [data],
  );
  const hasTarget = months.some(({ receivedTarget }) => receivedTarget > 0);
  const series = useMemo(
    () => [
      {
        field: "inquiry" as const,
        label: "Total Inquiries",
        mark: SeriesMark.BAR,
        tone: LEAD_VALUES[LeadValueType.INQUIRY].tone,
      },
      {
        field: "received" as const,
        label: "Received Leads",
        mark: SeriesMark.BAR,
        tone: LEAD_VALUES[LeadValueType.RECEIVED].tone,
      },
      ...(hasTarget
        ? [
            {
              field: "receivedTarget" as const,
              label: "Received Target",
              mark: SeriesMark.LINE,
              dashed: true,
              tone: "danger",
            },
          ]
        : []),
    ],
    [hasTarget],
  );

  const active = months.filter(({ inquiryCount, receivedCount }) => inquiryCount > 0 || receivedCount > 0);
  const month = months.find(({ label }) => label === selectedLabel) ?? active[active.length - 1] ?? months[0];
  const inquiry = months.reduce((sum, row) => sum + row.inquiry, 0);
  const received = months.reduce((sum, row) => sum + row.received, 0);

  return (
    <LeadTargetCard
      title={TITLE}
      targetType={LeadValueType.RECEIVED}
      year={year}
      period={{ label: String(year), unit: "year", onStep: (step) => setYear((current) => current + step) }}
      toggle={{ label: "Number format", options: AMOUNT_FORMATS, value: amountFormat, onChange: setAmountFormat }}
      isLoading={isPending}
      isError={!data}
      isEmpty={months.length === 0}
      onReload={refetch}
      footer={
        <p className="m-0 text-xs">
          You have realized <strong className="text-foreground">{formatCurrency(received)}</strong> (
          {getEfficiency(received, inquiry)}% efficiency) out of{" "}
          <strong className="text-foreground">{formatCurrency(inquiry)}</strong> total inquiry value.
          {received < inquiry && (
            <>
              {" "}
              You need <strong className="text-destructive">{formatCurrency(inquiry - received)}</strong> more to cover
              the current gap and maximize your portfolio potential.
            </>
          )}
        </p>
      }
    >
      {(height) => (
        <div className="space-y-4">
          <CartesianChart
            aria-label={TITLE}
            data={months}
            x="label"
            series={series}
            formatValue={amountFormat === AmountFormat.COMPACT ? formatCurrencyCompact : formatCurrencyRounded}
            height={height}
            onSelect={({ label }) => setSelectedLabel(label)}
          />
          <section aria-live="polite" className="space-y-3 border-t pt-4">
            <h3 className="text-sm font-semibold">
              {month.label} {year}
            </h3>
            <DescriptionList
              columns="auto"
              rows={[
                {
                  label: "Total Inquiries",
                  value: `${formatCurrency(month.inquiry)} · ${month.inquiryCount} leads`,
                },
                {
                  label: "Received Leads",
                  value: `${formatCurrency(month.received)} · ${month.receivedCount} leads`,
                },
                { label: "Received Target", value: formatCurrency(month.receivedTarget) },
                { label: "Value Conversion", value: `${getEfficiency(month.received, month.inquiry)}%` },
              ]}
            />
          </section>
        </div>
      )}
    </LeadTargetCard>
  );
};

export default MonthlyBarWithTarget;
