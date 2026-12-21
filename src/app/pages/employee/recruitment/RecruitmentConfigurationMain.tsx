import { useState } from "react";
import { withDeleteSection } from '@app/modules/common/components/ui/DeleteSection';
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
    TRIO, toast,
    MasterListSection, WeightSliderList, type MasterListRow,
} from "@app/modules/common/components/ui";
import { ConfigPageLayout, ConfigSectionCard } from "@app/modules/configuration";
import { NumberField } from "@/ds/ui/number-field";
import { Switch } from "@/ds/ui/switch";
import { Input } from "@/ds/ui/input";
import { Textarea } from "@/ds/ui/textarea";
import { Spinner } from "@/ds/ui/spinner";
import { EmptyState } from "@/ds/patterns/empty-state";
import { queryKeys } from "@/lib/queryKeys";
import { apiErrorMessage } from "@utils/apiError";
import { TERMS } from "./terms";
import ScorecardTemplateSection from "./ScorecardTemplateSection";
import RubricComparisonSection from "./RubricComparisonSection";
import {
    getApplicationStatuses, createApplicationStatus, updateApplicationStatus, deleteApplicationStatus,
    getRequisitionStages, createRequisitionStage, updateRequisitionStage, deleteRequisitionStage,
    getRejectionReasons, createRejectionReason, updateRejectionReason, deleteRejectionReason,
    getApplicantSources, createApplicantSource, updateApplicantSource, deleteApplicantSource,
    getRecruitmentSettings, saveRecruitmentSettings,
    type RecruitmentSettings, type ScoringWeights, type ScoreBandThresholds, type StageAgeingThresholds,
} from "@services/recruitment";

const DEFAULT_SCORE_BANDS: ScoreBandThresholds = { excellent: 90, good: 75, fair: 60 };
const DEFAULT_STAGE_AGEING: StageAgeingThresholds = { amberDays: 7, redDays: 14 };

const field = (row: MasterListRow, key: string): unknown => (row as Record<string, unknown>)[key];

/** Pipeline stages: stage-entry auto-email + auto-advance threshold (domain-only dialog extras). */
const pipelineExtraFromRow = (row: MasterListRow): Record<string, string> => {
    const t = field(row, "autoAdvanceThreshold");
    return {
        emailSubject: String(field(row, "autoEmailSubject") ?? ""),
        emailBody: String(field(row, "autoEmailBody") ?? ""),
        threshold: t == null ? "" : String(t),
    };
};

const pipelineExtraToPayload = (extra: Record<string, string>): Record<string, unknown> => ({
    autoEmailSubject: extra.emailSubject || null,
    autoEmailBody: extra.emailBody || null,
    autoAdvanceThreshold: extra.threshold === "" ? null : Number(extra.threshold),
});

const WEIGHT_FIELDS: { key: keyof ScoringWeights; label: string; hint: string }[] = [
    { key: "ctcFit", label: "Salary fit", hint: "Expected CTC against the role's band" },
    { key: "experience", label: "Experience", hint: "Years, ramping to full marks around five" },
    { key: "noticePeriod", label: "Availability", hint: "Notice period — immediate scores highest" },
    { key: "keywordMatch", label: "Title match", hint: "The role's wording against current title and employer" },
];

/** A row with a label on the left and a kit Switch on the right. */
const SwitchRow = ({
    title,
    description,
    checked,
    onCheckedChange,
    disabled,
}: {
    title: string;
    description?: string;
    checked: boolean;
    onCheckedChange: (checked: boolean) => void;
    disabled?: boolean;
}) => (
    <div className="flex items-start gap-3">
        <div className="flex-1 min-w-0">
            <p className="text-[13.5px] font-medium leading-snug">{title}</p>
            {description && <p className="text-xs text-muted-foreground mt-0.5">{description}</p>}
        </div>
        <Switch checked={checked} onCheckedChange={onCheckedChange} disabled={disabled} size="sm" />
    </div>
);

