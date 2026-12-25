import { useMemo, useState } from "react";
import { useSelector } from "react-redux";

import type { PeriodRange } from "@app/modules/common/components/PeriodFilter";
import {
  AnalyticsHeader,
  type ChartMetric,
  ClientAnalysisSection,
  LeadOverviewDashboard,
} from "@pages/dashboard/leadAnalytics";
import LeadByLocationChart from "@pages/employee/leads/overview/commonComponents/LeadByLocationChart";
import Button from "@/components/common/button/Button";
import { AutoGrid } from "@/ds/patterns/auto-grid";
import { EmptyState } from "@/ds/patterns/empty-state";
import { Skeleton } from "@/ds/ui/skeleton";
import MonthlyBarWithTarget from "./charts/MonthlyBarWithTarget";
import MonthlyLeadsChart from "./charts/MonthlyLeadsChart";
import YearlyPerformanceAnalytics from "./charts/YearlyPerformanceAnalytics";
import { ChartDialogModal } from "./ChartDialogModal";
import type { LeadDrillFilter } from "./Custom";
import MonthlyLeadsTrend from "./MonthlyLeadsTrend";

import { PeriodMode } from "@/constants/common";
import { useLeadOverview, useLeadStatuses } from "@/hooks/leads/use-lead-overview";
import type { RootState } from "@redux/store";
import { apiErrorMessage } from "@utils/apiError";
import { canViewCommercial } from "@utils/can";
import { toWireDate } from "@utils/dateFormats";
import {
  convertDirectSourceData,
  convertReferralSourceData,
  convertSubcategoryData,
  convertToChartData,
} from "@utils/leadsProjectCompaniesStatistics";

const ALL_TIME = { startDate: "2000-01-01", endDate: "2099-12-31" };
const NOT_AVAILABLE_LABEL = "N/A";
const NOT_AVAILABLE_ID = "__NA__";

const LOCATION_SUBTITLES: Partial<Record<PeriodMode, string>> = {
  [PeriodMode.MONTHLY]: "Where your leads are located — drill down country → locality",
  [PeriodMode.ALL_YEAR]: "Where leads have come from historically",
};

interface LeadsPeriodOverviewProps {
  /** Monthly, Yearly or All Time. All Time has no start and end. */
  period: PeriodRange;
  metric: ChartMetric;
}

