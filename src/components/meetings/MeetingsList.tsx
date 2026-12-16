// The Calendar / Table switch is off for now. Uncomment every "TABLE VIEW" part in this file to bring it back.
// TABLE VIEW: import { CalendarDays, CalendarPlus, Table2, VideoOff } from "lucide-react";
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";

// TABLE VIEW: import { MeetingsTable } from "./MeetingsTable";
import { ProjectMeetingAnalytics } from "./ProjectMeetingAnalytics";
import Button from "@/components/common/button/Button";
import { EmptyState } from "@/ds/patterns/empty-state";
// TABLE VIEW: import { SectionHeader } from "@/ds/patterns/section-header";
import { toast } from "@/ds/ui/sonner";
import { Spinner } from "@/ds/ui/spinner";
// TABLE VIEW: import { ToggleGroup, ToggleGroupItem } from "@/ds/ui/toggle-group";

import { type MeetingActionHandlers, MeetingRecordKind } from "@/app/modules/common/components/meeting-actions";
import { ButtonVariant } from "@/components/common/button/button-variants";
import { useMeetingAppearance } from "@/hooks/meetings/use-meeting-appearance";
// TABLE VIEW: also import meetingCountLabel.
import { type MeetingRow, MeetingsMode } from "@/lib/utils/meetings/meeting-row";
import { getMeetingsByContact, getMeetingsByEmployee, getMeetingsByProject } from "@/services/employee";
import { apiErrorMessage } from "@/utils/apiError";

const MeetingsCalendar = lazy(() => import("./MeetingsCalendar"));
// Loaded on first use: it brings the Agenda page's editors.
const MeetingRecordsDialog = lazy(() => import("@/app/pages/employee/meetings/MeetingRecordsDialog"));

/* TABLE VIEW
enum MeetingsLayout {
  CALENDAR = "calendar",
  TABLE = "table",
}
*/

const FETCHERS = {
  [MeetingsMode.PROJECT]: getMeetingsByProject,
  [MeetingsMode.CONTACT]: getMeetingsByContact,
  [MeetingsMode.EMPLOYEE]: (employeeId: string) => getMeetingsByEmployee(employeeId, { includeAbsent: true }),
};

/* TABLE VIEW
const EMPTY_HINTS: Record<MeetingsMode, string> = {
  [MeetingsMode.PROJECT]: "Meetings created for this project from the Calendar will appear here.",
  [MeetingsMode.CONTACT]: "Meetings where this contact is an external participant will appear here.",
  [MeetingsMode.EMPLOYEE]: "Meetings this employee organizes or attends will appear here.",
};
*/

const loader = <div className="flex justify-center py-10"><Spinner className="size-8 text-primary" /></div>;

interface MeetingsListProps extends Omit<MeetingActionHandlers<MeetingRow>, "onRecords"> {
  mode: MeetingsMode;
  /** The project, contact or employee whose meetings are listed. */
  targetId: string;
  viewerEmployeeId?: string;
  /** Opens on this day (`YYYY-MM-DD`), and follows it when it changes. */
  focusDate?: string;
  /** Bump to load the meetings again. */
  reloadToken?: number;
  /** Receives the start time when a half day or a time slot was picked. */
  onCreate?: (startIso?: string) => void;
  onReschedule?: (meeting: MeetingRow, next: { startDate: string; endDate: string }) => void;
}

/** A project's, contact's or employee's meetings. A missing handler hides or blocks its action. */
export default function MeetingsList({
  mode, targetId, viewerEmployeeId, focusDate, reloadToken, onCreate, onReschedule, ...actions
}: MeetingsListProps) {
  const [meetings, setMeetings] = useState<MeetingRow[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState<number>(0);
  // TABLE VIEW: const [layout, setLayout] = useState<MeetingsLayout>(MeetingsLayout.CALENDAR);
  const [searchParams, setSearchParams] = useSearchParams();
  const { halfColors, halfLabels, stateColors } = useMeetingAppearance();
  const loadedFor = useRef<string | null>(null);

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
  }, [mode, targetId, reloadToken, retryCount]);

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
    onRecords: (meeting, kind) => setRecords({ meetingId: meeting.id, kind }),
  };

  return (
    <div className="flex flex-col gap-4">
      {mode === MeetingsMode.PROJECT && (
        <ProjectMeetingAnalytics projectId={targetId} reloadToken={reloadToken} stateColors={stateColors} />
      )}

      {/* TABLE VIEW
      <ToggleGroup
        aria-label="View"
        variant="outline"
        spacing={0}
        className="ms-auto"
        value={[layout]}
        onValueChange={([next]) => next && setLayout(next as MeetingsLayout)}
      >
        <ToggleGroupItem value={MeetingsLayout.CALENDAR}><CalendarDays aria-hidden /> Calendar</ToggleGroupItem>
        <ToggleGroupItem value={MeetingsLayout.TABLE}><Table2 aria-hidden /> Table</ToggleGroupItem>
      </ToggleGroup>
      {layout === MeetingsLayout.TABLE && (
        <>
          <SectionHeader
            title="Meetings"
            description={meetingCountLabel(meetings.length)}
            action={onCreate && (
              <Button startIcon={<CalendarPlus aria-hidden />} onClick={() => onCreate()}>Schedule meeting</Button>
            )}
          />
          {meetings.length ? (
            <MeetingsTable
              meetings={meetings}
              viewerEmployeeId={viewerEmployeeId}
              stateColors={stateColors}
              isProjectTab={mode === MeetingsMode.PROJECT}
              {...handlers}
            />
          ) : (
            <EmptyState icon={<VideoOff />} title="No meetings yet" description={EMPTY_HINTS[mode]} />
          )}
        </>
      )}
      Then show the calendar below only for MeetingsLayout.CALENDAR. */}
      <Suspense fallback={loader}>
        <MeetingsCalendar
          meetings={meetings}
          viewerEmployeeId={viewerEmployeeId}
          ownerId={mode === MeetingsMode.EMPLOYEE ? targetId : undefined}
          focusDate={focusDate}
          onCreate={onCreate}
          onReschedule={onReschedule}
          halfColors={halfColors}
          halfLabels={halfLabels}
          stateColors={stateColors}
          {...handlers}
        />
      </Suspense>

      {recordKind && recordsMeetingId && (
        <Suspense fallback={null}>
          <MeetingRecordsDialog meetingId={recordsMeetingId} kind={recordKind} onClose={() => setRecords()} />
        </Suspense>
      )}
    </div>
  );
}