/** Hiring defaults, scoring weights, and automation toggles. */
const ScoringAutomationSection = () => {
    const qc = useQueryClient();
    const { data, isLoading, isError, error, refetch } = useQuery({ queryKey: queryKeys.recruitment.settings(), queryFn: getRecruitmentSettings });
    const [draft, setDraft] = useState<RecruitmentSettings | null>(null);
    const settings = draft ?? data ?? null;

    const saveMut = useMutation({
        mutationFn: (payload: Partial<RecruitmentSettings>) => saveRecruitmentSettings(payload),
        onSuccess: (s) => { toast({ icon: "success", title: "Settings saved" }); setDraft(null); qc.setQueryData(queryKeys.recruitment.settings(), s); },
        onError: (err) => toast({ icon: "error", title: apiErrorMessage(err, "Could not save the settings") }),
    });

    const setRule = (key: keyof RecruitmentSettings["autoRules"], value: boolean) => {
        if (!settings) return;
        setDraft({ ...settings, autoRules: { ...settings.autoRules, [key]: value } });
    };

    return (
        <ConfigSectionCard
            title="Scoring & pipeline ageing"
            description="How the rule score is weighted and banded, and when a candidate waiting in a stage turns amber then red."
            icon="bi-sliders"
            iconColor="purple"
            primaryAction={draft ? {
                label: saveMut.isPending ? "Saving…" : "Save",
                icon: "bi-check-lg",
                onClick: () => draft && saveMut.mutate(draft),
                variant: "primary",
                disabled: saveMut.isPending,
            } : undefined}
            loading={isLoading}
        >
            {isError ? (
                <EmptyState
                    variant="error"
                    size="sm"
                    title="Could not load settings"
                    description={apiErrorMessage(error, "Check your connection and try again.")}
                    action={<button onClick={() => refetch()} className="text-xs underline text-primary">Retry</button>}
                />
            ) : !settings && !isLoading ? (
                <EmptyState size="sm" title="No settings" description="Recruitment settings could not be loaded." />
            ) : settings ? (
                <div className="flex flex-col gap-5">
                    <div>
                        <p className="font-semibold text-[13px] mb-2">Scoring weights</p>
                        <WeightSliderList
                            fields={WEIGHT_FIELDS}
                            weights={settings.weights as unknown as Record<string, number>}
                            onChange={(next) => setDraft({ ...settings, weights: next as unknown as ScoringWeights })}
                            disabled={saveMut.isPending}
                        />
                    </div>
                    <div>
                        <p className="font-semibold text-[13px] mb-1">Score bands</p>
                        <p className="text-xs text-muted-foreground mb-3">
                            Minimum scores for Excellent, Good, and Fair. Below Fair shows as Weak on every card.
                        </p>
                        <div className="flex flex-col sm:flex-row gap-3">
                            {([
                                { key: "excellent" as const, label: "Excellent ≥" },
                                { key: "good" as const, label: "Good ≥" },
                                { key: "fair" as const, label: "Fair ≥" },
                            ]).map(({ key, label }) => {
                                const bands = settings.scoreBands ?? DEFAULT_SCORE_BANDS;
                                return (
                                    <NumberField
                                        key={key}
                                        label={label}
                                        value={bands[key] ?? NaN}
                                        onChange={(n) => setDraft({
                                            ...settings,
                                            scoreBands: { ...bands, [key]: Number.isFinite(n) ? n : bands[key] },
                                        })}
                                        minValue={0}
                                        maxValue={100}
                                        step={1}
                                        isDisabled={saveMut.isPending}
                                        className="flex-1"
                                    />
                                );
                            })}
                        </div>
                    </div>
                    <div>
                        <p className="font-semibold text-[13px] mb-1">Stage ageing</p>
                        <p className="text-xs text-muted-foreground mb-3">
                            Days sitting in one pipeline stage before the card ages, then stalls.
                        </p>
                        <div className="flex flex-col sm:flex-row gap-3">
                            {([
                                { key: "amberDays" as const, label: "Ageing (days)" },
                                { key: "redDays" as const, label: "Stalled (days)" },
                            ]).map(({ key, label }) => {
                                const ageing = settings.stageAgeing ?? DEFAULT_STAGE_AGEING;
                                return (
                                    <NumberField
                                        key={key}
                                        label={label}
                                        value={ageing[key] ?? NaN}
                                        onChange={(n) => setDraft({
                                            ...settings,
                                            stageAgeing: { ...ageing, [key]: Number.isFinite(n) ? n : ageing[key] },
                                        })}
                                        minValue={1}
                                        maxValue={365}
                                        step={1}
                                        isDisabled={saveMut.isPending}
                                        className="flex-1"
                                    />
                                );
                            })}
                        </div>
                    </div>
                    <div className="flex flex-col gap-2">
                        <p className="font-semibold text-[13px]">Automations</p>
                        <SwitchRow
                            title="Auto-Advance on Threshold"
                            description="Not wired yet. Would move a candidate to the next stage when their score clears the stage threshold."
                            checked={settings.autoRules.autoAdvanceEnabled}
                            onCheckedChange={(checked) => setRule("autoAdvanceEnabled", checked)}
                            disabled
                        />
                        <SwitchRow
                            title="Auto-Reject Below Floor"
                            description="Not wired yet. Would reject a candidate scoring under the floor without a human looking."
                            checked={settings.autoRules.autoRejectEnabled}
                            onCheckedChange={(checked) => setRule("autoRejectEnabled", checked)}
                            disabled
                        />
                        <SwitchRow
                            title="AI Screening (Claude)"
                            description="Not wired yet. The scoring you see is the deterministic four-factor rule score, not a model."
                            checked={settings.autoRules.aiScreeningEnabled}
                            onCheckedChange={(checked) => setRule("aiScreeningEnabled", checked)}
                            disabled
                        />
                    </div>
                </div>
            ) : (
                <div className="flex items-center justify-center py-4"><Spinner className="size-5 text-primary" /></div>
            )}
        </ConfigSectionCard>
    );
};

