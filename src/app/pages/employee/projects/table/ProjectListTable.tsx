import { ProjectAvatar } from "@app/modules/project-gallery/ProjectAvatar";
import { initialsOf } from "@app/modules/project-gallery/media";
import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { useOpenRecord } from "@hooks/useOpenRecord";
import { useDispatch, useSelector } from "react-redux";
import { colDefId, DataTable, type ColumnDef } from "@/ds/patterns/data-table";
import { Badge } from "@/ds/ui/badge";
import { dateColumn, NOT_AVAILABLE, textColumn } from "@app/modules/common/components/table/columns";
import {
  getAllProjectCategories,
  getAllProjectServices,
  getAllProjectSubcategories,
} from "@services/projects";
import { getAllClientCompanies, getAllClientContacts } from "@services/companies";
import { currencyPrefix } from "@utils/currency";
import { canViewCommercial } from "@utils/can";
import { AppDispatch, RootState } from "@redux/store";
import { fetchAllEmployeesAsync } from "@redux/slices/allEmployees";
import { getProjectPhase, isDelayedProject, projectNumberOf } from "../../entity/entityUtils";

/**
 * The Projects table — columns, status pill and row styling — shared by the Projects
 * page and the Company / Contact → Projects tabs so they render identically.
 * Rows must be in the Projects-page shape (projectStartDate, projectPrefix, …).
 */

type Named = { id: string; name: string };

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
type ProjectStatus = { name?: string; color?: string } | null;

/** The Projects-page row fields the shared columns read. */
export type ProjectRow = {
  id: string;
  projectName: string;
  projectPrefix: string;
  coverImageUrl: string | null;
  client: string | string[];
  contact: string | string[];
  category: string;
  categoryIds?: string[];
  subCategory: string;
  subCategoryIds?: string[];
  service: string;
  serviceIds?: string[];
  projectStatus: ProjectStatus;
  poStatus: string | null;
  projectTeamName: string;
  projectIsLive: boolean;
  isDelayed?: boolean;
  duration: string;
  projectManagerId?: string;
  projectManagerIds?: string[];
};

export type ProjectColumnLookups = {
  categories: Named[];
  subcategories: Named[];
  services: Named[];
  /** Every manager's name on a row, primary first. */
  pmNames: (row: ProjectRow) => string[];
};

/** Resolve an id list to names (the legacy scalar id stands in when the list is empty). */
const namesOf = (ids: string[] | undefined, list: Named[], fallbackId?: string): string[] => {
  const resolved = ids?.length ? ids : fallbackId && fallbackId !== NOT_AVAILABLE ? [fallbackId] : [];
  return resolved
    .map((id) => list.find((x) => x.id === id)?.name)
    .filter((n): n is string => Boolean(n));
};

const COMMERCIAL_COLUMNS = ["projectCost", "totalCost", "projectRate"];

const moneyCell = ({ cell }: { cell: { getValue: () => unknown } }) =>
  `${currencyPrefix()}${Number(cell.getValue() || 0).toLocaleString()}`;

