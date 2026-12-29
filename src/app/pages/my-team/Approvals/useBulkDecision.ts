import { useCallback, useState } from 'react';

import { bulkDecideApprovals } from '@services/employee';
import { errorConfirmation, successConfirmation } from '@utils/modal';
import apiErrorMessage from '@utils/apiError';

export type BulkDecision = 'approve' | 'reject';

interface DecisionResult {
    outcome: string;
    reason?: string;
}

/** The server decides at most this many requests per call (BULK_DECISION_LIMIT). */
const CHUNK_SIZE = 100;

/**
 * Approve or reject several requests in one action. Every item goes through the normal
 * single-decision path on the server, so balances, arrears and chain advancement are unchanged.
 */
export function useBulkDecision(onSettled: () => void | Promise<void>) {
    const [isBusy, setIsBusy] = useState<boolean>(false);

    /** False only when nothing was decided, so a caller can keep its dialog open. */
    const decide = useCallback(async (action: BulkDecision, instanceIds: string[], comments?: string): Promise<boolean> => {
        const ids = [...new Set(instanceIds)];
        if (isBusy || ids.length === 0) return false;
        const verb = action === 'approve' ? 'approved' : 'rejected';
        const reasons = new Set<string>();
        let decided = 0;
        let failed = 0;

        setIsBusy(true);
        try {
            for (let i = 0; i < ids.length; i += CHUNK_SIZE) {
                const chunk = ids.slice(i, i + CHUNK_SIZE);
                try {
                    const res = await bulkDecideApprovals(chunk, action, comments);
                    const summary = res?.data ?? {};
                    decided += summary.decided ?? 0;
                    failed += summary.failed ?? 0;
                    ((summary.results ?? []) as DecisionResult[])
                        .filter((r) => r.outcome === 'failed' && r.reason)
                        .forEach((r) => reasons.add(r.reason as string));
                } catch (err) {
                    // Earlier groups are already decided, so this one is counted, not thrown.
                    failed += chunk.length;
                    reasons.add(apiErrorMessage(err, 'Please try again.'));
                }
            }
            if (failed > 0) {
                // Name the reasons: a bare count leaves the user guessing what they did wrong.
                errorConfirmation(
                    [`${decided} ${verb}, ${failed} could not be actioned.`, ...reasons].join('\n'),
                    decided > 0 ? 'Partly completed' : 'Nothing was changed',
                );
            } else {
                successConfirmation(`${decided} request${decided === 1 ? '' : 's'} ${verb}.`, action === 'approve' ? 'Approved!' : 'Rejected');
            }
            await onSettled();
            return decided > 0;
        } finally {
            setIsBusy(false);
        }
    }, [isBusy, onSettled]);

    return { isBusy, decide };
}
