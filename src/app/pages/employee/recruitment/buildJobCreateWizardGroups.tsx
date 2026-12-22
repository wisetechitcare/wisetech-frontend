import { useEffect } from "react";
import { useFormikContext } from "formik";
import { useQuery } from "@tanstack/react-query";
import { Briefcase, ClipboardList, Share2 } from "lucide-react";
import { TRIO } from "@app/modules/common/components/ui";
import { SearchSelect } from "@/ds/patterns/search-select";
import { queryKeys } from "@/lib/queryKeys";
import { getRequisitionById } from "@services/recruitment";
import type { WizardGroup } from '@/shared/form-engine';
import type { OnboardingSectionsProps } from "../forms/onboarding/OnboardingSections";
import { FormCard } from "./FormCard";
import { RequisitionFormFields } from "./RequisitionFormFields";
import { PostingFormFields, type PostingRoleOption } from "./PostingFormFields";
import { ApplyFormConfigBuilder } from "./ApplyFormConfigBuilder";
import {
    jobCreateValuesFromEntities,
    roleSectionComplete,
    type JobCreateFormValues,
} from "./jobCreateFormValues";

export interface BuildJobCreateArgs {
    companyId?: string;
    bandCurrency?: string | null;
    branchUsable?: boolean;
    levels?: ReadonlyArray<{ id: string; name: string }>;
    hideLevels?: boolean;
    stages?: ReadonlyArray<{ id: string; name: string }>;
    disabled?: boolean;
    /** Role fields locked (approval pending / read-only permission). */
    roleDisabled?: boolean;
    rejectedNotice?: boolean;
    /**
     * New Advert on an existing open role — Role step is a picker, submit creates
     * a posting only (same Advert + Screening leaves as Create/Edit Role).
     */
    attachMode?: boolean;
    roleOptions?: PostingRoleOption[];
    rolesLoading?: boolean;
}

/** Prefill public description from role JD once (no AI). */
function AdvertDescriptionPrefill() {
    const { values, setFieldValue } = useFormikContext<JobCreateFormValues>();
    useEffect(() => {
        if (values.descriptionPrefillDone) return;
        const jd = (values.role?.jobDescription ?? "").trim();
        const desc = (values.advert?.descriptionHtml ?? "").trim();
        if (jd && !desc) {
            void setFieldValue("advert.descriptionHtml", jd);
        }
        void setFieldValue("descriptionPrefillDone", true);
    }, [values.descriptionPrefillDone, values.role?.jobDescription, values.advert?.descriptionHtml, setFieldValue]);
    return null;
}

function RoleLeaf({ args }: { args: BuildJobCreateArgs }) {
    return (
        <FormCard icon={<Briefcase />} tone="blue" title="Internal role" description="Headcount request — who, where, and the pay band.">
            <RequisitionFormFields
                companyId={args.companyId}
                bandCurrency={args.bandCurrency}
                branchUsable={args.branchUsable}
                levels={args.levels}
                hideLevels={args.hideLevels}
                stages={args.stages}
                rejectedNotice={args.rejectedNotice}
                disabled={args.disabled || args.roleDisabled}
            />
        </FormCard>
    );
}

/** Attach-only: pick an open role; seed role slice for summary + JD prefill (DRY with edit loader). */
function AttachRoleLeaf({ args }: { args: BuildJobCreateArgs }) {
    const { values, setFieldValue } = useFormikContext<JobCreateFormValues>();
    const selectedId = values.advert.requisitionId ?? "";
    const options = args.roleOptions ?? [];

    const { data: selectedReq } = useQuery({
        queryKey: [...queryKeys.recruitment.requisitions(args.companyId), "one", selectedId],
        queryFn: () => getRequisitionById(selectedId),
        enabled: Boolean(selectedId),
    });

    useEffect(() => {
        if (!selectedReq) return;
        const seeded = jobCreateValuesFromEntities(selectedReq, null);
        void setFieldValue("role", seeded.role);
        void setFieldValue("headcountText", seeded.headcountText);
        void setFieldValue("advert.requisitionId", selectedReq.id);
        if (!(values.advert.title ?? "").trim()) {
            void setFieldValue("advert.title", selectedReq.title);
        }
        // Allow AdvertDescriptionPrefill to copy JD once after a role is chosen.
        void setFieldValue("descriptionPrefillDone", false);
        // eslint-disable-next-line react-hooks/exhaustive-deps -- only re-seed when the chosen role changes
    }, [selectedReq?.id]);

    return (
        <FormCard icon={<Briefcase />} tone="blue" title="Choose role" description="Only approved, open roles can be advertised.">
            <SearchSelect
                id="attach-role"
                label="Role"
                required
                value={selectedId}
                onValueChange={(v) => void setFieldValue("advert.requisitionId", v ?? "")}
                options={options.map((r) => ({
                    value: r.id,
                    label: r.prefix ? `${r.prefix} · ${r.title}` : r.title,
                }))}
                placeholder={
                    args.rolesLoading
                        ? "Loading roles…"
                        : options.length
                          ? "Choose an approved role"
                          : "No approved roles yet"
                }
                disabled={args.disabled || args.rolesLoading || options.length === 0}
                hint="The role an advert points at cannot be changed later — its public link is minted for this one."
            />
            {selectedReq?.title && (
                <p className="text-sm text-muted-foreground">
                    Internal role: <strong>{selectedReq.title}</strong>
                    {selectedReq.prefix ? ` (${selectedReq.prefix})` : ""}
                </p>
            )}
        </FormCard>
    );
}

