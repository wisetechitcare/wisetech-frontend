import { useCallback, useEffect, useState } from 'react';

import { FormDialog } from '@/ds/patterns/form-dialog';
import { Skeleton } from '@/ds/ui/skeleton';
import { AddAgendaItemsDialog } from './AddAgendaItemsDialog';
import { SiteReportPanel } from './SiteReportPanel';
import { MomPanel } from './tabs/MeetingsAgendaHubTab';

import { MeetingRecordKind } from '@app/modules/common/components/meeting-actions';
import { toast } from '@/ds/ui/sonner';
import { getMeetingRecords, type MeetingRecords } from '@services/meetingAgendaMom';
import { apiErrorMessage } from '@utils/apiError';

interface MeetingRecordsDialogProps {
  meetingId: string;
  kind: MeetingRecordKind;
  onClose: () => void;
}

/** Matches the server's `assertCanManageMom` refusal. */
const RECORDS_DENIED =
  'Only the meeting organizer, a manager of its project, or someone with Write access to Meetings can change the agenda and minutes.';

const close = (onClose: () => void) => (open: boolean) => { if (!open) onClose(); };

/**
 * A meeting's agenda, minutes or site report, opened in place from the calendar's ⋯ menu:
 * the same editors the Meetings → Agenda page uses, without leaving the calendar.
 */
export default function MeetingRecordsDialog({ meetingId, kind, onClose }: MeetingRecordsDialogProps) {
  const [records, setRecords] = useState<MeetingRecords | null>(null);
  const onError = useCallback((message: string) => { toast.error(message); }, []);
  const reload = useCallback(async () => setRecords(await getMeetingRecords(meetingId)), [meetingId]);

  useEffect(() => {
    if (kind === MeetingRecordKind.REPORT) return;
    let live = true;
    getMeetingRecords(meetingId)
      .then((r) => {
        if (!live) return;
        const allowed = kind === MeetingRecordKind.AGENDA ? r.permissions?.canEditAgenda : r.permissions?.canEditMom;
        if (!allowed) {
          toast.warning(RECORDS_DENIED);
          onClose();
          return;
        }
        setRecords(r);
      })
      .catch((e) => {
        if (!live) return;
        toast.error(apiErrorMessage(e, 'Could not load the meeting'));
        onClose();
      });
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- load once per meeting
  }, [meetingId, kind]);

  if (kind === MeetingRecordKind.REPORT) {
    // Preview, download, upload and edit, as on the visit's own tab; the editor opens full screen over it.
    return (
      <FormDialog open onOpenChange={close(onClose)} title="Site Report" size="lg" modal={false}>
        <SiteReportPanel meetingId={meetingId} />
      </FormDialog>
    );
  }

  if (kind === MeetingRecordKind.AGENDA) {
    return (
      <AddAgendaItemsDialog
        open
        meetingId={meetingId}
        projectId={records?.meeting?.projectId ?? null}
        existingItems={records?.items ?? []}
        description={records?.meeting?.title}
        loading={!records}
        onClose={onClose}
        onSaved={() => { toast.success('Agenda items added'); }}
        onError={onError}
      />
    );
  }

  return (
    <FormDialog
      open
      onOpenChange={close(onClose)}
      title="Minutes Of Meeting"
      description={records?.meeting?.title}
      size="2xl"
      // Assignee and status pickers are MUI: their lists portal outside the dialog.
      modal={false}
    >
      {records ? (
        <MomPanel
          meetingId={meetingId}
          meeting={records.meeting}
          items={records.items}
          minutes={records.minutes}
          canEdit={!!records.permissions?.canEditMom}
          canExport={!!records.permissions?.canExportPdf}
          onRefresh={reload}
          onPatchItem={(_id, itemId, patch) => setRecords((r) => r && {
            ...r,
            items: r.items.map((it) => (it.id === itemId ? { ...it, ...patch } : it)),
          })}
          onError={onError}
          startEditing
        />
      ) : (
        <div className="grid gap-3">
          <Skeleton className="h-16 w-full rounded-xl" />
          <Skeleton className="h-40 w-full rounded-xl" />
        </div>
      )}
    </FormDialog>
  );
}
