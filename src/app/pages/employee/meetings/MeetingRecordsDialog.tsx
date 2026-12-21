import { Suspense, lazy, useCallback, useEffect, useState } from 'react';

import { FormDialog } from '@/ds/patterns/form-dialog';
import { AddAgendaItemsDialog } from './AddAgendaItemsDialog';
import { SiteReportPanel } from './SiteReportPanel';
import { MomPanel, momDocNoDisplay } from './tabs/MeetingsAgendaHubTab';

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

const MomPdfPreviewDialog = lazy(() => import('./MomPdfPreviewDialog'));

const close = (onClose: () => void) => (open: boolean) => { if (!open) onClose(); };

/**
 * A meeting's agenda, minutes or site report, opened in place from the calendar's ⋯ menu:
 * the same editors the Meetings → Agenda page uses, without leaving the calendar.
 */
export default function MeetingRecordsDialog({ meetingId, kind, onClose }: MeetingRecordsDialogProps) {
  const [records, setRecords] = useState<MeetingRecords | null>(null);
  // MoM opens as its PDF first; Edit switches to the editor.
  const [editingMom, setEditingMom] = useState<boolean>(false);
  const onError = useCallback((message: string) => { toast.error(message); }, []);
  const reload = useCallback(async () => setRecords(await getMeetingRecords(meetingId)), [meetingId]);

  useEffect(() => {
    if (kind === MeetingRecordKind.REPORT) return;
    let live = true;
    getMeetingRecords(meetingId)
      .then((r) => {
        if (!live) return;
        const allowed = kind === MeetingRecordKind.AGENDA
          ? r.permissions?.canEditAgenda
          : r.permissions?.canEditMom || (r.minutes && r.permissions?.canExportPdf);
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

  // Open nothing until loaded, so the dialog doesn't swap from skeleton to preview mid-open.
  if (!records) return null;

  // Nothing to preview until minutes exist: go straight to the editor.
  if (kind === MeetingRecordKind.MOM && records.minutes && records.permissions?.canExportPdf && !editingMom) {
    return (
      <Suspense fallback={null}>
        <MomPdfPreviewDialog
          meetingId={meetingId}
          fileName={`${records.minutes.documentNo || 'minutes-of-meeting'}.pdf`}
          documentNo={momDocNoDisplay(records.minutes.documentNo)}
          onClose={onClose}
          onEdit={records.permissions?.canEditMom ? () => setEditingMom(true) : undefined}
        />
      </Suspense>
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
    </FormDialog>
  );
}
