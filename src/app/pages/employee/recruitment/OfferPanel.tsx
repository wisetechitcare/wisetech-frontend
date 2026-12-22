import { useEffect, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Send, CloudDownload, Wallet } from "lucide-react";
import { Badge } from '@/ds/ui/badge';
import { toast, confirmDialog } from "@app/modules/common/components/ui/feedback";
import type { SemanticTone } from "@app/theme/tokens";
import { SettingsSection } from "@/ds/patterns/settings-section";
import { EmptyState } from "@/ds/patterns/empty-state";
import { Field, FieldLabel } from "@/ds/ui/field";
import { NumberField } from "@/ds/ui/number-field";
import { Spinner } from "@/ds/ui/spinner";
import { Textarea } from "@/ds/ui/textarea";
import Button from "@/components/common/button/Button";
import { ButtonSize, ButtonVariant } from "@/components/common/button/button-variants";
import { DatePickerField } from "@/ds/ui/date-picker-field";
import { VersionHistory } from "@modules/audit/VersionHistory";
import { annualAmountError } from "@utils/ctc";
import { currencyInputFormat } from "@utils/currency";
import { apiErrorMessage } from "@utils/apiError";
import { formatDateTime } from "@utils/dateFormats";
import { canSection } from "@utils/can";
import { useRecruitmentBranches } from "@/hooks/useRecruitmentBranches";
import { RecruitmentBranchField } from "./RecruitmentBranchField";
import { EmailToggle } from "./EmailToggle";
import { queryKeys } from "@/lib/queryKeys";
import { DepartmentDesignationFields } from "@app/modules/common/components/DepartmentDesignationFields";
import { useDepartmentDesignations } from "@/hooks/useDepartmentDesignations";
import {
    getApplicationOffer, createOffer, updateOffer, submitOfferApproval, respondToOffer,
    type Offer, type OfferPayload,
} from "@services/recruitment";

/**
 * Where the offer stands. Status 0 is BOTH a draft and a submitted offer, so `approvalPending`
 * (from the server) is what separates them — labelling both "Pending approval" told recruiters a
 * draft was already with the approver, and left Submit offered on one that was.
 */
const stageOf = (offer: Offer): { label: string; tone: SemanticTone } =>
    // Pending first: a rejected offer that has been resubmitted keeps status 2 until it is decided again.
    offer.approvalPending ? { label: "Awaiting approval", tone: "warning" }
        : offer.status === 1 ? { label: "Approved", tone: "success" }
            : offer.status === 2 ? { label: "Rejected", tone: "danger" }
                : { label: "Draft", tone: "neutral" };

/**
 * What the candidate said. Only meaningful once the offer is approved and sent — before that
 * every offer is "PENDING" by default, and showing it next to "Pending approval" read as two
 * separate things waiting.
 */
const ACCEPTANCE: Record<string, { label: string; tone: SemanticTone }> = {
    PENDING: { label: "Awaiting candidate", tone: "warning" },
    ACCEPTED: { label: "Accepted", tone: "success" },
    DECLINED: { label: "Declined", tone: "danger" },
    EXPIRED: { label: "Expired", tone: "warning" },
};


const toDateInput = (iso?: string | null) => (iso ? iso.slice(0, 10) : "");

/** What an offer letter cannot be generated without. The server refuses a submit that lacks any of it. */
const termsComplete = (o: Pick<Offer, "offeredBranchId" | "offeredCtc" | "proposedJoiningDate">) =>
    !!o.offeredBranchId && o.offeredCtc != null && o.offeredCtc !== "" && !!o.proposedJoiningDate;

/** The saved terms as the form holds them, so "has anything changed" compares like with like. */
const termsOf = (o: Offer | null) => ({
    offeredBranchId: o?.offeredBranchId ?? null,
    offeredCtc: o?.offeredCtc != null ? Number(o.offeredCtc) : null,
    proposedJoiningDate: toDateInput(o?.proposedJoiningDate) || null,
    offeredDesignationId: o?.offeredDesignationId ?? null,
    offeredDepartmentId: o?.offeredDepartmentId ?? null,
    notes: o?.notes ?? null,
});

