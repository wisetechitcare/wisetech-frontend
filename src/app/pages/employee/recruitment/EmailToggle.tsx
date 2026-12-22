import { useQuery } from "@tanstack/react-query";
import { queryKeys } from "@/lib/queryKeys";
import { getApplicationStatuses } from "@services/recruitment";

/**
 * Consent to send mail. Every recruitment action that can email somebody shows one, off until it
 * is switched on; the server sends nothing without it.
 */
export { SwitchField as EmailToggle } from "@/ds/patterns/switch-field";

/** Whether the stage a new application lands in has an email to send — no template, nothing to ask. */
export function useNewApplicationHasEmail() {
    const { data: statuses = [] } = useQuery({ queryKey: queryKeys.recruitment.applicationStatuses(), queryFn: getApplicationStatuses });
    return !!statuses.find((s) => s.isDefault)?.autoEmailBody;
}
