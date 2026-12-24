import dayjs from "dayjs";
import { CircleAlert } from 'lucide-react';
import { type ComponentProps, useEffect, useMemo, useState } from "react";
import { useSelector } from "react-redux";

import { Alert, AlertDescription } from '@/ds/ui/alert';
import CustomPieCharts from "@pages/employee/leads/overview/commonComponents/LeadsCustomGraph";
import CustomBarChart from "@pages/employee/projects/commonComponents/BarChart";
import Loader from "@app/modules/common/utils/Loader";
import YearlyStatusCountChart from "@pages/employee/projects/commonComponents/YearlyStatusCountChart";
import LeadByLocationChart from "@pages/employee/leads/overview/commonComponents/LeadByLocationChart";
import { ClientAnalysisSection } from "@pages/dashboard/leadAnalytics";
import { ChartDialogModal } from "./ChartDialogModal";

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
  transformYearlyDatas,
  transformYearlyDataReferralSources,
  transformYearlyDataDirectSources,
} from "@utils/leadsProjectCompaniesStatistics";
import { canViewCommercial } from "@utils/can";

export type LeadDrillFilter = Pick<
  ComponentProps<typeof ChartDialogModal>,
  "statusId" | "serviceId" | "categoryId" | "referralId" | "sourceId" | "subCategoryId"
>;

interface Props {
  startDate: dayjs.Dayjs;
  endDate: dayjs.Dayjs;
}

