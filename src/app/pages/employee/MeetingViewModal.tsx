import { RootState } from "@redux/store";
import { fetchAllEmployees, getMeetings } from "@services/employee";
import dayjs from "dayjs";
import { CalendarDays, Copy, MapPin, Video } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import CopyToClipboard from "react-copy-to-clipboard";
import { useSelector } from "react-redux";

import { FormDialog, FormDialogActions } from "@/ds/patterns/form-dialog";
import { Button } from "@/ds/ui/button";
import { Spinner } from "@/ds/ui/spinner";

import MeetingDialog from "./MeetingDialog";
import { useEventBus } from "@hooks/useEventBus";
import { EVENT_KEYS } from "@constants/eventKeys";
import { getTimeTokens } from "@utils/timeFormat";

interface Meetings {
  id: string;
  title: string;
  isOnline: boolean;
  startDate: string;
  endDate: string;
  employeeId: string;
  participants: string[];
  participantNames?: string[];
  externalParticipants?: string[];
  externalParticipantNames?: string[];
  organizerName: string;
  organizerId: string;
  description?: string;
  meetingLink?: string;
  location?: string;
  projectId?: string;
  projectTitle?: string;
}

interface EmployeeUser {
  firstName: string;
  lastName: string;
}

interface Employee {
  id: string;
  users: EmployeeUser;
}

interface MeetingViewModalProps {
  show?: boolean;
  onClose?: () => void;
  meetingId?: string;
}

