import type { ColumnFiltersState } from "@tanstack/react-table";
import dayjs from "dayjs";
import { type ReactNode, useState } from "react";

import { MeetingPlace, MeetingProject } from "./MeetingCard";
import { MeetingStatusFilter } from "./MeetingStatusFilter";
import {
  MeetingActionsMenu,
  MeetingActionsRow,
  MeetingAttendanceAnswer,
} from "@/app/modules/common/components/MeetingActionsMenu";
import { textColumn } from "@/app/modules/common/components/table/columns";
import { useIsMobile } from "@/ds/hooks/use-mobile";
import { Badge } from "@/ds/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/ds/ui/dropdown-menu";
import { type ColumnDef, DataTable } from "@/ds/patterns/data-table";
import { DataTableExport } from "@/ds/patterns/data-table-export";

import {
  canManageMeetingRow,
  MEETING_MANAGE_DENIED,
  type MeetingActionHandlers,
  type MeetingActionKey,
  meetingActionBlocks,
  MeetingRecordKind,
  viewerAttendanceOf,
} from "@/app/modules/common/components/meeting-actions";
import { toast } from "@/ds/ui/sonner";
import {
  meetingWhere,
  modeOfExisting,
} from "@/lib/utils/meetings/meeting-modes";
import type { LifecycleColors } from "@/lib/constants/meetings/meeting-colors";
import { cn } from "@/lib/utils";
import {
  isAwaitingTime,
  isCancelled,
  isHeld,
  logStatusOf,
  MEETING_STATUS_META,
  MeetingNaKind,
  type MeetingRow,
  MeetingStatus,
  meetingStatusesOf,
  recordsStatusOf,
  tasksStatusOf,
} from "@/lib/utils/meetings/meeting-row";
import { formatDate, formatTime } from "@/utils/dateFormats";

const SHOWN_NAMES = 3;
const STATUS_COL_ID = "status";
/** Fits the longest status on one line. */
const STATUS_COL_W = 150;
/** Fits the Present / Absent answer that stands in for the timesheet status. */
const TIMESHEET_WITH_ATTENDANCE_COL_W = 190;
/** Four record icons and the ⋯ menu, plus padding. */
const ACTIONS_COL_W = 190;

interface NamesProps {
  names?: string[];
}

function Names({ names = [] }: NamesProps) {
  if (!names.length) return <span className="text-muted-foreground">—</span>;
  const hiddenCount = names.length - SHOWN_NAMES;
  return (
    <span title={names.join(", ")}>
      {names.slice(0, SHOWN_NAMES).join(", ")}
      {hiddenCount > 0 && (
        <span className="font-medium text-muted-foreground">
          {" "}
          +{hiddenCount} more
        </span>
      )}
    </span>
  );
}

/** A pending status opens the form that clears it; tasks come from the minutes. */
const STATUS_ACTION: Partial<Record<MeetingStatus, MeetingActionKey>> = {
  [MeetingStatus.TIME_PENDING]: "logTime",
  [MeetingStatus.AGENDA_PENDING]: "agenda",
  [MeetingStatus.MOM_PENDING]: "mom",
  [MeetingStatus.REPORT_PENDING]: "mom",
  [MeetingStatus.TASKS_PENDING]: "mom",
};

const WHEN_COLUMNS: ColumnDef<MeetingRow>[] = [
  {
    accessorKey: "startDate",
    header: "Date",
    meta: {
      exportValue: (m: MeetingRow) =>
        `${formatDate(m.startDate)}, ${dayjs(m.startDate).format("dddd")}`,
    },
    cell: ({ row: { original: m } }) => (
      <>
        <div className="font-semibold">{formatDate(m.startDate)}</div>
        <div className="text-xs text-muted-foreground">
          {dayjs(m.startDate).format("dddd")}
        </div>
      </>
    ),
  },
  // Not sortable: as text, 1 PM comes before 9 AM. The date column sorts by date and time.
  {
    id: "time",
    header: "Time",
    enableSorting: false,
    accessorFn: (m) => `${formatTime(m.startDate)} - ${formatTime(m.endDate)}`,
  },
];

const PROJECT_COLUMN: ColumnDef<MeetingRow> = {
  id: "project",
  header: "Project",
  accessorFn: (m) => m.projectName || "",
  meta: {
    exportValue: (m: MeetingRow) =>
      [m.projectName || "Not linked", m.projectNumber]
        .filter(Boolean)
        .join(" · "),
  },
  cell: ({ row: { original: m } }) =>
    m.projectName ? (
      <>
        <MeetingProject meeting={m} />
        {m.projectNumber && (
          <div className="text-xs text-muted-foreground">{m.projectNumber}</div>
        )}
      </>
    ) : (
      <span className="text-muted-foreground">Not linked</span>
    ),
};

