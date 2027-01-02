import PeriodTabs from "@app/modules/common/components/PeriodTabs";
import { PeriodMode } from "@/constants/common";
import { getAllLeadsComplete } from "@services/leads";
import {
  saveLeadPeriodPreference,
  getLeadPeriodPreference,
} from "@services/users";
import { useCallback, useEffect, useMemo, useState, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useTableFilters } from "@app/hooks/useTableFilters";
import { projectManagerIds } from "@app/pages/employee/entity/detail/entityViewModel";
import Loader from "@app/modules/common/utils/Loader";
import dayjs, { Dayjs } from "dayjs";
import isSameOrBefore from "dayjs/plugin/isSameOrBefore";
import isSameOrAfter from "dayjs/plugin/isSameOrAfter";
import {
  getAllProjectCategories,
  getAllProjectServices,
  getAllProjectSubcategories,
  getAllProjectStatuses,
} from "@services/projects";
import { fetchAllCountries } from "@services/options";
import { AppDispatch, RootState } from "@redux/store";
import { useDispatch, useSelector } from "react-redux";
import { canViewCommercial } from "@utils/can";
import { useEventBus } from "@hooks/useEventBus";
import { usePoStatusOptions } from "@hooks/usePoStatusOptions";
import { EVENT_KEYS } from "@constants/eventKeys";
import { fetchAllEmployeesAsync } from "@redux/slices/allEmployees";
import { ImageOff, MapPinOff } from "lucide-react";
import { DateRangePickerField } from "@/ds/ui/date-picker-field";
import { toWireDateRange } from "@utils/dateFormats";
import { generateFiscalYearFromGivenYear } from "@utils/file";
import {
  formatCompactCurrency,
  getProjectPhase,
  isDelayedProject,
  projectNumberOf,
} from "../../entity/entityUtils";
import { categoryIdsOf, serviceIdsOf, subCategoryIdsOf } from "./ProjectListTable";
import { buildProjectColumns, managerNamesLookup, type ProjectRow } from "./ProjectColumns";
import { FilterToolbar } from "@/ds/patterns/filter-toolbar";
import { PeriodNavigator } from "@/ds/patterns/period-navigator";
import { StatCard } from "@/ds/patterns/stat-card";
import { ToggleGroup, ToggleGroupItem } from "@/ds/ui/toggle-group";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/ds/ui/tooltip";
import { DataTable } from "@/ds/patterns/data-table";
import { DataTableExport } from "@/ds/patterns/data-table-export";
import { useStoredState } from "@app/hooks/useStoredState";
import { useStoredDate, useStoredOptionalDate } from "@/hooks/use-stored-date";

/** Where the chosen day, week, month, fiscal year and custom range are kept for the browser tab. */
const PERIOD_STORE = "projects:period";

dayjs.extend(isSameOrBefore);
dayjs.extend(isSameOrAfter);

// `!` on the button: Metronic's global button rules otherwise win over Tailwind.
const MISSING_ADDRESS = "missing-address";
const MISSING_PROJECT_VIEW = "missing-project-view";