export const buildProjectColumns = ({
  categories,
  subcategories,
  services,
  pmNames,
}: ProjectColumnLookups): ColumnDef<ProjectRow>[] => {
  const endDate = dateColumn({
    accessorKey: "projectEndDate",
    header: "End Date",
    size: 150,
    meta: { label: "End Date", defaultVisible: false },
  });
  const columns: ColumnDef<ProjectRow>[] = [
    dateColumn({
      accessorKey: "projectStartDate",
      header: "Start Date",
      size: 140,
      // Explicit defaultVisible:true — with the Inquiry Date column removed the preference
      // reconciliation re-applies meta rules, forcing this column on even for users whose saved
      // prefs still have it hidden. "N/A" sorts as oldest; see dateSort.ts.
      meta: { label: "Start Date", defaultVisible: true },
    }),
    textColumn<ProjectRow>({
      id: "projectPrefix",
      header: "Project Number",
      size: 220,
      text: (r) => r.projectPrefix,
      cell: ({ row }) => (
        <span className="font-semibold whitespace-nowrap">{row.original.projectPrefix || NOT_AVAILABLE}</span>
      ),
    }),
    textColumn<ProjectRow>({
      id: "projectName",
      header: "Project Name",
      size: 360,
      minSize: 360,
      text: (r) => r.projectName,
      cell: ({ row }) => {
        const name = row.original.projectName || NOT_AVAILABLE;
        return (
          <span className="inline-flex items-center gap-2.5 whitespace-nowrap">
            <ProjectAvatar src={row.original.coverImageUrl} label={initialsOf(name)} className="size-8 text-xs" />
            {name}
          </span>
        );
      },
    }),
    textColumn<ProjectRow>({
      id: "client",
      header: "Client Company",
      size: 150,
      text: (r) => r.client,
      options: "rows",
      meta: { defaultVisible: false },
    }),
    textColumn<ProjectRow>({
      id: "contact",
      header: "Contact",
      size: 150,
      text: (r) => r.contact,
      options: "rows",
      meta: { defaultVisible: false },
    }),
    textColumn<ProjectRow>({
      id: "category",
      header: "Category",
      size: 150,
      text: (r) => namesOf(r.categoryIds, categories, r.category),
      options: "rows",
      meta: { defaultVisible: false },
    }),
    textColumn<ProjectRow>({
      id: "subCategory",
      header: "Subcategory",
      size: 150,
      text: (r) => namesOf(r.subCategoryIds, subcategories, r.subCategory),
      options: "rows",
      meta: { defaultVisible: false },
    }),
    textColumn<ProjectRow>({
      id: "projectStatus",
      header: "Project Status",
      size: 150,
      text: (r) => r.projectStatus?.name,
      options: "rows",
      cell: ({ row }) => {
        const st = row.original.projectStatus;
        return st?.name ? (
          <Badge variant="custom" dot style={{ "--tone": st.color || "#64748B" } as CSSProperties}>
            {st.name}
          </Badge>
        ) : (
          NOT_AVAILABLE
        );
      },
    }),
    textColumn<ProjectRow>({
      id: "poStatus",
      header: "PO Status",
      size: 130,
      text: (r) => r.poStatus,
      options: "rows",
      meta: { defaultVisible: false },
      cell: ({ row }) => {
        const poStatus = row.original.poStatus;
        if (!poStatus) return NOT_AVAILABLE;
        return <Badge variant={poStatus === "Received" ? "success" : "warning"}>{poStatus}</Badge>;
      },
    }),
    {
      ...endDate,
      cell: ({ row }: { row: { original: ProjectRow } }) => {
        const shown = String(endDate.meta.exportValue?.(row.original as unknown as Record<string, unknown>));
        if (shown === NOT_AVAILABLE) return shown;
        return (
          <span className={row.original.isDelayed ? "font-semibold text-destructive" : undefined}>
            {shown}
            {row.original.isDelayed ? " ⚠" : ""}
          </span>
        );
      },
    },
    textColumn<ProjectRow>({
      id: "duration",
      header: "Timeline",
      size: 120,
      text: (r) => (r.duration === NOT_AVAILABLE ? null : r.duration),
      meta: { defaultVisible: false },
    }),
    {
      accessorKey: "projectCost",
      header: "Budget",
      meta: { label: "Budget", defaultVisible: false, exportType: "currency" as const, exportTotal: true },
      size: 130,
      cell: moneyCell,
    },
    {
      accessorKey: "totalCost",
      header: "Cost",
      meta: { label: "Cost", defaultVisible: false, exportType: "currency" as const, exportTotal: true },
      size: 130,
      cell: moneyCell,
    },
    {
      accessorKey: "projectArea",
      header: "Area",
      meta: { label: "Area (SFT)", defaultVisible: false, exportType: "number" as const, exportTotal: true },
      size: 120,
      cell: ({ cell }: { cell: { getValue: () => unknown } }) =>
        cell.getValue() ? `${Number(cell.getValue()).toLocaleString()} SFT` : NOT_AVAILABLE,
    },
    {
      accessorKey: "projectRate",
      header: "Rate",
      meta: { label: "Rate", defaultVisible: false, exportType: "currency" as const },
      size: 110,
      cell: ({ cell }: { cell: { getValue: () => unknown } }) => {
        const v = Number(cell.getValue());
        return v ? `${currencyPrefix()}${v.toLocaleString(undefined, { maximumFractionDigits: 2 })}` : NOT_AVAILABLE;
      },
    },
    textColumn<ProjectRow>({
      id: "projectManagerId",
      header: "Project Manager",
      size: 160,
      text: pmNames,
      options: "rows",
      meta: { defaultVisible: true },
    }),
    textColumn<ProjectRow>({
      id: "projectTeamName",
      header: "Team",
      size: 140,
      text: (r) => r.projectTeamName,
      options: "rows",
      meta: { defaultVisible: false },
    }),
    textColumn<ProjectRow>({
      id: "service",
      header: "Service",
      size: 150,
      text: (r) => namesOf(r.serviceIds, services, r.service),
      options: "rows",
      meta: { defaultVisible: false },
    }),
    dateColumn({
      accessorKey: "createdAt",
      header: "Created Date",
      size: 150,
      meta: { label: "Created Date", defaultVisible: false },
    }),
    dateColumn({
      accessorKey: "updatedAt",
      header: "Updated Date",
      size: 150,
      meta: { label: "Updated Date", defaultVisible: false },
    }),
    textColumn<ProjectRow>({
      id: "projectIsLive",
      header: "Live",
      size: 80,
      text: (r) => (r.projectIsLive ? "Live" : "On Hold"),
      options: "rows",
      meta: { defaultVisible: false },
      cell: ({ row }) =>
        row.original.projectIsLive ? (
          <span className="font-semibold text-success-foreground">Live</span>
        ) : (
          <span className="text-muted-foreground">On Hold</span>
        ),
    }),
  ];
  return canViewCommercial("projects")
    ? columns
    : columns.filter((col) => !COMMERCIAL_COLUMNS.includes(colDefId(col)));
};

type EmployeeName = { employeeId: string; employeeName?: string };

/**
 * Builds the row → manager names lookup (primary first) once per employee list, so each row resolves its
 * managers from a Map instead of scanning every employee. "N/A" is the row builder's empty placeholder.
 */
export const managerNamesLookup = (employees: readonly EmployeeName[] | undefined) => {
  const nameById = new Map((employees ?? []).map((e) => [e.employeeId, e.employeeName]));
  return (row: Pick<ProjectRow, "projectManagerId" | "projectManagerIds">): string[] =>
    (row.projectManagerIds?.length ? row.projectManagerIds : [row.projectManagerId])
      .filter((id): id is string => !!id && id !== NOT_AVAILABLE)
      .map((id) => nameById.get(id))
      .filter((name): name is string => !!name);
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
    () => buildProjectColumns({ categories, subcategories, services, pmNames: managerNamesLookup(employees) }),
    [categories, subcategories, services, employees],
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
