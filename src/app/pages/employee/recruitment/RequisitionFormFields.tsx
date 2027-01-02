import { useFormikContext } from "formik";
import { DatePickerField } from "@/ds/ui/date-picker-field";
import { NumberField } from "@/ds/ui/number-field";
import { FormikTextArea, FormikTextField } from "@/ds/patterns/formik-fields";
import { SearchSelect } from "@/ds/patterns/search-select";
import { DepartmentDesignationFields } from "@app/modules/common/components/DepartmentDesignationFields";
import { RecruitmentBranchField } from "./RecruitmentBranchField";
import { bandErrors } from "./requisitionFormModel";
import type { JobCreateFormValues } from "./jobCreateFormValues";
import type { RequisitionPayload } from "@services/recruitment";
import { currencyInputFormat } from "@utils/currency";

export interface RequisitionFormFieldsProps {
    companyId?: string;
    /** ISO currency for the CTC band (branch-resolved). */
    bandCurrency?: string | null;
    branchUsable?: boolean;
    levels?: ReadonlyArray<{ id: string; name: string }>;
    hideLevels?: boolean;
    stages?: ReadonlyArray<{ id: string; name: string }>;
    /** Rejected-status notice on edit. */
    rejectedNotice?: boolean;
    disabled?: boolean;
}

const toOptions = (rows: ReadonlyArray<{ id: string; name: string }>) =>
    rows.map((r) => ({ value: r.id, label: r.name }));

/** Internal role fields of the Create / Edit Role wizard, bound to its `role.*` values. */
export function RequisitionFormFields({
    companyId,
    bandCurrency,
    branchUsable = true,
    levels = [],
    hideLevels = false,
    stages = [],
    rejectedNotice = false,
    disabled = false,
}: RequisitionFormFieldsProps) {
    const { values, setFieldValue } = useFormikContext<JobCreateFormValues>();
    const value = values.role;
    const band = bandErrors(value.minCtc, value.maxCtc);
    const patch = (partial: Partial<RequisitionPayload>) => void setFieldValue("role", { ...value, ...partial });
    const headcount = values.headcountText === "" ? Number.NaN : Number(values.headcountText);
    const money = currencyInputFormat(bandCurrency ?? undefined);

    return (
        <div className="flex flex-col gap-4">
            {rejectedNotice && (
                <p className="text-sm text-muted-foreground">
                    This requisition was rejected. Adjust it, save, then resubmit it for approval.
                </p>
            )}
            <FormikTextField name="role.title" label="Title" required disabled={disabled} />
            <FormikTextArea name="role.jobDescription" label="Job Description" className="min-w-0" rows={3} disabled={disabled} />
            <div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <NumberField
                    label="Headcount"
                    isRequired
                    validationBehavior="aria"
                    minValue={1}
                    formatOptions={{ maximumFractionDigits: 0 }}
                    value={headcount}
                    onChange={(n) => void setFieldValue("headcountText", Number.isNaN(n) ? "" : String(n))}
                    isDisabled={disabled}
                />
                <DatePickerField
                    label="Target Start Date"
                    value={value.targetStartDate}
                    onChange={(v) => patch({ targetStartDate: v || null })}
                    isDisabled={disabled}
                />
                {!hideLevels && (
                    <SearchSelect
                        id="role-level"
                        label="Seniority"
                        value={value.employeeLevelId ?? ""}
                        onValueChange={(v) => patch({ employeeLevelId: v })}
                        options={toOptions(levels)}
                        placeholder="Not set"
                        disabled={disabled}
                    />
                )}
            </div>
            <RecruitmentBranchField
                companyId={companyId}
                required
                value={value.branchId}
                onChange={(v) => patch({ branchId: v })}
                error={value.branchId && !branchUsable ? "This branch is no longer active. Choose another." : undefined}
                disabled={disabled}
            />
            <DepartmentDesignationFields
                departmentId={value.departmentId ?? null}
                designationId={value.designationId ?? null}
                onChange={(next) => patch({ departmentId: next.departmentId, designationId: next.designationId })}
                disabled={disabled}
            />
            <div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <NumberField
                    label="Min CTC"
                    description="Per year"
                    steppers={false}
                    minValue={0}
                    formatOptions={money}
                    value={value.minCtc ?? Number.NaN}
                    onChange={(n) => patch({ minCtc: Number.isNaN(n) ? null : n })}
                    isInvalid={!!band.min}
                    errorMessage={band.min}
                    isDisabled={disabled}
                />
                <NumberField
                    label="Max CTC"
                    description="Per year"
                    steppers={false}
                    minValue={0}
                    formatOptions={money}
                    value={value.maxCtc ?? Number.NaN}
                    onChange={(n) => patch({ maxCtc: Number.isNaN(n) ? null : n })}
                    isInvalid={!!band.max}
                    errorMessage={band.max}
                    isDisabled={disabled}
                />
                {stages.length > 0 && (
                    <SearchSelect
                        id="role-stage"
                        label="Stage"
                        value={value.requisitionStageId ?? ""}
                        onValueChange={(v) => patch({ requisitionStageId: v })}
                        options={toOptions(stages)}
                        placeholder="Default"
                        disabled={disabled}
                    />
                )}
            </div>
        </div>
    );
}

export default RequisitionFormFields;