/** Same shell as Gift / Billing Configure: ConfigPageLayout + column stack + chip sections. */
const RecruitmentConfigurationMain = () => (
    <ConfigPageLayout>
        <div className="flex flex-col gap-4 px-4 sm:px-6 py-4">
            <MasterListSection
                title="Pipeline Stages"
                description="Stages candidates move through. Order follows sort order from the server."
                biIcon="bi-diagram-3"
                icon="chart-simple"
                tone={TRIO.blue}
                iconColor="blue"
                queryKey={queryKeys.recruitment.applicationStatuses()}
                labelField="name"
                fetchFn={getApplicationStatuses}
                createFn={(p) => createApplicationStatus(p as never)}
                updateFn={(id, p) => updateApplicationStatus(id, p as never)}
                deleteFn={deleteApplicationStatus}
                auditEntityType="APPLICATION_STATUS"
                flags={[
                    { key: "isDefault", label: "Default" },
                    { key: "isHiredOutcome", label: "Hired", tone: "success" },
                    { key: "isRejectedOutcome", label: "Rejected", tone: "danger" },
                    { key: "requiresReason", label: "Needs reason", tone: "warning" },
                ]}
                extraFromRow={pipelineExtraFromRow}
                extraToPayload={pipelineExtraToPayload}
                renderExtraFields={({ disabled, extra, setExtra }) => (
                    <>
                        <p className="font-semibold text-[13px] text-muted-foreground mt-2">Stage-Entry Email (Optional)</p>
                        <div className="flex flex-col gap-1.5">
                            <label htmlFor="pipeline-email-subject" className="text-sm font-medium">Email Subject</label>
                            <Input
                                id="pipeline-email-subject"
                                value={extra.emailSubject ?? ""}
                                onChange={(ev) => setExtra((prev) => ({ ...prev, emailSubject: ev.target.value }))}
                                disabled={disabled}
                            />
                        </div>
                        <div className="flex flex-col gap-1.5">
                            <label htmlFor="pipeline-email-body" className="text-sm font-medium">Email Body</label>
                            <Textarea
                                id="pipeline-email-body"
                                rows={4}
                                value={extra.emailBody ?? ""}
                                onChange={(ev) => setExtra((prev) => ({ ...prev, emailBody: ev.target.value }))}
                                disabled={disabled}
                            />
                            <p className="text-xs text-muted-foreground">
                                Tokens: {"{first_name} {candidate_name} {job_title} {stage_name} {application_ref}"}. Leave empty to disable.
                            </p>
                        </div>
                        <NumberField
                            label="Auto-Advance Threshold"
                            value={extra.threshold === "" ? NaN : Number(extra.threshold)}
                            onChange={(n) => setExtra((prev) => ({ ...prev, threshold: isNaN(n) ? "" : String(n) }))}
                            minValue={0}
                            maxValue={100}
                            step={1}
                            steppers={false}
                            isDisabled={disabled}
                            description="Kept with the stage for when auto-advance is wired; nothing moves a candidate on its own today."
                        />
                    </>
                )}
            />

            <ScorecardTemplateSection />
            <RubricComparisonSection />

            <MasterListSection
                title={`${TERMS.Requisition} Stages`}
                description="Lifecycle of a role (open / on-hold / filled)."
                biIcon="bi-file-earmark-text"
                icon="questionnaire-tablet"
                tone={TRIO.cyan}
                iconColor="teal"
                queryKey={queryKeys.recruitment.requisitionStages()}
                labelField="name"
                fetchFn={getRequisitionStages}
                createFn={(p) => createRequisitionStage(p as never)}
                updateFn={(id, p) => updateRequisitionStage(id, p as never)}
                deleteFn={deleteRequisitionStage}
                auditEntityType="REQUISITION_STAGE"
                flags={[
                    { key: "isDefault", label: "Default" },
                    { key: "isOpenTrigger", label: "Opens headcount", tone: "success" },
                    { key: "isTerminal", label: "Terminal" },
                ]}
            />

            <MasterListSection
                title="Rejection Reasons"
                description="Reasons captured when a candidate is rejected."
                biIcon="bi-x-circle"
                icon="cross"
                tone={TRIO.rose}
                iconColor="danger"
                queryKey={queryKeys.recruitment.rejectionReasons()}
                labelField="reason"
                fetchFn={getRejectionReasons}
                createFn={(p) => createRejectionReason(p as never)}
                updateFn={(id, p) => updateRejectionReason(id, p as never)}
                deleteFn={deleteRejectionReason}
                auditEntityType="REJECTION_REASON"
            />

            <MasterListSection
                title={`${TERMS.Candidate} Sources`}
                description="Where candidates come from (referral, careers page, agency…)."
                biIcon="bi-people"
                icon="user-tick"
                tone={TRIO.amber}
                iconColor="amber"
                queryKey={queryKeys.recruitment.applicantSources()}
                labelField="name"
                fetchFn={getApplicantSources}
                createFn={(p) => createApplicantSource(p as never)}
                updateFn={(id, p) => updateApplicantSource(id, p as never)}
                deleteFn={deleteApplicantSource}
                flags={[{ key: "isReferral", label: "Referral", tone: "brand" }]}
                auditEntityType="APPLICANT_SOURCE"
                // "Careers Page": public applications are filed under it (renameable, not deletable).
                isBuiltIn={(row) => !!(row as { code?: string | null }).code}
            />

            <ScoringAutomationSection />
        </div>
    </ConfigPageLayout>
);

export default withDeleteSection('recruitment', RecruitmentConfigurationMain);
