import { useState } from 'react';
import { securityPinApi, lockError } from '@services/securityPin';
import { Button } from '@/ds/ui/button';
import { ConfirmDialog } from '@/ds/patterns/confirm-dialog';
import { toast } from '@/ds/ui/sonner';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/ds/ui/tooltip';
import { useSecurityPinPolicy, announcePolicyChange } from './useSecurityPinPolicy';

/**
 * Admin "Reset PIN" for one employee, shown only once they have set a PIN and the viewer may edit
 * them. The PIN settings themselves (No PIN / lock time per tab) live inside the access tree — on
 * the Advanced dialog's tab rows and the Roles & Permissions chip — so this is the one PIN action
 * that has no place there: it clears the person's PIN, it does not configure a tab.
 */
export function SecurityPinResetButton({ employeeId }: { employeeId: string }) {
    const { data } = useSecurityPinPolicy({ kind: 'employee', employeeId });
    const [open, setOpen] = useState(false);
    const emp = data?.kind === 'employee' ? data.employee : null;
    if (!emp || !emp.hasPin || emp.editable === false) return null;

    return (
        <>
            <Tooltip>
                <TooltipTrigger
                    render={
                        <Button type="button" variant="outline" size="sm" onClick={() => setOpen(true)} />
                    }
                >
                    Reset PIN
                </TooltipTrigger>
                <TooltipContent>They have set a PIN. Clear it so they choose a new one with an email code.</TooltipContent>
            </Tooltip>
            <ConfirmDialog
                open={open}
                onOpenChange={setOpen}
                variant="delete"
                title="Reset their security PIN?"
                description="Their current PIN stops working. Next time they open a protected tab they set a new one with a code sent to their email."
                confirmLabel="Reset PIN"
                onConfirm={async () => {
                    try {
                        await securityPinApi.resetEmployeePin(employeeId);
                        toast.success('PIN reset. They will set a new one with an email code.');
                        announcePolicyChange();
                    } catch (e) {
                        toast.error(lockError(e).message);
                        throw e;
                    }
                }}
            />
        </>
    );
}

export default SecurityPinResetButton;