const MeetingViewModal = ({ show, onClose, meetingId }: MeetingViewModalProps) => {
  const [viewModelMeeting, setViewModelMeeting] = useState<Meetings | null>(null);
  const [copied, setCopied] = useState(false);
  const employeeId = useSelector((state: RootState) => state.employee.currentEmployee?.id);
  const [employees, setEmployees] = useState<Record<string, Employee>>({});
  const [loadingEmployees, setLoadingEmployees] = useState(true);
  const [editingMeeting, setEditingMeeting] = useState<Meetings | null>(null);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);

  const getEmployeeFullName = (employee: Employee | undefined): string => {
    if (!employee || !employee.users) return "Unknown";
    const { firstName, lastName } = employee.users;
    return `${firstName} ${lastName}`.trim();
  };

  const fetchAllEmployeesData = useCallback(async () => {
    try {
      const response = await fetchAllEmployees();
      const empMap: Record<string, Employee> = {};
      response?.data?.employees?.forEach((e: Employee) => (empMap[e.id] = e));
      setEmployees(empMap);
    } catch (err) {
      console.error("Error fetching employees:", err);
    } finally {
      setLoadingEmployees(false);
    }
  }, []);

  const formatMeetingData = useCallback(
    (meeting: Meetings & { participants?: string | string[]; externalParticipants?: string | string[] }): Meetings => {
      const participantIds: string[] =
        typeof meeting.participants === "string"
          ? JSON.parse(meeting.participants)
          : meeting.participants || [];

      const externalParticipantIds: string[] =
        typeof meeting.externalParticipants === "string"
          ? JSON.parse(meeting.externalParticipants)
          : meeting.externalParticipants || [];

      return {
        ...meeting,
        participants: participantIds,
        participantNames: participantIds.map((id: string) => getEmployeeFullName(employees[id])),
        externalParticipants: externalParticipantIds,
        organizerName: getEmployeeFullName(employees[meeting.employeeId]),
      };
    },
    [employees],
  );

  const fetchMeetingById = useCallback(async () => {
    if (!meetingId || !employeeId || loadingEmployees) return;
    try {
      const response = await getMeetings(employeeId);
      const matched = response?.data?.find((m: Meetings) => m.id === meetingId);
      if (matched) {
        setViewModelMeeting(formatMeetingData(matched));
      }
    } catch (err) {
      console.error("Failed to fetch meeting:", err);
    }
  }, [meetingId, employeeId, loadingEmployees, formatMeetingData]);

  useEffect(() => {
    fetchAllEmployeesData();
  }, [fetchAllEmployeesData]);

  useEffect(() => {
    if (Object.keys(employees).length > 0) {
      fetchMeetingById();
    }
  }, [employees, fetchMeetingById]);

  useEventBus(EVENT_KEYS.meetingUpdated, () => {
    fetchMeetingById();
    fetchAllEmployeesData();
  });

  const openLink = () => {
    if (!viewModelMeeting) return;
    if (viewModelMeeting.meetingLink) {
      window.open(viewModelMeeting.meetingLink, "_blank");
    } else if (viewModelMeeting.location) {
      const mapUrl = `https://www.google.com/maps/search/?api=1&query=${viewModelMeeting.location}`;
      window.open(mapUrl, "_blank");
    }
  };

  const canEdit =
    !!viewModelMeeting &&
    (employeeId === viewModelMeeting.organizerId || employeeId === viewModelMeeting.employeeId);
  const linkOrLocation = viewModelMeeting?.meetingLink || viewModelMeeting?.location || "";
  const isJoin = Boolean(viewModelMeeting?.meetingLink?.includes("http"));

  return (
    <>
      <FormDialog
        open={!!show}
        onOpenChange={(open) => {
          if (!open) onClose?.();
        }}
        title={viewModelMeeting?.title || "Meeting"}
        description="Meeting details"
        icon={<CalendarDays aria-hidden />}
        size="default"
        footer={(requestClose) => (
          <FormDialogActions onCancel={requestClose} cancelLabel="Close">
            {viewModelMeeting && (viewModelMeeting.meetingLink || viewModelMeeting.location) ? (
              <Button type="button" onClick={openLink}>
                {isJoin ? (
                  <>
                    <Video aria-hidden className="size-4" />
                    Join
                  </>
                ) : (
                  <>
                    <MapPin aria-hidden className="size-4" />
                    View on map
                  </>
                )}
              </Button>
            ) : null}
            {canEdit ? (
              <Button
                type="button"
                variant="outline"
                disabled={dayjs(viewModelMeeting!.startDate).isBefore(dayjs())}
                onClick={() => {
                  setEditingMeeting(viewModelMeeting);
                  setIsEditModalOpen(true);
                }}
              >
                Edit
              </Button>
            ) : null}
          </FormDialogActions>
        )}
      >
        {viewModelMeeting ? (
          <div className="space-y-4 text-sm">
            <div>
              <p className="mb-0.5 text-muted-foreground">Organizer</p>
              <p className="m-0 font-medium text-foreground">{viewModelMeeting.organizerName}</p>
            </div>

            <div>
              <p className="mb-0.5 text-muted-foreground">Internal Participants (Team)</p>
              <p className="m-0 text-foreground">
                {viewModelMeeting.participantNames?.join(", ") || "None"}
              </p>
            </div>

            {viewModelMeeting.externalParticipants &&
            viewModelMeeting.externalParticipants.length > 0 ? (
              <div>
                <p className="mb-0.5 text-muted-foreground">External Participants (Contacts)</p>
                <p className="m-0 text-foreground">
                  {viewModelMeeting.externalParticipants.join(", ") || "None"}
                </p>
              </div>
            ) : null}

            {viewModelMeeting.projectId ? (
              <div>
                <p className="mb-0.5 text-muted-foreground">Project</p>
                <p className="m-0 text-foreground">
                  {viewModelMeeting.projectTitle || viewModelMeeting.projectId}
                </p>
              </div>
            ) : null}

            <div className="flex flex-wrap gap-6">
              <div>
                <p className="mb-0.5 text-muted-foreground">Start Time</p>
                <p className="m-0 text-foreground">
                  {dayjs(viewModelMeeting.startDate).format(`DD MMM, ${getTimeTokens().TIME}`)}
                </p>
              </div>
              <div>
                <p className="mb-0.5 text-muted-foreground">End Time</p>
                <p className="m-0 text-foreground">
                  {dayjs(viewModelMeeting.endDate).format(`DD MMM, ${getTimeTokens().TIME}`)}
                </p>
              </div>
            </div>

            {linkOrLocation ? (
              <div className="relative rounded-xl border border-border bg-muted/30 p-3.5 pr-24">
                <p className="mb-1 text-muted-foreground">
                  {viewModelMeeting.meetingLink ? "Meeting Link" : "Location"}
                </p>
                <p className="m-0 break-all text-foreground">
                  {linkOrLocation.slice(0, 48)}
                  {linkOrLocation.length > 48 ? "…" : ""}
                </p>
                <CopyToClipboard
                  text={linkOrLocation}
                  onCopy={() => {
                    setCopied(true);
                    setTimeout(() => setCopied(false), 2000);
                  }}
                >
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="absolute top-2.5 right-2"
                  >
                    <Copy aria-hidden className="size-3.5" />
                    {copied ? "Copied!" : "Copy"}
                  </Button>
                </CopyToClipboard>
              </div>
            ) : null}
          </div>
        ) : (
          <div className="flex justify-center py-10">
            <Spinner className="size-6" />
          </div>
        )}
      </FormDialog>

      {/* THE SAME FORM the calendar, the task board and every project page open.
          This used to be `EditMeetingModal` — a second, react-bootstrap edit form over the
          same row, with its own validation and its own idea of the fields. Two forms over
          one table is a standing bet that both get every change, and this one lost it: its
          Online / Offline radio pair could not say HYBRID, so editing a hybrid meeting from
          the dashboard silently demoted it to online. Routing here deletes the duplicate
          rather than teaching it a third value it would only fall behind on again. */}
      <MeetingDialog
        open={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
        onSaved={() => {
          setIsEditModalOpen(false);
          void fetchMeetingById();
        }}
        editing={
          editingMeeting && {
            id: editingMeeting.id,
            title: editingMeeting.title,
            description: editingMeeting.description,
            isOnline: editingMeeting.isOnline,
            meetingMode: (editingMeeting as Meetings & { meetingMode?: string }).meetingMode,
            meetingLink: editingMeeting.meetingLink,
            location: editingMeeting.location,
            startDate: editingMeeting.startDate,
            endDate: editingMeeting.endDate,
            projectId: editingMeeting.projectId,
            participantIds: editingMeeting.participants || [],
            externalParticipantIds: editingMeeting.externalParticipants || [],
          }
        }
      />
    </>
  );
};

export default MeetingViewModal;
