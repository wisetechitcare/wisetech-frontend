import { useRef, useState, type ReactNode, type RefObject } from 'react';

import type { SelectAction } from '@/components/form/select-field/SelectField';
import { canSection } from '@utils/can';

interface NewEntryFieldProps {
  /** Of the entry in the menu. */
  label: string;
  /** The select field, given the entry to put in its menu. */
  children: (action?: SelectAction) => ReactNode;
  dialog: (props: { open: boolean; onClose: () => void; fieldRef: RefObject<HTMLDivElement | null> }) => ReactNode;
}

/** A pick list whose menu has, for those who may write, an entry that adds to it. */
export default function NewEntryField({ label, children, dialog }: NewEntryFieldProps) {
  const fieldRef = useRef<HTMLDivElement>(null);
  // Counted, so that each opening starts an empty form and the closed one can still fade out.
  const [{ open, times }, setDialog] = useState<{ open: boolean; times: number }>({ open: false, times: 0 });

  const canWrite = canSection('purchase.items', 'write');
  const action = canWrite ? { label, onSelect: () => setDialog({ open: true, times: times + 1 }) } : undefined;

  return (
    <div className="min-w-0">
      <div ref={fieldRef}>{children(action)}</div>
      {canWrite && times > 0 && (
        <div key={times} className="contents">
          {dialog({ open, onClose: () => setDialog({ open: false, times }), fieldRef })}
        </div>
      )}
    </div>
  );
}
