import React, { useMemo, useState } from "react";

import { AutoGrid } from "@/ds/patterns/auto-grid";
import { Tabs, TabsList, TabsTrigger } from "@/ds/ui/tabs";
import AnalyticsHeader from "./AnalyticsHeader";
import AnalyticsTabs, { type AnalyticsTab } from "./AnalyticsTabs";
import LeadDonutCard from "./LeadDonutCard";
import LeadPipelineCard from "./LeadPipelineCard";
import LeadRankingCard from "./LeadRankingCard";

import { canViewCommercial } from "@/utils/can";
import { applyMetric, type ChartDatum, type ChartMetric } from "./leadAnalyticsUtils";

enum LeadBreakdown {
  SERVICES = "services",
  CATEGORIES = "categories",
  SUB_CATEGORIES = "subcategories",
}

const MAX_SOURCES = 8;

/**
 * Period-specific sections the wrapper pages (Monthly / Yearly / All Time) inject
 * into the right tab. Pass an already-gated node (or null when a chart is toggled
 * off) so empty tabs auto-hide.
 */
export interface LeadOverviewSlots {
  /** Extra Summary-tab content (e.g. Daily Inquiry Trend, Revenue Intelligence). */
  summary?: React.ReactNode;
  /** Extra Services-tab content. */
  services?: React.ReactNode;
  /** Extra Sources-tab content (e.g. Client Analysis). */
  sources?: React.ReactNode;
  /** Insights-tab content (e.g. Geographic Distribution). */
  geography?: React.ReactNode;
  /** Any additional Insights-tab content. */
  insights?: React.ReactNode;
}

export interface LeadOverviewDashboardProps {
  statusData: ChartDatum[];
  serviceData: ChartDatum[];
  categoryData: ChartDatum[];
  subcategoryData?: ChartDatum[];
  sourceData: ChartDatum[];
  referralSourceData: ChartDatum[];
  directSourceData: ChartDatum[];
  cancellationReasonData?: ChartDatum[];
  /** Redux chartSettings — controls which sections are visible. */
  settings: any;
  onStatusSelect?: (label: string) => void;
  onServiceSelect?: (label: string) => void;
  onCategorySelect?: (label: string) => void;
  onSubcategorySelect?: (label: string) => void;
  onSourceSelect?: (label: string) => void;
  onReferralSelect?: (label: string) => void;
  onDirectSelect?: (label: string) => void;
  onCancellationReasonSelect?: (label: string) => void;
  /** Period-specific sections injected into the matching tab. */
  slots?: LeadOverviewSlots;
  /** Persist the active tab per period view. */
  tabStorageKey?: string;
  /**
   * Plot lead COUNT or lead VALUE. Amount reads the `totalCost` every datum
   * already carries, so switching needs no extra fetch.
   */
  metric?: ChartMetric;
}

/**
 * The Leads overview for one period, in focused tabs: where leads stand, services and cancellations, sources, and
 * places. Each section honours its chartSettings toggle.
 */
