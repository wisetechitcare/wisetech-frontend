import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useSelector } from 'react-redux';
import { useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Download, Eye, FilePlus2, FileText, ImagePlus, PencilLine, Shrink, Trash2, X } from 'lucide-react';

import type { RootState } from '@redux/store';
import { Button } from '@/ds/ui/button';
import { Badge } from '@/ds/ui/badge';
import { Card, CardContent } from '@/ds/ui/card';
import { Checkbox } from '@/ds/ui/checkbox';
import { SortableProvider, mergeVisibleOrder, type SortableDrop } from '@/ds/lib/sortable';
import { Skeleton } from '@/ds/ui/skeleton';
import { IconBox } from '@/ds/patterns/icon-box';
import { EmptyState } from '@/ds/patterns/empty-state';
import { EntityCard } from '@/ds/patterns/entity-card';
import IconButton from '@/components/common/button/IconButton';
import { ButtonSize, ButtonVariant } from '@/components/common/button/button-variants';
import { DocumentEditor } from '@modules/document-editor';
import { toast, confirmDialog } from '@app/modules/common/components/ui';
import DocumentPreviewModal from '@pages/employee/reimbursement/components/DocumentPreviewModal';
import { openDocument, reviseDocument, foldDocument } from '@services/documents';
import { SiteReportPreviewDialog, downloadSiteReport } from './SiteReportPreviewDialog';
import { customConfirmation } from '@utils/modal';
import { getSiteReport, saveSiteReportScans, deleteSiteReport, type SiteReportScan } from '@services/meetingAgendaMom';
import { uploadUserAsset } from '@services/uploader';
import { validateDocumentFile, DOCUMENT_ACCEPT } from '@utils/fileValidation';
import { apiErrorMessage } from '@utils/apiError';
import { siteVisitReportProfile } from './siteVisitReportProfile';

/**
 * The Site Report tab of a site visit: a report typed into the shared Document Editor (kind SITE_VISIT_REPORT), or
 * an uploaded photo/scan/PDF of the paper copy — or both. Each shows as a file tile; the sheet only opens in the
 * preview. Uploads are tagged with the report version they belong to (OCR training pairs — docs/ocr/OCR_ROADMAP.md).
 */
interface SiteReportPanelProps {
  meetingId: string;
}

