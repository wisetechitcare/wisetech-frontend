import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useSelector } from 'react-redux';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Download, Eye, FilePlus2, FileText, ImagePlus, PencilLine, Trash2, Upload } from 'lucide-react';
import type { RootState } from '@redux/store';
import { Button } from '@/ds/ui/button';
import { Badge } from '@/ds/ui/badge';
import { Skeleton } from '@/ds/ui/skeleton';
import { EmptyState } from '@/ds/patterns/empty-state';
import { EntityCard } from '@/ds/patterns/entity-card';
import { AutoGrid } from '@/ds/patterns/auto-grid';
import { DocumentEditor } from '@modules/document-editor';
import { toast, confirmDialog } from '@app/modules/common/components/ui';
import DocumentPreviewModal from '@pages/employee/reimbursement/components/DocumentPreviewModal';
import { openDocument, reviseDocument, foldDocument } from '@services/documents';
import { SiteReportPreviewDialog, downloadSiteReport } from './SiteReportPreviewDialog';
import { customConfirmation } from '@utils/modal';
import { getSiteReport, saveSiteReportScans, deleteSiteReport, type SiteReportScan } from '@services/meetingAgendaMom';
import { uploadUserAsset } from '@services/uploader';
import { validateDocumentFile, DOCUMENT_ACCEPT, DOCUMENT_HINT } from '@utils/fileValidation';
import { apiErrorMessage } from '@utils/apiError';
import { siteVisitReportProfile } from './siteVisitReportProfile';

/**
 * The Site Report tab of a site visit: a report typed into the shared Document Editor (kind SITE_VISIT_REPORT), or
 * an uploaded photo/scan/PDF of the paper copy — or both. Each shows as a file tile; the sheet only opens in the
 * preview. Uploads are tagged with the report version they belong to (OCR training pairs — docs/ocr/OCR_ROADMAP.md).
 */
