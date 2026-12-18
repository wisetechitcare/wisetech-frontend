import type { ColumnFiltersState } from "@tanstack/react-table";
import dayjs from "dayjs";
import { useState } from "react";

import { MeetingPlace, MeetingProject } from "./MeetingCard";
import { MeetingStatusFilter } from "./MeetingStatusFilter";
import { MeetingActionsMenu, MeetingActionsRow } from "@/app/modules/common/components/MeetingActionsMenu";
import { textColumn } from "@/app/modules/common/components/table/columns";
import { useIsMobile } from "@/ds/hooks/use-mobile";
import { Badge } from "@/ds/ui/badge";
import { type ColumnDef, DataTable } from "@/ds/patterns/data-table";
import { DataTableExport } from "@/ds/patterns/data-table-export";

import {
  type MeetingActionHandlers, type MeetingActionKey, meetingActionBlocks, MeetingRecordKind,
} from "@/app/modules/common/components/meeting-actions";
import { toast } from "@/ds/ui/sonner";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/ds/ui/tooltip";
import { meetingWhere, modeOfExisting } from "@/lib/utils/meetings/meeting-modes";
import type { LifecycleColors } from "@/lib/constants/meetings/meeting-colors";
import { cn } from "@/lib/utils";
import {
  isAwaitingTime, isCancelled, isHeld, MEETING_STATUS_META, type MeetingRow, MeetingStatus, meetingStatusesOf,
} from "@/lib/utils/meetings/meeting-row";
import { formatDate, formatTime } from "@/utils/dateFormats";

const SHOWN_NAMES = 3;
const STATUS_COL_ID = "status";
/** Fits the longest status on one line; two stack. */
const STATUS_COL_W = 160;
/** Four record icons and the ⋯ menu, plus padding; with the attendance answer in front of them. */
const ACTIONS_COL_W = 190;
const ACTIONS_WITH_ATTENDANCE_COL_W = 370;

interface NamesProps {
  names?: string[];
}

function Names({ names = [] }: NamesProps) {
  if (!names.length) return <span className="text-muted-foreground">—</span>;
  const hiddenCount = names.length - SHOWN_NAMES;
  return (
    <span title={names.join(", ")}>
      {names.slice(0, SHOWN_NAMES).join(", ")}
      {hiddenCount > 0 && <span className="font-medium text-muted-foreground"> +{hiddenCount} more</span>}
    </span>
  );
}

/** A pending status opens the form that clears it; tasks come from the minutes. */
const STATUS_ACTION: Partial<Record<MeetingStatus, MeetingActionKey>> = {
  [MeetingStatus.TIME_PENDING]: "logTime",
  [MeetingStatus.AGENDA_PENDING]: "agenda",
  [MeetingStatus.MOM_PENDING]: "mom",
  [MeetingStatus.TASKS_PENDING]: "mom",
};

