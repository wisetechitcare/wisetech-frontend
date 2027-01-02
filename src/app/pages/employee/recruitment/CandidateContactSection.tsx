import { useState } from "react";
import { useFormikContext } from "formik";
import { Info, Mail, Share2 } from "lucide-react";
import { FormikPhoneField, FormikTextField } from "@/ds/patterns/formik-fields";
import { Alert, AlertDescription } from "@/ds/ui/alert";
import { FormCard } from "./FormCard";
import { checkEmailDomain } from "@utils/emailDomain";
import type { OnboardingSectionsProps } from "../forms/onboarding/OnboardingSections";
import type { CandidateFormValues } from "./candidateProfile";

/**
 * Candidate Contact leaf. Does not render the employee form's PersonalContactInfo.
 */
export function CandidateContactSection({
  formikProps,
  softRequired = true,
}: OnboardingSectionsProps) {
  const { values, validateField } = useFormikContext<CandidateFormValues>();
  const contactRequired = !softRequired;

  const [emailFocused, setEmailFocused] = useState(false);
  const savedEmail = String(formikProps?.initialValues?.personalEmailId ?? "");
  const emailChanged = String(values.personalEmailId ?? "") !== savedEmail;
  const showEmailWarning = Boolean(savedEmail) && (emailFocused || emailChanged);

  return (
    <div className="flex flex-col gap-4">
      <Alert variant="info">
        <Info aria-hidden />
        <AlertDescription>
          Email or phone is required to save this candidate — at least one must be filled in.
        </AlertDescription>
      </Alert>

      <FormCard icon={<Mail />} tone="blue" title="Email & phone" description="At least one of email or personal phone.">
        <div className="grid items-start gap-4 md:grid-cols-2">
          <div
            className="flex min-w-0 flex-col gap-2 md:col-span-2"
            onFocus={() => setEmailFocused(true)}
            onBlur={() => {
              setEmailFocused(false);
              void checkEmailDomain(values.personalEmailId).then(() => {
                void validateField("personalEmailId");
              });
            }}
          >
            <FormikTextField name="personalEmailId" label="Personal Email Address" type="email" required={contactRequired} />
            {showEmailWarning && (
              <Alert variant="warning">
                <Info aria-hidden />
                <AlertDescription>
                  Changing this address changes where password setup and sign-in emails are delivered.
                  Company email sign-in is not affected.
                </AlertDescription>
              </Alert>
            )}
          </div>
          <FormikPhoneField
            name="personalPhoneNumber"
            extensionName="personalPhoneNumberExtension"
            label="Personal Phone Number"
            required={contactRequired}
          />
          <FormikPhoneField name="alternatePhoneNumber" label="Alternate Phone Number" />
        </div>
      </FormCard>

      <FormCard icon={<Share2 />} tone="cyan" title="Social profiles" description="Optional links for sourcing context.">
        <div className="grid gap-4 md:grid-cols-3">
          <FormikTextField name="linkedInProfileUrl" label="LinkedIn Profile URL" />
          <FormikTextField name="instagramProfileUrl" label="Instagram Profile URL" />
          <FormikTextField name="facebookProfileUrl" label="Facebook Profile URL" />
        </div>
      </FormCard>
    </div>
  );
}

export default CandidateContactSection;
