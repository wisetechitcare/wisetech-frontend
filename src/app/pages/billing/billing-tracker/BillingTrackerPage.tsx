import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useBillingOrgId } from "../useBillingOrgId";
import { useNavigate, useSearchParams } from "react-router-dom";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import type { ColumnFiltersState } from "@tanstack/react-table";
import { Info } from "lucide-react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/ds/ui/tooltip";
import { DataTable, type ColumnDef } from "@/ds/patterns/data-table";
import { Badge } from "@/ds/ui/badge";
import { Progress } from "@/ds/ui/progress";
import { formatDate } from "@utils/dateFormats";
import dayjs from "dayjs";
import {
  TRACKER_SORT_KEYS,
  listBillingTracker,
  type BillingTrackerRow,
  type BillingTrackerParams,
  type BillingTrackerSort,
  type PaymentStatus,
  type TrackerStatus,
} from "@services/billingTrackers";
import { getAllProjectStatuses } from "@services/projects";
import { BILLING_LABEL_GROUP, useBillingLabels } from "../components";
import { TrackerStatusCell } from "./TrackerStatusCell";
import { DASH, Money, TotalLabel, usePoChip } from "../components/trackerKit";
import { ACTION_COLUMN_WIDTH, TrackerActionsCell, useTrackerActions } from "./TrackerActions";

/**
 * The Billing Tracker — one row per PROJECT, including projects nothing has been billed against yet (a project with a
 * signed PO and no proforma is exactly the row Accounts needs to chase). Every money figure is summed from the
 * project's bills on the server.
 *
 * Runs on kit `DataTable`. Search, sorting, pagination and column filters are all SERVER-side: the money columns are
 * cross-table aggregates, and filtering/sorting them in the browser would only reshuffle the page on screen.
 */

/** Only these can be ordered in SQL; a header click on anything else is ignored. */
const SERVER_SORTABLE: readonly string[] = TRACKER_SORT_KEYS;

/** Column ids whose text filter folds into the server `search` param (same fields the API already ORs). */
const SEARCH_FILTER_COLUMNS = ["projectNumber", "projectName", "clientName"] as const;

/** What the Bill Stage column means, on its header — named as in Billing → Configure, where it is renamed. */
const STATUS_HINT =
  "Configure → Bill Stage. Where the project's billing stands, set by hand on this sheet.";

const EXPECTED_HINT =
  "What is still owed on issued bills whose due date falls in the current calendar month. " +
  "Money already received against them is not counted.";

/** Column header with a tooltip. */
const HintHeader: React.FC<{ title: string; hint: string }> = ({ title, hint }) => (
  <Tooltip>
    <TooltipTrigger render={<span className="inline-flex cursor-help items-center gap-1" />}>
      <span>{title}</span>
      <Info aria-hidden className="size-3 text-muted-foreground" />
    </TooltipTrigger>
    <TooltipContent side="top">{hint}</TooltipContent>
  </Tooltip>
);

const filterValues = (filters: ColumnFiltersState, id: string): string[] => {
  const entry = filters.find((f) => f.id === id);
  if (!entry) return [];
  const raw = entry.value;
  if (raw == null || raw === "") return [];
  if (Array.isArray(raw)) return raw.map(String).map((v) => v.trim()).filter(Boolean);
  const single = String(raw).trim();
  return single ? [single] : [];
};

const firstFilter = (filters: ColumnFiltersState, id: string): string | undefined =>
  filterValues(filters, id)[0];

/**
 * Map the kit's columnFilters into `listBillingTracker` query params.
 * Only columns the API actually filters on are sent; money/date columns stay unfilterable in the UI.
 */
const serverParamsFromColumnFilters = (
  filters: ColumnFiltersState,
  managers: Array<{ id: string; name: string }>,
): Pick<
  BillingTrackerParams,
  "status" | "stage" | "projectManagerId" | "projectStatusId" | "billPaymentStatus" | "search"
