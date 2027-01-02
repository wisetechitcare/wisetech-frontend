import { useState, type CSSProperties } from 'react';

import Button from '@/components/common/button/Button';
import { ButtonSize, ButtonVariant } from '@/components/common/button/button-variants';
import { ConfirmDialog } from '@/ds/patterns/confirm-dialog';

import { formatMoney } from '../utils/reimbursementFormat';

interface BatchSelectionBarProps {
  count: number;
  amount: number;
  isBusy: boolean;
  onApprove: () => Promise<unknown>;
  /** Opens the reason dialog; a rejection always says why. */
  onReject: () => void;
  onClear: () => void;
}

const SUCCESS_TINT = { '--tint': 'var(--cta-success)' } as CSSProperties;
const DANGER_TINT = { '--tint': 'var(--cta-danger)' } as CSSProperties;

const requests = (count: number): string => `${count} request${count === 1 ? '' : 's'}`;

/** Acts on the ticked requests of one submission, the same bar the inbox shows over its selection. */
export function BatchSelectionBar({ count, amount, isBusy, onApprove, onReject, onClear }: BatchSelectionBarProps) {
  const [isApproving, setIsApproving] = useState<boolean>(false);

  if (!count) return null;
  return (
    <div role="region" aria-label="Selected requests" className="flex flex-wrap items-center gap-2 rounded-xl bg-accent px-3 py-1.5 text-accent-foreground">
      <span className="tabular text-sm font-medium" aria-live="polite">{count} selected · {formatMoney(amount)}</span>
      <Button variant={ButtonVariant.TINTED} size={ButtonSize.SM} style={SUCCESS_TINT} disabled={isBusy} onClick={() => setIsApproving(true)}>
        Approve Selected ({count})
      </Button>
      <Button variant={ButtonVariant.TINTED} size={ButtonSize.SM} style={DANGER_TINT} disabled={isBusy} onClick={onReject}>
        Reject Selected ({count})
      </Button>
      <Button variant={ButtonVariant.GHOST} size={ButtonSize.SM} className="ms-auto" disabled={isBusy} onClick={onClear}>Clear Selection</Button>

      <ConfirmDialog
        open={isApproving}
        onOpenChange={setIsApproving}
        title={`Approve ${requests(count)}?`}
        description={`${formatMoney(amount)} in all. Each one is approved at your level, the same as approving it on its own.`}
        confirmLabel={`Approve ${requests(count)}`}
        onConfirm={onApprove}
      />
    </div>
  );
}