const Custom = ({ startDate, endDate }: Props) => {
  const [chartData, setChartData] = useState<any>({
    statusData: [],
    serviceData: [],
    categoryData: [],
    sourceData: [],
    yearlyData: [],
    yearlyReferralSourceData: [],
    yearlyDirectSourceData: [],
  });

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
            yearlyData: transformYearlyDatas(monthlyLeadsRes?.data || []),
            yearlyReferralSourceData: transformYearlyDataReferralSources(
              yearlyReferralSourceRes?.data || []
            ),
            yearlyDirectSourceData: transformYearlyDataDirectSources(
              yearlyDirectSourceRes?.data || []
            ),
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

  return (
    <div className="container-fluid">
      <div className="row g-4">
        {/* Lead By Status */}
        {settings?.showLeadsStatusChart && (
          <div className="col-12 col-md-6">
            <CustomPieCharts
              data={chartData.statusData}
              title="Lead By Status"
              height={250}
              chartType="pie"
              showFilter={true}
              filterOptions={chartData.statusData
                .map((item: any) => item.label)
                .sort((a: string, b: string) => a.localeCompare(b))}
              filterValue={filters.status || ""}
              onFilterChange={(value: string) =>
                handleFilterChange("status", value)
              }
              filterPlaceholder="All Status"
              key="status-chart"
              onChartClick={handleStatusChartClick}
            />
          </div>
        )}

        {/* Lead By Service */}
        {settings?.showLeadsByServiceChart && (
            <div className="col-12 col-md-6">
              <CustomPieCharts
                data={chartData.serviceData}
                title="Lead By Service"
                height={250}
                chartType="donut"
                showFilter={true}
                filterOptions={chartData.serviceData
                  .map((item: any) => item.label)
                  .sort((a: string, b: string) => a.localeCompare(b))}
                filterValue={filters.service || ""}
                onFilterChange={(value: string) =>
                  handleFilterChange("service", value)
                }
                filterPlaceholder="All Services"
                key="service-chart"
                onChartClick={handleServiceChartClick}
              />
            </div>
          )}

        {/* Monthly Leads Trend — leads per month by LEAD status. */}
        {settings?.showLeadsMonthlyByStatus !== false &&
          chartData.yearlyData.length > 0 && (
            <div className="col-12">
              <YearlyStatusCountChart
                data={chartData.yearlyData}
                title="Monthly Leads Trend"
                height={400}
                stacked={true}
                isThisBelongsToLead
                entityScope="lead"
                startDate={startDate}
                endDate={endDate}
              />
            </div>
          )}

        {/* Lead By Project Category */}
        {settings?.showLeadsByProjectCategory && (
            <div className="col-12 col-md-6">
              <CustomPieCharts
                data={chartData.categoryData}
                title="Lead By Project Category"
                height={250}
                chartType="pie"
                showFilter={true}
                filterOptions={chartData.categoryData
                  .map((item: any) => item.label)
                  .sort((a: string, b: string) => a.localeCompare(b))}
                filterValue={filters.category || ""}
                onFilterChange={(value: string) =>
                  handleFilterChange("category", value)
                }
                filterPlaceholder="All Categories"
                key="category-chart"
                onChartClick={handleCategoryChartClick}
              />
            </div>
          )}

        {/* Lead By Source */}
        {settings?.showLeadsBySource && (
          <div className="col-12 col-md-6">
            <CustomPieCharts
              data={chartData.sourceData}
              title="Lead By Source"
              height={250}
              chartType="donut"
              showFilter={true}
              filterOptions={chartData.sourceData.map(
                (item: any) => item.label
              )}
              filterValue={filters.source || ""}
              onFilterChange={(value: string) => {
                handleFilterChange("source", value);
              }}
              filterPlaceholder="All Source"
              key={`source-chart-${filters.source || "all"}`}
              onChartClick={handleSourceChartClick}
            />
          </div>
        )}

        {/* Lead By Direct Source */}
        {settings?.showLeadsFromDirect && (
          <div className="col-12 col-md-6">
            <CustomPieCharts
              data={directSourceData}
              title={
                filters.directSource &&
                filters.directSource !== "" &&
                filters.directSource !== "all"
                  ? `Leads From ${filters.directSource}`
                  : "Leads From Direct Sources"
              }
              height={250}
              chartType="donut"
              showFilter={true}
              filterOptions={directSourceFilterOptions}
              filterValue={filters.directSource || ""}
              onFilterChange={(value: string) => {
                handleFilterChange("directSource", value);
              }}
              filterPlaceholder="All Status"
              key={`direct-source-chart-${filters.directSource || "all"}`}
              filterMode="external"
            />
          </div>
        )}

        {/* Lead By Referral Source */}
        {settings?.showLeadsFromReferral && (
            <div className="col-12 col-md-6">
              <CustomPieCharts
                data={referralSourceData}
                title={
                  filters.referralStatus && filters.referralStatus !== ""
                    ? `Referral Sources - ${filters.referralStatus}`
                    : "Lead By Referral Source"
                }
                height={250}
                chartType="donut"
                showFilter={true}
                filterOptions={referralStatusFilterOptions}
                filterValue={filters.referralStatus || ""}
                onFilterChange={(value: string) => {
                  handleFilterChange("referralStatus", value);
                }}
                filterPlaceholder="All Status"
                externalFilterValue={filters.referralStatus || ""} // Pass the actual filter value as a separate prop
                key={`referral-source-chart-${filters.referralStatus || "all"}`}
                filterMode="external"
                onChartClick={handleReferralChartClick}
              />
            </div>
          )}

        {/* Lead By Subcategory - Enhanced with Category Filtering */}
        {settings?.showLeadsBySubCategory && (
            <div className="col-12">
              <CustomBarChart
                data={subcategoryData}
                title={
                  filters.subcategoryCategory &&
                  filters.subcategoryCategory !== "" &&
                  filters.subcategoryCategory !== "all"
                    ? `Projects By Subcategory - ${filters.subcategoryCategory}`
                    : "Projects By Subcategory"
                }
                height={400}
                showFilter={true}
                filterKey="subcategoryCategory" // Using separate filter key
                filterOptions={categoryFilterOptions.sort(
                  (a: string, b: string) => a.localeCompare(b)
                )}
                filterValue={filters.subcategoryCategory || ""}
                onFilterChange={(value: string) => {
                  handleFilterChange("subcategoryCategory", value);
                }}
                filterPlaceholder="All Categories"
                key={`subcategory-chart-${
                  filters.subcategoryCategory || "all"
                }`}
                onChartClick={handleSubCategoryChartClick}
                sortMode={canViewCommercial('crm.leads') ? "budget" : "count"}
                showValueAnnotation={canViewCommercial('crm.leads')}
              />
            </div>
          )}

        {/* Lead By Yearly refferal sources */}
        {settings?.showLeadsByYearlyReferralSource && (
            <YearlyStatusCountChart
              data={chartData.yearlyReferralSourceData}
              title="Yearly Referral Sources"
              height={400}
              stacked={true}
              showBudget={true}
            />
          )}

        {/* Lead By Yearly direct sources */}
        {settings?.showLeadsByYearlyDirectSource && (
            <YearlyStatusCountChart
              data={chartData.yearlyDirectSourceData}
              title="Yearly Direct Sources"
              height={400}
              stacked={true}
              showBudget={true}
            />
          )}


        {/* Client Analysis — company type / company / contact */}
        {settings?.showLeadsByCompanyType && (
          <div className="col-12">
            <ClientAnalysisSection
              startDate={startDate.format("YYYY-MM-DD")}
              endDate={endDate.format("YYYY-MM-DD")}
            />
          </div>
        )}

        {/* Lead By Location */}
        {settings?.showLeadsByLocation && (
          <div className="col-12">
            <LeadByLocationChart
              data={locationRes?.data || []}
              startDate={startDate || undefined}
              endDate={endDate || undefined}
            />
          </div>
        )}
      </div>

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