> => {
  const status = firstFilter(filters, "paymentStatus") as TrackerStatus | undefined;
  const stage = firstFilter(filters, "stage") as BillingTrackerParams["stage"] | undefined;
  const billPaymentStatus = firstFilter(filters, "billPaymentStatus") as PaymentStatus | undefined;
  const projectStatusId = firstFilter(filters, "projectStatus") || undefined;
  const managerRaw = firstFilter(filters, "handledByName");
  const managerById = managers.find((m) => m.id === managerRaw);
  const managerByName = managers.find(
    (m) => m.name.trim().toLowerCase() === (managerRaw ?? "").trim().toLowerCase(),
  );
  const projectManagerId = managerById?.id ?? managerByName?.id ?? undefined;

  let search: string | undefined;
  for (const id of SEARCH_FILTER_COLUMNS) {
    const value = firstFilter(filters, id);
    if (value) {
      search = value;
      break;
    }
  }

  return {
    status: status || undefined,
    stage: stage || undefined,
    billPaymentStatus: billPaymentStatus || undefined,
    projectStatusId,
    projectManagerId,
    search,
  };
};

const BillingTrackerPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const labels = useBillingLabels();
  const poChip = usePoChip();

  const [columnFilters, setColumnFiltersState] = useState<ColumnFiltersState>([]);
  const [search, setSearchState] = useState("");
  const [sorting, setSorting] = useState<Array<{ id: string; desc: boolean }>>([
    // Newest project first.
    { id: "projectNumber", desc: true },
  ]);
  const [pagination, setPagination] = useState({ pageIndex: 0, pageSize: 25 });
  const organizationId = useBillingOrgId();
  // Managers from the previous response seed facet options / id resolution before the filtered page returns.
  const [managers, setManagers] = useState<Array<{ id: string; name: string }>>([]);

  const resetPage = useCallback(() => {
    setPagination((prev) => (prev.pageIndex === 0 ? prev : { ...prev, pageIndex: 0 }));
  }, []);

  const setColumnFilters = useCallback((next: ColumnFiltersState) => {
    setColumnFiltersState(next);
    resetPage();
  }, [resetPage]);

  const setSearch = useCallback((next: string) => {
    setSearchState(next);
    resetPage();
  }, [resetPage]);

  // A new organization is a new result set; staying on page 7 of the old one shows nothing.
  useEffect(() => { resetPage(); }, [organizationId, resetPage]);

  useEffect(() => {
    const urlStatus = searchParams.get("status") || "";
    const urlStage = searchParams.get("stage") || "";
    if (!urlStatus && !urlStage) return;
    setColumnFiltersState((prev) => {
      let next = prev;
      if (urlStatus) {
        next = [...next.filter((f) => f.id !== "paymentStatus"), { id: "paymentStatus", value: [urlStatus] }];
      }
      if (urlStage) {
        next = [...next.filter((f) => f.id !== "stage"), { id: "stage", value: [urlStage] }];
      }
      return next;
    });
    resetPage();
  }, [searchParams, resetPage]);

  const active = sorting[0];
  const sortBy = SERVER_SORTABLE.includes(active?.id as string)
    ? (active.id as BillingTrackerSort)
    : "projectNumber";

  const fromColumns = serverParamsFromColumnFilters(columnFilters, managers);
  // Toolbar search wins; otherwise a Project No / Name / Client column filter becomes `search`.
  const searchParam = search.trim() || fromColumns.search;

  const params: BillingTrackerParams = {
    search: searchParam || undefined,
    status: fromColumns.status,
    stage: fromColumns.stage,
    projectManagerId: fromColumns.projectManagerId,
    projectStatusId: fromColumns.projectStatusId,
    billPaymentStatus: fromColumns.billPaymentStatus,
    // The organization chosen in the Billing tab bar — one filter for the whole module.
    organizationId,
    sortBy,
    sortDir: active?.desc ? "desc" : "asc",
    page: pagination.pageIndex + 1,
    pageSize: pagination.pageSize,
  };

  const { data, isLoading } = useQuery({
    queryKey: ["billing-tracker", params],
    queryFn: () => listBillingTracker(params),
    // Keeps the Manager options on screen while the next filter's page loads.
    placeholderData: keepPreviousData,
  });

  useEffect(() => {
    if (data?.managers) setManagers(data.managers);
  }, [data?.managers]);

  const projects = data?.projects ?? [];
  const total = data?.pagination?.total ?? 0;
  // Footer sums come from the server over the whole filtered set — summing `projects` here
  // would total only the 25 rows on screen.
  const totals = data?.totals;
  const { onNote, onTasks, dialogs } = useTrackerActions();

  const { data: projectStatusesRaw } = useQuery({
    queryKey: ["project-statuses"],
    queryFn: getAllProjectStatuses,
    staleTime: Infinity,
  });
  const projectStatusOptions = useMemo(() => {
    const list = (projectStatusesRaw as { projectStatuses?: Array<{ id: string; name: string; sortOrder?: number }> } | undefined)
      ?.projectStatuses
      ?? (projectStatusesRaw as { data?: Array<{ id: string; name: string; sortOrder?: number }> } | undefined)?.data
      ?? [];
    return [...list]
      .sort((a, b) => {
        const byOrder = (a.sortOrder ?? 0) - (b.sortOrder ?? 0);
        return byOrder !== 0 ? byOrder : (a.name || "").localeCompare(b.name || "");
      })
      .map((s) => ({ value: s.id, label: s.name }));
  }, [projectStatusesRaw]);

  const billStageOptions = useMemo(
    () => labels.options(BILLING_LABEL_GROUP.STATUS),
    [labels],
  );
  const stageOptions = useMemo(
    () => labels.options(BILLING_LABEL_GROUP.STAGE),
    [labels],
  );
  const billPaymentOptions = useMemo(
    () => labels.options(BILLING_LABEL_GROUP.BILL_PAYMENT),
    [labels],
  );
  const managerOptions = useMemo(
    () => managers.map((m) => ({ value: m.id, label: m.name })),
    [managers],
  );

  const columns = useMemo<ColumnDef<BillingTrackerRow, unknown>[]>(
    () => [
      {
        // The row's note and its tasks — first, like the Action column on Leads & Projects.
        id: "actions",
        accessorKey: "billingNote",
        header: "Action",
        size: ACTION_COLUMN_WIDTH,
        enableSorting: false,
        enableColumnFilter: false,
        meta: { defaultVisible: true, wrap: false },
        cell: ({ row }) => (
          <TrackerActionsCell row={row.original} onNote={onNote} onTasks={onTasks} />
        ),
      },
      {
        accessorKey: "projectStartDate",
        header: "Project Start Date",
        size: 150,
        enableColumnFilter: false,
        meta: { defaultVisible: true, wrap: false },
        footer: () => <TotalLabel />,
        cell: ({ cell }) => {
          try {
            const v = cell.getValue();
            if (!v) return DASH;
            const date = dayjs(v as string);
            return date.isValid() ? date.format("DD-MM-YYYY") : DASH;
          } catch {
            return DASH;
          }
        },
      },
      {
        accessorKey: "projectNumber",
        header: "Project No",
        size: 165,
        meta: { wrap: false },
        cell: ({ row }) => (
          <span className="block min-w-0 font-bold">{row.original.projectNumber ?? DASH}</span>
        ),
      },
      {
        accessorKey: "projectName",
        header: "Project Name",
        size: 240,
        cell: ({ cell }) => (cell.getValue() as string) || DASH,
      },
      {
        accessorKey: "clientName",
        header: "Client Company",
        size: 180,
        cell: ({ cell }) => (cell.getValue() as string) || DASH,
      },
      {
        accessorKey: "handledByName",
        header: "Project Manager",
        size: 160,
        // Facet values are manager ids (server `projectManagerId`); the cell still shows the name.
        meta: {
          facet: { options: managerOptions, limit: 12 },
          exportValue: (row) => row.handledByName ?? "",
        },
        cell: ({ cell }) => (cell.getValue() as string) || DASH,
      },
      {
        accessorKey: "projectStatus",
        header: "Project Status",
        size: 150,
        // Filter values are project status ids → `projectStatusId`; the cell still shows the name.
        meta: {
          label: "Project Status",
          defaultVisible: true,
          align: "center",
          wrap: false,
          facet: { options: projectStatusOptions },
          exportValue: (row) => row.projectStatus?.name ?? "",
        },
        cell: ({ row }) => {
          const st = row.original.projectStatus;
          return st?.name ? (
            <Badge
              variant="custom"
              dot
              style={{ "--tone": st.color || "var(--muted-foreground)" } as React.CSSProperties}
            >
              {st.name}
            </Badge>
          ) : DASH;
        },
      },
      {
        // Same cell as the Proforma tracker's "Raised on Proformas": the figure, its %, and the bar.
        accessorKey: "workDoneAmount",
        header: "Work Done",
        size: 190,
        enableSorting: false, // not a SQL column — a header click would reorder nothing
        enableColumnFilter: false,
        meta: { exportType: "currency" },
        cell: ({ row }) => {
          const project = row.original;
          if (project.workDonePercent == null) return DASH;
          return (
            <div className="min-w-[150px]">
              <div className="mb-1 flex justify-between">
                {project.workDoneAmount != null ? <Money value={project.workDoneAmount} bold muted={!project.workDoneAmount} /> : <span />}
                <span className="text-[11px] text-muted-foreground">{project.workDonePercent}%</span>
              </div>
              <Progress value={project.workDonePercent} aria-label="Work done on the project" />
            </div>
          );
        },
      },
      {
        // Accessor id stays `paymentStatus` (sort key); filter values are Bill Stage codes → `status`.
        accessorKey: "paymentStatus",
        header: () => <HintHeader title="Bill Stage" hint={STATUS_HINT} />,
        size: 195,
        meta: {
          label: "Bill Stage",
          align: "center",
          wrap: false,
          facet: { options: billStageOptions },
          exportValue: (row) => row.status ?? "",
        },
        cell: ({ row }) => <TrackerStatusCell row={row.original} />,
      },
      {
        accessorKey: "stage",
        header: "Stage",
        size: 120,
        enableSorting: false,
        meta: {
          label: "Stage",
          align: "center",
          wrap: false,
          facet: { options: stageOptions },
          exportValue: (row) => row.stage ?? "",
        },
        cell: ({ row }) => {
          const stage = row.original.stage;
          return stage ? labels.label(stage) || stage : DASH;
        },
      },
      {
        accessorKey: "billPaymentStatus",
        header: "Bill Payment",
        size: 140,
        enableSorting: false,
        meta: {
          label: "Bill Payment",
          align: "center",
          wrap: false,
          facet: { options: billPaymentOptions },
          exportValue: (row) => row.billPaymentStatus ?? "",
        },
        cell: ({ row }) => {
          const code = row.original.billPaymentStatus;
          return code ? labels.label(code) || code : DASH;
        },
      },
      {
        accessorKey: "followUpManagerName",
        header: "Follow-up Manager",
        size: 160,
        enableColumnFilter: false,
        // ponytail: no follow-up owner in the schema yet. Wire it to the row's
        // `followUpManagerName` the moment the column exists — nothing else changes.
        cell: ({ cell }) => (cell.getValue() as string) || DASH,
      },
      {
        accessorKey: "nextFollowUpDate",
        header: "Next Follow-up",
        size: 145,
        enableColumnFilter: false,
        meta: { wrap: false },
        cell: ({ cell }) => {
          const v = cell.getValue() as string | null;
          return v ? formatDate(v) : DASH;
        },
      },
      {
        accessorKey: "poValue",
        header: "PO Value",
        size: 170,
        enableColumnFilter: false,
        meta: { exportType: "currency" },
        // The amount exists only once the PO is approved (the server sends null before that).
        // Until then the cell says where the PO stands — "PO Pending" — as a chip in the colour
        // configured for that status in Leads → Configure, the same source the lead form's
        // dropdown uses. A name with no configured colour gets the neutral chip.
        cell: ({ row }) => {
          const project = row.original;
          if (project.poApproved) return <Money value={project.poValue} bold />;
          return poChip(project.poStatus);
        },
        footer: () => <Money value={totals?.poValue} bold />,
      },
      {
        accessorKey: "totalBilled",
        header: "Total Billed",
        size: 150,
        enableColumnFilter: false,
        meta: { exportType: "currency" },
        cell: ({ cell }) => <Money value={cell.getValue() as number} bold />,
        footer: () => <Money value={totals?.totalBilled} bold />,
      },
      {
        accessorKey: "notBilledAmount",
        header: "Total Not Billed",
        size: 150,
        enableColumnFilter: false,
        meta: { exportType: "currency" },
        cell: ({ cell }) => <Money value={cell.getValue() as number} bold />,
        footer: () => <Money value={totals?.notBilledAmount} bold />,
      },
      {
        accessorKey: "receivedAmount",
        header: "Total Received",
        size: 150,
        enableColumnFilter: false,
        meta: { exportType: "currency" },
        cell: ({ cell }) => <Money value={cell.getValue() as number} tone="success" />,
        footer: () => <Money value={totals?.receivedAmount} tone="success" />,
      },
      {
        accessorKey: "pendingAmount",
        header: "Total Pending",
        size: 165,
        enableColumnFilter: false,
        meta: { exportType: "currency" },
        footer: () => (
          <Money
            value={totals?.pendingAmount}
            bold
            tone={totals?.pendingAmount && totals.pendingAmount > 0 ? "danger" : undefined}
          />
        ),
        cell: ({ row }) => {
          const project = row.original;
          // Just the amount: the "% of PO" line under it was noise in a column of figures.
          return (
            <Money
              value={project.pendingAmount}
              bold
              tone={project.pendingAmount && project.pendingAmount > 0 ? "danger" : undefined}
            />
          );
        },
      },
      {
        accessorKey: "lastPaymentAt",
        header: "Last Payment Date",
        size: 145,
        enableColumnFilter: false,
        meta: { wrap: false },
        cell: ({ cell }) => {
          const v = cell.getValue() as string | null;
          return v ? formatDate(v) : DASH;
        },
      },
      {
        accessorKey: "lastPaymentAmount",
        header: "Last Payment Amount",
        size: 165,
        enableColumnFilter: false,
        meta: { exportType: "currency" },
        cell: ({ cell }) => <Money value={cell.getValue() as number} tone="success" />,
      },
      {
        // The latest issued bill's face value — the old Bill Amount column, renamed.
        id: "billAmount",
        accessorFn: (row) => row.bill?.amount ?? null,
        header: "Current Bill Value",
        size: 165,
        enableColumnFilter: false,
        meta: { exportType: "currency" },
        cell: ({ cell }) => <Money value={cell.getValue() as number | null} />,
      },
      {
        accessorKey: "expectedThisMonth",
        header: () => <HintHeader title="Expected Payment This Month" hint={EXPECTED_HINT} />,
        size: 190,
        enableColumnFilter: false,
        meta: { label: "Expected Payment This Month", exportType: "currency" },
        cell: ({ cell }) => <Money value={cell.getValue() as number} />,
        footer: () => <Money value={totals?.expectedThisMonth} bold />,
      },
    ],
    // onNote/onTasks only set page state; their identity changing doesn't change what a cell renders.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [poChip, totals, billStageOptions, stageOptions, billPaymentOptions, managerOptions, projectStatusOptions, labels],
  );

  return (
    <>
      {dialogs}
      <DataTable
        caption="Billing Tracker"
        data={projects}
        columns={columns}
        getRowId={(r) => r.leadId}
        // V4: fresh prefs bucket — a saved column order outranks the code's, so
        // changed columns would never reach existing users.
        stateKey="BillingProjectOverviewV6"
        loading={isLoading}
        searchPlaceholder="Search project number, name or client…"
        initialSorting={[{ id: "projectNumber", desc: true }]}
        // The server owns paging, sort, search and column filters. `onColumnFiltersChange`
        // keeps the Filters control on while `rowCount` is set (kit opt-in for server tables).
        globalFilter={search}
        onGlobalFilterChange={setSearch}
        columnFilters={columnFilters}
        onColumnFiltersChange={setColumnFilters}
        sorting={sorting}
        onSortingChange={setSorting}
        rowCount={total}
        pagination={pagination}
        onPaginationChange={setPagination}
        virtualized
        virtualMaxHeight="700px"
        groupableColumns={false}
        // The PROJECT view (/project/:id), not the lead view — every row here is a
        // project, and the lead path opens the same record with the lead tab set.
        // Clicks inside Action controls are skipped by DataTable's fromControl.
        onRowClick={(project) => navigate(`/project/${project.leadId}?tab=billing`)}
        rowLabel={(p) => p.projectNumber ?? p.projectName ?? "Open project"}
        /*
         * Soft tint + left edge from bill stage (Configure colour), falling back to PO state.
         * Stage is what this sheet is about; PO accent remains when nothing has been billed yet.
         */
        rowTone={(project) => {
          const stageTone = labels.tone(project.status);
          if (stageTone) return stageTone;
          if (project.poApproved) return "success";
          if (project.poStatus) return "warning";
          return undefined;
        }}
      />
    </>
  );
};

export default BillingTrackerPage;
