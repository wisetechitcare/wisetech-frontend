import { useEffect, useMemo, useState } from "react";
import { useOpenRecord } from "@hooks/useOpenRecord";
import { usePoStatusOptions } from "@hooks/usePoStatusOptions";
import { useDispatch, useSelector } from "react-redux";
import { DataTable } from "@/ds/patterns/data-table";
import {
  getAllProjectCategories,
  getAllProjectServices,
  getAllProjectSubcategories,
} from "@services/projects";
import { getAllClientCompanies, getAllClientContacts } from "@services/companies";
import { AppDispatch, RootState } from "@redux/store";
import { fetchAllEmployeesAsync } from "@redux/slices/allEmployees";
import { getProjectPhase, isDelayedProject, projectNumberOf } from "../../entity/entityUtils";
import { buildProjectColumns, managerNamesLookup, type Named } from "./ProjectColumns";

/**
 * The Projects table — columns, status pill and row styling — shared by the Projects
 * page and the Company / Contact → Projects tabs so they render identically.
 * Rows must be in the Projects-page shape (projectStartDate, projectPrefix, …).
 */

/**
 * Every category id a lead carries (it can have several, one row each in lead_categories).
 * The legacy scalar projectCategoryId only stands in when there are no rows - the same rule the
 * Top Categories chart uses, so the table lists what the chart counts.
 */
export const categoryIdsOf = (lead: any): string[] => {
  const joined = (lead?.leadCategories ?? [])
    .map((r: any) => r?.category?.id ?? r?.categoryId)
    .filter((id: unknown): id is string => typeof id === "string" && id.length > 0);
  if (joined.length) return [...new Set<string>(joined)];
  const scalar = lead?.projectCategoryId;
  return scalar && scalar !== "N/A" ? [scalar] : [];
};

/** Same rule as categoryIdsOf — every service on the lead (join first, then scalar). */
export const serviceIdsOf = (lead: any): string[] => {
  const joined = (lead?.services ?? [])
    .map((r: any) => r?.serviceId ?? r?.service?.id)
    .filter((id: unknown): id is string => typeof id === "string" && id.length > 0);
  if (joined.length) return [...new Set<string>(joined)];
  const scalar = lead?.projectServiceId;
  return scalar && scalar !== "N/A" ? [scalar] : [];
};

/** Same rule as categoryIdsOf — every sub-category on the lead (join first, then scalar). */
export const subCategoryIdsOf = (lead: any): string[] => {
  const joined = (lead?.leadSubCategories ?? [])
    .map((r: any) => r?.subcategory?.id ?? r?.subcategoryId)
    .filter((id: unknown): id is string => typeof id === "string" && id.length > 0);
  if (joined.length) return [...new Set<string>(joined)];
  const scalar = lead?.projectSubCategoryId;
  return scalar && scalar !== "N/A" ? [scalar] : [];
};
/**
 * Company / Contact → Projects tab. Takes the rows of `getReceivedLeadsAsProjects`
 * (a lead with `status` already swapped for the project status) and reshapes them
 * into the Projects-page row so the shared columns and date sort work unchanged.
 */
