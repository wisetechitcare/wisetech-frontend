import { useQuery } from '@tanstack/react-query';
import { Download, Pencil, Share2, ZoomIn, ZoomOut } from 'lucide-react';
import workerSrc from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { useEffect, useState } from 'react';
import { Document, Page, pdfjs } from 'react-pdf';
import 'react-pdf/dist/Page/TextLayer.css';

import Button from '@/components/common/button/Button';
import IconButton from '@/components/common/button/IconButton';
import { EmptyState } from '@/ds/patterns/empty-state';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/ds/ui/dialog';
import { Skeleton } from '@/ds/ui/skeleton';
import { cn } from '@/lib/utils';

import { ButtonSize, ButtonVariant } from '@/components/common/button/button-variants';
import { saveBlob } from '@pages/employee/documents/saveBlob';
import { downloadMeetingMinutesPdf } from '@services/meetingAgendaMom';
import { apiErrorMessage } from '@utils/apiError';
import { useShare } from "@/components/common/share/useShare";

// react-pdf's own default path doesn't resolve under Vite.
pdfjs.GlobalWorkerOptions.workerSrc = workerSrc;

const PDF_OPTIONS = { isEvalSupported: false };
const ZOOMS = [1, 1.5, 2, 3];

interface MomPdfPreviewDialogProps {
  meetingId: string;
  fileName: string;
  /** As shown on screen, without the revision. */
  documentNo: string;
  onClose: () => void;
  /** Shown as an Edit button when the viewer may change the minutes. */
  onEdit?: () => void;
}

/** The MoM's PDF drawn on the page: phone browsers show nothing for an embedded PDF. */
export default function MomPdfPreviewDialog({ meetingId, fileName, documentNo, onClose, onEdit }: MomPdfPreviewDialogProps) {
  // State, not a ref: the dialog mounts its content after this component's first effects.
  const { share, shareDialog } = useShare();
  const [view, setView] = useState<HTMLDivElement | null>(null);
  const [width, setWidth] = useState<number>(0);
  const [pageCount, setPageCount] = useState<number>(0);
  const [zoomIndex, setZoomIndex] = useState<number>(0);
  // Pages stay hidden until all have drawn, so the dialog doesn't jump as each canvas lands.
  const [drawn, setDrawn] = useState<number>(0);
  const [broken, setBroken] = useState<boolean>(false);
  const ready = broken || (pageCount > 0 && drawn >= pageCount);
  // Never reused: the minutes may have changed since the last preview.
  const pdf = useQuery({
    queryKey: ['mom-pdf', meetingId],
    queryFn: async () => (await downloadMeetingMinutesPdf(meetingId)).data as Blob,
    gcTime: 0,
    staleTime: 0,
  });

  useEffect(() => {
    if (!view) return;
    const observer = new ResizeObserver(() => setWidth(view.clientWidth));
    observer.observe(view);
    return () => observer.disconnect();
  }, [view]);

  const loading = <Skeleton className="h-96 w-full rounded-xl" />;
  const failed = (description: string) => <EmptyState title="Could not show the minutes" description={description} />;

  // Opens only once the PDF has downloaded: no skeleton-to-preview swap.
  if (!pdf.data && !pdf.isError) return null;

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="flex max-h-[94dvh] max-w-[calc(100%-1rem)] flex-col gap-4 overflow-hidden p-3 sm:max-w-4xl sm:p-6">
        <DialogHeader className="shrink-0 pr-10">
          <DialogTitle>Minutes of Meeting</DialogTitle>
          <DialogDescription>Document No. {documentNo}</DialogDescription>
        </DialogHeader>
        <div ref={setView} className="relative min-h-[60dvh] flex-1 overflow-auto overscroll-contain rounded-lg bg-muted">
          {!ready && !pdf.isError && <div className="absolute inset-0 z-10 p-3">{loading}</div>}
          {pdf.isError ? (
            failed(apiErrorMessage(pdf.error))
          ) : !pdf.data || !width ? (
            loading
          ) : (
            <Document
              file={pdf.data}
              options={PDF_OPTIONS}
              loading={loading}
              error={failed('Download the PDF to read it instead.')}
              onLoadSuccess={({ numPages }) => setPageCount(numPages)}
              onLoadError={() => setBroken(true)}
              className={cn('flex w-max min-w-full flex-col items-center gap-3', !ready && 'invisible')}
            >
              {Array.from({ length: pageCount }, (_, i) => (
                <Page key={i} pageNumber={i + 1} width={width * ZOOMS[zoomIndex]} renderAnnotationLayer={false} loading={null}
                  onRenderSuccess={() => setDrawn((n) => n + 1)} />
              ))}
            </Document>
          )}
        </div>
        <DialogFooter className="shrink-0 items-center justify-between *:flex-none">
          <div className="flex items-center gap-1.5">
            <IconButton
              type="button" variant={ButtonVariant.OUTLINE} size={ButtonSize.SM} icon={<ZoomOut aria-hidden />} label="Zoom out"
              disabled={!pageCount || zoomIndex === 0}
              onClick={() => setZoomIndex((i) => i - 1)}
            />
            <span aria-live="polite" className="w-12 text-center text-xs tabular">{ZOOMS[zoomIndex] * 100}%</span>
            <IconButton
              type="button" variant={ButtonVariant.OUTLINE} size={ButtonSize.SM} icon={<ZoomIn aria-hidden />} label="Zoom in"
              disabled={!pageCount || zoomIndex === ZOOMS.length - 1}
              onClick={() => setZoomIndex((i) => i + 1)}
            />
          </div>
          <div className="flex items-center gap-2">
          {onEdit && (
            <Button type="button" size={ButtonSize.SM} variant={ButtonVariant.OUTLINE} startIcon={<Pencil aria-hidden />} onClick={onEdit}>
              Edit
            </Button>
          )}
          <Button
            type="button"
            variant={ButtonVariant.OUTLINE}
            size={ButtonSize.SM}
            startIcon={<Share2 aria-hidden />}
            disabled={!pdf.data}
            onClick={() => { const data = pdf.data; if (data) share({ title: documentNo, file: { name: fileName, load: async () => data } }); }}
          >
            Share
          </Button>
          <Button
            type="button"
            size={ButtonSize.SM}
            startIcon={<Download aria-hidden />}
            disabled={!pdf.data}
            onClick={() => { if (pdf.data) saveBlob(pdf.data, fileName); }}
          >
            Download PDF
          </Button>
          </div>
        </DialogFooter>
        {shareDialog}
      </DialogContent>
    </Dialog>
  );
}
