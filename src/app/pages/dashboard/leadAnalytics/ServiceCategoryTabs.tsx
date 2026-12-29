import React, { useState } from "react";
import AnalyticsCard from "./AnalyticsCard";
import RankedBarChart from "./RankedBarChart";
import { Tabs, TabsList, TabsTrigger } from "@/ds/ui/tabs";

import { ChartDatum, ChartMetric } from "./leadAnalyticsUtils";
import { canViewCommercial } from "@utils/can";

export interface BreakdownTab {
  id: string;
  /** Short label shown on the tab pill. */
  label: string;
  /** Card title while this tab is active. */
  cardTitle: string;
  /** Card subtitle while this tab is active. */
  cardSubtitle: string;
  data: ChartDatum[];
  onSelect?: (label: string) => void;
  emptyHint: string;
}

const isEmpty = (d?: ChartDatum[]) =>
  !d || d.length === 0 || d.every((x) => !x.value || x.value <= 0);

/**
 * Service / Category / Sub-Category as ONE ranked-bar card with a tab switcher.
 * Replaces the old Service-Mix donut + the separate Top Categories / Top Sub
 * Categories cards: a single place, one chart type (bar), flip the breakdown
 * with the pills. Each tab keeps its own drill-down (onSelect) and empty state.
 */
const ServiceCategoryTabs: React.FC<{
  tabs: BreakdownTab[];
  /** Whether the tab data plots counts or money. Default: 'count'. */
  metric?: ChartMetric;
  /** Noun for the counted thing in tooltips — "Leads", "Projects". */
  entityLabel?: string;
}> = ({ tabs, metric = "count", entityLabel }) => {
  const [activeId, setActiveId] = useState<string | undefined>(tabs[0]?.id);
  const active = tabs.find((t) => t.id === activeId) ?? tabs[0];
  if (!active) return null;

  const tabBar = (
    <Tabs value={active.id} onValueChange={setActiveId} className="min-w-0">
      <TabsList aria-label="Breakdown">
        {tabs.map((t) => (
          <TabsTrigger key={t.id} value={t.id} className="max-sm:px-2 max-sm:text-xs">
            {t.label}
          </TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
  );

  return (
    <AnalyticsCard
      title={active.cardTitle}
      subtitle={active.cardSubtitle}
      index={0}
      headerRight={tabBar}
      isEmpty={isEmpty(active.data)}
      emptyHint={active.emptyHint}
    >
      {/* key forces a fresh mount per tab so the bar animation replays on switch */}
      <RankedBarChart
        key={active.id}
        data={active.data}
        onSelect={active.onSelect}
        // Amount mode already plots the money, so the ₹ tooltip line would just
        // repeat the bar value.
        showRevenue={metric !== "amount" && canViewCommercial(entityLabel === "Projects" ? "projects" : "crm.leads")}
        valueLabel
        title={active.cardTitle}
        metric={metric}
        entityLabel={entityLabel}
      />
    </AnalyticsCard>
  );
};

export default ServiceCategoryTabs;
