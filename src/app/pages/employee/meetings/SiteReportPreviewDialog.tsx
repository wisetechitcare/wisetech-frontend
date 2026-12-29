import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Download, PencilLine, Share2 } from 'lucide-react';
import { Button } from '@/ds/ui/button';
import { Skeleton } from '@/ds/ui/skeleton';
import { EmptyState } from '@/ds/patterns/empty-state';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/ds/ui/dialog';
import { DocumentSheet } from '@modules/document-editor';
import { toast } from '@app/modules/common/components/ui';
import { getDocument, generateDocumentPdf } from '@services/documents';
import { apiErrorMessage } from '@utils/apiError';
import { fetchBlob } from '@/components/common/share/ShareDialog';
import { useShare } from '@/components/common/share/useShare';

/** Opens a site visit report's PDF — the given saved version, else the current one. */
export const downloadSiteReport = async (documentId: string, versionId?: string | null) => {
  const { url } = await generateDocumentPdf(documentId, versionId ?? undefined);
  window.open(url, '_blank', 'noopener');
};

/**
 * A saved site visit report, read-only, with Download PDF and (when allowed) Edit. One dialog for the visit's Site
 * Report tab and the project's Site Visits table. The sheet is fetched only while the dialog is open.
 */
export function SiteReportPreviewDialog({
  documentId, versionId, visitNo, open, onOpenChange, onEdit, editing = false,
}: {
  documentId: string | null;
  /** The newest saved version: what Download prints, even while an edit is open. */
  versionId?: string | null;
  visitNo?: number | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Shown only when given — the caller decides who may edit and how. */
  onEdit?: () => void;
  editing?: boolean;
}) {
  const { share, shareDialog } = useShare();
  const [downloading, setDownloading] = useState(false);
  const payload = useQuery({
    queryKey: ['site-report-doc', documentId],
    queryFn: () => getDocument(documentId!),
    enabled: open && !!documentId,
  });

  const download = async () => {
    if (!documentId) return;
    setDownloading(true);
    try {
      await downloadSiteReport(documentId, versionId);
    } catch (e) {
      void toast({ icon: 'error', title: 'Could not download the PDF', text: apiErrorMessage(e) });
    } finally {
      setDownloading(false);
    }
  };

  const shareReport = () => {
    if (!documentId) return;
    const title = visitNo ? `Site Visit Report ${visitNo}` : 'Site Visit Report';
    share({
      title,
      file: {
        name: `${title}.pdf`,
        load: async () => fetchBlob((await generateDocumentPdf(documentId, versionId ?? undefined)).url),
      },
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {/* Near full-screen on a phone: the page is the content, so it gets every pixel of width. Only the page
          scrolls — the title, the close button and the actions stay where they are. */}
      <DialogContent className="flex max-h-[94dvh] max-w-[calc(100%-1rem)] flex-col gap-4 overflow-hidden p-3 sm:max-w-5xl sm:p-6">
        <DialogHeader className="shrink-0 pr-10">
          <DialogTitle>Site Visit Report</DialogTitle>
          {visitNo ? <DialogDescription>Visit No. {visitNo}</DialogDescription> : null}
        </DialogHeader>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain rounded-lg">
          {payload.data ? (
            <DocumentSheet html={payload.data.html} editable={{}} zoom={null} paginator={payload.data.paginator} readOnly />
          ) : payload.isError ? (
            <EmptyState title="Could not load the report" description={apiErrorMessage(payload.error)} />
          ) : (
            <Skeleton className="h-96 w-full rounded-xl" />
          )}
        </div>
        <DialogFooter className="shrink-0">
          {onEdit && (
            <Button variant="outline" loading={editing} onClick={onEdit}>
              <PencilLine data-icon="inline-start" /> Edit
            </Button>
          )}
          <Button variant="outline" onClick={shareReport}>
            <Share2 data-icon="inline-start" /> Share
          </Button>
          <Button loading={downloading} onClick={() => void download()}>
            <Download data-icon="inline-start" /> Download PDF
          </Button>
        </DialogFooter>
        {shareDialog}
      </DialogContent>
    </Dialog>
  );
}
