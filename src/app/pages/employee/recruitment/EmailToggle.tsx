import { useId } from "react";
import { useQuery } from "@tanstack/react-query";
import { Switch } from "@/ds/ui/switch";
import { queryKeys } from "@/lib/queryKeys";
import { getApplicationStatuses } from "@services/recruitment";

/**
 * Consent to send mail. Every recruitment action that can email somebody shows one, off until it
 * is switched on; the server sends nothing without it.
 */
export function EmailToggle({ checked, onChange, label }: { checked: boolean; onChange: (checked: boolean) => void; label: string }) {
    const id = useId();
    return (
        <div className="flex items-center gap-2.5">
            <Switch id={id} size="sm" checked={checked} onCheckedChange={onChange} />
            <label htmlFor={id} className="cursor-pointer text-sm select-none">{label}</label>
        </div>
    );
}

/** Whether the stage a new application lands in has an email to send — no template, nothing to ask. */
export function useNewApplicationHasEmail() {
    const { data: statuses = [] } = useQuery({ queryKey: queryKeys.recruitment.applicationStatuses(), queryFn: getApplicationStatuses });
    return !!statuses.find((s) => s.isDefault)?.autoEmailBody;
}