const LeadsPeriodOverview = ({ period: { mode, start, end }, metric }: LeadsPeriodOverviewProps) => {
  const [referralFilter, setReferralFilter] = useState<string>("");
  const [drillOpen, setDrillOpen] = useState<boolean>(false);
  const [drillFilter, setDrillFilter] = useState<LeadDrillFilter>({});

  const settings = useSelector((state: RootState) => state.chartSettings);
  const dates =
    start && end
      ? { startDate: toWireDate(start.startOf("month")), endDate: toWireDate(end.endOf("month")) }
      : ALL_TIME;
  const { data, isError, error, refetch } = useLeadOverview(dates);
  const { data: statusList } = useLeadStatuses();

  const charts = useMemo(
    () =>
      data && {
        statusData: convertToChartData(data.statuses, "count", "status", "budget"),
        serviceData: convertToChartData(data.services, "count", "service", "budget"),
        categoryData: convertToChartData(data.categories, "count", "category", "totalBudget"),
        subcategoryData: convertSubcategoryData(data.subcategories),
        sourceData: convertToChartData(data.sources, "count", "source", "budget"),
        directSourceData: convertDirectSourceData(data.directSources),
        cancellationReasonData: convertToChartData(data.cancellationReasons, "value", "name", "budget"),
      },
    [data],
  );
  const referralSourceData = useMemo(
    () => convertReferralSourceData(data?.referrals ?? [], referralFilter),
    [data, referralFilter],
  );

  if (isError && !data) {
    return (
      <EmptyState
        variant="error"
        title="Couldn't load the leads overview"
        description={apiErrorMessage(error, "Check your connection and try again.")}
        action={<Button onClick={() => refetch()}>Retry</Button>}
      />
    );
  }

  if (!data || !charts) {
    return (
      <div role="status" aria-label="Loading leads overview" className="space-y-4">
        <Skeleton className="h-20 rounded-2xl" />
        <Skeleton className="h-80 rounded-2xl" />
      </div>
    );
  }

  const openDrill = (filter: LeadDrillFilter) => {
    setDrillFilter(filter);
    setDrillOpen(true);
  };

  // The analytics add an "N/A" row for leads without a status, which the status list doesn't have.
  const openStatus = (label: string) => {
    const status = statusList?.leadStatuses.find(({ name }) => name === label);
    openDrill({ statusId: status?.id ?? (label === NOT_AVAILABLE_LABEL ? NOT_AVAILABLE_ID : label) });
  };

  const openService = (label: string) => {
    const row = data.services.find(({ service }) => service === label);
    openDrill({ serviceId: row ? row.serviceId : label });
  };

  const openCategory = (label: string) => {
    const row = data.categories.find(({ category }) => category === label);
    openDrill({ categoryId: row ? row.categoryId : label });
  };

  const openSubcategory = (label: string) => {
    const row = data.subcategories.find(({ subcategory }) => subcategory === label);
    openDrill({ subCategoryId: row ? row.subcategoryId : NOT_AVAILABLE_ID });
  };

  const openReferral = (label: string) => {
    const referrals = data.referrals.flatMap(({ leadsData }) => leadsData ?? []);
    const referral = referrals.find(({ name }) => name === label) ?? referrals.find(({ id }) => id === label);
    openDrill({ referralId: referral ? referral.id : label });
    setReferralFilter(referral ? referral.name : label);
  };

  const renderSummary = () => {
    const trend = (
      <MonthlyLeadsTrend startDate={start ?? dates.startDate} endDate={end ?? dates.endDate} />
    );
    const canSeeValue = canViewCommercial("crm.leads");

    if (mode === PeriodMode.MONTHLY) {
      return (
        <section className="flex flex-col gap-5">
          <AnalyticsHeader
            title="Daily Inquiry Trend"
            subtitle="Cumulative inquiries, forecast, and target tracking"
            icon="chart-line-up"
            accent="#3B82F6"
          />
          {canSeeValue && <MonthlyLeadsChart startDate={dates.startDate} />}
          {trend}
        </section>
      );
    }
    if (mode === PeriodMode.YEARLY && start && canSeeValue) {
      return (
        <section className="flex flex-col gap-5">
          <AnalyticsHeader
            title="Revenue Intelligence & Forecast"
            subtitle="Cumulative value vs target, smart forecast and monthly value performance"
            icon="wallet"
            accent="#8B5CF6"
          />
          <AutoGrid min={440} stretch>
            <YearlyPerformanceAnalytics startYear={start.year()} />
            <MonthlyBarWithTarget startYear={start.year()} />
          </AutoGrid>
          {trend}
        </section>
      );
    }
    return trend;
  };

  const locationSubtitle = LOCATION_SUBTITLES[mode];

  return (
    <>
      <LeadOverviewDashboard
        {...charts}
        referralSourceData={referralSourceData}
        metric={metric}
        settings={settings}
        onStatusSelect={openStatus}
        onServiceSelect={openService}
        onCategorySelect={openCategory}
        onSubcategorySelect={openSubcategory}
        onSourceSelect={(sourceId) => openDrill({ sourceId })}
        onReferralSelect={openReferral}
        slots={{
          summary: renderSummary(),
          sources: settings.showLeadsByCompanyType && (
            <ClientAnalysisSection {...dates} metric={metric} />
          ),
          geography: settings.showLeadsByLocation && (
            <section className="flex flex-col gap-5">
              {locationSubtitle && (
                <AnalyticsHeader
                  title="Geographic Distribution"
                  subtitle={locationSubtitle}
                  icon="geolocation"
                  accent="#14B8A6"
                />
              )}
              <LeadByLocationChart
                data={data.locations}
                startDate={start ?? undefined}
                endDate={end ?? undefined}
                metric={metric}
              />
            </section>
          ),
        }}
      />
      <ChartDialogModal
        open={drillOpen}
        onClose={() => setDrillOpen(false)}
        {...drillFilter}
        startDate={start ?? undefined}
        endDate={end ?? undefined}
      />
    </>
  );
};

export default LeadsPeriodOverview;