export function SiteReportPanel({ meetingId }: { meetingId: string }) {
  const queryClient = useQueryClient();
  const userId = useSelector((s: RootState) => (s as any)?.auth?.currentUser?.id || (s as any)?.employee?.currentEmployee?.userId || '');
  const infoKey = ['site-report', meetingId];
  const info = useQuery({ queryKey: infoKey, queryFn: () => getSiteReport(meetingId) });
  const documentId = info.data?.document?.id ?? null;
  const isDraft = info.data?.document?.status === 'DRAFT';
  const publishedVersionId = info.data?.document?.publishedVersionId ?? null;
  const hasPublished = !!publishedVersionId;
  const [previewReport, setPreviewReport] = useState(false);
  const [previewScan, setPreviewScan] = useState<SiteReportScan | null>(null);
  // Plain edit-and-save: one Save button; leaving unsaved asks first. A report saved before asks the app's usual
  // Save Revision / Update Only before it writes anything.
  const profile = useMemo(() => ({
    ...siteVisitReportProfile(meetingId, info.data?.visitNo),
    saveOnly: true,
    confirmSave: hasPublished
      ? async () => {
        const mode = await customConfirmation('Save Revision', 'Update Only', {
          title: 'Update Site Visit Report',
          noun: 'this report',
        });
        return mode === 'cancelled' ? null : mode;
      }
      : undefined,
  }), [meetingId, hasPublished, info.data?.visitNo]);
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const canEdit = !!info.data?.canEdit;
  const refresh = () => queryClient.invalidateQueries({ queryKey: infoKey });
  const editorOpen = !!documentId && editing && canEdit;
  // The app behind the full-screen editor must not scroll along with it.
  useEffect(() => {
    if (!editorOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, [editorOpen]);

  const run = async (label: string, fn: () => Promise<unknown>, failTitle: string) => {
    setBusy(label);
    try {
      await fn();
    } catch (e) {
      void toast({ icon: 'error', title: failTitle, text: apiErrorMessage(e) });
    } finally {
      setBusy(null);
    }
  };

  const create = () => run('create', async () => {
    await openDocument({ kind: 'SITE_VISIT_REPORT', subjectType: 'Meetings', subjectId: meetingId });
    await refresh();
    setEditing(true);
  }, 'Could not create the report');

  /** Edit: a saved report opens a working copy; how it is kept is decided when it is saved. */
  const edit = () => run('edit', async () => {
    setPreviewReport(false);
    if (!isDraft) {
      await reviseDocument(documentId!, 'Edited from the site visit');
      await refresh();
    }
    setEditing(true);
  }, 'Could not open the report for editing');

  // Self-healing: a working copy only exists while the editor is open. One left behind (a reload or a closed tab
  // mid-edit) is thrown away, so the saved report always stands and there is no "unsaved changes" state to manage.
  const healing = useRef(false);
  useEffect(() => {
    if (editing || !canEdit || !isDraft || !hasPublished || !documentId || healing.current) return;
    healing.current = true;
    foldDocument(documentId, 'discard')
      .then(() => refresh())
      .catch(() => undefined)
      .finally(() => { healing.current = false; });
  }, [editing, canEdit, isDraft, hasPublished, documentId]);

  /**
   * Saved in the editor. `saveMode` is the answer to Save Revision / Update Only (asked before saving, see the
   * profile below): Update Only folds the save into the current revision — same R-number, no extra history.
   */
  const afterSave = async (saveMode?: string) => {
    // Hold off self-healing until the fold lands, or it races this call (and could discard the save).
    healing.current = true;
    setEditing(false);
    try {
      if (saveMode === 'updateOnly') {
        await run('fold', () => foldDocument(documentId!, 'update'), 'Could not update the report');
      }
      await refresh();
      await queryClient.invalidateQueries({ queryKey: ['site-report-doc', documentId] });
    } finally {
      healing.current = false;
    }
  };

  /** Left the editor without saving (after confirming): the working copy of a saved report is thrown away. */
  const afterLeave = async () => {
    healing.current = true;
    setEditing(false);
    try {
      if (hasPublished && isDraft) {
        await run('discard', () => foldDocument(documentId!, 'discard'), 'Could not discard the changes');
      }
      await refresh();
    } finally {
      healing.current = false;
    }
  };

  /** Always the newest saved version. */
  const download = () => run('pdf', () => downloadSiteReport(documentId!, publishedVersionId), 'Could not download the PDF');

  const scans = info.data?.scans ?? [];
  /** For good: every revision and its PDFs go, and the visit can start a fresh report. Uploads stay. */
  const removeReport = async () => {
    const yes = await confirmDialog({
      title: 'Delete the site report?',
      text: 'The report, all its revisions and their PDFs are deleted permanently. This cannot be undone. Uploaded attachments are kept.',
      confirmText: 'Delete report',
      danger: true,
    });
    if (!yes) return;
    await run('delete', async () => {
      await deleteSiteReport(meetingId);
      setPreviewReport(false);
      await refresh();
      // The project's Site Visits table reads the same report.
      await queryClient.invalidateQueries({ queryKey: ['project-site-visits'] });
      void toast({ icon: 'success', title: 'Site report deleted' });
    }, 'Could not delete the report');
  };

  const removeScan = async (scan: SiteReportScan) => {
    const yes = await confirmDialog({
      title: 'Remove attachment?',
      text: `${scan.fileName} will be removed from this site visit.`,
      confirmText: 'Remove',
      danger: true,
    });
    if (!yes) return;
    await run('scans', async () => {
      await saveSiteReportScans(meetingId, scans.filter((s) => s !== scan));
      await refresh();
    }, 'Could not remove the attachment');
  };

  const addScans = async (files: FileList | null) => {
    if (!files?.length) return;
    for (const file of Array.from(files)) {
      const problem = validateDocumentFile(file);
      if (problem) { void toast({ icon: 'error', title: file.name, text: problem }); return; }
    }
    await run('upload', async () => {
      const added: SiteReportScan[] = [];
      for (const file of Array.from(files)) {
        const form = new FormData();
        form.append('file', file);
        const result = await uploadUserAsset(form, userId, undefined, 'site-report-scans');
        const url = result?.data?.path || result?.path || '';
        if (!url) throw new Error('The upload did not return a location');
        added.push({
          url, fileName: file.name, mime: file.type || null,
          // Pairs the photo with the report version it was typed into (OCR training data).
          documentId, versionId: info.data?.document?.currentVersionId ?? null,
        });
      }
      await saveSiteReportScans(meetingId, [...scans, ...added]);
      await refresh();
    }, 'Upload failed');
    if (fileRef.current) fileRef.current.value = '';
  };

  if (info.isLoading) return <Skeleton className="h-64 w-full rounded-xl" />;
  if (info.isError) {
    return <EmptyState title="Could not load the site report" description={apiErrorMessage(info.error)} />;
  }

  // Draft being edited: the shared editor, full screen (same embedding billing uses).
  if (editorOpen) {
    // Portalled to <body>: inside the page, an ancestor's transform/overflow made "fixed" stop covering the
    // screen, so the app behind showed and scrolled.
    return createPortal(
      <div role="dialog" aria-modal="true" aria-label="Edit site visit report" className="fixed inset-0 z-(--z-modal) overflow-y-auto overscroll-contain bg-background">
        <DocumentEditor
          profile={profile}
          documentId={documentId}
          onBack={() => { void afterLeave(); }}
          onPublished={(_id, saveMode) => { void afterSave(saveMode); }}
        />
      </div>,
      document.body,
    );
  }

  const doc = info.data?.document;
  const visitLine = info.data?.visitNo ? `Visit No. ${info.data.visitNo}` : undefined;
  const pickFile = () => fileRef.current?.click();
  const isEmpty = !doc && scans.length === 0;

  return (
    // min-w-0 all the way down: a grid item otherwise grows to the page's full width and crops its contents.
    <section className="grid min-w-0 gap-4 rounded-2xl border border-border bg-card p-3 sm:p-4">
      <input ref={fileRef} type="file" accept={DOCUMENT_ACCEPT} multiple hidden onChange={(e) => void addScans(e.target.files)} />
      <div className="flex flex-wrap items-center gap-2">
        <div className="min-w-0">
          <h3 className="text-base font-semibold">Site Report</h3>
          <p className="text-sm text-muted-foreground">Create the report here, or upload a photo or scan of the paper copy.</p>
        </div>
        {canEdit && !isEmpty && (
          <div className="flex w-full gap-2 sm:ml-auto sm:w-auto">
            {!doc && (
              <Button size="sm" variant="outline" className="flex-1 sm:flex-none" loading={busy === 'create'} onClick={create}>
                <FilePlus2 data-icon="inline-start" /> Create site report
              </Button>
            )}
            <Button size="sm" variant="outline" className="flex-1 sm:flex-none" loading={busy === 'upload'} onClick={pickFile}>
              <Upload data-icon="inline-start" /> Upload attachment
            </Button>
          </div>
        )}
      </div>

      {isEmpty ? (
        canEdit ? (
          <div className="grid gap-4 sm:grid-cols-2">
            <EntityCard
              title="Create site report"
              description="Fill in the observations, the services table and the sign-offs on the digital sheet."
              icon={<FilePlus2 />}
              onOpen={create}
              disabled={!!busy}
            />
            <EntityCard
              title="Upload attachment"
              tone="info"
              description={`Already filled in on paper? Upload a photo or scan of it. ${DOCUMENT_HINT}.`}
              icon={<ImagePlus />}
              onOpen={pickFile}
              disabled={!!busy}
            />
          </div>
        ) : (
          <EmptyState title="No site report yet" description="The organizer or a project manager adds the report." />
        )
      ) : (
        <AutoGrid min={260} max={380}>
          {doc && (
            <EntityCard
              title="Site visit report"
              subtitle={visitLine}
              icon={<FileText />}
              status={<Badge variant="outline">{hasPublished ? `R${doc.publishedRevision ?? 0}` : 'Not saved yet'}</Badge>}
              meta="Created in the app"
              onOpen={hasPublished ? () => setPreviewReport(true) : undefined}
              openLabel="Preview site visit report"
              actions={(
                <div className="flex w-full flex-wrap gap-2">
                  {hasPublished && (
                    <Button size="sm" variant="outline" onClick={() => setPreviewReport(true)}>
                      <Eye data-icon="inline-start" /> Preview
                    </Button>
                  )}
                  {canEdit && (
                    <Button size="sm" variant="outline" loading={busy === 'edit'} onClick={edit}>
                      <PencilLine data-icon="inline-start" /> {hasPublished ? 'Edit' : 'Continue editing'}
                    </Button>
                  )}
                  {hasPublished && (
                    <Button size="sm" variant="outline" loading={busy === 'pdf'} onClick={download}>
                      <Download data-icon="inline-start" /> Download
                    </Button>
                  )}
                  {canEdit && (
                    <Button
                      size="icon-sm" variant="tinted" className="ml-auto [--tint:var(--cta-danger)]"
                      aria-label="Delete site visit report" title="Delete report"
                      loading={busy === 'delete'} onClick={() => void removeReport()}
                    >
                      <Trash2 />
                    </Button>
                  )}
                </div>
              )}
            />
          )}
          {scans.map((s, i) => (
            <EntityCard
              key={`${s.url}-${i}`}
              title={s.fileName}
              tone="info"
              icon={<ImagePlus />}
              meta={s.mime === 'application/pdf' ? 'Uploaded PDF' : 'Uploaded image'}
              onOpen={() => setPreviewScan(s)}
              openLabel={`Preview ${s.fileName}`}
              actions={(
                <div className="flex w-full flex-wrap items-center gap-2">
                  <Button size="sm" variant="outline" onClick={() => setPreviewScan(s)}>
                    <Eye data-icon="inline-start" /> Preview
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => window.open(s.url, '_blank', 'noopener')}>
                    <Download data-icon="inline-start" /> Download
                  </Button>
                  {canEdit && (
                    <Button
                      size="icon-sm" variant="tinted" className="ml-auto [--tint:var(--cta-danger)]"
                      aria-label={`Remove ${s.fileName}`} disabled={busy === 'scans'}
                      onClick={() => void removeScan(s)}
                    >
                      <Trash2 />
                    </Button>
                  )}
                </div>
              )}
            >
              {s.mime?.startsWith('image/') && (
                <img src={s.url} alt={s.fileName} loading="lazy" className="h-40 w-full rounded-xl bg-muted object-cover" />
              )}
            </EntityCard>
          ))}
        </AutoGrid>
      )}

      <SiteReportPreviewDialog
        documentId={hasPublished ? documentId : null}
        versionId={publishedVersionId}
        visitNo={info.data?.visitNo}
        open={previewReport}
        onOpenChange={setPreviewReport}
        onEdit={canEdit ? edit : undefined}
        editing={busy === 'edit'}
      />

      {previewScan && (
        <DocumentPreviewModal url={previewScan.url} title={previewScan.fileName} onClose={() => setPreviewScan(null)} />
      )}
    </section>
  );
}

