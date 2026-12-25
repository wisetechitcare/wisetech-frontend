import { useState } from "react";

import Button from "@/components/common/button/Button";
import type { BreakdownSegment } from "@/ds/patterns/breakdown-bar";
import { ChartCard, ChartCardStatus } from "@/ds/patterns/chart-card";
import { RankedBarList } from "@/ds/patterns/ranked-bar-list";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/ds/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/ds/ui/select";

import { ButtonSize, ButtonVariant } from "@/components/common/button/button-variants";
import { toLeadChartItems } from "./lead-chart-items";
import type { ChartDatum, ChartMetric } from "./leadAnalyticsUtils";

enum LeadSort {
  MOST_LEADS = "most-leads",
  FEWEST_LEADS = "fewest-leads",
  HIGHEST_VALUE = "highest-value",
  LOWEST_VALUE = "lowest-value",
  NAME_ASC = "name-asc",
  NAME_DESC = "name-desc",
}

const VISIBLE_ROWS = 10;

const COUNT_SORTS = [
  { value: LeadSort.MOST_LEADS, label: "Most leads" },
  { value: LeadSort.FEWEST_LEADS, label: "Fewest leads" },
];
const VALUE_SORTS = [
  { value: LeadSort.HIGHEST_VALUE, label: "Highest value" },
  { value: LeadSort.LOWEST_VALUE, label: "Lowest value" },
];
const NAME_SORTS = [
  { value: LeadSort.NAME_ASC, label: "A to Z" },
  { value: LeadSort.NAME_DESC, label: "Z to A" },
];

const byCount = (a: ChartDatum, b: ChartDatum) => (a.volumeValue ?? a.value) - (b.volumeValue ?? b.value);
const byValue = (a: ChartDatum, b: ChartDatum) => Number(a.totalCost ?? 0) - Number(b.totalCost ?? 0);
const byName = (a: ChartDatum, b: ChartDatum) => a.label.localeCompare(b.label);

const COMPARE: Record<LeadSort, (a: ChartDatum, b: ChartDatum) => number> = {
  [LeadSort.MOST_LEADS]: (a, b) => byCount(b, a),
  [LeadSort.FEWEST_LEADS]: byCount,
  [LeadSort.HIGHEST_VALUE]: (a, b) => byValue(b, a),
  [LeadSort.LOWEST_VALUE]: byValue,
  [LeadSort.NAME_ASC]: byName,
  [LeadSort.NAME_DESC]: (a, b) => byName(b, a),
};

interface LeadRankingCardProps {
  title: string;
  description?: string;
  data: ChartDatum[];
  metric?: ChartMetric;
  /** Shows each row's value beside its count, and sorts by it. Only for users who may see it. */
  showValue?: boolean;
  /** One colour for every bar, instead of each row's own. */
  tone?: string;
  emptyMessage: string;
  /** Another control beside the sort, e.g. a filter. */
  action?: React.ReactNode;
  onSelect?: (label: string) => void;
}

/** Leads per service, client, place or reason: the top 10 as bars, and the rest behind "View all". */
const LeadRankingCard = ({
  title,
  description,
  data,
  metric = "count",
  showValue = false,
  tone,
  emptyMessage,
  action,
  onSelect,
}: LeadRankingCardProps) => {
  const [sort, setSort] = useState<LeadSort>(LeadSort.MOST_LEADS);
  const [isListOpen, setIsListOpen] = useState<boolean>(false);

  const rows = data.filter(({ value }) => value > 0).sort(COMPARE[sort]);
  const items = toLeadChartItems(rows, { metric, showValue, tone });
  const total = rows.reduce((sum, { value }) => sum + value, 0);
  const sorts = [...COUNT_SORTS, ...(showValue ? VALUE_SORTS : []), ...NAME_SORTS];

  const handleSelect = (item: BreakdownSegment) => {
    setIsListOpen(false);
    onSelect?.(String(item.label));
  };

  const list = (listItems: BreakdownSegment[]) => (
    <RankedBarList items={listItems} total={total} onSelect={onSelect && handleSelect} />
  );
  const sortSelect = (
    <Select items={sorts} value={sort} onValueChange={(next) => next && setSort(next as LeadSort)}>
      <SelectTrigger size="sm" aria-label={`Sort ${title}`}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {sorts.map(({ value, label }) => (
          <SelectItem key={value} value={value}>
            {label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );

  return (
    <>
      <ChartCard
        title={title}
        description={description}
        action={
          <div className="flex flex-col items-end gap-2 sm:flex-row sm:items-center">
            {action}
            {rows.length > 0 && sortSelect}
          </div>
        }
        status={rows.length === 0 ? ChartCardStatus.EMPTY : undefined}
        message={emptyMessage}
      >
        {list(items.slice(0, VISIBLE_ROWS))}
        {items.length > VISIBLE_ROWS && (
          <Button
            variant={ButtonVariant.OUTLINE}
            size={ButtonSize.SM}
            className="mt-3 self-center"
            onClick={() => setIsListOpen(true)}
          >
            View all {items.length}
          </Button>
        )}
      </ChartCard>
      <Dialog open={isListOpen} onOpenChange={setIsListOpen}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            {sortSelect}
          </DialogHeader>
          <div className="max-h-96 overflow-y-auto">{list(items)}</div>
        </DialogContent>
      </Dialog>
    </>
  );
};

export default LeadRankingCard;
