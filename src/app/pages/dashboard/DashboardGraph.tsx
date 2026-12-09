import { canSection, canViewCommercial } from "@utils/can";
import { Alert, AlertDescription } from '@/ds/ui/alert';
import { CircleAlert } from 'lucide-react';
import {
  getLeadsByStatusAnalytics,
  getLeadsByServiceAnalytics,
  getLeadsByProjectCategoryAnalytics,
  getAllLeadStatus,
} from "@services/lead";
import {
  getProjectStatusCount,
  getProjectTeamCount,
  getProjectCategoryCount,
} from "@services/projects";
import dayjs from "dayjs";
import { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import CustomPieCharts from "@pages/employee/leads/overview/commonComponents/LeadsCustomGraph";
import Loader from "@app/modules/common/utils/Loader";
import { convertToChartData } from "@utils/leadsProjectCompaniesStatistics";
import { ChartDialogModal } from "@pages/employee/leads/overview/components/ChartDialogModal";
import { LeadAnalyticsPanel } from "./leadAnalytics";


// Lead charts follow Leads access, project charts follow Projects access (the dashboard shows
// this widget when either is readable). `isAdmin` below is kept as the lead switch's name.
const DashboardGraph: React.FC = () => {
  const isAdmin = canSection("crm.leads");
  const showProjects = canSection("projects");
  const [chartData, setChartData] = useState<any>({
    statusData: [],
    serviceData: [],
    categoryData: [],
    projectStatusData: [],
    projectTeamData: [],
    projectCategoryData: [],
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>("");
  const [partialFailure, setPartialFailure] = useState<boolean>(false);
  const [filters, setFilters] = useState<any>({
    status: "",
    service: "",
    category: "",
  });

  const [leadStatusesID, setLeadStatusesID] = useState<any>([]);
  const [serviceData, setServiceData] = useState<any>([]);
  const [categoryData, setCategoryData] = useState<any>([]);
  const [openStatus, setOpenStatus] = useState(false);
  const [openService, setOpenService] = useState(false);
  const [openCategory, setOpenCategory] = useState(false);
  const [statusId, setStatusId] = useState("");
  const [serviceId, setServiceId] = useState("");
  const [categoryId, setCategoryId] = useState("");

  const settings = useSelector((state: any) => state.chartSettings);

  const today = dayjs();
  const startDate = today.startOf("month").format("YYYY-MM-DD");
  const endDate = today.format("YYYY-MM-DD");

  const handleFilterChange = (filterType: string, value: string) => {
    setFilters((prevFilters: any) => ({
      ...prevFilters,
      [filterType]: value,
    }));
  };

  const handleStatusChartClick = (selectedLabel: string) => {
    const selectedStatus = leadStatusesID.find(
      (status: any) => status.name === selectedLabel
    );
    if (selectedStatus) {
      setStatusId(selectedStatus.id.toString());
    } else {
      setStatusId(selectedLabel);
    }
    setOpenStatus(true);
  };

  const handleServiceChartClick = (selectedLabel: string) => {
    const selectedService = serviceData.find(
      (service: any) => service.service === selectedLabel
    );
    if (selectedService) {
      setServiceId(selectedService.serviceId);
    } else {
      setServiceId(selectedLabel);
    }
    setOpenService(true);
  };

  const handleCategoryChartClick = (selectedLabel: string) => {
    const selectedCategory = categoryData.find(
      (category: any) => category.category === selectedLabel
    );
    if (selectedCategory) {
      setCategoryId(selectedCategory.categoryId);
    } else {
      setCategoryId(selectedLabel);
    }
    setOpenCategory(true);
  };

  useEffect(() => {
    const fetchLeadStatuses = async () => {
      try {
        const leadStatusesData = await getAllLeadStatus();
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

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        setError("");

        // Keyed requests: lead charts only with Leads access, project charts for everyone.
        const requests: Record<string, Promise<any>> = {
          ...(isAdmin && {
            statusRes: getLeadsByStatusAnalytics(startDate, endDate),
            serviceRes: getLeadsByServiceAnalytics(startDate, endDate),
            categoryRes: getLeadsByProjectCategoryAnalytics(startDate, endDate, ""),
          }),
          projectStatusRes: getProjectStatusCount(startDate, endDate),
          projectTeamRes: getProjectTeamCount(startDate, endDate),
          projectCategoryRes: getProjectCategoryCount(startDate, endDate),
        };

        // allSettled: one failing endpoint leaves only its own chart empty.
        const keys = Object.keys(requests);
        const settled = await Promise.allSettled(Object.values(requests));
        const responses: Record<string, any> = {};
        const failures: unknown[] = [];
        settled.forEach((outcome, index) => {
          if (outcome.status === "fulfilled") {
            responses[keys[index]] = outcome.value;
          } else {
            console.error(`Error fetching ${keys[index]}:`, outcome.reason);
            failures.push(outcome.reason);
          }
        });

        // Every call failed -> keep the full-panel error state.
        if (failures.length === keys.length) {
          throw failures[0];
        }
        setPartialFailure(failures.length > 0);

        const { statusRes, serviceRes, categoryRes, projectStatusRes, projectTeamRes, projectCategoryRes } = responses;

        if (isAdmin) {
          setServiceData(serviceRes?.data || []);
          setCategoryData(categoryRes?.data || []);
        }

        const convertProjectData = (apiData: any[], countKey: string) => {
          return apiData.map((item) => ({
            label: item.name,
            value: item[countKey],
            color: item.color || "#3B82F6",
            totalCost: canViewCommercial('projects') ? item.totalCost || 0 : 0,
          }));
        };

        setChartData({
          statusData: isAdmin ? convertToChartData(
            statusRes?.data || [],
            "count",
            "status",
            "budget"
          ) : [],
          serviceData: isAdmin ? convertToChartData(
            serviceRes?.data || [],
            "count",
            "service",
            "budget"
          ) : [],
          categoryData: isAdmin ? convertToChartData(
            categoryRes?.data || [],
            "count",
            "category",
            "totalBudget"
          ) : [],
          projectStatusData: convertProjectData(
            projectStatusRes?.projectCountByStatus || [],
            "projectsCount"
          ),
          projectTeamData: convertProjectData(
            projectTeamRes?.projectCountByTeams || [],
            "projectsCount"
          ),
          projectCategoryData: convertProjectData(
            projectCategoryRes?.projectCountByAllCategories || [],
            "projectsCountByCategory"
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
  }, [startDate, endDate, isAdmin]);

  if (loading) {
    return (
      <div
        style={{
          backgroundColor: "white",
          borderRadius: "16px",
          padding: "40px 20px",
          boxShadow: "8px 8px 16px 0px rgba(0,0,0,0.04)",
          minHeight: "400px",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Loader />
      </div>
    );
  }

  if (error) {
    return (
      <div
        style={{
          backgroundColor: "white",
          borderRadius: "16px",
          padding: "20px",
          boxShadow: "8px 8px 16px 0px rgba(0,0,0,0.04)",
        }}
      >
        <Alert variant="danger">
          <CircleAlert aria-hidden />
          <AlertDescription>Error loading chart data: {error}</AlertDescription>
        </Alert>
      </div>
    );
  }

  return (
    <div
      // style={{
      //   backgroundColor: "white",
      //   borderRadius: "16px",
      //   padding: "16px 20px",
      //   boxShadow: "8px 8px 16px 0px rgba(0,0,0,0.04)",
      // }}
    >
      {/* Header */}
      {/* <div style={{ marginBottom: "16px" }}>
        <h2
          style={{
            fontSize: "20px",
            fontWeight: 600,
            margin: 0,
            fontFamily: "Barlow, sans-serif",
            letterSpacing: "0.2px",
          }}
        >
          Lead Analytics
        </h2>
      </div> */}

      {partialFailure && (
        <Alert variant="danger" className="mb-3">
          <CircleAlert aria-hidden />
          <AlertDescription>
            Some charts could not be loaded and may appear empty. Refresh to try again.
          </AlertDescription>
        </Alert>
      )}

      {/* Charts */}
      <div className="row g-3">
        {/* Lead Charts - Only for Admin */}
            {/* Lead By Status (funnel) + Lead By Service (treemap) — premium analytics */}
            {isAdmin && (
              <div className="col-12">
                <LeadAnalyticsPanel
                  statusData={chartData.statusData}
                  serviceData={chartData.serviceData}
                  onStatusSelect={handleStatusChartClick}
                  onServiceSelect={handleServiceChartClick}
                />
              </div>
            )}

            {/* Lead By Project Category */}
            {isAdmin && (
            <div className="col-12 col-md-6 col-lg-6">
              <CustomPieCharts
                data={chartData.categoryData}
                title="This Month Leads by Project Category"
                height={250}
                width={250}
                chartType="pie"
                showFilter={true}
                filterOptions={chartData.categoryData
                  .map((item: any) => item.label)
                  .sort((a: string, b: string) => a.localeCompare(b))}
                filterValue={filters.category || ""}
                onFilterChange={(value: string) =>
                  handleFilterChange("category", value)
                }
                onChartClick={handleCategoryChartClick}
                filterPlaceholder="All Categories"
                key="category-chart"
              />
            </div>
            )}
          

        {/* Project Charts — with Read on Projects */}
        {showProjects && (<>
        {/* Projects By Status */}
        <div className="col-12 col-md-6 col-lg-6">
          <CustomPieCharts
            data={chartData.projectStatusData}
            title="This Month Projects By Status"
            height={250}
            width={250}
            chartType="pie"
            showFilter={true}
            filterOptions={chartData.projectStatusData
              .map((item: any) => item.label)
              .sort((a: string, b: string) => a.localeCompare(b))}
            filterValue={filters.projectStatus || ""}
            onFilterChange={(value: string) =>
              handleFilterChange("projectStatus", value)
            }
            filterPlaceholder="All Status"
            key="project-status-chart"
          />
        </div>

        {/* Projects By Service (Team) */}
        <div className="col-12 col-md-6 col-lg-6">
          <CustomPieCharts
            data={chartData.projectTeamData}
            title="This Month Projects by Service"
            height={250}
            width={250}
            chartType="donut"
            showFilter={true}
            filterOptions={chartData.projectTeamData
              .map((item: any) => item.label)
              .sort((a: string, b: string) => a.localeCompare(b))}
            filterValue={filters.projectTeam || ""}
            onFilterChange={(value: string) =>
              handleFilterChange("projectTeam", value)
            }
            filterPlaceholder="All Teams"
            key="project-team-chart"
          />
        </div>

        {/* Projects By Category */}
        <div className="col-12 col-md-6 col-lg-6">
          <CustomPieCharts
            data={chartData.projectCategoryData}
            title="This Month Projects by Category"
            height={250}
            width={250}
            chartType="pie"
            showFilter={true}
            filterOptions={chartData.projectCategoryData
              .map((item: any) => item.label)
              .sort((a: string, b: string) => a.localeCompare(b))}
            filterValue={filters.projectCategory || ""}
            onFilterChange={(value: string) =>
              handleFilterChange("projectCategory", value)
            }
            filterPlaceholder="All Categories"
            key="project-category-chart"
          />
      </div>
        </>)}
      </div>
      

      {/* Chart Dialog Modals - Lead modals only for Admin */}
  
          <ChartDialogModal
            open={openStatus}
            onClose={() => setOpenStatus(false)}
            statusId={statusId || undefined}
            startDate={today.startOf("month") || undefined}
            endDate={today || undefined}
          />
          <ChartDialogModal
            open={openService}
            onClose={() => setOpenService(false)}
            serviceId={serviceId || undefined}
            startDate={today.startOf("month") || undefined}
            endDate={today || undefined}
          />
          <ChartDialogModal
            open={openCategory}
            onClose={() => setOpenCategory(false)}
            categoryId={categoryId || undefined}
            startDate={today.startOf("month") || undefined}
            endDate={today || undefined}
          />

    </div>
  );
};

export default DashboardGraph;
