import { VideoOff } from "lucide-react";
import { lazy, type ReactNode, Suspense, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { useSearchParams } from "react-router-dom";

import { MeetingsHeaderActions } from "./MeetingsHeaderActions";
import { MeetingsTable } from "./MeetingsTable";
import { ProjectMeetingAnalytics } from "./ProjectMeetingAnalytics";
import Button from "@/components/common/button/Button";
import { EmptyState } from "@/ds/patterns/empty-state";
import { SectionHeader } from "@/ds/patterns/section-header";
import { toast } from "@/ds/ui/sonner";
import { Spinner } from "@/ds/ui/spinner";

import { type MeetingActionHandlers, MeetingRecordKind } from "@/app/modules/common/components/meeting-actions";
import { ButtonVariant } from "@/components/common/button/button-variants";
import { useMeetingAppearance } from "@/hooks/meetings/use-meeting-appearance";
import {
  meetingCountLabel, MeetingNaKind, type MeetingRow, MeetingsLayout, MeetingsMode, MeetingStatus, recordsStatusOf,
} from "@/lib/utils/meetings/meeting-row";
import {
  getMeetingsByContact, getMeetingsByEmployee, getMeetingsByProject, setMeetingNotApplicable,
} from "@/services/employee";
import { apiErrorMessage } from "@/utils/apiError";

const NA_FIELD = {
  [MeetingNaKind.LOG]: "logNotApplicable",
  [MeetingNaKind.MOM]: "momNotApplicable",
  [MeetingNaKind.TASK]: "taskNotApplicable",
} as const;

const MeetingsCalendar = lazy(() => import("./MeetingsCalendar"));
// Loaded on first use: it brings the Agenda page's editors.
const MeetingRecordsDialog = lazy(() => import("@/app/pages/employee/meetings/MeetingRecordsDialog"));

const FETCHERS = {
  [MeetingsMode.PROJECT]: getMeetingsByProject,
  [MeetingsMode.CONTACT]: getMeetingsByContact,
  [MeetingsMode.EMPLOYEE]: (employeeId: string) => getMeetingsByEmployee(employeeId, { includeAbsent: true }),
};

const EMPTY_HINTS: Record<MeetingsMode, string> = {
  [MeetingsMode.PROJECT]: "Meetings created for this project from the Calendar will appear here.",
  [MeetingsMode.CONTACT]: "Meetings where this contact is an external participant will appear here.",
  [MeetingsMode.EMPLOYEE]: "Meetings this employee organizes or attends will appear here.",
};

const loader = <div className="flex justify-center py-10"><Spinner className="size-8 text-primary" /></div>;

interface MeetingsListProps extends Omit<MeetingActionHandlers<MeetingRow>, "onRecords"> {
  mode: MeetingsMode;
  /** The project, contact or employee whose meetings are listed. */
  targetId: string;
  viewerEmployeeId?: string;
  /** Opens on this day (`YYYY-MM-DD`), and follows it when it changes. */
  focusDate?: string;
  /** Opens this meeting of `focusDate`. */
  focusMeetingId?: string;
  /** Bump to load the meetings again. */
  reloadToken?: number;
  /** Receives the start time when a half day or a time slot was picked. */
  onCreate?: (startIso?: string) => void;
  onReschedule?: (meeting: MeetingRow, next: { startDate: string; endDate: string }) => void;
  /** Shows only this view, without the Calendar / Table switch. */
  fixedLayout?: MeetingsLayout;
  /** More buttons for the header, before the view switch. */
  headerExtra?: ReactNode;
}

/** A project's, contact's or employee's meetings. A missing handler hides or blocks its action. */
export default function MeetingsList({
  mode, targetId, viewerEmployeeId, focusDate, focusMeetingId, reloadToken, onCreate, onReschedule, fixedLayout, headerExtra, ...actions
}: MeetingsListProps) {
  const [meetings, setMeetings] = useState<MeetingRow[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState<number>(0);
  // An agenda or minutes just written changes a meeting's status, so closing that dialog refetches.
  const [recordsSaved, setRecordsSaved] = useState<number>(0);
  const [chosenLayout, setLayout] = useState<MeetingsLayout>(MeetingsLayout.CALENDAR);
  const layout = fixedLayout ?? chosenLayout;
  const [searchParams, setSearchParams] = useSearchParams();
  const { halfColors, halfLabels, stateColors } = useMeetingAppearance();
  const loadedFor = useRef<string | null>(null);
  const viewSwitchRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!targetId) return;
    let isStale = false;
    const key = `${mode}:${targetId}`;
    // Loading the same list again keeps it on screen, so the open day and month stay.
    const isReload = loadedFor.current === key;
    if (!isReload) setIsLoading(true);

    const load = async () => {
      let message = "Could not load the meetings.";
      let isError = true;
      try {
        const response = await FETCHERS[mode](targetId);
        if (!response?.hasError) {
          isError = false;
          if (!isStale) {
            setMeetings(response?.data || []);
            loadedFor.current = key;
          }
        }
      } catch (error) {
        message = apiErrorMessage(error, message);
      } finally {
        if (!isStale) {
          if (isError && isReload) toast.error(message);
          setLoadError(isError && !isReload ? message : null);
          setIsLoading(false);
        }
      }
    };
    void load();

    return () => {
      isStale = true;
    };
  }, [mode, targetId, reloadToken, retryCount, recordsSaved]);

  // In the URL, so a refresh reopens the dialog.
  const recordKind = Object.values(MeetingRecordKind).find((kind) => kind === searchParams.get("records"));
  const recordsMeetingId = searchParams.get("recordsMeeting");
  const setRecords = (next?: { meetingId: string; kind: MeetingRecordKind }) =>
    setSearchParams((previous) => {
      const params = new URLSearchParams(previous);
      // A closed site report may have left its editor flagged, and the menu always opens the report itself.
      ["edit", "records", "recordsMeeting"].forEach((name) => params.delete(name));
      if (next) {
        params.set("records", next.kind);
        params.set("recordsMeeting", next.meetingId);
      }
      return params;
    }, { replace: true });

  if (isLoading) return loader;
  if (loadError) {
    return (
      <EmptyState
        variant="error"
        title="Couldn't load the meetings"
        description={loadError}
        action={<Button variant={ButtonVariant.OUTLINE} onClick={() => setRetryCount((count) => count + 1)}>Try again</Button>}
      />
    );
  }

  const handlers: MeetingActionHandlers<MeetingRow> = {
    ...actions,
    // Only a finalized MoM opens as a preview; any other goes straight to the editor.
    onRecords: (meeting, kind) => setRecords({
      meetingId: meeting.id,
      kind: kind === MeetingRecordKind.MOM && recordsStatusOf(meeting) !== MeetingStatus.MOM_DONE ? MeetingRecordKind.MOM_EDIT : kind,
    }),
  };

  const markNotApplicable = async (meeting: MeetingRow, kind: MeetingNaKind, notApplicable: boolean) => {
    if (!viewerEmployeeId) return;
    const field = NA_FIELD[kind];
    const patch = (value: boolean) =>
      setMeetings((rows) => rows.map((row) => (row.id === meeting.id ? { ...row, [field]: value } : row)));
    patch(notApplicable);
    try {
      const response = await setMeetingNotApplicable(meeting.id, viewerEmployeeId, kind, notApplicable);
      toast.success(response?.message || (notApplicable ? "Marked N/A" : "N/A cleared"));
    } catch (error) {
      patch(!notApplicable);
      toast.error(apiErrorMessage(error, "Could not update the status."));
    }
  };

  const changeLayout = (next: MeetingsLayout) => {
    flushSync(() => setLayout(next));
    // The pressed button left with its header, so the same one in the new header takes the focus.
    viewSwitchRef.current?.querySelector<HTMLElement>('[aria-pressed="true"]')?.focus();
  };

  const isTable = layout === MeetingsLayout.TABLE;
  const headerActions = (
    <>
    {headerExtra}
    <MeetingsHeaderActions
      viewSwitchRef={viewSwitchRef}
      layout={layout}
      onLayoutChange={fixedLayout ? undefined : changeLayout}
      onCreate={onCreate}
    />
    </>
  );

  return (
    <div className="flex flex-col gap-4">
      {mode === MeetingsMode.PROJECT && (
        <ProjectMeetingAnalytics projectId={targetId} reloadToken={reloadToken} stateColors={stateColors} />
      )}

      {/* Hidden, not removed, so the month, view and filter are still there after the table. */}
      {fixedLayout !== MeetingsLayout.TABLE && (
      <div hidden={isTable}>
        <Suspense fallback={loader}>
          <MeetingsCalendar
            meetings={meetings}
            viewerEmployeeId={viewerEmployeeId}
            ownerId={mode === MeetingsMode.EMPLOYEE ? targetId : undefined}
            focusDate={focusDate}
            focusMeetingId={focusMeetingId}
            onCreate={onCreate}
            onReschedule={onReschedule}
            halfColors={halfColors}
            halfLabels={halfLabels}
            stateColors={stateColors}
            headerActions={!isTable && headerActions}
            {...handlers}
          />
        </Suspense>
      </div>
      )}
      {isTable && (
        <>
          <SectionHeader
            title="Meetings"
            description={meetingCountLabel(meetings.length)}
            action={<div className="flex flex-wrap items-center gap-2">{headerActions}</div>}
          />
          {meetings.length ? (
            <MeetingsTable
              meetings={meetings}
              viewerEmployeeId={viewerEmployeeId}
              stateColors={stateColors}
              isProjectTab={mode === MeetingsMode.PROJECT}
              onNotApplicable={markNotApplicable}
              {...handlers}
            />
          ) : (
            <EmptyState icon={<VideoOff />} title="No meetings yet" description={EMPTY_HINTS[mode]} />
          )}
        </>
      )}

      {recordKind && recordsMeetingId && (
        <Suspense fallback={null}>
          <MeetingRecordsDialog meetingId={recordsMeetingId} kind={recordKind} onClose={() => { setRecords(); setRecordsSaved((n) => n + 1); }} />
        </Suspense>
      )}
    </div>
  );
}
