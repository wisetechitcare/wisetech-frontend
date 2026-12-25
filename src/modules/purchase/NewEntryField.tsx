import { useRef, useState, type ReactNode, type RefObject } from 'react';
import { Plus } from 'lucide-react';

import IconButton from '@/components/common/button/IconButton';

import { ButtonVariant } from '@/components/common/button/button-variants';
import { canSection } from '@utils/can';

interface NewEntryFieldProps {
  /** Of the button, and its tooltip. */
  label: string;
  /** The select field. */
  children: ReactNode;
  dialog: (props: { open: boolean; onClose: () => void; fieldRef: RefObject<HTMLDivElement | null> }) => ReactNode;
}

/** A pick list with, for those who may write, a button that adds to it. */
export default function NewEntryField({ label, children, dialog }: NewEntryFieldProps) {
  const fieldRef = useRef<HTMLDivElement>(null);
  // Counted, so that each opening starts an empty form and the closed one can still fade out.
  const [{ open, times }, setDialog] = useState<{ open: boolean; times: number }>({ open: false, times: 0 });

  return (
    <div className="flex min-w-0 items-start gap-2">
      <div ref={fieldRef} className="min-w-0 flex-1">{children}</div>
      {canSection('purchase.items', 'write') && (
        <>
          <div className="flex h-11 items-center">
            <IconButton
              type="button"
              variant={ButtonVariant.TINTED}
              icon={<Plus />}
              label={label}
              tooltip
              onClick={() => setDialog({ open: true, times: times + 1 })}
            />
          </div>
          {times > 0 && (
            <div key={times} className="contents">
              {dialog({ open, onClose: () => setDialog({ open: false, times }), fieldRef })}
            </div>
          )}
        </>
      )}
    </div>
  );
}