function AdvertLeaf({ args }: { args: BuildJobCreateArgs }) {
    return (
        <FormCard icon={<Share2 />} tone="cyan" title="Careers advert" description="What candidates see on the public careers page.">
            <AdvertDescriptionPrefill />
            <PostingFormFields disabled={args.disabled} />
        </FormCard>
    );
}

function ScreeningLeaf({ args }: { args: BuildJobCreateArgs }) {
    const { values, setFieldValue } = useFormikContext<JobCreateFormValues>();
    return (
        <FormCard icon={<ClipboardList />} tone="purple" title="Screening questions" description="Extra fields on the public apply form. Knock-out answers reject the application immediately.">
            <ApplyFormConfigBuilder
                value={values.applyFormConfig}
                onChange={(applyFormConfig) => void setFieldValue("applyFormConfig", applyFormConfig)}
                disabled={args.disabled}
            />
        </FormCard>
    );
}

const attachRoleChosen = (v: JobCreateFormValues) => Boolean(v.advert?.requisitionId);

/**
 * Leaf ids in rail order. The host keys its Summary aside and Review cards by these,
 * so a renamed leaf cannot silently lose its rows.
 */
export const JOB_CREATE_LEAF_IDS = ["role", "advert", "screening"] as const;
export type JobCreateLeafId = (typeof JOB_CREATE_LEAF_IDS)[number];

/**
 * Create / Edit / Attach Advert wizard rail — Role · Advert · Screening.
 * Attach reuses Advert + Screening; Role step is a picker (no new requisition).
 */
export function buildJobCreateWizardGroups(args: BuildJobCreateArgs): WizardGroup<OnboardingSectionsProps>[] {
    const attach = Boolean(args.attachMode);
    return [
        {
            id: "role-group",
            label: "Role",
            icon: "briefcase",
            children: [
                attach
                    ? {
                        id: "role",
                        label: "Choose role",
                        title: "Choose role",
                        subtitle: "Approved open role this advert belongs to",
                        icon: "briefcase",
                        tone: TRIO.blue,
                        fields: ["advert"],
                        requiredFields: ["advert"],
                        isComplete: (v) => attachRoleChosen(v as JobCreateFormValues),
                        render: (_p: OnboardingSectionsProps) => <AttachRoleLeaf args={args} />,
                    }
                    : {
                        id: "role",
                        label: "Internal role",
                        title: "Internal role",
                        subtitle: "Title, org, headcount and CTC",
                        icon: "briefcase",
                        tone: TRIO.blue,
                        fields: ["role", "headcountText"],
                        requiredFields: ["role"],
                        isComplete: (v) => roleSectionComplete(v as JobCreateFormValues),
                        render: (_p: OnboardingSectionsProps) => <RoleLeaf args={args} />,
                    },
            ],
        },
        {
            id: "advert-group",
            label: "Advert",
            icon: "share",
            children: [
                {
                    id: "advert",
                    label: "Careers advert",
                    title: "Careers advert",
                    subtitle: "Public title, location and description",
                    icon: "share",
                    tone: TRIO.cyan,
                    fields: ["advert"],
                    render: (_p: OnboardingSectionsProps) => <AdvertLeaf args={args} />,
                },
            ],
        },
        {
            id: "screening-group",
            label: "Screening",
            icon: "questionnaire-tablet",
            children: [
                {
                    id: "screening",
                    label: "Questions",
                    title: "Screening questions",
                    subtitle: "Optional apply-form fields",
                    icon: "questionnaire-tablet",
                    tone: TRIO.purple,
                    fields: ["applyFormConfig"],
                    render: (_p: OnboardingSectionsProps) => <ScreeningLeaf args={args} />,
                },
            ],
        },
    ];
}