const LeadOverviewDashboard: React.FC<LeadOverviewDashboardProps> = ({
  statusData,
  serviceData,
  categoryData,
  subcategoryData,
  sourceData,
  referralSourceData,
  directSourceData,
  cancellationReasonData = [],
  settings,
  onStatusSelect,
  onServiceSelect,
  onCategorySelect,
  onSubcategorySelect,
  onSourceSelect,
  onReferralSelect,
  onDirectSelect,
  onCancellationReasonSelect,
  slots,
  tabStorageKey = "leadOverviewActiveTab",
  metric = "count",
}) => {
  const [breakdownId, setBreakdownId] = useState<LeadBreakdown>(LeadBreakdown.SERVICES);
  const isAmount = metric === "amount";
  // Re-point each dataset at the chosen measure. Every chart below plots `value`,
  // so this one mapping switches the whole page.
  const serviceByMetric = useMemo(() => applyMetric(serviceData, metric), [serviceData, metric]);
  const categoryByMetric = useMemo(() => applyMetric(categoryData, metric), [categoryData, metric]);
  const subcategoryByMetric = useMemo(
    () => applyMetric(subcategoryData || [], metric),
    [subcategoryData, metric]
  );
  const sourceByMetric = useMemo(() => applyMetric(sourceData, metric), [sourceData, metric]);
  const referralByMetric = useMemo(
    () => applyMetric(referralSourceData, metric),
    [referralSourceData, metric]
  );
  const directByMetric = useMemo(
    () => applyMetric(directSourceData, metric),
    [directSourceData, metric]
  );
  const cancellationByMetric = useMemo(
    () => applyMetric(cancellationReasonData, metric),
    [cancellationReasonData, metric]
  );

  const showStatus = settings?.showLeadsStatusChart;
  const showService = settings?.showLeadsByServiceChart;
  const showCategory = settings?.showLeadsByProjectCategory;
  const showSource = settings?.showLeadsBySource;
  const showReferral = settings?.showLeadsFromReferral;
  const showDirect = settings?.showLeadsFromDirect;
  const showCancellation = settings?.showLeadsByCancellationReason !== false; // Default to true if undefined

  const pipelineSection = showStatus ? (
    <LeadPipelineCard data={statusData} metric={metric} onSelect={onStatusSelect} />
  ) : null;

  // Service / Category / Sub-Category share one card. Each is gated by its own chartSettings toggle.
  const breakdowns = [
    {
      id: LeadBreakdown.SERVICES,
      label: "Services",
      isVisible: showService,
      title: "Service Mix",
      description: isAmount ? "Distribution by lead value" : "Distribution by lead volume",
      data: serviceByMetric,
      onSelect: onServiceSelect,
      emptyMessage: "Add services to see the distribution.",
    },
    {
      id: LeadBreakdown.CATEGORIES,
      label: "Categories",
      isVisible: showCategory,
      title: "Top Categories",
      description: isAmount ? "Ranked by lead value" : "Ranked by lead volume",
      data: categoryByMetric,
      onSelect: onCategorySelect,
      emptyMessage: "Create project categories to view the ranking.",
    },
    {
      id: LeadBreakdown.SUB_CATEGORIES,
      label: "Sub-Categories",
      isVisible: showCategory,
      title: "Top Sub Categories",
      description: isAmount ? "Ranked by lead value" : "Ranked by lead volume",
      data: subcategoryByMetric,
      onSelect: onSubcategorySelect,
      emptyMessage: "Create sub categories to view the ranking.",
    },
  ].filter(({ isVisible }) => isVisible);
  const breakdown = breakdowns.find(({ id }) => id === breakdownId) ?? breakdowns[0];

  const serviceSection = breakdown ? (
    <section className="flex flex-col gap-4">
      <Tabs value={breakdown.id} onValueChange={(next) => setBreakdownId(next as LeadBreakdown)}>
        <TabsList aria-label="Breakdown">
          {breakdowns.map(({ id, label }) => (
            <TabsTrigger key={id} value={id}>
              {label}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
      <LeadRankingCard
        key={breakdown.id}
        title={breakdown.title}
        description={breakdown.description}
        data={breakdown.data}
        metric={metric}
        showValue={canViewCommercial("crm.leads")}
        emptyMessage={breakdown.emptyMessage}
        onSelect={breakdown.onSelect}
      />
      {showCancellation && (
        <>
          <AnalyticsHeader
            title="Cancellation Intelligence"
            subtitle="Why leads are being cancelled"
            icon="bi-x-octagon"
            accent="#EF4444"
          />
          <LeadRankingCard
            title="Cancellation Reasons"
            description={isAmount ? "Ranked by lost value" : "Ranked by volume"}
            data={cancellationByMetric}
            metric={metric}
            emptyMessage={
              isAmount
                ? "No value attached to cancelled leads in this period."
                : "No cancelled leads in this period."
            }
            onSelect={onCancellationReasonSelect}
          />
        </>
      )}
    </section>
  ) : null;

  const acquisitions = [
    {
      title: "By Source",
      isVisible: showSource,
      data: sourceByMetric,
      onSelect: onSourceSelect,
      emptyMessage: "No source data.",
    },
    {
      title: "By Referral Source",
      isVisible: showReferral,
      data: referralByMetric,
      onSelect: onReferralSelect,
      emptyMessage: "No referral data.",
    },
    {
      title: "By Direct Source",
      isVisible: showDirect,
      data: directByMetric,
      onSelect: onDirectSelect,
      emptyMessage: "No direct-source data.",
    },
  ].filter(({ isVisible }) => isVisible);

  const acquisitionSection = acquisitions.length ? (
    <AutoGrid min={300} stretch>
      {acquisitions.map(({ title, data, onSelect, emptyMessage }) => (
        <LeadDonutCard
          key={title}
          title={title}
          description={isAmount ? "By lead value" : undefined}
          data={data}
          metric={metric}
          limit={MAX_SOURCES}
          emptyMessage={emptyMessage}
          onSelect={onSelect}
        />
      ))}
    </AutoGrid>
  ) : null;

  // ── Group the fragments into focused sub-tabs ───────────────────────────────
  const summaryHasContent = !!(pipelineSection || slots?.summary);
  const servicesHasContent = !!(serviceSection || slots?.services);
  const sourcesHasContent = !!(acquisitionSection || slots?.sources);
  const locationHasContent = !!(slots?.geography);

  const tabs: AnalyticsTab[] = [
    {
      id: "summary",
      label: "Summary",
      icon: "bi-speedometer2",
      accent: "#6366F1",
      content: summaryHasContent ? (
        <>
          {pipelineSection}
          {slots?.summary}
        </>
      ) : null,
    },
    {
      id: "services",
      label: "Services & Insights",
      icon: "bi-grid-1x2",
      accent: "#22C55E",
      content: (servicesHasContent) ? (
        <>
          {serviceSection}
          {slots?.services}
        </>
      ) : null,
    },
    {
      id: "sources",
      label: "Sources",
      icon: "bi-broadcast",
      accent: "#0EA5E9",
      content: sourcesHasContent ? (
        <>
          {acquisitionSection}
          {slots?.sources}
        </>
      ) : null,
    },
    {
      id: "location",
      label: "Location",
      icon: "bi-geo-alt",
      accent: "#14B8A6",
      content: locationHasContent ? (
        <>
          {slots?.geography}
          {slots?.insights}
        </>
      ) : null,
    },
  ];

  return <AnalyticsTabs tabs={tabs} storageKey={tabStorageKey} />;
};

export default React.memo(LeadOverviewDashboard);
