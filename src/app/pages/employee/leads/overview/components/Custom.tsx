import dayjs from "dayjs";
import { CircleAlert } from 'lucide-react';
import { type ComponentProps, useEffect, useMemo, useState } from "react";
import { useSelector } from "react-redux";

import Loader from "@app/modules/common/utils/Loader";
import { type ChartDatum, ClientAnalysisSection, LeadDonutCard, LeadRankingCard } from "@pages/dashboard/leadAnalytics";
import LeadsConfigForm from "@pages/employee/leads/configuration/components/LeadsConfigForm";
import LeadByLocationChart from "@pages/employee/leads/overview/commonComponents/LeadByLocationChart";
import { FilterDropdown } from "@pages/employee/projects/commonComponents/FilterDropdown";
import ProjectConfigForm from "@pages/employee/projects/configure/components/ProjectConfigForm";
import Button from "@/components/common/button/Button";
import { DonutChartVariant } from "@/ds/patterns/donut-chart";
import { Alert, AlertDescription } from '@/ds/ui/alert';
import { ChartDialogModal } from "./ChartDialogModal";
import LeadTrendCard from "./charts/LeadTrendCard";

import { ButtonSize, ButtonVariant } from "@/components/common/button/button-variants";
import type { LeadTrendMonth } from "@/lib/utils/leads/lead-trend";
import {
  getLeadsByStatusAnalytics,
  getLeadsByServiceAnalytics,
  getLeadsByProjectCategoryAnalytics,
  getLeadsBySubcategoryAnalytics,
  getLeadsByDirectSourceAnalytics,
  getLeadsByReferralSourceAnalytics,
  getLeadsBySourceAnalytics,
  getMonthlyLeadAnalytics,
  getMonthlyLeadsByReferralSources,
  getMonthlyLeadsByDirectSources,
  getLeadsByLocationAnalytics,
  getAllLeadStatus,
} from "@services/lead";
import {
  convertToChartData,
  convertDirectSourceData,
  convertReferralSourceData,
  convertSubcategoryData,
} from "@utils/leadsProjectCompaniesStatistics";
import { canViewCommercial } from "@utils/can";

export type LeadDrillFilter = Pick<
  ComponentProps<typeof ChartDialogModal>,
  "statusId" | "serviceId" | "categoryId" | "referralId" | "sourceId" | "subCategoryId"
>;

interface CustomChartData {
  statusData: ChartDatum[];
  serviceData: ChartDatum[];
  categoryData: ChartDatum[];
  sourceData: ChartDatum[];
  monthlyLeads: LeadTrendMonth[];
  monthlyReferrals: LeadTrendMonth[];
  monthlyDirectSources: LeadTrendMonth[];
}

enum LeadConfigType {
  STATUS = "status",
  SERVICE = "service",
  CATEGORY = "category",
  DIRECT_SOURCE = "direct-source",
  REFERRAL = "referral",
}

interface LeadBreakdownConfig {
  title: string;
  data: ChartDatum[];
  variant?: DonutChartVariant;
  emptyMessage: string;
  filterKey: string;
  filterOptions: string[];
  filterPlaceholder: string;
  createType: LeadConfigType;
  createLabel: string;
  onSelect?: (label: string) => void;
}

const isFiltered = (value?: string) => !!value && value !== "all";

/** The one part a filter names. A name that is no longer in the data filters nothing. */
const filterByLabel = (data: ChartDatum[], label?: string) => {
  const matches = data.filter((item) => item.label === label);
  return matches.length > 0 ? matches : data;
};

const sortedLabels = (data: ChartDatum[]) =>
  data.map(({ label }) => label).sort((a, b) => a.localeCompare(b));

interface Props {
  startDate: dayjs.Dayjs;
  endDate: dayjs.Dayjs;
}