const WHEN_COLUMNS: ColumnDef<MeetingRow>[] = [
  {
    accessorKey: "startDate",
    header: "Date",
    meta: { exportValue: (m: MeetingRow) => `${formatDate(m.startDate)}, ${dayjs(m.startDate).format("dddd")}` },
    cell: ({ row: { original: m } }) => (
      <>
        <div className="font-semibold">{formatDate(m.startDate)}</div>
        <div className="text-xs text-muted-foreground">{dayjs(m.startDate).format("dddd")}</div>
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
  meta: { exportValue: (m: MeetingRow) => [m.projectName || "Not linked", m.projectNumber].filter(Boolean).join(" · ") },
  cell: ({ row: { original: m } }) =>
    m.projectName ? (
      <>
        <MeetingProject meeting={m} />
        {m.projectNumber && <div className="text-xs text-muted-foreground">{m.projectNumber}</div>}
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
    cell: ({ row }) => <div className="max-w-56"><MeetingPlace meeting={row.original} /></div>,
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

interface MeetingsTableProps extends MeetingActionHandlers<MeetingRow> {
  meetings: MeetingRow[];
  viewerEmployeeId?: string;
  stateColors: LifecycleColors;
  /** On a project's own tab, where a project column would repeat one value. */
  isProjectTab: boolean;
}

export function MeetingsTable({ meetings, viewerEmployeeId, stateColors, isProjectTab, ...actions }: MeetingsTableProps) {
  // The two tables have different columns, so each keeps its own saved layout.
  const name = isProjectTab ? "Project Meetings" : "My Meetings";
  const isMobile = useIsMobile();
  const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([]);
  const pickedStatuses = columnFilters.find((f) => f.id === STATUS_COL_ID)?.value;
  const pickStatuses = (next: string[]) => setColumnFilters((prev) => [
    ...prev.filter((f) => f.id !== STATUS_COL_ID),
    ...(next.length ? [{ id: STATUS_COL_ID, value: next }] : []),
  ]);

  const columns: ColumnDef<MeetingRow>[] = [
    ...WHEN_COLUMNS,
    ...(isProjectTab ? [] : [PROJECT_COLUMN]),
    {
      accessorKey: "title",
      header: "Meeting",
      cell: ({ row: { original: m } }) => (
        <div className="flex max-w-72 flex-col items-start gap-1">
          <span className={cn("font-semibold", isCancelled(m) && "text-muted-foreground line-through")}>{m.title}</span>
          {isCancelled(m) && m.cancelReason && <span className="text-xs text-muted-foreground">Reason: {m.cancelReason}</span>}
          {m.description && (
            <span className="line-clamp-1 text-xs text-muted-foreground" title={m.description}>{m.description}</span>
          )}
        </div>
      ),
    },
    textColumn<MeetingRow>({
      id: STATUS_COL_ID,
      header: "Status",
      text: (m) => meetingStatusesOf(m, viewerEmployeeId).map((status) => MEETING_STATUS_META[status].label),
      options: "rows",
      fallback: "—",
      minSize: STATUS_COL_W,
      cell: ({ row }) => {
        const m = row.original;
        const statuses = meetingStatusesOf(m, viewerEmployeeId);
        if (!statuses.length) return "—";
        const blocks = meetingActionBlocks(m, viewerEmployeeId, actions);
        const run: Partial<Record<MeetingActionKey, () => void>> = {
          logTime: () => actions.onLogTime?.(m),
          agenda: () => actions.onRecords?.(m, MeetingRecordKind.AGENDA),
          // MoM and task statuses come from the minutes, so a site visit opens its MoM too, not the site report.
          mom: () => actions.onRecords?.(m, MeetingRecordKind.MOM),
        };
        return (
          <div data-slot="meeting-statuses" className="flex flex-col items-start gap-1">
            {statuses.map((status) => {
              const { label, variant } = MEETING_STATUS_META[status];
              const key = STATUS_ACTION[status];
              const badge = <Badge variant={variant} dot={variant !== "neutral"}>{label}</Badge>;
              if (!key || !run[key]) return <span key={status}>{badge}</span>;
              const reason = blocks[key];
              return (
                <Tooltip key={status}>
                  <TooltipTrigger
                    render={
                      <button
                        type="button"
                        aria-label={reason ? `${label}: ${reason}` : `Open ${label}`}
                        aria-disabled={reason ? true : undefined}
                        className={cn(
                          "cursor-pointer rounded-full transition hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                          reason && "cursor-not-allowed opacity-60",
                        )}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (reason) toast.warning(reason);
                          else run[key]?.();
                        }}
                      />
                    }
                  >
                    {badge}
                  </TooltipTrigger>
                  <TooltipContent>{reason ?? `Open ${label}`}</TooltipContent>
                </Tooltip>
              );
            })}
          </div>
        );
      },
    }),
    ...PLACE_AND_PEOPLE_COLUMNS,
    {
      // Its own id on desktop: widths are remembered per id, and one saved for the ⋯ would clip the buttons.
      id: isMobile ? "actions" : "rowActions",
      header: "Actions",
      enableSorting: false,
      minSize: isMobile ? undefined : actions.onAttendance ? ACTIONS_WITH_ATTENDANCE_COL_W : ACTIONS_COL_W,
      meta: { export: false, pin: isMobile ? undefined : "end" },
      cell: ({ row }) => {
        const Actions = isMobile ? MeetingActionsMenu : MeetingActionsRow;
        return <Actions meeting={row.original} viewerEmployeeId={viewerEmployeeId} {...actions} />;
      },
    },
  ];

  const rowTone = (m: MeetingRow) => {
    if (isCancelled(m)) return stateColors.cancelled;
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
      filters={
        <MeetingStatusFilter
          statuses={meetings.flatMap((m) => meetingStatusesOf(m, viewerEmployeeId))}
          value={Array.isArray(pickedStatuses) ? pickedStatuses : []}
          onValueChange={pickStatuses}
        />
      }
      toolbar={(ctx) => <DataTableExport columns={columns} ctx={ctx} filename={name} />}
    />
  );
}