export function SiteReportPanel({ meetingId }: SiteReportPanelProps) {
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
  const baseProfile = useMemo(() => ({
    ...siteVisitReportProfile(meetingId, info.data?.visitNo, info.data?.services, info.data?.attendees),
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
  }), [meetingId, hasPublished, info.data?.visitNo, info.data?.services, info.data?.attendees]);
  const [params, setParams] = useSearchParams();
  const editing = params.get('edit') === '1';
  const setEditing = useCallback((next: boolean) => {
    setParams((prev) => {
      const p = new URLSearchParams(prev);
      if (next) p.set('edit', '1'); else p.delete('edit');
      return p;
    }, { replace: true });
  }, [setParams]);
  const [busy, setBusy] = useState<string | null>(null);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const fileRef = useRef<HTMLInputElement | null>(null);
  const canEdit = !!info.data?.canEdit;
  const refresh = () => queryClient.invalidateQueries({ queryKey: infoKey });
  // Only a draft is editable: opening on a saved version makes the editor close itself at once.
  const editorOpen = !!documentId && editing && canEdit && isDraft;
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

  // Self-healing, once per meeting when its report first loads: a working copy left behind by a closed tab or a
  // navigation away (no ?edit=1 in the URL) is thrown away, so the saved report always stands. Never reactive —
  // re-running on every state change raced Edit and discarded the copy it had just opened.
  const healedFor = useRef<string | null>(null);
  useEffect(() => {
    if (!info.data || healedFor.current === meetingId) return;
    healedFor.current = meetingId;
    if (editing || !canEdit || !isDraft || !hasPublished || !documentId) return;
    foldDocument(documentId, 'discard').then(() => refresh()).catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- a one-time check per meeting
  }, [info.data, meetingId]);

  /**
   * Saved in the editor. `saveMode` is the answer to Save Revision / Update Only (asked before saving, see the
   * profile below): Update Only folds the save into the current revision — same R-number, no extra history.
   */
  const afterSave = async (saveMode?: string) => {
    setEditing(false);
    if (saveMode === 'updateOnly') {
      await run('fold', () => foldDocument(documentId!, 'update'), 'Could not update the report');
    }
    await refresh();
    await queryClient.invalidateQueries({ queryKey: ['site-report-doc', documentId] });
  };

  /** Left the editor without saving (after confirming): the working copy of a saved report is thrown away. */
  const afterLeave = async () => {
    setEditing(false);
    if (hasPublished && isDraft) {
      await run('discard', () => foldDocument(documentId!, 'discard'), 'Could not discard the changes');
    }
    await refresh();
  };

  /** Always the newest saved version. */
  const download = () => run('pdf', () => downloadSiteReport(documentId!, publishedVersionId), 'Could not download the PDF');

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

  const removeSelected = async () => {
    if (!selected.size) return;
    const yes = await confirmDialog({
      title: `Remove ${selected.size} attachment${selected.size === 1 ? '' : 's'}?`,
      text: 'The selected photos will be removed from this site visit.',
      confirmText: `Remove ${selected.size}`,
      danger: true,
    });
    if (!yes) return;
    await run('scans', async () => {
      await saveSiteReportScans(meetingId, scans.filter((_, i) => !selected.has(i)));
      setSelected(new Set());
      await refresh();
    }, 'Could not remove the attachments');
  };

  const toggleSelect = (index: number) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
  };

  const handleScanDrop = (drop: SortableDrop) => {
    if (drop.unchanged) return;
    const all = scansRef.current;
    const fullIds = all.map((_, i) => String(i));
    const merged = mergeVisibleOrder(fullIds, drop.order);
    const arr = merged.map((id) => all[Number(id)]);
    void run('scans', async () => {
      await saveSiteReportScans(meetingId, arr);
      setSelected(new Set());
      await refresh();
      refreshPageRef.current?.();
    }, 'Could not reorder');
  };
  /** A photo uses the room left on the page when there is enough; this gives it a page of its own instead. */
  const toggleNewPage = (index: number) => run('scans', async () => {
    await saveSiteReportScans(meetingId, scansRef.current.map((s, i) => (i === index ? { ...s, newPage: !s.newPage } : s)));
    await refresh();
    refreshPageRef.current?.();
  }, 'Could not change where the photo goes');
  const scansRef = useRef<SiteReportScan[]>([]);
  scansRef.current = info.data?.scans ?? [];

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

  const editorFileRef = useRef<HTMLInputElement | null>(null);
  const refreshPageRef = useRef<(() => void) | null>(null);

  if (info.isLoading) return <Skeleton className="h-64 w-full rounded-xl" />;
  if (info.isError) {
    return <EmptyState title="Could not load the site report" description={apiErrorMessage(info.error)} />;
  }

  const scans = info.data?.scans ?? [];
  const addScansAndRefresh = async (files: FileList | null) => {
    await addScans(files);
    if (editorFileRef.current) editorFileRef.current.value = '';
    refreshPageRef.current?.();
  };
  const removeScanAndRefresh = async (scan: SiteReportScan) => {
    await removeScan(scan);
    refreshPageRef.current?.();
  };
  const sidebarExtra = (refreshPage: () => void) => {
    refreshPageRef.current = refreshPage;
    const imageScans = scans.filter((s) => s.mime?.startsWith('image/'));
    return (
      <Card variant="panel" className="gap-3 py-3 [--card-spacing:--spacing(3)]">
        <CardContent className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              <IconBox size="sm" tone="brand" className="size-6 rounded-md [&>svg]:size-3.5" icon={<ImagePlus />} />
              <span className="truncate text-sm font-semibold">Attachments</span>
              {imageScans.length > 0 && <Badge variant="secondary">{imageScans.length}</Badge>}
            </div>
            <div className="flex items-center gap-1.5">
              {selected.size > 0 && (
                <Button size="sm" variant="tinted" className="h-7 text-xs [--tint:var(--cta-danger)]" onClick={() => void removeSelected()} disabled={busy === 'scans'}>
                  <Trash2 className="size-3.5" /> Remove {selected.size}
                </Button>
              )}
              {imageScans.length > 1 && (
                <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => setSelected((prev) => prev.size === scans.length ? new Set<number>() : new Set(scans.map((_, i) => i)))}>
                  {selected.size === scans.length ? <><X className="size-3.5" /> Deselect</> : <><Check className="size-3.5" /> Select all</>}
                </Button>
              )}
              <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => editorFileRef.current?.click()}>
                <ImagePlus className="size-3.5" /> Upload
              </Button>
            </div>
          </div>
          <input ref={editorFileRef} type="file" accept={DOCUMENT_ACCEPT} multiple hidden onChange={(e) => void addScansAndRefresh(e.target.files)} />
          {imageScans.length === 0 ? (
            <p className="text-xs text-muted-foreground">No photos yet. Upload images to include them as attachment pages in the report.</p>
          ) : (
            <>
              <p className="text-[11px] text-muted-foreground">Drag to reorder. A photo fills the space left on the page when there is enough, else it goes to the next page.</p>
              <SortableProvider surface="scan-sidebar" axis="x" itemsByContainer={{ scans: imageScans.map((s) => String(scans.indexOf(s))) }} onDrop={handleScanDrop}>
                {(sp) => (
                  <div {...sp.listProps('scans')} className="grid grid-cols-[repeat(auto-fill,minmax(4.5rem,1fr))] gap-2">
                    {imageScans.map((s, i) => {
                      const idx = scans.indexOf(s);
                      const checked = selected.has(idx);
                      return (
                        <div
                          key={`${s.url}-${i}`}
                          {...(imageScans.length > 1 ? sp.itemProps(String(idx), 'scans') : {})}
                          className={`group relative aspect-square cursor-pointer overflow-hidden rounded-lg border bg-muted transition-shadow ${checked ? 'ring-2 ring-primary border-primary' : 'border-border hover:shadow-md'}`}
                          onClick={() => selected.size > 0 ? toggleSelect(idx) : setPreviewScan(s)}
                        >
                          <img src={s.url} alt={s.fileName} loading="lazy" draggable={false} className="size-full object-cover" />
                          <div
                            className={`absolute top-1.5 left-1.5 grid size-6 place-items-center rounded-md bg-background/90 shadow-sm transition-opacity ${checked || selected.size > 0 ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'}`}
                            onClick={(e) => { e.stopPropagation(); toggleSelect(idx); }}
                          >
                            <Checkbox checked={checked} aria-label={`Select ${s.fileName}`} />
                          </div>
                          <IconButton
                            icon={<Shrink className="size-3.5" />}
                            label={s.newPage ? 'Starts a new page — click to use the space left instead' : 'Uses the space left on the page — click to start a new page'}
                            tooltip
                            aria-pressed={!s.newPage}
                            variant={s.newPage ? ButtonVariant.OUTLINE : ButtonVariant.PRIMARY}
                            size={ButtonSize.XS}
                            disabled={busy === 'scans'}
                            onClick={(e) => { e.stopPropagation(); void toggleNewPage(idx); }}
                            className="absolute right-1.5 bottom-1.5 shadow-sm"
                          />
                        </div>
                      );
                    })}
                  </div>
                )}
              </SortableProvider>
            </>
          )}
        </CardContent>
      </Card>
    );
  };
  const profile = { ...baseProfile, sidebarExtra };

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

  return (
    // min-w-0 all the way down: a grid item otherwise grows to the page's full width and crops its contents.
    <section className="grid min-w-0 gap-4 rounded-2xl border border-border bg-card p-3 sm:p-4">
      <input ref={fileRef} type="file" accept={DOCUMENT_ACCEPT} multiple hidden onChange={(e) => void addScans(e.target.files)} />
      <div className="flex flex-wrap items-center gap-2">
        <div className="min-w-0">
          <h3 className="text-base font-semibold">Site Report</h3>
          <p className="text-sm text-muted-foreground">Fill in the observations on the digital sheet. Upload photos to include them in the report.</p>
        </div>
        {/* Once there are photos, their own row carries Upload. */}
        {canEdit && doc && scans.length === 0 && (
          <div className="flex w-full gap-2 sm:ml-auto sm:w-auto">
            <Button size="sm" variant="outline" className="flex-1 sm:flex-none" loading={busy === 'upload'} onClick={pickFile}>
              <ImagePlus data-icon="inline-start" /> Upload Photo
            </Button>
          </div>
        )}
      </div>

      {!doc ? (
        canEdit ? (
          <EntityCard
            title="Create site report"
            description="Fill in the observations, the services table and the sign-offs on the digital sheet. You can also upload photos that will appear in the report."
            icon={<FilePlus2 />}
            onOpen={create}
            disabled={!!busy}
          />
        ) : (
          <EmptyState title="No site report yet" description="The organizer or a project manager adds the report." />
        )
      ) : (
        <div className="grid min-w-0 gap-3">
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
                    <Eye data-icon="inline-start" /> <span className="max-sm:sr-only">Preview</span>
                  </Button>
                )}
                {canEdit && (
                  <Button size="sm" variant="outline" loading={busy === 'edit'} onClick={edit}>
                    <PencilLine data-icon="inline-start" /> <span className="max-sm:sr-only">{hasPublished ? 'Edit' : 'Continue editing'}</span>
                  </Button>
                )}
                {hasPublished && (
                  <Button size="sm" variant="outline" loading={busy === 'pdf'} onClick={download}>
                    <Download data-icon="inline-start" /> <span className="max-sm:sr-only">Download</span>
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
          {scans.length > 0 && (
            <div className="grid min-w-0 gap-2">
              <div className="grid gap-1.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-medium text-muted-foreground">
                    {scans.length} photo{scans.length === 1 ? '' : 's'}
                  </p>
                  {canEdit && (
                    <div className="flex items-center gap-1.5">
                      {selected.size > 0 && (
                        <Button size="sm" variant="tinted" className="h-7 text-xs [--tint:var(--cta-danger)]" onClick={() => void removeSelected()} disabled={busy === 'scans'}>
                          <Trash2 className="size-3.5" /> <span className="max-sm:sr-only">Remove</span> {selected.size}
                        </Button>
                      )}
                      {scans.length > 1 && (
                        <Button
                          size="sm" variant="outline" className="h-7 text-xs"
                          onClick={() => setSelected((prev) => prev.size === scans.length ? new Set() : new Set(scans.map((_, i) => i)))}
                        >
                          {selected.size === scans.length ? (
                            <><X className="size-3.5" /> <span className="max-sm:sr-only">Deselect</span></>
                          ) : (
                            <><Check className="size-3.5" /> <span className="max-sm:sr-only">Select all</span></>
                          )}
                        </Button>
                      )}
                      <Button size="sm" variant="outline" className="h-7 text-xs" loading={busy === 'upload'} onClick={pickFile}>
                        <ImagePlus className="size-3.5" /> <span className="max-sm:sr-only">Upload</span>
                      </Button>
                    </div>
                  )}
                </div>
              </div>
              <div className="grid grid-cols-[repeat(auto-fill,minmax(6.5rem,1fr))] gap-2 sm:grid-cols-[repeat(auto-fill,minmax(8rem,1fr))]">
                {scans.map((s, i) => {
                  const checked = selected.has(i);
                  return (
                    <div
                      key={`${s.url}-${i}`}
                      className={`group relative aspect-square cursor-pointer overflow-hidden rounded-lg border bg-muted transition-shadow ${checked ? 'ring-2 ring-primary border-primary' : 'border-border hover:shadow-md'}`}
                      onClick={() => canEdit && selected.size > 0 ? toggleSelect(i) : setPreviewScan(s)}
                    >
                      {s.mime?.startsWith('image/') ? (
                        <img src={s.url} alt={s.fileName} loading="lazy" draggable={false} className="size-full object-cover" />
                      ) : (
                        <div className="flex size-full items-center justify-center text-xs text-muted-foreground">PDF</div>
                      )}
                      {canEdit && (
                        <div
                          className={`absolute top-1.5 left-1.5 grid size-6 place-items-center rounded-md bg-background/90 shadow-sm transition-opacity ${checked || selected.size > 0 ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'}`}
                          onClick={(e) => { e.stopPropagation(); toggleSelect(i); }}
                        >
                          <Checkbox checked={checked} aria-label={`Select ${s.fileName}`} />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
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

