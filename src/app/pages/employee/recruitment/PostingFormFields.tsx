import { useFormikContext } from "formik";
import { DatePickerField } from "@/ds/ui/date-picker-field";
import { FormikTextArea, FormikTextField } from "@/ds/patterns/formik-fields";
import { SearchSelect } from "@/ds/patterns/search-select";
import { SwitchField } from "@/ds/patterns/switch-field";
import type { JobCreateFormValues } from "./jobCreateFormValues";
import type { PostingPayload } from "@services/recruitment";

export interface PostingRoleOption {
    id: string;
    title: string;
    prefix?: string | null;
}

export interface PostingFormFieldsProps {
    /** When set, show Role picker (attach-to-existing advert flow). */
    roleOptions?: PostingRoleOption[];
    rolesLoading?: boolean;
    roleLocked?: boolean;
    roleError?: string;
    /** Show the Publish immediately / Published switch (the wizard uses its footer instead). */
    showPublishSwitch?: boolean;
    isEditing?: boolean;
    disabled?: boolean;
}

/**
 * Public advert fields, bound to the wizard's `advert.*` values.
 * Screening questions stay on `ApplyFormConfigBuilder` (caller composes).
 */
export function PostingFormFields({
    roleOptions,
    rolesLoading = false,
    roleLocked = false,
    roleError,
    showPublishSwitch = false,
    isEditing = false,
    disabled = false,
}: PostingFormFieldsProps) {
    const { values, setFieldValue } = useFormikContext<JobCreateFormValues>();
    const value = values.advert;
    const patch = (partial: Partial<PostingPayload>) => void setFieldValue("advert", { ...value, ...partial });

    return (
        <div className="flex flex-col gap-4">
            {roleOptions && (
                <SearchSelect
                    id="advert-role"
                    label="Role"
                    required
                    clearable={false}
                    value={value.requisitionId ?? ""}
                    onValueChange={(v) => patch({ requisitionId: v ?? "" })}
                    options={roleOptions.map((r) => ({
                        value: r.id,
                        label: r.prefix ? `${r.prefix} · ${r.title}` : r.title,
                    }))}
                    placeholder={
                        rolesLoading
                            ? "Loading roles…"
                            : roleOptions.length
                              ? "Choose an approved role"
                              : "No approved roles yet"
                    }
                    disabled={roleLocked || rolesLoading || disabled}
                    error={roleError}
                    hint={
                        roleLocked
                            ? "The role an advert points at cannot be changed — its public link was minted for this one. Remove the advert and post the role again."
                            : "Only approved, open roles can be advertised."
                    }
                />
            )}
            <FormikTextField
                name="advert.title"
                label="Public Title"
                hint="Defaults to the role's own title if left blank."
                disabled={disabled}
            />
            <div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2">
                <FormikTextField name="advert.location" label="Location" disabled={disabled} />
                <FormikTextField name="advert.employmentType" label="Employment Type" disabled={disabled} />
            </div>
            <DatePickerField
                label="Closes On"
                value={value.expiresAt ?? ""}
                onChange={(v) => patch({ expiresAt: v || null })}
                description="After this date the advert comes off the careers page on its own. Leave blank to keep it up until you take it down."
                isDisabled={disabled}
            />
            <FormikTextArea
                name="advert.descriptionHtml"
                label="Public Description"
                rows={3}
                hint="What a candidate reads. The internal job description is not published."
                disabled={disabled}
            />
            <SwitchField
                label="Remote"
                checked={!!value.isRemote}
                onChange={(on) => patch({ isRemote: on })}
                disabled={disabled}
            />
            <SwitchField
                label="Show Salary Range Publicly"
                hint="Puts this role's CTC band on the careers page and in its Google listing. Off by default — it is internal pay data, and once published it cannot be unseen."
                checked={!!value.showSalary}
                onChange={(on) => patch({ showSalary: on })}
                disabled={disabled}
            />
            <SwitchField
                label="Email applicants a confirmation link"
                hint="On: an application counts once the applicant confirms. Off: it counts as soon as it arrives, their address is not checked, and they get no status link."
                checked={value.confirmByEmail ?? true}
                onChange={(on) => patch({ confirmByEmail: on })}
                disabled={disabled}
            />
            {showPublishSwitch && (
                <SwitchField
                    label={isEditing ? "Published" : "Publish immediately"}
                    hint="Make it live on the careers page."
                    checked={!!value.isPublished}
                    onChange={(on) => patch({ isPublished: on })}
                    disabled={disabled}
                />
            )}
        </div>
    );
}

export default PostingFormFields;
