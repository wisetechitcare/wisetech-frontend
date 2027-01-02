import { Download } from 'lucide-react';

import Button from '@/components/common/button/Button';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/ds/ui/dialog';

interface ItemImageDialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  src: string;
  /** Adds a Download button. */
  downloadUrl?: string;
}

/** The whole picture, over the page it was opened from. The X, Escape and a click outside close it. */
export default function ItemImageDialog({ open, onClose, title, src, downloadUrl }: ItemImageDialogProps) {
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="max-h-svh overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle className="px-8">{title}</DialogTitle>
        </DialogHeader>
        <img src={src} alt={title} className="h-96 w-full object-contain lg:h-128" />
        {downloadUrl && (
          <DialogFooter className="justify-center *:flex-none">
            <Button nativeButton={false} render={<a href={downloadUrl} download />} startIcon={<Download aria-hidden />}>
              Download
            </Button>
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  );
}