const Custom = ({ startDate, endDate }: Props) => {
  const [chartData, setChartData] = useState<CustomChartData>({
    statusData: [],
    serviceData: [],
    categoryData: [],
    sourceData: [],
    monthlyLeads: [],
    monthlyReferrals: [],
    monthlyDirectSources: [],
  });
  const [createType, setCreateType] = useState<LeadConfigType | null>(null);

  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string>("");
  const [filters, setFilters] = useState<any>({
    status: "",
    service: "",
    category: "",
    subcategoryCategory: "",
    directSource: "",
  });

  const [directSourceRes, setDirectSourceRes] = useState<any>(null);
  const [referralSourceRes, setReferralSourceRes] = useState<any>(null);
  const [sourceRes, setSourceRes] = useState<any>(null);
  const [subcategoryRes, setSubcategoryRes] = useState<any>(null);
  const [locationRes, setLocationRes] = useState<any>(null);
  const [leadStatusesID, setLeadStatusesID] = useState<any>([]);

  const [serviceData, setServiceData] = useState<any>([]);
  const [categoryData, setCategoryData] = useState<any>([]);
  const [drillOpen, setDrillOpen] = useState<boolean>(false);
  const [drillFilter, setDrillFilter] = useState<LeadDrillFilter>({});

  const settings = useSelector((state: any) => state.chartSettings);

  const handleFilterChange = (filterType: string, value: string) => {
    setFilters((prevFilters: any) => ({
      ...prevFilters,
      [filterType]: value,
    }));
  };

  const openDrill = (filter: LeadDrillFilter) => {
    setDrillFilter(filter);
    setDrillOpen(true);
  };

  const handleStatusChartClick = (selectedLabel: string) => {
    // leadStatusesID is the master status list (real ids) — it never has an "N/A"
    // row, since the N/A bucket (leads with no status at all) is synthesized by
    // the analytics endpoint, not a real LeadStatus. Special-case it explicitly
    // so a miss doesn't fall through to the raw display label.
    const selectedStatus = leadStatusesID.find(
      (status: any) => status.name === selectedLabel
    );

    if (selectedStatus) {
      openDrill({ statusId: selectedStatus.id.toString() });
    } else {
      openDrill({ statusId: selectedLabel === "N/A" ? "__NA__" : selectedLabel });
    }
  };

  const handleServiceChartClick = (selectedLabel: string) => {
    const selectedService = serviceData.find(
      (service: any) => service.service === selectedLabel
    );
    openDrill({ serviceId: selectedService ? selectedService.serviceId : selectedLabel });
  };

  const handleCategoryChartClick = (selectedLabel: string) => {
    const selectedCategory = categoryData.find(
      (category: any) => category.category === selectedLabel
    );
    openDrill({ categoryId: selectedCategory ? selectedCategory.categoryId : selectedLabel });
  };

  const handleReferralChartClick = (selectedLabel: string) => {
    const allLeads =
      referralSourceRes?.data?.flatMap((referral: any) => referral.leadsData) ??
      [];

    let selectedReferral = allLeads.find(
      (referral: any) => referral.name === selectedLabel
    );

    if (!selectedReferral) {
      selectedReferral = allLeads.find(
        (referral: any) => referral.id === selectedLabel
      );
    }

    if (selectedReferral) {
      openDrill({ referralId: selectedReferral.id });
      handleFilterChange("referralStatus", selectedReferral.name);
    } else {
      openDrill({ referralId: selectedLabel });
      handleFilterChange("referralStatus", selectedLabel);
    }
  };

  const handleSourceChartClick = (selectedLabel: string) => {
    const selectedSource = sourceRes?.data?.find(
      (source: any) => source.source === selectedLabel
    );
    openDrill({ sourceId: selectedSource ? selectedSource.source : selectedLabel });
  };

  const handleSubCategoryChartClick = (selectedLabel: string) => {
    // Flat shape — { subcategoryId, subcategory, category, color, count, budget }[],
    // including an "N/A" bucket (subcategoryId "__NA__") for no-subcategory leads.
    const found = subcategoryRes?.data?.find(
      (subcat: any) => subcat.subcategory === selectedLabel
    );
    openDrill({ subCategoryId: found ? found.subcategoryId : "__NA__" });
  };

  useEffect(() => {
    if (!startDate || !endDate) return;
    const fetchData = async () => {
      try {
        setLoading(true);
        const startDates = dayjs(startDate).format("YYYY-MM-DD");
        const endDates = dayjs(endDate).format("YYYY-MM-DD");
        setError("");

        const [
          statusRes,
          serviceRes,
          categoryRes,
          subcategoryApiRes,
          directSourceApiRes,
          referralSourceRes,
          sourceRes,
          monthlyLeadsRes,
          yearlyReferralSourceRes,
          yearlyDirectSourceRes,
          locationRes,
        ] = await Promise.all([
          getLeadsByStatusAnalytics(startDates, endDates),
          getLeadsByServiceAnalytics(startDates, endDates),
          getLeadsByProjectCategoryAnalytics(
            startDates,
            endDates,
            filters.category === "All" ? "" : filters.category
          ),
          getLeadsBySubcategoryAnalytics(startDates, endDates),
          getLeadsByDirectSourceAnalytics(startDates, endDates),
          getLeadsByReferralSourceAnalytics(startDates, endDates),
          getLeadsBySourceAnalytics(startDates, endDates),
          getMonthlyLeadAnalytics(startDates, endDates),
          getMonthlyLeadsByReferralSources(startDates, endDates),
          getMonthlyLeadsByDirectSources(startDates, endDates),
          getLeadsByLocationAnalytics(startDates, endDates),
        ]);

        setDirectSourceRes(directSourceApiRes);
        setReferralSourceRes(referralSourceRes);
        setSourceRes(sourceRes);
        setSubcategoryRes(subcategoryApiRes);
        setLocationRes(locationRes);
        setCategoryData(categoryRes?.data || []);
        setServiceData(serviceRes?.data || []);
        setChartData({
            statusData: convertToChartData(
              statusRes?.data || [],
              "count",
              "status",
              "budget"
            ),
            serviceData: convertToChartData(
              serviceRes?.data || [],
              "count",
              "service",
              "budget"
            ),
            categoryData: convertToChartData(
              categoryRes?.data || [],
              "count",
              "category",
              "totalBudget"
            ),
            sourceData: convertToChartData(
              sourceRes?.data || [],
              "count",
              "source",
              "budget"
            ),
            monthlyLeads: monthlyLeadsRes?.data || [],
            monthlyReferrals: yearlyReferralSourceRes?.data || [],
            monthlyDirectSources: yearlyDirectSourceRes?.data || [],
          });
      } catch (error) {
        console.error("Error fetching chart data:", error);
        setError(
          error instanceof Error ? error.message : "Failed to fetch data"
        );
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [startDate, endDate]);

  useEffect(() => {
    const fetchLeadStatuses = async () => {
      try {
        const leadStatusesData = await getAllLeadStatus();
        // map name and id
        const leadStatuses = leadStatusesData.leadStatuses.map(
          (status: any) => ({
            name: status.name,
            id: status.id,
          })
        );
        setLeadStatusesID(leadStatuses);
      } catch (err) {
        console.error("Error fetching lead statuses:", err);
      }
    };
    fetchLeadStatuses();
  }, []);

  const subcategoryData = useMemo(
    () => convertSubcategoryData(subcategoryRes?.data || [], filters.subcategoryCategory),
    [subcategoryRes, filters.subcategoryCategory]
  );
  const directSourceData = useMemo(
    () => convertDirectSourceData(directSourceRes?.data || [], filters.directSource),
    [directSourceRes, filters.directSource]
  );
  const referralSourceData = useMemo(
    () => convertReferralSourceData(referralSourceRes?.data || [], filters.referralStatus),
    [referralSourceRes, filters.referralStatus]
  );

  if (loading) {
    return <Loader />;
  }

  if (error) {
    return (
      <div className="container-fluid">
        <Alert variant="danger">
          <CircleAlert aria-hidden />
          <AlertDescription>Error loading chart data: {error}</AlertDescription>
        </Alert>
      </div>
    );
  }

  // Create filter options for direct source dropdown and referral source dropdown
  const directSourceFilterOptions =
    directSourceRes?.data?.map((item: any) => item.name) || [];
  const referralStatusFilterOptions =
    referralSourceRes?.data?.map((item: any) => item.name) || [];

  // Create category filter options for subcategory chart — unique parent
  // category names from the flat subcategory list (item.category; the N/A
  // bucket has category: null and is dropped from the dropdown).
  const categoryFilterOptions: string[] = Array.from(
    new Set(
      (subcategoryRes?.data || [])
        .map((item: any) => item.category)
        .filter((name: any): name is string => !!name)
    )
  );

  const canSeeValue = canViewCommercial("crm.leads");
  const closeCreate = () => setCreateType(null);
  const createForm = (type: LeadConfigType) => ({
    show: createType === type,
    onClose: closeCreate,
    onSuccess: closeCreate,
  });

  const renderBreakdown = ({
    filterKey,
    filterOptions,
    filterPlaceholder,
    createType: type,
    createLabel,
    ...card
  }: LeadBreakdownConfig) => (
    <LeadDonutCard
      {...card}
      showValue={canSeeValue}
      action={
        <div className="flex flex-col items-end gap-2 sm:flex-row sm:items-center">
          <Button variant={ButtonVariant.OUTLINE} size={ButtonSize.SM} onClick={() => setCreateType(type)}>
            {createLabel}
          </Button>
          {filterOptions.length > 0 && (
            <FilterDropdown
              filterKey={filterPlaceholder}
              options={filterOptions}
              value={filters[filterKey] || ""}
              onChange={(value) => handleFilterChange(filterKey, value)}
              placeholder={filterPlaceholder}
            />
          )}
        </div>
      }
    />
  );

  return (
    <div className="container-fluid">
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        {settings?.showLeadsStatusChart &&
          renderBreakdown({
            title: "Lead By Status",
            data: filterByLabel(chartData.statusData, filters.status),
            variant: DonutChartVariant.PIE,
            emptyMessage: "Create leads to see status breakdown.",
            filterKey: "status",
            filterOptions: sortedLabels(chartData.statusData),
            filterPlaceholder: "All Status",
            createType: LeadConfigType.STATUS,
            createLabel: "New Status",
            onSelect: handleStatusChartClick,
          })}

        {settings?.showLeadsByServiceChart &&
          renderBreakdown({
            title: "Lead By Service",
            data: filterByLabel(chartData.serviceData, filters.service),
            emptyMessage: "Add services to see lead distribution.",
            filterKey: "service",
            filterOptions: sortedLabels(chartData.serviceData),
            filterPlaceholder: "All Services",
            createType: LeadConfigType.SERVICE,
            createLabel: "New Services",
            onSelect: handleServiceChartClick,
          })}

        {settings?.showLeadsMonthlyByStatus !== false &&
          chartData.monthlyLeads.some(({ data }) => data.length > 0) && (
            <div className="md:col-span-2">
              <LeadTrendCard title="Monthly Leads Trend" months={chartData.monthlyLeads} opensLeads />
            </div>
          )}

        {settings?.showLeadsByProjectCategory &&
          renderBreakdown({
            title: "Lead By Project Category",
            data: filterByLabel(chartData.categoryData, filters.category),
            variant: DonutChartVariant.PIE,
            emptyMessage: "Create project categories to view lead breakdown.",
            filterKey: "category",
            filterOptions: sortedLabels(chartData.categoryData),
            filterPlaceholder: "All Categories",
            createType: LeadConfigType.CATEGORY,
            createLabel: "New Category",
            onSelect: handleCategoryChartClick,
          })}

        {settings?.showLeadsBySource &&
          renderBreakdown({
            title: "Lead By Source",
            data: filterByLabel(chartData.sourceData, filters.source),
            emptyMessage: "Add lead sources to see distribution.",
            filterKey: "source",
            filterOptions: chartData.sourceData.map(({ label }) => label),
            filterPlaceholder: "All Source",
            createType: LeadConfigType.DIRECT_SOURCE,
            createLabel: "New Source Type",
            onSelect: handleSourceChartClick,
          })}

        {settings?.showLeadsFromDirect &&
          renderBreakdown({
            title: isFiltered(filters.directSource)
              ? `Leads From ${filters.directSource}`
              : "Leads From Direct Sources",
            data: directSourceData,
            emptyMessage: "Add direct sources to track lead channels.",
            filterKey: "directSource",
            filterOptions: directSourceFilterOptions,
            filterPlaceholder: "All Status",
            createType: LeadConfigType.DIRECT_SOURCE,
            createLabel: "New Direct Sources",
          })}

        {settings?.showLeadsFromReferral &&
          renderBreakdown({
            title: isFiltered(filters.referralStatus)
              ? `Referral Sources - ${filters.referralStatus}`
              : "Lead By Referral Source",
            data: referralSourceData,
            emptyMessage: "Add referral sources to see lead origins.",
            filterKey: "referralStatus",
            filterOptions: referralStatusFilterOptions,
            filterPlaceholder: "All Status",
            createType: LeadConfigType.REFERRAL,
            createLabel: "New Referral Type",
            onSelect: handleReferralChartClick,
          })}

        {settings?.showLeadsBySubCategory && (
          <div className="md:col-span-2">
            <LeadRankingCard
              title={
                isFiltered(filters.subcategoryCategory)
                  ? `Projects By Subcategory - ${filters.subcategoryCategory}`
                  : "Projects By Subcategory"
              }
              data={subcategoryData}
              showValue={canSeeValue}
              emptyMessage="Create sub categories to view the ranking."
              action={
                <FilterDropdown
                  filterKey="All Categories"
                  options={categoryFilterOptions.sort((a, b) => a.localeCompare(b))}
                  value={filters.subcategoryCategory || ""}
                  onChange={(value) => handleFilterChange("subcategoryCategory", value)}
                  placeholder="All Categories"
                />
              }
              onSelect={handleSubCategoryChartClick}
            />
          </div>
        )}

        {settings?.showLeadsByYearlyReferralSource && (
          <div className="md:col-span-2">
            <LeadTrendCard title="Yearly Referral Sources" months={chartData.monthlyReferrals} />
          </div>
        )}

        {settings?.showLeadsByYearlyDirectSource && (
          <div className="md:col-span-2">
            <LeadTrendCard title="Yearly Direct Sources" months={chartData.monthlyDirectSources} />
          </div>
        )}

        {/* Client Analysis — company type / company / contact */}
        {settings?.showLeadsByCompanyType && (
          <div className="md:col-span-2">
            <ClientAnalysisSection
              startDate={startDate.format("YYYY-MM-DD")}
              endDate={endDate.format("YYYY-MM-DD")}
            />
          </div>
        )}

        {/* Lead By Location */}
        {settings?.showLeadsByLocation && (
          <div className="md:col-span-2">
            <LeadByLocationChart
              data={locationRes?.data || []}
              startDate={startDate || undefined}
              endDate={endDate || undefined}
            />
          </div>
        )}
      </div>

      <LeadsConfigForm {...createForm(LeadConfigType.STATUS)} type="status" title="Lead Status" />
      <LeadsConfigForm {...createForm(LeadConfigType.DIRECT_SOURCE)} type="direct-source" title="Direct Source" />
      <LeadsConfigForm {...createForm(LeadConfigType.REFERRAL)} type="referral" title="Referral Type" />
      <ProjectConfigForm {...createForm(LeadConfigType.SERVICE)} type="service" title="Service" />
      <ProjectConfigForm {...createForm(LeadConfigType.CATEGORY)} type="category" title="Category" />

      <ChartDialogModal
        open={drillOpen}
        onClose={() => setDrillOpen(false)}
        {...drillFilter}
        startDate={startDate || undefined}
        endDate={endDate || undefined}
      />
    </div>
  );
};

export default Custom;