const ProjectTablePage = () => {
  const navigate = useNavigate();
  const dispatch = useDispatch<AppDispatch>();
  const today = dayjs();

  const [tableData, setTableData] = useState<any[]>([]);
  const [projectStatuses, setProjectStatuses] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  // True once the first fetch settles. Background refetches (event bus) must NOT
  // swap the table for the full-page loader.
  const hasLoadedOnceRef = useRef(false);
  const [projectServices, setProjectServices] = useState<any[]>([]);
  const [projectCategories, setProjectCategories] = useState<any[]>([]);
  const [projectSubcategories, setProjectSubcategories] = useState<any[]>([]);

  // Kit DataTable does not expose onVisibleColumnsChange yet — fetch the full
  // project payload once (and on event-bus refresh) instead of field-selective refetch.

  const [alignment, setAlignment] = useState<PeriodMode>(PeriodMode.MONTHLY);
  // Filters sync with URL params — persist across navigation without page reload
  const {
    projectStatusFilter,
    projectManagerFilter,
    showMissingAddress,
    showMissingProjectView,
    updateStatusFilter,
    updateManagerFilter,
    updateMissingAddress,
    updateMissingProjectView,
    clearAllFilters: clearFiltersURL,
  } = useTableFilters("projectFilters");

  const [day, setDay] = useStoredDate(`${PERIOD_STORE}:day`, today);
  const thisWeekStart = today.day() === 0 ? today.subtract(6, "day") : today.subtract(today.day() - 1, "day");
  const [weekStart, setWeekStart] = useStoredDate(`${PERIOD_STORE}:week-start`, thisWeekStart);
  const [weekEnd, setWeekEnd] = useStoredDate(`${PERIOD_STORE}:week-end`, thisWeekStart.add(6, "day"));
  const [monthStart, setMonthStart] = useStoredDate(`${PERIOD_STORE}:month-start`, today.startOf("month"));
  const [monthEnd, setMonthEnd] = useStoredDate(`${PERIOD_STORE}:month-end`, today.endOf("month"));
  const [yearStart, setYearStart] = useStoredOptionalDate(`${PERIOD_STORE}:year-start`, null);
  const [yearEnd, setYearEnd] = useStoredOptionalDate(`${PERIOD_STORE}:year-end`, null);
  const [fiscalYearDisplay, setFiscalYearDisplay] = useStoredState<string>(`${PERIOD_STORE}:year-label`, "", "session");
  const [customStartDate, setCustomStartDate] = useStoredOptionalDate(`${PERIOD_STORE}:custom-start`, undefined);
  const [customEndDate, setCustomEndDate] = useStoredOptionalDate(`${PERIOD_STORE}:custom-end`, undefined);

  const allemployees = useSelector(
    (state: RootState) => state.allEmployees?.list,
  );

  // Every manager id on a row (roster first, primary-only as fallback). "N/A" is
  // the row builder's empty placeholder, not a real id.
  const rowManagerIds = useCallback(
    (row: any): string[] =>
      (row?.projectManagerIds?.length
        ? row.projectManagerIds
        : [row?.projectManagerId]
      ).filter((id: any) => id && id !== "N/A"),
    [],
  );

  const pmNames = useMemo(() => managerNamesLookup(allemployees), [allemployees]);
  const poStatuses = usePoStatusOptions();

  const projectManagerOptions = useMemo(() => {
    // Every manager on every project, not just the primaries — otherwise a
    // secondary manager could never be picked from the filter.
    const pmIds = new Set<string>(
      tableData.flatMap((p: any) => rowManagerIds(p)),
    );
    return (allemployees || [])
      .filter((e: any) => pmIds.has(e.employeeId))
      .sort((a: any, b: any) => a.employeeName.localeCompare(b.employeeName));
  }, [tableData, allemployees, rowManagerIds]);

  useEffect(() => {
    // A fiscal year kept from earlier in this session stays; only a first visit opens on the current one.
    if (yearStart) return;
    async function initFiscalYear() {
      try {
        const { startDate: sd, endDate: ed } =
          await generateFiscalYearFromGivenYear(today);
        const fs = dayjs(sd);
        const fe = dayjs(ed);
        setYearStart(fs);
        setYearEnd(fe);
        setFiscalYearDisplay(`${fs.format("YYYY")} - ${fe.format("YYYY")}`);
      } catch {
        const year = today.month() >= 3 ? today.year() : today.year() - 1;
        const fs = dayjs(`${year}-04-01`);
        const fe = dayjs(`${year + 1}-03-31`);
        setYearStart(fs);
        setYearEnd(fe);
        setFiscalYearDisplay(`${fs.format("YYYY")} - ${fe.format("YYYY")}`);
      }
    }
    initFiscalYear();
  }, []);

  const navigateDay = useCallback((dir: "prev" | "next") => {
    setDay((prev) =>
      dir === "prev" ? prev.subtract(1, "day") : prev.add(1, "day"),
    );
  }, []);

  const navigateWeek = useCallback((dir: "prev" | "next") => {
    const offset = dir === "prev" ? -1 : 1;
    setWeekStart((prev) => {
      const ns = prev.add(offset, "week");
      setWeekEnd(ns.add(6, "day"));
      return ns;
    });
  }, []);

  const navigateMonth = useCallback((dir: "prev" | "next") => {
    const offset = dir === "prev" ? -1 : 1;
    setMonthStart((prev) => {
      const ns = prev.add(offset, "month");
      setMonthEnd(ns.endOf("month"));
      return ns;
    });
  }, []);

  const navigateYear = useCallback(
    async (dir: "prev" | "next") => {
      const base = (yearStart ?? today).add(dir === "prev" ? -1 : 1, "year");
      try {
        const { startDate: sd, endDate: ed } =
          await generateFiscalYearFromGivenYear(base);
        const fs = dayjs(sd);
        const fe = dayjs(ed);
        setYearStart(fs);
        setYearEnd(fe);
        setFiscalYearDisplay(`${fs.format("YYYY")} - ${fe.format("YYYY")}`);
      } catch {
        const year = base.month() >= 3 ? base.year() : base.year() - 1;
        const fs = dayjs(`${year}-04-01`);
        const fe = dayjs(`${year + 1}-03-31`);
        setYearStart(fs);
        setYearEnd(fe);
        setFiscalYearDisplay(`${fs.format("YYYY")} - ${fe.format("YYYY")}`);
      }
    },
    [yearStart, today],
  );

  const handleAlignmentChange = async (mode: PeriodMode) => {
    setAlignment(mode);
    localStorage.setItem("projectPeriodPreference", mode);
    try {
      await saveLeadPeriodPreference(mode);
    } catch (err) {
      console.warn("Failed to save period preference to Redis:", err);
    }
  };

  useEffect(() => {
    const loadPreference = async () => {
      const localPref = localStorage.getItem(
        "projectPeriodPreference",
      ) as PeriodMode | null;
      if (localPref && Object.values(PeriodMode).includes(localPref)) {
        setAlignment(localPref);
      }
      try {
        const res = await getLeadPeriodPreference();
        const redisPref = res?.data?.period as PeriodMode | null;
        if (redisPref && Object.values(PeriodMode).includes(redisPref)) {
          setAlignment(redisPref);
          localStorage.setItem("projectPeriodPreference", redisPref);
        }
      } catch (err) {
        console.warn(
          "Failed to fetch period preference from Redis, using local storage/default:",
          err,
        );
      }
    };
    loadPreference();
  }, []);

  const fetchAllData = useCallback(async (fields?: string[]) => {
    try {
      setLoading(true);
      // Fetch the full set — the default 50-row page capped this to ~15 projects
      // (only the project-trigger leads within the first 50). Filtered client-side.
      const leadsResponse = await getAllLeadsComplete(fields, "projects");
      const leadsData = leadsResponse?.data?.data?.leads || [];

      // Filter to ONLY project leads (isProjectTrigger === true)
      const projectLeads = leadsData.filter(
        (lead: any) => lead?.status?.isProjectTrigger,
      );

      const [servicesRes, catRes, subcatRes, statusRes, countriesData] =
        await Promise.all([
          getAllProjectServices(),
          getAllProjectCategories(),
          getAllProjectSubcategories(),
          getAllProjectStatuses().catch(() => null),
          fetchAllCountries(),
        ]);
      setProjectServices(servicesRes?.services || []);
      setProjectCategories(catRes?.projectCategories || []);
      setProjectSubcategories(subcatRes?.projectSubCategories || []);
      setProjectStatuses(
        statusRes?.projectStatuses ||
          statusRes?.data?.projectStatuses ||
          statusRes?.data?.data?.projectStatuses ||
          [],
      );

      if (projectLeads.length > 0) {
        const uniqueCountryIds = new Set<any>();
        const uniqueStateIds = new Map<any, Set<any>>();
        const uniqueCityIds = new Map<any, Set<any>>();

        projectLeads.forEach((lead: any) => {
          if (lead?.project?.country) {
            uniqueCountryIds.add(lead.project.country);
          }
        });

        const countriesMap = new Map<string, any>();
        const statesMap = new Map<string, any>();
        const citiesMap = new Map<string, any>();
        (countriesData || []).forEach((c: any) =>
          countriesMap.set(c.id.toString(), c),
        );

        const transformedProjects = projectLeads.map((lead: any) => {
          // Lead-as-master: project-execution fields live on lead.execution; the
          // dates live on the lead itself. lead.project is a transitional fallback.
          const project = lead?.project || null;
          const exec = lead?.execution || null;
          // The lead's received date IS the project's start date (the day it became
          // a project). startDate was imported equal to inquiryDate on old rows, so
          // it only stands in when there is no received date.
          const startVal =
            lead?.receivedDate || lead?.startDate || project?.startDate || null;
          // actualEndDate is the REAL completion date set via the Project Status
          // control when a project is marked Completed; endDate is only the
          // planned/expected closure. Prefer the real date once it exists so
          // "End Date"/Timeline reflect reality instead of staying N/A forever
          // after completion.
          const endVal =
            lead?.actualEndDate || lead?.endDate || project?.endDate || null;
          const s = startVal ? new Date(startVal) : null;
          const e = endVal ? new Date(endVal) : null;
          const duration =
            s && e
              ? `${Math.ceil((e.getTime() - s.getTime()) / (1000 * 60 * 60 * 24))} days`
              : "N/A";
          const commercialRows: any[] = Array.isArray(lead.commercials)
            ? lead.commercials
            : [];
          const commercialsTotal = commercialRows.reduce(
            (acc: number, c: any) => acc + (parseFloat(c.cost) || 0),
            0,
          );
          const commercialsArea = commercialRows.reduce(
            (acc: number, c: any) => acc + (parseFloat(c.area) || 0),
            0,
          );
          // Area home order: summed commercial work-areas first, then the
          // technical-spec areas captured in additionalDetails (project → built-up
          // → plot), so a project with specs but no commercial rows still shows.
          const ad = lead?.additionalDetails || {};
          const fallbackArea =
            parseFloat(ad.builtUpArea) || parseFloat(ad.plotArea) || 0;
          const resolvedArea = commercialsArea || fallbackArea;
          // Rate is derived: total cost per unit area (matches the detail page's
          // "Total Rate"). execution.rate is a fallback when commercials are absent.
          const derivedRate =
            commercialsArea > 0 ? commercialsTotal / commercialsArea : 0;

          // Address completeness: a project "has address" only when a usable
          // lat/long exists — on the lead's additionalDetails OR on any of the
          // project's site addresses. Drives the "Missing Address" filter.
          const projectSites: any[] = Array.isArray(project?.addresses)
            ? project.addresses
            : [];
          const hasAddress = !!(
            (ad.latitude && ad.longitude) ||
            projectSites.some((a: any) => a?.latitude && a?.longitude)
          );

          return {
            id: lead.id,
            prefix: lead?.prefix || "N/A",
            projectName: lead.title || "N/A",
            coverImageUrl: lead.coverImageUrl || null,
            totalCost: commercialsTotal || lead.budget || 0,
            client:
              lead?.company?.companyName ||
              lead?.leadTeams?.[0]?.company?.companyName ||
              "N/A",
            service:
              lead?.projectServiceId || lead?.services?.[0]?.serviceId || "N/A",
            serviceIds: serviceIdsOf(lead),
            category:
              lead?.projectCategoryId ||
              lead?.leadCategories?.[0]?.category?.id ||
              "N/A",
            categoryIds: categoryIdsOf(lead),
            subCategory:
              lead?.projectSubCategoryId ||
              lead?.leadSubCategories?.[0]?.subcategory?.id ||
              "N/A",
            subCategoryIds: subCategoryIdsOf(lead),
            status: lead?.status || null,
            poStatus: lead?.poStatus || null,
            contact:
              lead?.contact?.fullName ||
              lead?.leadTeams?.[0]?.contact?.fullName ||
              "N/A",
            createdAt: lead?.createdAt
              ? new Date(lead.createdAt).toISOString()
              : new Date().toISOString(),
            updatedAt: lead?.updatedAt
              ? new Date(lead.updatedAt).toISOString()
              : new Date().toISOString(),

            // Project-specific fields — sourced from lead.execution (lead-as-master)
            // with lead scalars and the transitional lead.project as fallbacks.
            projectId: lead?.projectId || project?.id || "N/A",
            projectPrefix: projectNumberOf(lead) || "N/A",
            projectStatus: exec?.projectStatus || project?.status || null,
            projectStartDate: startVal || "N/A",
            projectEndDate: endVal || "N/A",
            // A project can have several managers. `projectManagerIds` is the full
            // roster (primary first); `projectManagerId` stays as the primary alone.
            projectManagerIds: projectManagerIds(lead).length
              ? projectManagerIds(lead)
              : project?.projectManagerId
                ? [String(project.projectManagerId)]
                : [],
            projectManagerId:
              exec?.projectManagerId || project?.projectManagerId || "N/A",
            projectTeamName: exec?.team?.name || project?.team?.name || "N/A",
            projectTeams: project?.projectTeams || [],
            projectCompanyMappings: project?.projectCompanyMappings || [],
            projectCost: commercialsTotal,
            projectRate:
              derivedRate || parseFloat(exec?.rate ?? project?.rate) || 0,
            projectArea: resolvedArea,
            projectServiceId:
              lead?.projectServiceId || project?.serviceId || "N/A",
            projectCategoryId:
              lead?.projectCategoryId || project?.projectCategoryId || "N/A",
            projectCountry: project?.country || "N/A",
            projectState: project?.state || "N/A",
            projectCity: project?.city || "N/A",
            hasAddress,
            hasProjectViewMedia: (lead?._count?.media ?? 0) > 0,
            projectIsLive: exec?.isLive ?? project?.isLive ?? false,
            entityPhase: getProjectPhase(lead),
            isDelayed: isDelayedProject(lead),
            duration,
          };
        });

        setTableData(transformedProjects);
      } else {
        setTableData([]);
      }
    } catch (error) {
      console.error("Error fetching data:", error);
    } finally {
      hasLoadedOnceRef.current = true;
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAllData();
  }, [fetchAllData]);

  useEffect(() => {
    dispatch(fetchAllEmployeesAsync());
  }, [dispatch]);

  // Refresh the table when a project is created/updated elsewhere. useEventBus is a
  // hook that self-manages subscribe/cleanup via a ref-backed stable handler, so it
  // must be called at the top level (not inside a useEffect) and registers the
  // listener exactly once for the component's lifetime — always invoking the latest
  // fetchAllData, so no duplicate listeners, missed events, or stale-closure refresh.
  useEventBus(EVENT_KEYS.projectCreated, () => fetchAllData());
  useEventBus(EVENT_KEYS.projectUpdated, () => fetchAllData());

  const columns = useMemo(
    () =>
      buildProjectColumns({
        categories: projectCategories,
        subcategories: projectSubcategories,
        services: projectServices,
        poStatuses,
        pmNames,
      }),
    [projectServices, projectCategories, projectSubcategories, poStatuses, pmNames],
  );

  // Memoised: DataTable resets to page 1 whenever its `data` array identity changes, so a
  // fresh array per render (any state change, background refetch) kicked users off page 2+.
  const quickFilteredData = useMemo(() => {
    const baseFilteredData = tableData?.filter((item: any) => {
      let dateMatch = true;
      // Period filter runs on the project start date — the date the table shows.
      const d =
        item.projectStartDate && item.projectStartDate !== "N/A"
          ? dayjs(item.projectStartDate)
          : null;
      if (alignment === "daily") {
        dateMatch = d ? d.isSame(day, "day") : false;
      } else if (alignment === "weekly") {
        dateMatch = d
          ? !d.isBefore(weekStart.startOf("day")) &&
            !d.isAfter(weekEnd.endOf("day"))
          : false;
      } else if (alignment === "monthly") {
        dateMatch = d
          ? !d.isBefore(monthStart.startOf("day")) &&
            !d.isAfter(monthEnd.endOf("day"))
          : false;
      } else if (alignment === "yearly" && yearStart && yearEnd) {
        dateMatch = d
          ? !d.isBefore(yearStart.startOf("day")) &&
            !d.isAfter(yearEnd.endOf("day"))
          : false;
      } else if (alignment === "allyear") {
        dateMatch = true;
      } else if (alignment === "custom") {
        if (customStartDate || customEndDate) {
          if (!d) dateMatch = false;
          else {
            if (customStartDate && d.isBefore(customStartDate.startOf("day")))
              dateMatch = false;
            if (customEndDate && d.isAfter(customEndDate.endOf("day")))
              dateMatch = false;
          }
        }
      }

      const projectStatusMatch = projectStatusFilter
        ? item.projectStatus?.id === projectStatusFilter
        : true;
      // Matches if the picked person is ANY of the project's managers, not just the primary.
      const projectManagerMatch = projectManagerFilter
        ? rowManagerIds(item).includes(projectManagerFilter)
        : true;

      // Text search is the table's own "Search in All Columns" box now — this page
      // no longer keeps a second search input (or a ?search= param) of its own.
      return dateMatch && projectStatusMatch && projectManagerMatch;
    });

    return (
      showMissingAddress || showMissingProjectView
        ? (tableData ?? []).filter(
            (i: any) =>
              (!showMissingAddress || !i.hasAddress) &&
              (!showMissingProjectView || !i.hasProjectViewMedia),
          )
        : baseFilteredData
    );
  }, [
    tableData, alignment, day, weekStart, weekEnd, monthStart, monthEnd, yearStart, yearEnd,
    customStartDate, customEndDate, projectStatusFilter, projectManagerFilter,
    showMissingAddress, showMissingProjectView, rowManagerIds,
  ]);

  // Full-page loader only for the very first load; background refetches keep
  // the table mounted (see hasLoadedOnceRef above).
  if (loading && !hasLoadedOnceRef.current) return <Loader />;

  // Missing-* toggles ignore the period/other filters; both on = missing both.
  const missingAddressCount = (tableData ?? []).filter(
    (i: any) => !i.hasAddress,
  ).length;
  const missingProjectViewCount = (tableData ?? []).filter(
    (i: any) => !i.hasProjectViewMedia,
  ).length;

  // Missing-* toggles clear themselves, so they stay out of hasAnyFilter.
  const hasAnyFilter = projectStatusFilter || projectManagerFilter;
  const clearAllFilters = clearFiltersURL;

  const totalFilteredCost = (quickFilteredData ?? []).reduce(
    (acc: number, item: any) => acc + (item.projectCost || 0),
    0,
  );

  return (
    <>
      <div className="flex flex-col gap-3 border-b border-border bg-background px-4 py-3 md:px-6 lg:flex-row lg:items-center">
        <FilterToolbar className="min-w-0 flex-1">
          <PeriodTabs
            value={alignment}
            options={Object.values(PeriodMode)}
            onChange={handleAlignmentChange}
          />

          <ToggleGroup
            aria-label="Show only"
            multiple
            variant="outline"
            size="lg"
            spacing={1}
            className="flex-wrap max-sm:w-full"
            value={[
              ...(showMissingAddress ? [MISSING_ADDRESS] : []),
              ...(showMissingProjectView ? [MISSING_PROJECT_VIEW] : []),
            ]}
            onValueChange={(next: string[]) => {
              if (next.includes(MISSING_ADDRESS) !== showMissingAddress)
                updateMissingAddress(!showMissingAddress);
              if (next.includes(MISSING_PROJECT_VIEW) !== showMissingProjectView)
                updateMissingProjectView(!showMissingProjectView);
            }}
          >
            {[
              {
                value: MISSING_ADDRESS,
                label: "Missing Address",
                hint: "Projects with no latitude/longitude",
                Icon: MapPinOff,
                count: missingAddressCount,
              },
              {
                value: MISSING_PROJECT_VIEW,
                label: "Missing Project View",
                hint: "Projects with an empty Gallery → Project View",
                Icon: ImageOff,
                count: missingProjectViewCount,
              },
            ].map(({ value, label, hint, Icon, count }) => (
              <Tooltip key={value}>
                <TooltipTrigger render={<ToggleGroupItem value={value} className="max-sm:grow" />}>
                  <Icon aria-hidden />
                  {label}
                  <span className="tabular text-muted-foreground">{count}</span>
                </TooltipTrigger>
                <TooltipContent>{hint}</TooltipContent>
              </Tooltip>
            ))}
          </ToggleGroup>
        </FilterToolbar>
        <div className="grid auto-cols-fr grid-flow-col gap-3 lg:shrink-0">
          {canViewCommercial("projects") && (
            <StatCard size="sm" label="Budget" value={formatCompactCurrency(totalFilteredCost)} />
          )}
          <StatCard
            size="sm"
            label="Results"
            value={`${quickFilteredData?.length ?? 0} / ${tableData?.length ?? 0}`}
          />
        </div>
      </div>

      <DataTable<ProjectRow>
        caption="Projects"
        columns={columns}
        data={quickFilteredData}
        getRowId={(r) => r.id}
        // V4: fresh prefs bucket — saved sorts from V3 overrode the Start Date
        // desc default, leaving the list in effectively random order. Bumping
        // discards them so latest-start-date-first applies for everyone.
        stateKey="ProjectTableV4"
        initialSorting={[{ id: "projectStartDate", desc: true }]}
        onRowClick={(row) =>
          navigate(
            `/project/${row.id}${showMissingProjectView ? "/gallery" : ""}`,
          )
        }
        rowLabel={(row) => row.projectName || "Open project"}
        searchPlaceholder="Search projects…"
        groupableColumns={false}
        // The date picker sits just left of Export, in the table's toolbar, so it stays within reach in full screen.
        toolbar={(ctx) => (
          <>
            {alignment === "daily" && (
              <PeriodNavigator
                unit="day"
                label={day.format("DD MMM, YYYY")}
                onPrevious={() => navigateDay("prev")}
                onNext={() => navigateDay("next")}
                pickGranularity="day"
                pickValue={day.format("YYYY-MM-DD")}
                onPick={(v) => setDay(dayjs(v))}
              />
            )}
            {alignment === "weekly" && (
              <PeriodNavigator
                unit="week"
                label={`${weekStart.format("DD MMM")} - ${weekEnd.format("DD MMM")}`}
                onPrevious={() => navigateWeek("prev")}
                onNext={() => navigateWeek("next")}
                pickGranularity="day"
                pickValue={weekStart.format("YYYY-MM-DD")}
                onPick={(v) => {
                  const picked = dayjs(v);
                  const dow = picked.day();
                  const ns = dow === 0 ? picked.subtract(6, "day") : picked.subtract(dow - 1, "day");
                  setWeekStart(ns);
                  setWeekEnd(ns.add(6, "day"));
                }}
              />
            )}
            {alignment === "monthly" && (
              <PeriodNavigator
                unit="month"
                label={monthStart.format("MMMM YYYY")}
                onPrevious={() => navigateMonth("prev")}
                onNext={() => navigateMonth("next")}
                pickGranularity="month"
                pickValue={monthStart.format("YYYY-MM-DD")}
                onPick={(v) => {
                  const ns = dayjs(v).startOf("month");
                  setMonthStart(ns);
                  setMonthEnd(ns.endOf("month"));
                }}
              />
            )}
            {alignment === "yearly" && yearStart && yearEnd && (
              <PeriodNavigator
                unit="year"
                label={fiscalYearDisplay}
                onPrevious={() => navigateYear("prev")}
                onNext={() => navigateYear("next")}
                pickGranularity="year"
                pickValue={yearStart.format("YYYY-MM-DD")}
                onPick={async (v) => {
                  const base = dayjs(`${dayjs(v).year()}-04-01`);
                  try {
                    const { startDate: sd, endDate: ed } = await generateFiscalYearFromGivenYear(base);
                    const fs = dayjs(sd);
                    const fe = dayjs(ed);
                    setYearStart(fs);
                    setYearEnd(fe);
                    setFiscalYearDisplay(`${fs.format("YYYY")} - ${fe.format("YYYY")}`);
                  } catch {
                    const year = base.year();
                    const fs = dayjs(`${year}-04-01`);
                    const fe = dayjs(`${year + 1}-03-31`);
                    setYearStart(fs);
                    setYearEnd(fe);
                    setFiscalYearDisplay(`${fs.format("YYYY")} - ${fe.format("YYYY")}`);
                  }
                }}
              />
            )}
            {alignment === "custom" && (
              <DateRangePickerField
                aria-label="Custom date range"
                className="w-64"
                value={toWireDateRange(customStartDate, customEndDate)}
                onChange={(range) => {
                  setCustomStartDate(range ? dayjs(range.start) : undefined);
                  setCustomEndDate(range ? dayjs(range.end) : undefined);
                }}
              />
            )}
            <DataTableExport
              columns={columns}
              ctx={ctx}
              filename="projects"
              title="Projects"
              subtitle="Project Management & Execution"
              sheetName="Projects"
            />
          </>
        )}
      />
    </>
  );
};

export default ProjectTablePage;
