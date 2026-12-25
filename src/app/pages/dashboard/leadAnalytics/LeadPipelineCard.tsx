import { ChevronDown } from "lucide-react";

import Button from "@/components/common/button/Button";
import type { BreakdownSegment } from "@/ds/patterns/breakdown-bar";
import { ChartCard, ChartCardStatus } from "@/ds/patterns/chart-card";
import { ProgressRing, ProgressRingArc } from "@/ds/patterns/progress-ring";
import { RankedBarList } from "@/ds/patterns/ranked-bar-list";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/ds/ui/collapsible";
import { DynamicIcon } from "@/ds/ui/dynamic-icon";

import { ButtonSize, ButtonVariant } from "@/components/common/button/button-variants";
import { toLeadChartItems } from "./lead-chart-items";
import {
  applyMetric,
  buildStatusDistribution,
  type ChartDatum,
  type ChartMetric,
  computeLeadStatusKpis,
  computePipelineHealth,
  generatePipelineInsights,
  toneColor,
} from "./leadAnalyticsUtils";

interface LeadPipelineCardProps {
  /** Leads per status, counted. The health score and insights always read these counts. */
  data: ChartDatum[];
  metric: ChartMetric;
  onSelect?: (label: string) => void;
}

/** Where leads stand: the pipeline's health score, the leads in each status, and what that means. */
const LeadPipelineCard = ({ data, metric, onSelect }: LeadPipelineCardProps) => {
  const kpis = computeLeadStatusKpis(data);
  const health = computePipelineHealth(kpis);
  const insights = generatePipelineInsights(kpis, buildStatusDistribution(data), health);

  const rows = buildStatusDistribution(applyMetric(data, metric));
  const total = rows.reduce((sum, { value }) => sum + value, 0);
  const items: BreakdownSegment[] = toLeadChartItems(rows, { metric }).map((item, index) => ({
    ...item,
    label: (
      <span className="flex items-center gap-2">
        <DynamicIcon name={rows[index].icon} style={{ color: rows[index].color }} />
        {item.label}
      </span>
    ),
  }));

  return (
    <ChartCard
      title="Where Your Leads Stand"
      description={`Tap any row to see those leads${metric === "amount" ? " · showing value, health still scored on count" : ""}`}
      status={kpis.total === 0 ? ChartCardStatus.EMPTY : undefined}
      message="Create leads to see the pipeline distribution."
    >
      <div className="grid items-center gap-6 md:grid-cols-4">
        <div className="flex flex-col items-center gap-1">
          <ProgressRing
            aria-label="Overall Health"
            value={health.score}
            arc={ProgressRingArc.THREE_QUARTER}
            tone={health.color}
            formatValue={String}
            label={health.label}
          />
          <span className="text-xs text-muted-foreground">Overall Health</span>
        </div>
        <RankedBarList
          items={items}
          max={total}
          total={total}
          onSelect={onSelect && ((item) => onSelect(rows[items.indexOf(item)].label))}
          className="md:col-span-3"
        />
      </div>
      <Collapsible className="mt-4 border-t pt-2">
        <CollapsibleTrigger
          render={
            <Button
              variant={ButtonVariant.GHOST}
              size={ButtonSize.SM}
              endIcon={<ChevronDown aria-hidden />}
              className="w-full justify-between"
            />
          }
        >
          What This Means ({insights.length})
        </CollapsibleTrigger>
        <CollapsibleContent>
          <ul className="space-y-2 px-3 pt-2">
            {insights.map(({ text, icon, tone }) => (
              <li key={text} className="flex items-start gap-2">
                <DynamicIcon name={icon} style={{ color: toneColor(tone) }} className="mt-0.5 shrink-0" />
                {text}
              </li>
            ))}
          </ul>
        </CollapsibleContent>
      </Collapsible>
    </ChartCard>
  );
};

export default LeadPipelineCard;