const PLACE_AND_PEOPLE_COLUMNS: ColumnDef<MeetingRow>[] = [
  {
    id: "mode",
    header: "Mode",
    accessorFn: (m) => meetingWhere(modeOfExisting(m), m.location),
    cell: ({ row }) => (
      <div className="max-w-56">
        <MeetingPlace meeting={row.original} />
      </div>
    ),
  },
  { accessorKey: "organizerName", header: "Organizer" },
  {
    id: "participants",
    header: "Team Members",
    accessorFn: (m) => (m.participantNames ?? []).join(", "),
    cell: ({ row }) => <Names names={row.original.participantNames} />,
  },
  {
    id: "externals",
    header: "External Participants",
    accessorFn: (m) => (m.externalParticipantNames ?? []).join(", "),
    cell: ({ row }) => <Names names={row.original.externalParticipantNames} />,
  },
];

interface StatusColumnSpec {
  id: string;
  label: string;
  kind: MeetingNaKind;
  statusOf: (m: MeetingRow) => MeetingStatus | null;
  /** Shown in place of the status badge when it gives something. */
  override?: (m: MeetingRow) => ReactNode;
  minSize?: number;
}


interface MeetingsTableProps extends MeetingActionHandlers<MeetingRow> {
  meetings: MeetingRow[];
  viewerEmployeeId?: string;
  stateColors: LifecycleColors;
  /** On a project's own tab, where a project column would repeat one value. */
  isProjectTab: boolean;
  /** The organizer marks a pending status N/A, or clears it. */
  onNotApplicable?: (
    m: MeetingRow,
    kind: MeetingNaKind,
    notApplicable: boolean,
  ) => void;
}

