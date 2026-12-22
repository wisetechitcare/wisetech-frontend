import { useFormikContext } from "formik";
import { Briefcase } from "lucide-react";
import { useEmployeeDirectory } from "@app/modules/common/components/useEmployeeDirectory";
import { PersonPicker } from "@/ds/patterns/person-picker";
import { DatePickerField } from "@/ds/ui/date-picker-field";
import { Field, FieldDescription, FieldLabel } from "@/ds/ui/field";
import { Switch } from "@/ds/ui/switch";
import type { CandidateFormValues } from "./candidateProfile";
import { FormCard } from "./FormCard";

/**
 * Candidate-only hiring subset: proposed joining + referred-by (+ blacklist on edit).
 * Source lives on the Application strip (ApplicantSource master, not employee Source of Hire).
 * Referred-by uses the kit Person Picker (avatar, code and role).
 */
export function CandidateHiringSection({
  disabled,
  showBlacklist = false,
}: {
  disabled?: boolean;
  /** Edit mode only — create never blacklists a brand-new row. */
  showBlacklist?: boolean;
}) {
  const { values, setFieldValue } = useFormikContext<CandidateFormValues>();
  const { data: employees = [] } = useEmployeeDirectory();
  const people = employees.map((e) => ({ id: e.id, name: e.name, code: e.employeeCode, subtitle: e.designation, avatarUrl: e.avatar }));

  return (
    <FormCard icon={<Briefcase />} tone="purple" title="Hiring information" description="Proposed joining and who referred them — optional until offer.">
      <div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2">
        <DatePickerField
          label="Proposed joining date"
          value={values.proposedJoiningDate || null}
          onChange={(v) => setFieldValue("proposedJoiningDate", v)}
          isDisabled={disabled}
          description="Optional until an offer is made."
        />
        <Field>
          <FieldLabel id="candidate-referrer-label">Referred by</FieldLabel>
          <PersonPicker
            aria-labelledby="candidate-referrer-label"
            placeholder="Not recorded"
            people={people}
            value={values.referredById ? [values.referredById] : []}
            onChange={(ids) => setFieldValue("referredById", ids[0] ?? "")}
            disabled={disabled}
          />
          <FieldDescription>Optional. A colleague who referred this candidate.</FieldDescription>
        </Field>
        {showBlacklist && (
          <div className="flex items-start gap-2.5">
            <Switch
              id="candidate-blacklisted"
              checked={values.isBlacklisted}
              onCheckedChange={(on) => setFieldValue("isBlacklisted", on)}
              disabled={disabled}
            />
            <label htmlFor="candidate-blacklisted" className="cursor-pointer text-sm">
              <span className="font-medium">Blacklisted</span>
              <span className="block text-muted-foreground">
                Keeps the record (and its audit trail) but blocks new pool/role adds — the server refuses them.
              </span>
            </label>
          </div>
        )}
      </div>
    </FormCard>
  );
}

export default CandidateHiringSection;