export const ProjectListTable = ({ projects, tableName }: { projects: any[]; tableName: string }) => {
  // Every project with this company / contact is listed; only this person's own open.
  const { canOpen, openRecord } = useOpenRecord();
  const dispatch = useDispatch<AppDispatch>();
  const employees = useSelector((state: RootState) => state.allEmployees?.list);
  const poStatuses = usePoStatusOptions();

  const [categories, setCategories] = useState<Named[]>([]);
  const [subcategories, setSubcategories] = useState<Named[]>([]);
  const [services, setServices] = useState<Named[]>([]);
  const [companies, setCompanies] = useState<any[]>([]);
  const [contacts, setContacts] = useState<any[]>([]);

  useEffect(() => {
    dispatch(fetchAllEmployeesAsync());
    // All cached requests — cheap when AnalyticsTab re-renders this.
    Promise.all([
      getAllProjectCategories(),
      getAllProjectSubcategories(),
      getAllProjectServices(),
      getAllClientCompanies(),
      getAllClientContacts({}, true),
    ])
      .then(([cat, sub, svc, comp, cont]: any[]) => {
        setCategories(cat?.projectCategories || []);
        setSubcategories(sub?.projectSubCategories || []);
        setServices(svc?.services || []);
        setCompanies(comp?.data?.companies || []);
        setContacts(cont?.data?.contacts || []);
      })
      .catch((err) => console.error("Error fetching project lookups:", err));
  }, [dispatch]);

  const rows = useMemo(() => {
    const nameOf = (list: any[], id: string | null, key: string) =>
      id ? list.find((x: any) => x.id === id)?.[key] : null;
    return (projects || []).map((p: any) => {
      // Received Date is the day the lead became a project — that is its start.
      // startDate was imported equal to inquiryDate on old rows, so it only stands in.
      const start = p.receivedDate || p.startDate || null;
      const end = p.actualEndDate || p.endDate || null;
      const duration = start && end
        ? `${Math.ceil((new Date(end).getTime() - new Date(start).getTime()) / (1000 * 60 * 60 * 24))} days`
        : "N/A";
      const mappings: any[] = p.projectCompanyMappings || [];
      const ad = p.additionalDetails || {};
      const phaseRow = { ...p, isProject: true };
      return {
        id: p.id,
        projectName: p.title || "N/A",
        coverImageUrl: p.coverImageUrl || null,
        projectPrefix: projectNumberOf(p) || "N/A",
        projectStartDate: start || "N/A",
        projectEndDate: end || "N/A",
        duration,
        client: mappings.map((m) => nameOf(companies, m.companyId, "companyName")).filter(Boolean),
        contact: mappings.map((m) => nameOf(contacts, m.contactPersonId, "fullName")).filter(Boolean),
        category: p.projectCategoryId || "N/A",
        categoryIds: categoryIdsOf(p),
        subCategory: p.projectSubCategoryId || "N/A",
        subCategoryIds: subCategoryIdsOf(p),
        service: p.projectServiceId || "N/A",
        serviceIds: serviceIdsOf(p),
        projectStatus: p.status || null,
        poStatus: p.poStatus || null,
        projectCost: Number(p.cost) || p.projectValue || 0,
        totalCost: p.projectValue || 0,
        projectRate: Number(p.rate) || 0,
        projectArea: (p.commercials || []).reduce((s: number, c: any) => s + (parseFloat(c.area) || 0), 0) || parseFloat(ad.builtUpArea) || parseFloat(ad.plotArea) || 0,
        projectManagerIds: p.projectManagerIds || [],
        projectManagerId: p.execution?.projectManagerId || "N/A",
        projectTeamName: p.team?.name || "N/A",
        projectIsLive: p.isLive ?? false,
        createdAt: p.createdAt,
        updatedAt: p.updatedAt,
        entityPhase: getProjectPhase(phaseRow),
        isDelayed: isDelayedProject(phaseRow),
      };
    });
  }, [projects, companies, contacts]);

  const columns = useMemo(
    () =>
      buildProjectColumns({ categories, subcategories, services, poStatuses, pmNames: managerNamesLookup(employees) }),
    [categories, subcategories, services, poStatuses, employees],
  );

  return (
    <DataTable
      caption="Projects"
      columns={columns}
      data={rows}
      getRowId={(r) => r.id}
      stateKey={tableName}
      initialSorting={[{ id: "projectStartDate", desc: true }]}
      onRowClick={(row) => {
        if (!canOpen(row.id, true)) return;
        openRecord(row.id, true, `/project/${row.id}`);
      }}
      rowLabel={(row) =>
        canOpen(row.id, true)
          ? row.projectName || "Open project"
          : "You're not authorized to open this project"
      }
      searchPlaceholder="Search projects…"
      groupableColumns={false}
    />
  );
};
