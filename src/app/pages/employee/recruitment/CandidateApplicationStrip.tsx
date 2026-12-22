import { useFormikContext } from "formik";
import { useParams } from "react-router-dom";
import { EmailToggle, useNewApplicationHasEmail } from "./EmailToggle";
import { useQuery } from "@tanstack/react-query";
import { Alert, AlertDescription } from "@/ds/ui/alert";
import { DatePickerField } from "@/ds/ui/date-picker-field";
import { Briefcase, Info, MapPin, UserRound, Wallet } from "lucide-react";
import { FormikTextField } from "@/ds/patterns/formik-fields";
import { SearchSelect } from "@/ds/patterns/search-select";
import { NumberField } from "@/ds/ui/number-field";
import { currencyInputFormat } from "@utils/currency";
import { queryKeys } from "@/lib/queryKeys";
import { useEmployeeLevels } from "@/hooks/useEmployeeLevels";
import { annualAmountError } from "@utils/ctc";
import { isRoleOpenForCandidates } from "@utils/requisitions";
import { getApplicantSources, getRequisitions, type ApplicantSource, type JobRequisition } from "@services/recruitment";
import type { CandidateFormValues } from "./candidateProfile";
import { FormCard } from "./FormCard";

/**
 * Hiring facts the employee onboarding wizard does not have — role, salary ask,
 * notice, seniority, recruitment source. Resume lives on the Documents leaf.
 */
interface Props {
  roleRequired?: boolean;
  companyId?: string;
  disabled?: boolean;
}

export function CandidateApplicationStrip({
  roleRequired = false,
  companyId,
  disabled,
}: Props) {
  const { values, setFieldValue, touched } = useFormikContext<CandidateFormValues>();
  const { levels, isEmpty: noLevels } = useEmployeeLevels();
  // Only a NEW candidate gets an application from this form; editing one mails nothing.
  const isNew = !useParams().applicantId;
  const hasEmail = useNewApplicationHasEmail();
  const { data: sources = [] } = useQuery({
    queryKey: queryKeys.recruitment.applicantSources(),
    queryFn: getApplicantSources,
  });
  const { data: requisitions = [], isLoading: rolesLoading } = useQuery({
    queryKey: queryKeys.recruitment.requisitions(companyId),
    queryFn: () => getRequisitions(companyId),
  });
  const openRoles = (requisitions as JobRequisition[]).filter(isRoleOpenForCandidates);
  const showRoleError = roleRequired && Boolean(touched.requisitionId) && !values.requisitionId;
  const noOpenRoles = !rolesLoading && openRoles.length === 0;

  /** A yearly salary, typed as money in the viewer's currency; empty is "not given", never 0. */
  const salary = (field: "currentCtc" | "expectedCtc", label: string, what: string) => {
    const error = annualAmountError(what, values[field]);
    return (
      <NumberField
        label={label}
        steppers={false}
        minValue={0}
        isDisabled={disabled}
        isInvalid={!!error}
        errorMessage={error}
        description="Full yearly amount"
        formatOptions={currencyInputFormat()}
        value={values[field] == null ? NaN : Number(values[field])}
        onChange={(v) => setFieldValue(field, Number.isNaN(v) ? null : v)}
      />
    );
  };
  const whole = (field: "totalExperienceMonths" | "noticePeriodDays", label: string, hint: string) => (
    <NumberField
      label={label}
      steppers={false}
      minValue={0}
      formatOptions={{ maximumFractionDigits: 0 }}
      isDisabled={disabled}
      description={hint}
      value={values[field] == null || String(values[field]) === "" ? NaN : Number(values[field])}
      onChange={(v) => setFieldValue(field, Number.isNaN(v) ? "" : v)}
    />
  );

  return (
    <div className="flex flex-col gap-4">
      <FormCard icon={<Briefcase />} tone="blue" title="Role" description="Approved open roles only — full seats are hidden.">
        {noOpenRoles && (
          <Alert variant="info">
            <Info aria-hidden />
            <AlertDescription>
              {roleRequired
                ? "No approved roles with open seats. Approve a requisition or free a seat in Recruitment › Roles before continuing."
                : "No approved roles with open seats right now. You can still add them to the candidate pool without a role."}
            </AlertDescription>
          </Alert>
        )}
        <SearchSelect
          id="requisitionId"
          label="Role"
          required={roleRequired}
          clearable={!roleRequired}
          value={values.requisitionId || null}
          onValueChange={(v) => setFieldValue("requisitionId", v ?? "")}
          options={openRoles.map((r) => ({
            value: r.id,
            label: r.prefix ? `${r.prefix} · ${r.title}` : r.title,
          }))}
          placeholder={rolesLoading ? "Loading roles…" : openRoles.length ? "Choose an approved role" : "No approved roles yet"}
          disabled={disabled || rolesLoading || noOpenRoles}
          error={showRoleError ? "Choose the role they are applying for" : undefined}
          hint={roleRequired
            ? "Only approved, open roles are listed."
            : "Optional. With a role they go onto its pipeline; without one they join the pool."}
        />
        {isNew && hasEmail && values.requisitionId && (
          <EmailToggle checked={values.notifyCandidate} onChange={(v) => setFieldValue("notifyCandidate", v)} label="Email the candidate" />
        )}
      </FormCard>

      <FormCard icon={<Wallet />} tone="amber" title="Compensation & notice">
        <div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2">
          {salary("currentCtc", "Current Salary", "Current salary")}
          {salary("expectedCtc", "Expected Salary", "Expected salary")}
          {whole("totalExperienceMonths", "Experience", "In months")}
          {whole("noticePeriodDays", "Notice Period", "In days")}
        </div>
      </FormCard>

      <FormCard icon={<UserRound />} tone="purple" title="Background" description="Title, employer, seniority and source.">
        <div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2">
          {!noLevels && (
            <SearchSelect
              id="employeeLevelId"
              label="Seniority"
              value={values.employeeLevelId || null}
              onValueChange={(v) => setFieldValue("employeeLevelId", v ?? "")}
              options={levels.map((l) => ({ value: l.id, label: l.name }))}
              placeholder="Not set"
              disabled={disabled}
            />
          )}
          <SearchSelect
            id="sourceId"
            label="Where They Came From"
            value={values.sourceId || null}
            onValueChange={(v) => setFieldValue("sourceId", v ?? "")}
            options={sources.map((s: ApplicantSource) => ({ value: s.id, label: s.name }))}
            placeholder="Not recorded"
            hint="Channel attribution for recruiting spend."
            disabled={disabled}
          />
          <FormikTextField name="currentTitle" label="Current Title" disabled={disabled} />
          <FormikTextField name="currentEmployer" label="Current Employer" disabled={disabled} />
        </div>
      </FormCard>

      <FormCard icon={<MapPin />} tone="green" title="Availability & online presence" description="When they can start, where they want to work, and their portfolio.">
        <div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2">
          <DatePickerField
            label="Available from"
            value={values.availabilityDate || null}
            onChange={(v) => setFieldValue("availabilityDate", v ?? "")}
            isDisabled={disabled}
            description="Earliest date the candidate can start."
          />
          <FormikTextField
            name="preferredLocations"
            label="Preferred locations"
            hint="Comma-separated, most preferred first — e.g. Mumbai, Pune, Remote"
            disabled={disabled}
          />
          <FormikTextField
            name="portfolioUrl"
            label="Portfolio or personal site"
            hint="A link to their work, e.g. https://jane.dev"
            disabled={disabled}
          />
        </div>
      </FormCard>
    </div>
  );
}

export default CandidateApplicationStrip;
