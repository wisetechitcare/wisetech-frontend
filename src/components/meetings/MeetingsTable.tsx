import dayjs from "dayjs";

import { MeetingPlace, MeetingProject } from "./MeetingCard";
import { MeetingStateBadge } from "./MeetingMarks";
import { MeetingActionsMenu } from "@/app/modules/common/components/MeetingActionsMenu";
import { type ColumnDef, DataTable } from "@/ds/patterns/data-table";
import { DataTableExport } from "@/ds/patterns/data-table-export";

import type { MeetingActionHandlers } from "@/app/modules/common/components/meeting-actions";
import { meetingWhere, modeOfExisting } from "@/lib/utils/meetings/meeting-modes";
import type { LifecycleColors } from "@/lib/constants/meetings/meeting-colors";
import { cn } from "@/lib/utils";
import { isAwaitingTime, isCancelled, isHeld, type MeetingRow } from "@/lib/utils/meetings/meeting-row";
import { formatDate, formatTime } from "@/utils/dateFormats";

const SHOWN_NAMES = 3;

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

  const columns: ColumnDef<MeetingRow>[] = [
    ...WHEN_COLUMNS,
    ...(isProjectTab ? [] : [PROJECT_COLUMN]),
    {
      accessorKey: "title",
      header: "Meeting",
      meta: {
        exportValue: (m: MeetingRow) =>
          `${m.title}${isCancelled(m) ? " (Cancelled)" : isAwaitingTime(m) ? " (Awaiting timesheets)" : ""}`,
      },
      cell: ({ row: { original: m } }) => (
        <div className="flex max-w-72 flex-col items-start gap-1">
          <span className={cn("font-semibold", isCancelled(m) && "text-muted-foreground line-through")}>{m.title}</span>
          {isCancelled(m) && <MeetingStateBadge label="Cancelled" color={stateColors.cancelled} />}
          {isAwaitingTime(m) && <MeetingStateBadge label="Awaiting Timesheets" color={stateColors.awaiting} />}
          {isCancelled(m) && m.cancelReason && <span className="text-xs text-muted-foreground">Reason: {m.cancelReason}</span>}
          {m.description && (
            <span className="line-clamp-1 text-xs text-muted-foreground" title={m.description}>{m.description}</span>
          )}
        </div>
      ),
    },
    ...PLACE_AND_PEOPLE_COLUMNS,
    {
      id: "actions",
      header: "Actions",
      enableSorting: false,
      cell: ({ row }) => <MeetingActionsMenu meeting={row.original} viewerEmployeeId={viewerEmployeeId} {...actions} />,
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
      toolbar={(ctx) => <DataTableExport columns={columns} ctx={ctx} filename={name} />}
    />
  );
}
