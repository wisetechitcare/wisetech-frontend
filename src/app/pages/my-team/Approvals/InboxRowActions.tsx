import Button from '@/components/common/button/Button';
import { ButtonSize, ButtonVariant } from '@/components/common/button/button-variants';

import { cn } from '@/ds/lib/utils';
import type { InboxRow } from './inbox-rows';

export interface InboxRowHandlers {
    onOpen: (row: InboxRow) => void;
    onApprove: (row: InboxRow) => void;
    onReject: (row: InboxRow) => void;
    onMarkRead: (row: InboxRow) => void;
}

interface InboxRowActionsProps extends InboxRowHandlers {
    row: InboxRow;
    isBusy: boolean;
    /** Buttons share the full width, for a card's footer. */
    fill?: boolean;
}

/** The buttons for one Inbox item, the same on a card and in a table row. */
export function InboxRowActions({ row, isBusy, fill = false, onOpen, onApprove, onReject, onMarkRead }: InboxRowActionsProps) {
    const width = fill && 'flex-1';
    return (
        <div className="flex w-full items-center gap-2">
            {row.canDecide && (
                <>
                    <Button variant={ButtonVariant.TINTED} size={ButtonSize.SM} className={cn('[--tint:var(--cta-success)]', width)} disabled={isBusy} onClick={() => onApprove(row)}>
                        Approve
                    </Button>
                    <Button variant={ButtonVariant.TINTED} size={ButtonSize.SM} className={cn('[--tint:var(--cta-danger)]', width)} disabled={isBusy} onClick={() => onReject(row)}>
                        Reject
                    </Button>
                </>
            )}
            {row.canMarkRead && (
                <Button variant={ButtonVariant.OUTLINE} size={ButtonSize.SM} className={cn(width)} disabled={isBusy} onClick={() => onMarkRead(row)}>
                    Mark as Read
                </Button>
            )}
            {row.openLabel && !row.canDecide && (
                <Button variant={ButtonVariant.OUTLINE} size={ButtonSize.SM} className={cn(width)} disabled={isBusy} onClick={() => onOpen(row)}>
                    {row.openLabel}
                </Button>
            )}
        </div>
    );
}