interface Props {
    applicationId: string;
    applicantName: string;
    /** Recruitment shell org filter — narrows Branch options (Audit M15). */
    companyId?: string;
}

/**
 * Offer for one application: create/edit, submit for approval (manager chain), open the
 * generated offer letter, and record the candidate's response. Framed as a kit SettingsSection,
 * so it reads the same inside the candidate modal and in its own dialog.
 */
const OfferPanel = ({ applicationId, applicantName, companyId }: Props) => {
    const canWrite = canSection("recruitment", "write");
    const qc = useQueryClient();
    const { data, isLoading, isError } = useQuery({ queryKey: queryKeys.recruitment.offer(applicationId), queryFn: () => getApplicationOffer(applicationId) });
    const offer = data?.offer ?? null;
    const { isPairAllowed } = useDepartmentDesignations();

    const [form, setForm] = useState<OfferPayload>({ applicationId });
    const { byId: branchById, isLoading: branchesLoading } = useRecruitmentBranches({
        companyId,
        keepId: form.offeredBranchId,
    });

    useEffect(() => {
        setForm({
            applicationId,
            // A new offer starts at its requisition's branch — the same default the server applies.
            offeredBranchId: offer?.offeredBranchId ?? data?.requisitionBranchId ?? null,
            offeredCtc: offer?.offeredCtc != null ? Number(offer.offeredCtc) : null,
            proposedJoiningDate: offer?.proposedJoiningDate ?? null,
            // A new offer starts with the role's own department and designation.
            offeredDesignationId: offer ? offer.offeredDesignationId ?? null : data?.requisitionDesignationId ?? null,
            offeredDepartmentId: offer ? offer.offeredDepartmentId ?? null : data?.requisitionDepartmentId ?? null,
            notes: offer?.notes ?? null,
            expectedRevisionCount: offer?.revisionCount,
        });
    }, [offer, applicationId, data?.requisitionBranchId, data?.requisitionDepartmentId, data?.requisitionDesignationId]);

    const [emailLetter, setEmailLetter] = useState(false);
    const invalidate = () => qc.invalidateQueries({ queryKey: queryKeys.recruitment.offer(applicationId) });

    const saveMut = useMutation({
        mutationFn: () => (offer ? updateOffer(offer.id, form) : createOffer(form)),
        onSuccess: () => { toast({ icon: "success", title: offer ? "Offer saved" : "Offer created" }); invalidate(); },
        onError: (err) => toast({ icon: "error", title: apiErrorMessage(err, "Could not save the offer") }),
    });
    const submitMut = useMutation({
        mutationFn: () => submitOfferApproval((offer as Offer).id, emailLetter),
        onSuccess: () => { toast({ icon: "success", title: "Offer submitted for approval" }); invalidate(); },
        onError: (err) => toast({ icon: "error", title: apiErrorMessage(err, "Could not submit the offer for approval") }),
    });
    const respondMut = useMutation({
        mutationFn: (status: "ACCEPTED" | "DECLINED") => respondToOffer((offer as Offer).id, status),
        onSuccess: () => { toast({ icon: "success", title: "Response recorded" }); invalidate(); },
        onError: (err) => toast({ icon: "error", title: apiErrorMessage(err, "Could not record the response") }),
    });

    const respond = async (status: "ACCEPTED" | "DECLINED") => {
        const ok = await confirmDialog({
            icon: status === "ACCEPTED" ? "success" : "warning",
            title: status === "ACCEPTED" ? "Mark the offer accepted?" : "Mark the offer declined?",
            text: `Records ${applicantName}'s answer on their behalf.`,
        });
        if (ok) respondMut.mutate(status);
    };

    const meta = offer ? stageOf(offer) : null;
    const acceptance = offer && offer.status === 1 ? ACCEPTANCE[offer.acceptanceStatus] ?? null : null;
    // Frozen while signed off or out for sign-off — the server refuses those edits too.
    // Read-only access freezes it the same way (fields disabled, actions hidden).
    const locked = !canWrite || !!offer && (offer.status === 1 || !!offer.approvalPending);
    // The same rule the field shows, so the button cannot send what the API will refuse.
    const ctcError = annualAmountError("Offered CTC", form.offeredCtc);
    const saved = termsOf(offer);
    const dirty = !!offer && (Object.keys(saved) as (keyof typeof saved)[]).some((k) =>
        k === "proposedJoiningDate" ? (toDateInput(form.proposedJoiningDate) || null) !== saved.proposedJoiningDate : (form[k] ?? null) !== saved[k]);
    // A branch deactivated since the offer was drafted is no longer in the list; the field says so and Save waits.
    const branchUsable = !!form.offeredBranchId && (branchesLoading || branchById.has(form.offeredBranchId));
    // A draft may be saved with its terms still incomplete; only the branch is needed, as the server requires.
    // The department must offer the designation — the field says so, and the server refuses it too.
    // An unchanged pair on an older offer is not re-judged — the server only checks a pair that changes.
    const pairOk = isPairAllowed(form.offeredDepartmentId, form.offeredDesignationId)
        || (!!offer && (form.offeredDepartmentId ?? null) === saved.offeredDepartmentId && (form.offeredDesignationId ?? null) === saved.offeredDesignationId);
    const canSave = !ctcError && branchUsable && pairOk && (!offer || dirty);
    // The currency the amount is typed in follows the branch chosen; before one is, the API's answer.
    const currency = (form.offeredBranchId && branchById.get(form.offeredBranchId)?.currency) || offer?.currency || data?.currency;

    const description = !offer
        ? "No offer yet. Fill in the terms and create one."
        : offer.approvalPending
            ? "With the approver. The terms are locked until they decide."
            : offer.status === 1
                ? offer.emailCandidate
                    ? "Approved. The offer letter was generated and emailed to the candidate."
                    : "Approved. The offer letter was generated; it was not emailed."
                : offer.status === 2
                    ? "Rejected in approval. Adjust the terms and submit again."
                    : "Draft. Submit it for approval to generate the offer letter.";

    return (
        <SettingsSection
            tone="danger"
            icon={<Wallet />}
            divided={false}
            hoverable={false}
            title={offer?.prefix ? `Offer · ${offer.prefix}` : "Offer"}
            description={description}
            action={meta ? (
                <div className="flex flex-wrap items-center justify-end gap-1">
                    <Badge variant={meta.tone}>{meta.label}</Badge>
                    {acceptance && <Badge variant={acceptance.tone}>{acceptance.label}</Badge>}
                    {offer?.respondedAt && (
                        <span className="text-xs text-muted-foreground">Responded {formatDateTime(offer.respondedAt)}</span>
                    )}
                </div>
            ) : undefined}
        >
            {isLoading ? (
                <div className="flex justify-center py-6"><Spinner aria-label="Loading offer" /></div>
            ) : isError ? (
                <EmptyState variant="error" size="sm" title="Could not load the offer" />
            ) : (
                <div className="flex flex-col gap-4">
                    {/* Same rhythm as New Requisition: Branch alone, then money/date, then Dept + Designation. */}
                    <RecruitmentBranchField
                        required disabled={locked}
                        companyId={companyId}
                        value={form.offeredBranchId}
                        onChange={(v) => setForm({ ...form, offeredBranchId: v })}
                        error={!locked && form.offeredBranchId && !branchUsable ? "This branch is no longer active. Choose another." : undefined}
                    />
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <NumberField
                            label="Offered CTC"
                            steppers={false}
                            minValue={0}
                            isRequired
                            isDisabled={locked}
                            isInvalid={!!ctcError}
                            errorMessage={ctcError}
                            description="Per year"
                            formatOptions={currencyInputFormat(currency)}
                            value={form.offeredCtc ?? NaN}
                            onChange={(v) => setForm({ ...form, offeredCtc: Number.isNaN(v) ? null : v })}
                        />
                        <DatePickerField
                            label="Proposed Joining Date" isRequired isDisabled={locked}
                            value={toDateInput(form.proposedJoiningDate)}
                            onChange={(v) => setForm({ ...form, proposedJoiningDate: v || null })}
                        />
                    </div>
                    <DepartmentDesignationFields
                        disabled={locked}
                        departmentId={form.offeredDepartmentId ?? null}
                        designationId={form.offeredDesignationId ?? null}
                        onChange={(next) => setForm({ ...form, offeredDepartmentId: next.departmentId, offeredDesignationId: next.designationId })}
                    />
                    <Field>
                        <FieldLabel htmlFor="offer-notes">Notes</FieldLabel>
                        <Textarea
                            id="offer-notes"
                            rows={2}
                            disabled={locked}
                            value={form.notes ?? ""}
                            onChange={(e) => setForm({ ...form, notes: e.target.value || null })}
                            placeholder="Anything the approvers should know about these terms"
                        />
                    </Field>

                    {offer && !locked && (
                        <EmailToggle checked={emailLetter} onChange={setEmailLetter} label="Email the offer letter to the candidate once approved" />
                    )}
                    <div className="flex flex-wrap gap-2">
                        {!locked && (
                            <Button size={ButtonSize.SM} disabled={!canSave || saveMut.isPending} onClick={() => saveMut.mutate()}>
                                {saveMut.isPending ? "Saving…" : offer ? "Save offer" : "Create offer"}
                            </Button>
                        )}
                        {/* Submit what is SAVED: an unsaved edit would otherwise go to the approver as the old terms. */}
                        {offer && !locked && (
                            <Button size={ButtonSize.SM} disabled={submitMut.isPending || dirty || !termsComplete(offer)} onClick={() => submitMut.mutate()} startIcon={<Send size={16} />}>
                                {submitMut.isPending ? "Submitting…" : "Submit for approval"}
                            </Button>
                        )}
                        {offer?.offerLetterUrl && (
                            <Button size={ButtonSize.SM} variant={ButtonVariant.GHOST} onClick={() => window.open(offer.offerLetterUrl as string, "_blank", "noopener,noreferrer")} startIcon={<CloudDownload size={16} />}>
                                Offer Letter
                            </Button>
                        )}
                        {canWrite && offer && offer.status === 1 && offer.acceptanceStatus === "PENDING" && (
                            <>
                                <Button size={ButtonSize.SM} variant={ButtonVariant.SUCCESS} disabled={respondMut.isPending} onClick={() => respond("ACCEPTED")}>Mark accepted</Button>
                                <Button size={ButtonSize.SM} variant={ButtonVariant.DESTRUCTIVE} disabled={respondMut.isPending} onClick={() => respond("DECLINED")}>Mark declined</Button>
                            </>
                        )}
                    </div>
                    {offer && !locked && dirty && (
                        <p className="text-xs text-muted-foreground">Save your changes before submitting them for approval.</p>
                    )}
                    {offer && !locked && !dirty && !termsComplete(offer) && (
                        <p className="text-xs text-muted-foreground">Add a branch, the offered CTC and a joining date before submitting.</p>
                    )}
                    {offer?.id && (
                        <div className="flex flex-col gap-1.5 pt-2">
                            <span className="text-xs font-semibold text-muted-foreground">Offer history</span>
                            <VersionHistory type="OFFER" id={offer.id} isAdmin={false} />
                        </div>
                    )}
                </div>
            )}
        </SettingsSection>
    );
};

export default OfferPanel;