export function MeetingsTable({
  meetings,
  viewerEmployeeId,
  stateColors,
  isProjectTab,
  onNotApplicable,
  ...actions
}: MeetingsTableProps) {
  // The two tables have different columns, so each keeps its own saved layout.
  const name = isProjectTab ? "Project Meetings" : "My Meetings";
  const isMobile = useIsMobile();
  const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([]);
  const labelsOf = (m: MeetingRow) =>
    meetingStatusesOf(m, viewerEmployeeId).map((st) => MEETING_STATUS_META[st].label);
  // The toolbar Status filter is a table filter on a hidden column holding both statuses,
  // so it combines with search and the column filters like any other.
  const pickedStatuses = columnFilters.find((f) => f.id === STATUS_COL_ID)?.value;
  const pickStatuses = (next: string[]) => setColumnFilters((prev) => [
    ...prev.filter((f) => f.id !== STATUS_COL_ID),
    ...(next.length ? [{ id: STATUS_COL_ID, value: next }] : []),
  ]);
  const statusFilterColumn = textColumn<MeetingRow>({
    id: STATUS_COL_ID,
    header: "Status",
    text: labelsOf,
    options: "rows",
    meta: { exportOnly: true, export: false },
  });

  const statusCell = (m: MeetingRow, { kind, statusOf }: StatusColumnSpec) => {
    const status = statusOf(m);
    if (!status) return "—";
    const { label: statusLabel, variant } = MEETING_STATUS_META[status];
    const badge = (
      <Badge variant={variant} dot={variant !== "neutral"}>
        {statusLabel}
      </Badge>
    );
    const isNa = status === MeetingStatus.NOT_APPLICABLE;
    const canMarkNa =
      !!onNotApplicable &&
      status !== MeetingStatus.CANCELLED &&
      canManageMeetingRow(m, viewerEmployeeId);
    const key = STATUS_ACTION[status];
    const run: Partial<Record<MeetingActionKey, () => void>> = {
      logTime: () => actions.onLogTime?.(m),
      agenda: () => actions.onRecords?.(m, MeetingRecordKind.AGENDA),
      // Task lines live in the minutes; a pending site report opens the report itself.
      mom: () => actions.onRecords?.(
        m,
        status === MeetingStatus.REPORT_PENDING ? MeetingRecordKind.REPORT
          : status === MeetingStatus.TASKS_PENDING || status === MeetingStatus.TASKS_ASSIGNED ? MeetingRecordKind.MOM_EDIT
          : MeetingRecordKind.MOM,
      ),
    };
    const open =
      key && actions[key === "logTime" ? "onLogTime" : "onRecords"]
        ? run[key]
        : undefined;
    const canOfferNa = !!onNotApplicable && status !== MeetingStatus.CANCELLED;
    if (!open && !canOfferNa) return badge;
    const reason = key
      ? meetingActionBlocks(m, viewerEmployeeId, actions)[key]
      : undefined;
    return (
      <DropdownMenu>
        <DropdownMenuTrigger
          aria-label={`${statusLabel}: change`}
          className="cursor-pointer rounded-full transition hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          onClick={(e) => e.stopPropagation()}
        >
          {badge}
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="start"
          className="w-auto min-w-40"
          onClick={(e) => e.stopPropagation()}
        >
          {open && (
            <DropdownMenuItem
              onClick={() => (reason ? toast.warning(reason) : open())}
            >
              Open {statusLabel}
            </DropdownMenuItem>
          )}
          {canOfferNa && (
            <DropdownMenuItem
              disabled={!canMarkNa}
              title={canMarkNa ? undefined : MEETING_MANAGE_DENIED}
              onClick={() => onNotApplicable?.(m, kind, !isNa)}
            >
              {isNa ? "Clear N/A" : "Mark as N/A"}
            </DropdownMenuItem>
          )}
          {canOfferNa && !canMarkNa && (
            <p className="max-w-56 px-2 py-1 text-xs text-muted-foreground">{MEETING_MANAGE_DENIED}</p>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    );
  };

  const statusColumn = (spec: StatusColumnSpec) => {
    const { id, label, statusOf, override, minSize = STATUS_COL_W } = spec;
    return {
      ...textColumn<MeetingRow>({
        id,
        header: label,
        text: (m) => {
          const status = statusOf(m);
          return status ? MEETING_STATUS_META[status].label : "";
        },
        options: "rows",
        fallback: "—",
        minSize,
        cell: ({ row }) => override?.(row.original) || statusCell(row.original, spec),
      }),
      // The menus and export read `meta.label`, which keeps the one-line name.
      header: label,
    } as ColumnDef<MeetingRow>;
  };

  const columns: ColumnDef<MeetingRow>[] = [
    ...WHEN_COLUMNS,
    ...(isProjectTab ? [] : [PROJECT_COLUMN]),
    {
      accessorKey: "title",
      header: "Meeting",
      cell: ({ row: { original: m } }) => (
        <div className="flex max-w-72 flex-col items-start gap-1">
          <span
            className={cn(
              "font-semibold",
              isCancelled(m) && "text-muted-foreground line-through",
            )}
          >
            {m.title}
          </span>
          {isCancelled(m) && m.cancelReason && (
            <span className="text-xs text-muted-foreground">
              Reason: {m.cancelReason}
            </span>
          )}
          {m.description && (
            <span
              className="line-clamp-1 text-xs text-muted-foreground"
              title={m.description}
            >
              {m.description}
            </span>
          )}
        </div>
      ),
    },
    statusColumn({
      id: "timesheetStatus",
      label: "Timesheet",
      kind: MeetingNaKind.LOG,
      statusOf: (m) => logStatusOf(m, viewerEmployeeId),
      // The touch menu answers attendance with its own slider, so the buttons are for pointers only.
      ...(actions.onAttendance && !isMobile && {
        minSize: TIMESHEET_WITH_ATTENDANCE_COL_W,
        override: (m: MeetingRow) => viewerAttendanceOf(m, viewerEmployeeId) && (
          <MeetingAttendanceAnswer meeting={m} viewerEmployeeId={viewerEmployeeId} {...actions} />
        ),
      }),
    }),
    statusColumn({
      id: "recordsStatus",
      label: "Records",
      kind: MeetingNaKind.MOM,
      statusOf: recordsStatusOf,
    }),
    statusColumn({
      id: "tasksStatus",
      label: "Tasks",
      kind: MeetingNaKind.TASK,
      statusOf: tasksStatusOf,
    }),
    statusFilterColumn,
    ...PLACE_AND_PEOPLE_COLUMNS,
    {
      // Its own id on desktop: widths are remembered per id, and one saved for the ⋯ would clip the buttons.
      id: isMobile ? "actions" : "rowActions",
      header: "Actions",
      enableSorting: false,
      minSize: isMobile ? undefined : ACTIONS_COL_W,
      meta: { export: false, pin: isMobile ? undefined : "end" },
      cell: ({ row }) => {
        const Actions = isMobile ? MeetingActionsMenu : MeetingActionsRow;
        return (
          <Actions
            meeting={row.original}
            viewerEmployeeId={viewerEmployeeId}
            {...actions}
          />
        );
      },
    },
  ];

  const rowTone = (m: MeetingRow) => {
    if (isCancelled(m)) return stateColors.cancelled;
    if (m.logNotApplicable || m.momNotApplicable || m.taskNotApplicable) return stateColors.notApplicable;
    if (isAwaitingTime(m)) return stateColors.awaiting;
    return isHeld(m) ? stateColors.held : undefined;
  };

  return (
    <DataTable
      caption="Meetings"
      stateKey={name}
      columns={columns}
      data={meetings}
      getRowId={(m) => m.id}
      groupableColumns={false}
      rowTone={rowTone}
      columnFilters={columnFilters}
      onColumnFiltersChange={setColumnFilters}
      filters={(ctx) => (
        <MeetingStatusFilter
          available={meetings.flatMap((m) => meetingStatusesOf(m, viewerEmployeeId))}
          statuses={ctx.rows.flatMap((m) => meetingStatusesOf(m, viewerEmployeeId))}
          value={Array.isArray(pickedStatuses) ? pickedStatuses : []}
          onValueChange={pickStatuses}
        />
      )}
      toolbar={(ctx) => (
        <DataTableExport columns={columns} ctx={ctx} filename={name} />
      )}
    />
  );
}
