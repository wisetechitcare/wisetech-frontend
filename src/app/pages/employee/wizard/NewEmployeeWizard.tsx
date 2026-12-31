import { resolveActiveOrgId } from '@utils/activeOrg';
import { safeJsonParse } from "@utils/safeJson";
import { canViewCommercial } from "@utils/can";
import { Fragment, useCallback, useEffect, useRef, useState, type MutableRefObject } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { Form, Formik, FormikValues, useFormikContext } from "formik";
import { Box } from '@mui/material';
import { WtButton, WtIconButton, WtWizardDialog } from '@app/modules/common/components/ui';
import { Alert, AlertDescription } from '@/ds/ui/alert';
import { toast } from '@/ds/ui/sonner';
import { Info } from 'lucide-react';
import * as Yup from "yup";
import { workExperienceDatesTest } from "./workExperienceDates";
import dayjs from "dayjs";
import { DATE_FORMATS, formatDate } from "@utils/dateFormats";
import { alertDialog, confirmDialog, ConfirmDiscardDialog, safeHtml } from "@app/modules/common/components/ui";
import ManagerHandoverDialog, { type ManagerReplacement } from "@app/modules/common/components/ManagerHandoverDialog";
import { getManagedProjects, type ManagedProject } from "@services/projects";
// Only the section-id/field-map constants are still needed — the step components
// they used to accompany are superseded by OnboardingWorkspace's 7-step config.
import { SECTION_OF_FIELD, ALL_SECTION_IDS } from "./steps/Step2";
import { UploadState } from "./components/ObUploadStatus";
import OnboardingWorkspace from "../forms/onboarding/OnboardingWorkspace";
import { buildEducationPayload, createEducationRow, getActiveEducationRows, getEducationCompletionValues, hasStartedEducationInfo, normalizeEducationRows } from "../../../../utils/educationUtils";
import "../glass.css";
import "./steps/Step2.css";
import { EMAIL_FORMAT, isUndeliverableEmail, undeliverableEmailMessage } from "@utils/emailDomain";
import { updateUser } from "@services/users";
import {
  createAddressDetails,
  createBankDetails,
  createDocumentsDetails,
  createEducationalDetails,
  createEmergencyContacts,
  createEmergencyDetails,
  createPreviousExperienceDetails,
  createRejoinHistoryDetails,
  fetchWizardData,
  fetchApprovalWorkflowConfigs,
  updateAddressDetails,
  updateBankDetails,
  updateDocumentDetails,
  updateEducationalDetails,
  updateEmergencyContact,
  updateEmergencyDetails,
  updateEmployee,
  updateEmployeeRolesById,
  updateOnboardingDocumentDetailsById,
  updatePreviousExpDetails,
  updateRejoinHistoryDetails,
  deleteAllRejoinHistoryByEmployeeId,
} from "@services/employee";
import { approvalChainsFromConfigs, emptyApprovalChains, persistApprovalChains } from "@app/components/ApprovalSettings";
import { fetchCompanyOverview } from "@services/company";
import { clearConversion } from "@services/recruitment";
import { employeeOnBardingFormRegexes } from "@constants/regex";
import { normalizeEmployeeGender } from "@utils/employeeGender";
import { AppIcon } from '@app/modules/common/components/ui/AppIcon';
import { apiErrorMessage } from '@utils/apiError';
import { ONBOARDING_CASES } from "@utils/featureFlags";
import { useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/lib/queryKeys";
import { useOnboardingCase } from "@/hooks/use-onboarding-case";
import { clearBrowserDraft, clearBrowserPhoto, loadBrowserDraft, loadBrowserPhoto, saveBrowserDraft, saveBrowserPhoto } from "./browser-draft";
import { hireFromBrowser } from "./browser-hire";
import { documentUploadName, filesNotUploaded, PROFILE_PHOTO, storedFileFields } from "./draft-snapshot";
import { hireFromCase } from "./case-hire";
import {
  calendarDay, deductionsToSave, storedDatesForForm, storedRejoinForForm, storedWorkExpForForm, hasDocumentInfo, hasFamilyInfo, hasWorkExpInfo, readProfessionalFeesEnabled, reimbursementLimit,
  type WizardValues,
} from "./hire-payload";
import { identityFromDocuments } from "./identityDocuments";
import OnboardingSaveNotice, { saveStatusText } from "./OnboardingSaveNotice";
import type { StoredFile } from "@services/onboarding";
import { storePickedFiles, uploadCategoryFor, type PickedFiles } from "./picked-files";

const hasDraftValue = (value: any) => {
  if (value === undefined || value === null) return false;
  if (typeof value === "boolean") return value;
  if (Array.isArray(value)) return value.length > 0;
  return String(value).trim() !== "";
};

// Recursively marks every leaf of a value as `touched`, preserving Formik's nested
// shape (arrays/objects) so `meta.touched` resolves correctly for dot-path fields
// like "addressInfo.presentAddressLine1" — used to reveal validation errors for a
// whole section at once when a user tries to skip past it.
const touchDeep = (value: any): any => {
  if (Array.isArray(value)) return value.map(touchDeep);
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, touchDeep(v)]));
  return true;
};

// Ordered left-hand sections per top step. The floating "Continue" button walks the sections
// of WHATEVER step you're on (not only step 1) before advancing to the next step. Keep these
// in sync with each step component's own `sections` list. Module-level (not per-render) so
// `FormikValidationErrorFocus` below can also use it to jump to the right section on any step.
// Top-step display names (index = 1-based step number → its own title; index N is also the
// NEXT step's title when you're finishing step N-1). Drives the "Continue to <next step>" label
// consistently on every step's terminal button.
const STEP_TITLES = ["Personal Details", "Company Details", "App Settings", "Documents"];

const STEP_SECTIONS: Record<number, string[]> = {
  1: ALL_SECTION_IDS,
  2: ["employee_info", "contact_info", "hiring_info", "work_experience", "leave_settings"],
  3: ["financial", "reimbursement", "access", "privacy"],
  4: ["upload_docs"],
};

// Which top-level Formik keys each section owns — drives per-section Continue gating AND
// (via FIELD_TO_SECTION below) redirecting the user straight to whichever section owns a
// missing/invalid required field, on every step, not just step 1.
const SECTION_FIELD_KEYS: Record<number, Record<string, string[]>> = {
  1: {
    "personal-info": ["firstName", "lastName", "dateOfBirth", "gender", "maritalStatus", "anniversary", "bloodGroup"],
    "contact-info": ["personalEmailId", "personalPhoneNumber", "alternatePhoneNumber", "personalPhoneNumberExtension", "linkedInProfileUrl", "instagramProfileUrl", "facebookProfileUrl"],
    education: ["educationalInfo"],
    family: ["familyInfo"],
    emergency: ["emergencyDetails"],
    bank: ["bankInfo"],
    address: ["addressInfo"],
    meal: ["meal"],
  },
  2: {
    employee_info: ["organizationId", "subOrganizationId", "designationId", "departmentId", "branchId", "teamId", "employeeTypeId", "employeeTypeConfigId", "workingMethodId"],
    contact_info: ["companyEmailId", "companyPhoneNumber", "companyPhoneExtension"],
    hiring_info: ["sourceOfHireId", "referredById", "referredByName", "dateOfJoining", "dateOfExit", "rejoinHistory", "employeeStatusId", "employeeStatusConfigId"],
    work_experience: ["workExpInfo"],
    leave_settings: ["leaveAllocations"],
  },
  3: {
    financial: ["ctcInLpa", "professionalFeesEnabled", "professionalFeesType", "professionalFeesAmount", "professionalFeesPercentage", "tds2Enabled", "tds2Type", "tds2Amount", "tds2Percentage", "retentionEnabled", "retentionStartDate", "retentionEndDate", "retentionType", "retentionAmount", "retentionPercentage"],
    reimbursement: ["reimbursementLimitPerRequest"],
    access: ["appRole"],
    privacy: ["isHiddenFromStaff"],
  },
};

// Inverted lookup: given a step and a top-level field key, which section owns it? Lets any
// error-focus/redirect logic land on the right section regardless of which step it's on.
const FIELD_TO_SECTION: Record<number, Record<string, string>> = Object.fromEntries(
  Object.entries(SECTION_FIELD_KEYS).map(([step, sections]) => [
    Number(step),
    Object.fromEntries(Object.entries(sections).flatMap(([sectionId, keys]) => keys.map((key) => [key, sectionId]))),
  ])
);

// Sections with no field-level requirement of their own (e.g. Leave Settings) that must still
// be opened at least once before the step they belong to can be completed.
const MUST_VISIT_SECTIONS = new Set(["leave_settings"]);

// The set of top-level field keys that currently FAIL validation for a step — computed
// SYNCHRONOUSLY from the given values via that step's Yup schema. This is the single source of
// truth for "can the user leave this section/step?", used by both the Continue button and the
// sidebar redirect. It deliberately avoids Formik's async `errors` object, which lags behind
// `enableReinitialize` resets and caused the edit-form freeze. A pure (values, schema) → keys
// function can't race anything, so the gating is correct on the very first render.
const computeInvalidKeys = (schema: any, values: any): Set<string> => {
  const keys = new Set<string>();
  try {
    schema.validateSync(values, { abortEarly: false });
  } catch (err: any) {
    (err?.inner ?? []).forEach((e: any) => {
      if (e?.path) keys.add(String(e.path).split(/[.[]/)[0]);
    });
  }
  return keys;
};

// True when none of the field keys a section owns currently fail validation. Drives the
// step-1 sidebar green tick so "complete" means schema-valid, not merely non-empty. Defaults
// to step 1 (the only step whose sidebar tick is completion-gated).
const isSectionValid = (sectionId: string, invalidKeys: Set<string>, step: number = 1): boolean =>
  (SECTION_FIELD_KEYS[step]?.[sectionId] ?? []).every((key) => !invalidKeys.has(key));

const getNameInitials = (name: string) => {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return (parts[0]?.[0] || "").concat(parts[1]?.[0] || "").toUpperCase() || "U";
};

const calculateProfileCompletion = (values: any) => {
  const education = values.educationalInfo?.[0] || {};
  const family = values.familyInfo?.[0] || {};
  const emergency = values.emergencyDetails || {};
  const bank = values.bankInfo || {};
  const address = values.addressInfo || {};
  const educationCompletion = getEducationCompletionValues(education);

  // Which top-level keys currently fail validation, gathered across every step's schema.
  // A tracked field only counts toward "% complete" when it is non-empty AND its owning key
  // is valid — so the bar can no longer climb on invalid input (e.g. a too-short phone) and
  // the header % now means "valid progress", not merely "something typed".
  const invalidKeys = new Set<string>();
  newEmployeeWizardSchema.forEach((schema) => {
    computeInvalidKeys(schema, values).forEach((k) => invalidKeys.add(k));
  });

  // Each tracked field is tagged with the top-level Formik key that owns it, so a validation
  // failure on that key excludes the field from the "completed" count.
  const trackedFields: Array<{ value: any; key: string }> = [
    { value: values.firstName, key: "firstName" },
    { value: values.lastName, key: "lastName" },
    { value: values.dateOfBirth, key: "dateOfBirth" },
    { value: values.gender, key: "gender" },
    { value: values.maritalStatus, key: "maritalStatus" },
    { value: values.personalEmailId, key: "personalEmailId" },
    { value: values.personalPhoneNumber, key: "personalPhoneNumber" },
    { value: values.alternatePhoneNumber, key: "alternatePhoneNumber" },
    ...educationCompletion.map((value: any) => ({ value, key: "educationalInfo" })),
    { value: family.name, key: "familyInfo" },
    { value: family.relationship, key: "familyInfo" },
    { value: family.mobileNumber, key: "familyInfo" },
    { value: emergency.emergencyContactName, key: "emergencyDetails" },
    { value: emergency.emergencyContactNumber, key: "emergencyDetails" },
    { value: bank.accountNumber, key: "bankInfo" },
    { value: bank.accountName, key: "bankInfo" },
    { value: bank.ifscCode, key: "bankInfo" },
    // Both required address lines count (schema requires present AND permanent line 1),
    // aligning this with the sidebar's permanent-address completion.
    { value: address.permanentAddressLine1, key: "addressInfo" },
    { value: address.presentAddressLine1, key: "addressInfo" },
    { value: address.presentCity, key: "addressInfo" },
    { value: address.presentPostalCode, key: "addressInfo" },
    { value: values.dateOfJoining, key: "dateOfJoining" },
    { value: values.companyEmailId, key: "companyEmailId" },
    { value: values.departmentId, key: "departmentId" },
    { value: values.designationId, key: "designationId" },
    { value: values.branchId, key: "branchId" },
    { value: values.appRole, key: "appRole" },
    { value: values.documentInfo?.some((doc: any) => doc?.path || doc?.fileName || doc?.identityNumber), key: "documentInfo" },
  ];

  const completed = trackedFields.filter(({ value, key }) => hasDraftValue(value) && !invalidKeys.has(key)).length;
  return Math.round((completed / trackedFields.length) * 100);
};

const createDefaultWorkExpInfo = () => ({ companyName: "", jobTitle: "", fromDate: "", toDate: "", isCurrentEmployer: false });

const withDefaultWorkExpInfo = (workExpInfo: any) =>
  Array.isArray(workExpInfo) && workExpInfo.length > 0 ? workExpInfo : [createDefaultWorkExpInfo()];

const optionalString = () =>
  Yup.string().transform((value) => (value === "" ? undefined : value)).notRequired();

const newEmployeeWizardSchema = [
  Yup.object({
    avatar: Yup.string(),
    firstName: Yup.string().required("First name is required")
      .min(4, "First name must be at least 4 characters")
      .max(20, "First name must be at most 20 characters")
      .matches(employeeOnBardingFormRegexes["firstName"], "First name can only contain alphabetic characters"),
    lastName: Yup.string().required().label("Last Name")
      .min(4, "Last name must be at least 4 characters")
      .max(20, "Last name must be at most 20 characters")
      .matches(employeeOnBardingFormRegexes["lastName"], "Last name can only contain alphabetic characters"),
    gender: Yup.string().required().label("Gender"),
    maritalStatus: optionalString().label("Marital Status"),
    dateOfBirth: Yup.string().required().label("Date Of Birth"),
    anniversary: optionalString().label("Anniversary Date"),
    bloodGroup: optionalString().label("Blood Group"),
    personalEmailId: Yup.string().required().label("Personal Email Address")
      .matches(EMAIL_FORMAT, "Invalid email address")
      .test("mail-domain", undeliverableEmailMessage, (v) => !isUndeliverableEmail(v)),
    personalPhoneNumber: Yup.string().required().label("Personal Phone Number")
      .min(10, "Phone Number must be at least 10 characters")
      .max(20, "Phone Number must be at most 20 characters")
      .matches(employeeOnBardingFormRegexes["personalPhoneNumber"], "Phone Number can only contain numeric characters"),
    personalPhoneNumberExtension: optionalString().label("Personal Phone Number Extension"),
    alternatePhoneNumber: optionalString().label("Alternate Phone Number")
      .min(10, "Phone Number must be at least 10 characters")
      .max(20, "Phone Number must be at most 20 characters")
      .matches(employeeOnBardingFormRegexes["alternatePhoneNumber"], "Phone Number can only contain numeric characters"),
    linkedInProfileUrl: optionalString().label("LinkedIn Profile URL").url("Enter a valid URL (e.g. https://linkedin.com/in/username)"),
    instagramProfileUrl: optionalString().label("Instagram Profile URL").url("Enter a valid URL (e.g. https://instagram.com/username)"),
    facebookProfileUrl: optionalString().label("Facebook Profile URL").url("Enter a valid URL (e.g. https://facebook.com/username)"),
    meal: optionalString().label("Meal"),
    educationalInfo: Yup.array().of(
      Yup.object({
        instituteName: optionalString().label("Institute Name")
          .min(4, "Institute Name must be at least 4 characters")
          .max(100, "Institute Name must be at most 100 characters"),
        qualificationMasterId: optionalString().label("Qualification"),
        qualificationName: optionalString().label("Qualification"),
        degree: optionalString().label("Degree")
          .min(2, "Degree Name must be at least 2 characters")
          .max(80, "Degree Name must be at most 80 characters"),
        specialization: optionalString().label("Specialization"),
        stream: optionalString().label("Stream"),
        customStream: optionalString().label("Custom Stream Name"),
        fromDate: optionalString().label("Date Started"),
        toDate: optionalString().label("Date Ended"),
        passingYear: optionalString().label("Passing Year"),
        percentage: Yup.number().typeError("Percentage must be a number")
          .min(0, "Percentage cannot be less than 0").max(100, "Percentage cannot be more than 100")
          .nullable().transform((v, o) => o === "" ? null : v),
        cgpa: Yup.number().typeError("CGPA must be a number")
          .min(0, "CGPA cannot be less than 0").max(10, "CGPA cannot be more than 10")
          .nullable().transform((v, o) => o === "" ? null : v),
        filePath: optionalString().label("Upload Certificate"),
      })
        // NOTE: Onboarding may capture only partial education info — the admin
        // often doesn't have every detail. So starting a row no longer forces
        // the rest of the section to be filled. Only sanity checks below apply.
        .test("education-passing-year-format", "Passing Year must be a valid year", function (value) {
          if (!value?.passingYear) return true;
          const year = Number(value.passingYear);
          const currentYear = new Date().getFullYear();
          if (/^\d{4}$/.test(String(value.passingYear)) && year >= 1900 && year <= currentYear) return true;
          return this.createError({ path: `${this.path}.passingYear`, message: "Passing Year must be between 1900 and the current year" });
        })
        .test("education-date-order", "Date Completed cannot be before Date Started", function (value) {
          if (!value?.fromDate || !value?.toDate) return true;
          if (new Date(value.toDate) >= new Date(value.fromDate)) return true;
          return this.createError({ path: `${this.path}.toDate`, message: "Date Completed cannot be before Date Started" });
        })
        .test("education-future-completion", "Date Completed cannot be in the future", function (value) {
          if (!value?.toDate) return true;
          const completedAt = new Date(value.toDate);
          const today = new Date(); today.setHours(23, 59, 59, 999);
          if (completedAt <= today) return true;
          return this.createError({ path: `${this.path}.toDate`, message: "Date Completed cannot be in the future" });
        }),
    ).required()
      .test("education-duplicates", "Duplicate qualification entry found", function (educations) {
        const seen = new Set<string>();
        for (let index = 0; index < (educations || []).length; index++) {
          const education = educations?.[index];
          if (!hasStartedEducationInfo(education)) continue;
          const key = [education?.qualificationName || education?.degree, education?.specialization || education?.stream || education?.customStream || ""].join("|").toLowerCase();
          if (seen.has(key)) return this.createError({ path: `${this.path}.${index}.qualificationMasterId`, message: "Duplicate qualification entry found" });
          seen.add(key);
        }
        return true;
      })
      .test("education-sequence", "Academic sequence is invalid", function (educations) {
        const rows = (educations || []).filter(hasStartedEducationInfo);
        const byName = (name: string) => rows.find((row: any) => String(row?.qualificationName || row?.degree) === name);
        const ssc = byName("SSC"); const hsc = byName("HSC");
        const degree = byName("Degree"); const masters = byName("Masters");
        if (ssc?.passingYear && hsc?.passingYear && Number(hsc.passingYear) < Number(ssc.passingYear))
          return this.createError({ path: `${this.path}.${educations?.indexOf(hsc)}.passingYear`, message: "HSC passing year cannot be before SSC" });
        if (masters && !degree)
          return this.createError({ path: `${this.path}.${educations?.indexOf(masters)}.qualificationMasterId`, message: "Masters requires a Degree entry first" });
        return true;
      }),
    familyInfo: Yup.array().of(
      Yup.object({
        name: Yup.string().required().label("Family Member Name")
          .min(4, "Family Member name must be at least 4 characters").max(20, "Family Member name must be at most 20 characters")
          .matches(employeeOnBardingFormRegexes["familyInfo.name"], "Family Member name can only contain alphabetic characters"),
        relationship: Yup.string().required().label("Member Relationship")
          .min(3, "Member Relationship name must be at least 3 characters").max(20, "Member Relationship name must be at most 20 characters")
          .matches(employeeOnBardingFormRegexes["familyInfo.relationship"], "Member Relationship name can only contain alphabetic characters"),
        mobileNumber: Yup.string().required().label("Member Phone Number")
          .min(10, "Phone Number must be at least 10 characters").max(20, "Phone Number must be at most 20 characters")
          .matches(employeeOnBardingFormRegexes["familyInfo.mobileNumber"], "Phone Number can only contain numeric characters"),
      }),
      // At least one family member is required: Name, Relation and Phone are all
      // mandatory for each relative row. The wizard seeds one blank row, so the
      // user must complete it before leaving the Family section.
    ).required().label("Family info"),
    emergencyDetails: Yup.object({
      bloodGroup: optionalString().label("Blood Group"),
      allergies: optionalString().label("Allergies")
        .test("max-words", "Allergies must be at most 40 words", (value) => !value || value.trim().split(/\s+/).filter(Boolean).length <= 40),
      emergencyContactName: optionalString().label("Emergency Contact Name")
        .min(4, "Emergency Contact name must be at least 4 characters").max(100, "Emergency Contact name must be at most 100 characters")
        .matches(employeeOnBardingFormRegexes["emergencyDetails.emergencyContactName"], "Emergency Contact name can only contain alphabetic characters"),
      emergencyContactNumber: optionalString().label("Emergency Contact Number")
        .min(10, "Phone Number must be at least 10 characters").max(20, "Phone Number must be at most 20 characters")
        .matches(employeeOnBardingFormRegexes["emergencyDetails.emergencyContactNumber"], "Phone Number can only contain numeric characters"),
    }).required(),
    bankInfo: Yup.object({
      accountName: optionalString().label("Account Holder Name")
        .min(4, "Account Holder name must be at least 4 characters").max(20, "Account Holder name must be at most 20 characters")
        .matches(employeeOnBardingFormRegexes["bankInfo.accountName"], "Account Holder name can only contain alphabetic characters"),
      accountNumber: optionalString().label("Account Number")
        .min(8, "Account Number must be at least 8 characters").max(20, "Account Number must be at most 20 characters")
        .matches(employeeOnBardingFormRegexes["bankInfo.accountNumber"], "Account Number can only contain numeric characters"),
      bankName: optionalString().label("Bank Name")
        .min(2, "Bank Name must be at least 2 characters").max(100, "Bank Name must be at most 100 characters"),
      ifscCode: optionalString().label("IFSC Code")
        .matches(/^[A-Z]{4}0[A-Z0-9]{6}$/, "Enter a valid 11-character IFSC code (e.g. HDFC0001234)"),
      filePath: optionalString().label("Upload Bank Proof"),
    }).required(),
    addressInfo: Yup.object({
      // Only the Address line itself is required — Country/State/City/Zip/Address Line 2 can
      // all stay empty. No minimum on the address line either — a single short word is fine.
      // Only a max length is enforced, purely as a size guard (not a content-shape rule).
      permanentAddressLine1: Yup.string().required().label("Address").max(150, "Address must be at most 150 characters"),
      permanentAddressLine2: optionalString().label("Address Line 2").max(150, "Address Line 2 must be at most 150 characters"),
      permanentCountry: optionalString().label("Country"),
      permanentState: optionalString().label("State"),
      permanentCity: optionalString().label("City"),
      permanentPostalCode: optionalString().label("Postal Code")
        .min(4, "Postal Code must be at least 4 characters").max(16, "Postal Code must be at most 16 characters")
        .matches(employeeOnBardingFormRegexes["addressInfo.permanentPostalCode"], "Postal Code can only contain numeric characters"),
      presentAddressLine1: Yup.string().required().label("Address").max(150, "Address must be at most 150 characters"),
      presentAddressLine2: optionalString().label("Address Line 2").max(150, "Address Line 2 must be at most 150 characters"),
      presentCountry: optionalString().label("Country"),
      presentState: optionalString().label("State"),
      presentCity: optionalString().label("City"),
      presentPostalCode: optionalString().label("Postal Code")
        .min(4, "Postal Code must be at least 4 characters").max(16, "Postal Code must be at most 16 characters")
        .matches(employeeOnBardingFormRegexes["addressInfo.permanentPostalCode"], "Postal Code can only contain numeric characters"),
    }).required(),
  }),
  Yup.object({
    organizationId: Yup.string().required().label("Organization"),
    subOrganizationId: optionalString().label("Sub-Organization"),
    designationId: Yup.string().required().label("Job Profile"),
    departmentId: Yup.string().required().label("Department"),
    branchId: Yup.string().required().label("Branch"),
    teamId: Yup.string().required().label("Team"),
    employeeTypeId: optionalString().label("Employee Type (Old)"),
    employeeTypeConfigId: optionalString().label("Employee Type"),
    workingMethodId: optionalString().label("Working Method"),
    // Optional: not every joiner is issued a work email or number on day one, and
    // blocking the whole form on one they don't have yet helps nobody. Format is still
    // enforced when something IS entered — `optionalString` lets "" through, so the
    // rules below only ever run against a real value.
    companyEmailId: optionalString().label("Company Email Address")
      .matches(EMAIL_FORMAT, { message: "Invalid email address", excludeEmptyString: true })
      .test("mail-domain", undeliverableEmailMessage, (v) => !isUndeliverableEmail(v)),
    companyPhoneNumber: optionalString().label("Company Phone Number")
      .min(10, "Phone Number must be at least 10 characters").max(20, "Phone Number must be at most 20 characters")
      .matches(employeeOnBardingFormRegexes["companyPhoneNumber"], { message: "Phone Number can only contain numeric characters", excludeEmptyString: true }),
    companyPhoneExtension: optionalString().label("Company Phone Extension"),
    sourceOfHireId: optionalString().label("Source Of Hire"),
    referredById: optionalString(),
    // Free-text referrer for someone outside the company; mutually exclusive with
    // `referredById`, which can only ever name an employee.
    referredByName: optionalString().max(100).label("Referred By"),
    dateOfJoining: Yup.string().required().label("Date Of Joining"),
    dateOfExit: optionalString(),
    rejoinHistory: Yup.array().of(
      Yup.object({ dateOfReJoining: optionalString(), dateOfReExit: optionalString(), reason: optionalString() }),
    ),
    employeeStatusId: optionalString().label("Employee Status (Old)"),
    employeeStatusConfigId: optionalString().label("Employee Status"),
    workExpInfo: Yup.array().of(
      Yup.object({
        companyName: optionalString().label("Company Name")
          .min(2, "Company Name must be at least 2 characters").max(100, "Company Name must be at most 100 characters"),
        jobTitle: optionalString().label("Job Title")
          .min(2, "Job Title must be at least 2 characters").max(100, "Job Title must be at most 100 characters"),
        fromDate: optionalString().label("From Date"),
        toDate: optionalString().label("To Date"),
        isCurrentEmployer: Yup.boolean().label("Currently Working Here"),
      }),
      // Work experience is fully optional during onboarding — a partially
      // filled entry is allowed, so starting one field no longer forces the rest.
      // Dates are the exception: once one is entered, they have to make sense.
    ).test(workExperienceDatesTest),
  }),
  Yup.object({
    // Marked required in the UI (AppSettings) — enforce it here so the asterisk is honest.
    // Defaults to "1" in initialState, so this never blocks a real submission.
    isEmployeeActive: Yup.string().required().label("Is Employee Active"),
    // Same deal: marked required in the UI, enforced here so the asterisk is honest.
    // Defaults to "0" (not exempt) in initialState, so this never blocks a real submission.
    exemptFromSiteHybridApproval: Yup.string().required().label("Exempt from Site & Hybrid Attendance Approval"),
    // Required — the field and the sidebar both star it, and leaving the schema
    // optional is what let Continue walk straight past an empty CTC. Zero is still a
    // legitimate value (an unpaid intern, or a joiner whose package is not agreed yet):
    // `required()` rejects only the empty string, and "0" passes. The backend's old
    // `min(1000)` floor (which 422'd a zero CTC after the whole onboarding had already
    // run) stays dropped.
    ctcInLpa: Yup.string().label("CTC In LPA")
      .when("payBasis", {
        is: (val: string | null) => !val || val === "ANNUAL",
        then: (s) => s.required("Annual CTC is required"),
        otherwise: (s) => s.optional(),
      })
      .test("ctc-numeric", "CTC must be a number", (value) => {
        if (!value) return true;
        return Number.isFinite(Number(String(value).replace(/,/g, "").trim()));
      }),
    professionalFeesEnabled: Yup.string().required().label("Employee Type"),
    professionalFeesType: optionalString().label("Employee Type — Fee Type")
      .when("professionalFeesEnabled", { is: "true", then: (s) => s.required() }),
    professionalFeesAmount: optionalString().label("Employee Type — Fee Amount")
      .when(["professionalFeesEnabled", "professionalFeesType"], { is: (enabled: string, t: string) => enabled === "true" && t !== "PERCENTAGE", then: (s) => s.required() }),
    professionalFeesPercentage: optionalString().label("Employee Type — Fee Percentage")
      .when(["professionalFeesEnabled", "professionalFeesType"], { is: (enabled: string, t: string) => enabled === "true" && t === "PERCENTAGE", then: (s) => s.required() }),
    tds2Enabled: Yup.string().required().label("TDS 2 (Additional)"),
    tds2Type: optionalString().label("TDS 2 Type")
      .when("tds2Enabled", { is: "true", then: (s) => s.required() }),
    tds2Amount: optionalString().label("TDS 2 Amount")
      .when(["tds2Enabled", "tds2Type"], { is: (enabled: string, t: string) => enabled === "true" && t !== "PERCENTAGE", then: (s) => s.required() }),
    tds2Percentage: optionalString().label("TDS 2 Percentage")
      .when(["tds2Enabled", "tds2Type"], { is: (enabled: string, t: string) => enabled === "true" && t === "PERCENTAGE", then: (s) => s.required() }),
    retentionEnabled: Yup.string().required().label("Retention (Fresher Bond)"),
    retentionStartDate: optionalString().label("Retention Start Month")
      .when("retentionEnabled", { is: "true", then: (s) => s.required() }),
    retentionEndDate: optionalString().label("Retention End Month")
      .when("retentionEnabled", { is: "true", then: (s) => s.required() }),
    retentionType: optionalString().label("Retention Type")
      .when("retentionEnabled", { is: "true", then: (s) => s.required() }),
    retentionAmount: optionalString().label("Retention Amount")
      .when(["retentionEnabled", "retentionType"], { is: (enabled: string, t: string) => enabled === "true" && t !== "PERCENTAGE", then: (s) => s.required() }),
    retentionPercentage: optionalString().label("Retention Percentage")
      .when(["retentionEnabled", "retentionType"], { is: (enabled: string, t: string) => enabled === "true" && t === "PERCENTAGE", then: (s) => s.required() }),
    appRole: Yup.string().required().label("App Role"),
  }),
  Yup.object({
    obj: optionalString(),
    documentInfo: Yup.array().of(
      Yup.object({
        fileName: optionalString(), identityNumber: optionalString(),
        path: optionalString(), documentId: optionalString(), employeeId: optionalString(),
      }),
    ),
  }),
];

/**
 * ONE schema for the whole form.
 *
 * The wizard now presents a single flat step list, so Formik validates the whole
 * record rather than swapping schemas per macro-step. The four legacy schemas
 * above cover DISJOINT field sets, so concatenating them is a pure merge — no
 * rule is overridden or dropped.
 *
 * This does not make every field red on step 1: `EnterpriseFormWizard` only
 * blocks on (and only marks touched) the fields belonging to the step you are
 * actually on, and Formik renders no error for an untouched field. Full-form
 * validity is required only at the final submit — which is what the old
 * last-step behaviour did anyway.
 */
// Merge all 4 step schemas into one unified schema for full-form validation.
// Each step schema is a separate Yup.object with disjoint field sets, so we
// flatten them into a single shape by extracting .fields from each.
const allSchemaFields = newEmployeeWizardSchema.reduce(
  (acc: any, schema: any) => {
    const fields = schema.fields || schema.describe().fields || {};
    return { ...acc, ...fields };
  },
  {}
);
const onboardingSchema = Yup.object().shape(allSchemaFields);
// Without Commercials on People the pay step is not shown, so nothing in it can be required.
const onboardingSchemaWithoutPay = onboardingSchema.omit(SECTION_FIELD_KEYS[3].financial);

const createDefaultEducationInfo = () => createEducationRow();

const createDefaultFamilyInfo = () => ({ name: "", relationship: "", mobileNumber: "" });

const withDefaultEducationInfo = (educationalInfo: any) =>
  Array.isArray(educationalInfo) && educationalInfo.length > 0
    ? normalizeEducationRows(educationalInfo)
    : [createDefaultEducationInfo()];

const withDefaultFamilyInfo = (familyInfo: any) =>
  Array.isArray(familyInfo) && familyInfo.length > 0 ? familyInfo : [createDefaultFamilyInfo()];

const initialState = {
  method: "0", avatar: "", firstName: "", isAdmin: "0", isEmployeeActive: "1",
  lastName: "", gender: "", maritalStatus: "",
  dateOfBirth: "", bloodGroup: "", personalEmailId: "", personalPhoneNumber: "",
  alternatePhoneNumber: "", personalPhoneNumberExtension: "", linkedInProfileUrl: "",
  instagramProfileUrl: "", facebookProfileUrl: "", hobbies: "", notes: "", meal: "",
  educationalInfo: [createDefaultEducationInfo()],
  familyInfo: [createDefaultFamilyInfo()],
  emergencyDetails: { bloodGroup: "", allergies: "", emergencyContactName: "", emergencyContactNumber: "" },
  bankInfo: { accountName: "", accountNumber: "", bankName: "", ifscCode: "", filePath: "" },
  addressInfo: {
    permanentAddressLine1: "", permanentAddressLine2: "", permanentCountry: "",
    permanentState: "", permanentCity: "", permanentPostalCode: "",
    presentAddressLine1: "", presentAddressLine2: "", presentCountry: "",
    presentState: "", presentCity: "", presentPostalCode: "",
  },
  organizationId: "", subOrganizationId: "",
  designationId: "", departmentId: "", branchId: "", teamId: "",
  employeeTypeId: "", employeeTypeConfigId: "", workingMethodId: "", shift: "",
  experienceLevel: "", employeeLevelId: "", companyEmailId: "", companyPhoneNumber: "",
  companyPhoneExtension: "", sourceOfHire: "", referredBy: "", referredById: "", referredByName: "", dateOfJoining: "",
  dateOfExit: "", rejoinHistory: [{ dateOfReJoining: "", dateOfReExit: "", reason: "" }],
  employeeStatusId: "", employeeStatusConfigId: "", ctcInLpa: "", payBasis: null as string | null, rateAmount: null as number | null, appRole: "",
  // Consent to mail the new person their password setup link; off until switched on.
  sendSetupEmail: false,
  allowOverTime: "0",
  paymentMode: "inherit",
  // Per-employee opt-out of the company "Require Approval for Site & Hybrid Attendance" setting.
  exemptFromSiteHybridApproval: "0",
  // Approval chains picked during onboarding. Declared here (not written in by the
  // section) so the key survives Formik's `enableReinitialize` and so a blank set
  // compares equal to the pristine form — otherwise it would look like a draft.
  // From the form's own list, never hand-written: a module added there has to arrive here too.
  approvalChains: emptyApprovalChains(),
  leaveAllocations: [] as any[],
  workExpInfo: [createDefaultWorkExpInfo()],
  // The company's configured onboarding document types. Declared here (rather than
  // only ever written by OnboardingWorkspace's effect) so the key survives Formik's
  // `enableReinitialize` reset as an empty array instead of vanishing from `values`
  // entirely — every `values.documentFields?.find(...)` below depends on it existing.
  documentFields: [] as any[],
  documentInfo: [{ identityNumber: "", employeeId: "", documentId: "", path: "", fileName: "" }],
  roles: [] as any[],
  professionalFeesEnabled: "false", professionalFeesAmount: "",
  professionalFeesPercentage: "", professionalFeesType: "FIXED",
  tds2Enabled: "false", tds2Type: "FIXED", tds2Amount: "", tds2Percentage: "",
  retentionEnabled: "false", retentionType: "FIXED", retentionAmount: "",
  retentionPercentage: "", retentionStartDate: "", retentionEndDate: "",
  isHiddenFromStaff: false,
  reimbursementLimitPerRequest: "",
};

const BROWSER_SAVE_DELAY_MS = 600;
const SERVER_SAVE_DELAY_MS = 1500;

interface DraftAutosaveProps {
  delayMs: number;
  onSave: (values: WizardValues, isDirty: boolean) => void;
}

/** Saves the create form shortly after typing stops, and at once when the tab is hidden or the form closes. */
function DraftAutosave({ delayMs, onSave }: DraftAutosaveProps) {
  const { values, dirty } = useFormikContext<WizardValues>();
  const latest = useRef({ values, dirty, onSave });
  latest.current = { values, dirty, onSave };
  // Reads the newest values when it runs, so a submit that lands first is not overtaken by an older save.
  const save = useCallback(() => latest.current.onSave(latest.current.values, latest.current.dirty), []);

  useEffect(() => {
    const timer = window.setTimeout(save, delayMs);
    return () => window.clearTimeout(timer);
  }, [values, delayMs, save]);

  useEffect(() => {
    const onHide = () => { if (document.visibilityState === "hidden") save(); };
    document.addEventListener("visibilitychange", onHide);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      save();
    };
  }, [save]);

  return null;
}

// ─────────────────────────────────────────────────────────────────────────────
// Main Component
// ─────────────────────────────────────────────────────────────────────────────

interface NewEmployeeWizardProps {
  editMode: boolean;
  openModal: boolean;
  /** An onboarding that was started before, on this computer or another one. */
  initialCase?: { id: string; revision: number; values: WizardValues };
}

function NewEmployeeWizard({ editMode, openModal, initialCase }: NewEmployeeWizardProps) {
  const { employeeId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const modalBodyRef = useRef<HTMLDivElement | null>(null);
  const formikRef = useRef<any>(null);
  // Exit handover: the save awaits this dialog's answer (resolve), then carries on.
  const [handover, setHandover] = useState<{ employeeId: string; name: string; projects: ManagedProject[]; resolve: (r: ManagerReplacement[]) => void } | null>(null);
  const profilePhotoPreviewRef = useRef<string>("");
  const [activeStepIndex, setActiveStepIndex] = useState(1);
  const [currentSchema, setCurrentSchema] = useState(newEmployeeWizardSchema[0]);
  const [show, setShow] = useState(openModal);
  const [discardOpen, setDiscardOpen] = useState(false);
  const queryClient = useQueryClient();
  const keepsDraftInBrowser = !editMode && !ONBOARDING_CASES;
  const [browserPhoto] = useState(() => (keepsDraftInBrowser ? loadBrowserPhoto() : null));
  const [files, setFiles] = useState<PickedFiles>(browserPhoto ? { [PROFILE_PHOTO]: browserPhoto.file } : {});
  const [educationFiles, setEducationFiles] = useState<PickedFiles>({});
  // The bank proof, held until there is an employee to attach it to. Its own state
  // rather than the generic `files` map, which is keyed by onboarding-document id and
  // would upload this under the wrong category.
  const [bankFile, setBankFile] = useState<File | null>(null);
  // Session draft restore (create mode only). Read once so the flag stays stable across renders.
  const initialDraftRef = useRef<WizardValues | null>(keepsDraftInBrowser ? loadBrowserDraft(initialState) : null);
  /**
   * Set once the onboarding has been submitted successfully — from then on NOTHING may
   * write the draft again.
   *
   * Without it a completed onboarding came back as a draft on the next one. `clearBrowserDraft()`
   * runs on success, but `resetForm()` and `handleClose()` are queued in the SAME tick, so
   * React commits them together and `DraftAutosave` unmounts without ever re-rendering at
   * `dirty: false` — its unmount flush then saw the last filled values, still dirty, and
   * wrote them straight back into the slot that had just been cleared.
   *
   * A ref, not state: the flush reads it during cleanup, and a ref gives the value AT THAT
   * MOMENT. A prop or state would be captured in the effect's closure at its last render —
   * i.e. still `false` — which is the exact stale-closure trap that caused the bug.
   *
   * Deliberately NOT set by `discardDraft`: "Start fresh" empties the form but the admin is
   * still filling it in, so autosave must keep working.
   */
  const draftFinalizedRef = useRef(false);
  const closeAfterSuccessfulSaveRef = useRef(false);
  // Fixed when the form loads: access can change while it is open, and pay that was never loaded
  // must not be saved back blank.
  const [showPay, setShowPay] = useState(() => canViewCommercial("users"));
  const [defaultState, setDefaultState] = useState<typeof initialState>(() => ({
    ...initialState, ...(initialCase?.values ?? initialDraftRef.current),
  } as typeof initialState));
  const onboarding = useOnboardingCase(ONBOARDING_CASES && !editMode, defaultState, initialCase);
  const [uploadStates, setUploadStates] = useState<Record<string, UploadState>>({});
  const [showDraftNotice, setShowDraftNotice] = useState<boolean>(!!initialDraftRef.current);
  const [activeSection, setActiveSection] = useState("personal-info");
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Keep the existing call sites readable while routing wizard feedback through the kit.
  const successConfirmation = (message: string, title?: string) => alertDialog({
    icon: "success",
    title: title ?? message,
    ...(title ? { text: message } : {}),
  });
  const errorConfirmation = (message: string) => {
    const isHtml = /<[a-z][\s\S]*>/i.test(message || "");
    return alertDialog({
      icon: "error",
      title: isHtml ? "Error" : message,
      ...(isHtml ? { html: message } : {}),
    });
  };

  // Section "required to visit" — sections with no field-level requirement of their own
  // (e.g. Leave Settings) but that must still be opened at least once before the step
  // can be completed.
  const [visitedSections, setVisitedSections] = useState<Set<string>>(new Set(["personal-info", "employee_info", "financial", "upload_docs"]));

  // Every section change goes through here — sidebar clicks included, not just the floating
  // Continue button. If the requested section is AHEAD of an earlier section that still has
  // errors, land on that earlier section instead: this is what makes a missing required field
  // "redirect you straight to it" rather than silently letting you skip past it via the sidebar
  // (the Continue button already blocks forward movement one section at a time, but sidebar
  // navigation bypasses that — this closes the same gap for jumps of more than one section).
  // Applies in edit mode too — an existing record missing a now-required field must still be
  // fixed before moving on.
  const changeSection = (id: string) => {
    const stepSections = STEP_SECTIONS[activeStepIndex] ?? [];
    const requestedIdx = stepSections.indexOf(id);
    const currentIdx = stepSections.indexOf(activeSection);
    const fp = formikRef.current;

    if (requestedIdx > currentIdx && fp) {
      // Same synchronous validity check the Continue button uses — never Formik's async errors.
      const invalidKeys = computeInvalidKeys(currentSchema, fp.values);
      const firstInvalidIdx = stepSections
        .slice(0, requestedIdx + 1)
        .findIndex((sectionId) => (SECTION_FIELD_KEYS[activeStepIndex]?.[sectionId] ?? []).some((key) => invalidKeys.has(key)));
      if (firstInvalidIdx !== -1 && stepSections[firstInvalidIdx] !== id) {
        const redirectTo = stepSections[firstInvalidIdx];
        setActiveSection(redirectTo);
        setVisitedSections((prev) => (prev.has(redirectTo) ? prev : new Set(prev).add(redirectTo)));
        // This IS an attempted move — reveal why the user got bounced here.
        revealSectionErrors(redirectTo);
        return;
      }
    }

    setActiveSection(id);
    setVisitedSections((prev) => (prev.has(id) ? prev : new Set(prev).add(id)));
  };

  // When the top step changes, snap to that step's FIRST section (unless we're already on a
  // section that belongs to the new step), so every step opens at its start.
  useEffect(() => {
    const sections = STEP_SECTIONS[activeStepIndex] ?? ["personal-info"];
    setActiveSection((prev) => (sections.includes(prev) ? prev : sections[0]));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeStepIndex]);

  // Reveal a section's validation errors ON DEMAND — marks its fields touched AND validates so
  // the red "required" messages appear. Called only when the user actually TRIES to move past an
  // incomplete section (Continue click / blocked sidebar jump), never on a fresh page load, so an
  // untouched form never shows red until the user attempts to proceed.
  const revealSectionErrors = (sectionId: string, stepIdx: number = activeStepIndex) => {
    const fp = formikRef.current;
    if (!fp) return;
    const keys = SECTION_FIELD_KEYS[stepIdx]?.[sectionId] ?? [];
    const patch = Object.fromEntries(keys.map((key) => [key, touchDeep(fp.values?.[key])]));
    fp.setTouched({ ...fp.touched, ...patch }, true);
  };
  // Seeded from the cached draft photo so a restored draft shows the picture straight
  // away — no flash of the placeholder while an effect catches up. The data URL is the
  // preview itself, so there is no object URL to revoke for this one.
  const [mobileProfilePhotoPreview, setMobileProfilePhotoPreview] = useState(
    () => browserPhoto?.dataUrl ?? ""
  );
  const [sidebarProfileHasAppeared, setSidebarProfileHasAppeared] = useState(false);
  const [sidebarProfileShouldAnimate, setSidebarProfileShouldAnimate] = useState(false);

  // Discard the restored draft and reset the create form back to blank.
  const discardDraft = () => {
    clearBrowserDraft();
    clearConversion();
    setDefaultState(initialState);
    formikRef.current?.resetForm({ values: initialState });
    // "Start fresh" has to drop the restored photo too — clearDraft only clears the
    // cache, and the rehydrated File would otherwise still upload on save.
    setFiles((prev) => {
      const next = { ...prev };
      delete next.userProfilePicture;
      return next;
    });
    setMobileProfilePhotoPreview("");
    setShowDraftNotice(false);
  };

  // Mobile: modal-body scrolls. Desktop: fixed panels; inner section-body scrolls.
  useEffect(() => {
    const el = modalBodyRef.current;
    if (!show || !el) return;

    const mq = window.matchMedia("(max-width: 991px)");
    const syncModalLayout = () => {
      el.style.height = "100dvh";
      el.style.maxHeight = "100dvh";
      el.style.overflowX = "hidden";
      if (mq.matches) {
        el.style.display = "block";
        el.style.overflowY = "auto";
        (el.style as CSSStyleDeclaration & { webkitOverflowScrolling?: string }).webkitOverflowScrolling = "touch";
      } else {
        el.style.display = "flex";
        el.style.flexDirection = "column";
        el.style.overflowY = "hidden";
        (el.style as CSSStyleDeclaration & { webkitOverflowScrolling?: string }).webkitOverflowScrolling = "";
      }
    };

    syncModalLayout();
    mq.addEventListener("change", syncModalLayout);
    return () => {
      mq.removeEventListener("change", syncModalLayout);
      el.style.overflowY = "";
      el.style.overflowX = "";
      el.style.height = "";
      el.style.maxHeight = "";
      el.style.display = "";
      el.style.flexDirection = "";
      (el.style as CSSStyleDeclaration & { webkitOverflowScrolling?: string }).webkitOverflowScrolling = "";
    };
  }, [show]);

  // Trigger Formik validation when the step changes or the (edit-mode) data loads.
  //
  // Deferred to a macrotask on purpose: when `defaultState` changes, Formik's
  // `enableReinitialize` resets the form (new values, cleared errors) in an effect that
  // schedules its own re-render. Validating synchronously here would run against the STALE
  // pre-reset (empty) values, and its async result would then overwrite the reset's cleared
  // errors — leaving every required field flagged and the Continue button wrongly disabled
  // until some later re-validation. `setTimeout(0)` lets the reset commit first, so we
  // validate the actual loaded data. (This was the "edit form is frozen until you click
  // Step 2" bug.)
  useEffect(() => {
    const id = window.setTimeout(() => formikRef.current?.validateForm(), 0);
    return () => window.clearTimeout(id);
  }, [activeStepIndex, defaultState]);

  /** The file each document type should end up with, so an answer to an older pick is ignored. */
  const currentUpload = useRef<Record<string, File | undefined>>({});
  const lastUpload = useRef<Record<string, Promise<void>>>({});

  /** Stores a picked file with the case right away, so the draft has it on any computer. */
  const uploadToCase = (documentId: string, file: File) => {
    if (!onboarding) return;
    const typeName = formikRef.current?.values.documentFields?.find((field: { id: string }) => field.id === documentId)?.fieldName;
    const isCurrent = () => currentUpload.current[documentId] === file;
    const putFile = (stored: StoredFile, fileName: string) =>
      Object.entries(storedFileFields(formikRef.current?.values ?? {}, documentId, stored, fileName))
        .forEach(([field, value]) => formikRef.current?.setFieldValue(field, value));
    currentUpload.current[documentId] = file;
    setUploadStates((states) => ({ ...states, [documentId]: UploadState.UPLOADING }));
    // The file it replaces goes first: if the upload fails, the old file must not stand under the new name.
    if (documentId !== PROFILE_PHOTO) putFile({ path: "", previewUrl: "" }, file.name);

    // One at a time per document: a replacement is stored under the same name, so the last pick has to arrive last.
    lastUpload.current[documentId] = (lastUpload.current[documentId] ?? Promise.resolve()).then(async () => {
      if (!isCurrent()) return;
      try {
        const stored = await onboarding.upload(file, documentUploadName(documentId, typeName), uploadCategoryFor(documentId));
        if (!isCurrent()) return;
        putFile(stored, file.name);
        setUploadStates((states) => ({ ...states, [documentId]: UploadState.SAVED }));
      } catch (error) {
        if (!isCurrent()) return;
        setUploadStates((states) => ({ ...states, [documentId]: UploadState.FAILED }));
        if (documentId === PROFILE_PHOTO) setMobileProfilePhotoPreview("");
        toast.error(`${documentId === PROFILE_PHOTO ? "The photo" : file.name} was not uploaded. ${apiErrorMessage(error, "Please attach it again.")}`);
      }
    });
  };

  const addFileToState = (documentId: string, file: File) => {
    if (onboarding) uploadToCase(documentId, file);
    else setFiles((prev) => ({ ...prev, [documentId]: file }));

    if (documentId === PROFILE_PHOTO) {
      if (profilePhotoPreviewRef.current) URL.revokeObjectURL(profilePhotoPreviewRef.current);
      const previewUrl = URL.createObjectURL(file);
      profilePhotoPreviewRef.current = previewUrl;
      setMobileProfilePhotoPreview(previewUrl);
      if (keepsDraftInBrowser) void saveBrowserPhoto(file);
    }
  };

  // Drop a pending upload so a removed file is not re-uploaded on save.
  const removeFileFromState = (documentId: string) => {
    currentUpload.current[documentId] = undefined;
    setUploadStates((states) => ({ ...states, [documentId]: UploadState.IDLE }));
    setFiles((prev) => {
      const next = { ...prev };
      delete next[documentId];
      return next;
    });

    if (documentId === PROFILE_PHOTO) {
      if (profilePhotoPreviewRef.current) {
        URL.revokeObjectURL(profilePhotoPreviewRef.current);
        profilePhotoPreviewRef.current = "";
      }
      setMobileProfilePhotoPreview("");
      clearBrowserPhoto();
    }
  };

  useEffect(() => {
    return () => {
      if (profilePhotoPreviewRef.current) URL.revokeObjectURL(profilePhotoPreviewRef.current);
    };
  }, []);

  useEffect(() => {
    if (activeStepIndex > 1 && !sidebarProfileHasAppeared) {
      setSidebarProfileHasAppeared(true);
      setSidebarProfileShouldAnimate(true);
      const timer = window.setTimeout(() => setSidebarProfileShouldAnimate(false), 400);
      return () => window.clearTimeout(timer);
    }
  }, [activeStepIndex, sidebarProfileHasAppeared]);

  const addEducationFileToState = (index: number, file: File | null) => {
    setEducationFiles((prev: any) => {
      const next = { ...prev };
      if (file) next[String(index)] = file; else delete next[String(index)];
      return next;
    });
  };

  // Section-aware Back: within a step, Back walks to the PREVIOUS SECTION first (mirroring how
  // Continue walks forward section-by-section) and only drops to the previous top-level step
  // once there's no earlier section left in the current one — otherwise Back from e.g. Hiring
  // Info inside "Company Details" jumped straight to "Personal Details" instead of Contact Info.
  // Advance to the next top-level step WITHOUT going through Formik's validation gate — used by
  // the edit-mode Continue buttons, where an existing record may legitimately not satisfy
  // newly-added requirements and must not be trapped on a step. New-employee onboarding keeps the
  // validation-gated `type="submit"` path so it stays strictly guided.
  const updateWizardData = async (values: any) => {
    // Leaving (exit date added/changed, or switched to inactive) → offer to end their projects
    // on that date. The backend does it by default; "No" sends applyExitToProjects=false.
    const initial = formikRef.current?.initialValues;
    const day = (v: any) => (v ? dayjs(v).format(DATE_FORMATS.WIRE) : "");
    // The LAST stint's end: Date of Exit, or the latest Re-Exit in the rejoin history.
    // "" while a stint is still open (no exit yet, or rejoined without a re-exit).
    // Rejoin history is saved in a separate request after the employee, so the
    // backend can't see a new Re-Exit. The date is sent explicitly as projectEndDate.
    const finalExit = (v: any): string => {
      const ends = [v?.dateOfExit, ...(v?.rejoinHistory ?? []).filter((r: any) => r?.dateOfReJoining).map((r: any) => r?.dateOfReExit)].map(day);
      return ends.some((d) => !d) ? "" : ends.reduce((a, b) => (b > a ? b : a));
    };
    const exitDay = finalExit(values);
    const exitChanged = !!exitDay && exitDay !== finalExit(initial);
    const deactivated = initial?.isEmployeeActive === "1" && values.isEmployeeActive !== "1";
    let applyExitToProjects: boolean | undefined;
    if (exitChanged || deactivated) {
      const endOn = exitDay ? formatDate(exitDay) : "today";
      applyExitToProjects = await confirmDialog({
        icon: "question",
        title: "End their projects too?",
        html: `Set <b>${endOn}</b> as the end date on every project ${String(values.firstName || "this employee").replace(/[<>&"]/g, "")} is still on?`
          + `<br/><small>You can still change a project's end date later on its Teams tab.</small>`,
        confirmText: "Yes, end projects",
        cancelText: "No, keep them",
      });
    }
    // Still a project manager somewhere? Ask who takes over before saving.
    let managerReplacements: ManagerReplacement[] | undefined;
    if (applyExitToProjects && values.employeeId) {
      const managed = await getManagedProjects(values.employeeId).catch(() => []);
      if (managed.length) {
        const name = `${values.firstName ?? ""} ${values.lastName ?? ""}`.trim() || "This employee";
        managerReplacements = await new Promise<ManagerReplacement[]>((resolve) => setHandover({ employeeId: values.employeeId, name, projects: managed, resolve }));
      }
    }

    const { data: { companyOverview } } = await fetchCompanyOverview();
    const companyId = values.subOrganizationId || values.organizationId || (resolveActiveOrgId(companyOverview) ?? '');
    const {
      userId, firstName, lastName, dateOfBirth, appRole,
      personalPhoneNumber, personalEmailId, alternatePhoneNumber,
      personalPhoneNumberExtension, isEmployeeActive, bloodGroup,
      hobbies, notes, linkedInProfileUrl, instagramProfileUrl, facebookProfileUrl,
    } = values;

    await storePickedFiles(values, files, userId);

    let vegMealPreference, nonVegMealPreference, veganMealPreference;

    const userPayload = {
      firstName, lastName, isActive: isEmployeeActive === "1",
      isAdmin: values.isAdmin === "1",
      ...(dateOfBirth && { dateOfBirth }),
      ...(personalPhoneNumber && { personalPhoneNumber }),
      ...(personalEmailId && { personalEmailId }),
      ...(personalPhoneNumberExtension && { personalPhoneNumberExtension }),
      ...(alternatePhoneNumber && { alternatePhoneNumber }),
      ...(bloodGroup && { bloodGroup }),
      ...(hobbies && { hobbies }),
      ...(notes && { notes }),
      ...(linkedInProfileUrl && { linkedInProfileUrl }),
      ...(instagramProfileUrl && { instagramProfileUrl }),
      ...(facebookProfileUrl && { facebookProfileUrl }),
    };

    const {
      employeeId, dateOfJoining, ctcInLpa, gender, designationId, branchId, dateOfExit,
      employeeTypeId, employeeTypeConfigId, maritalStatus, sourceOfHireId, workingMethodId,
      departmentId, companyEmailId, referredById, referredByName, method, employeeCode,
      companyPhoneNumber, companyPhoneExtension, employeeStatusId, employeeStatusConfigId,
      meal, anniversary,
      allowOverTime, exemptFromSiteHybridApproval, paymentMode, isAdmin, rejoinHistory, teamId,
      shift, experienceLevel, employeeLevelId,
    } = values;

    const { aadharCardPath, panCardPath, aadharNumber, panNumber } = identityFromDocuments(values);

    // Only a changed role goes to the (guarded) roles endpoint, and a refusal is said out loud:
    // it used to be swallowed, so the form looked saved with a role the server had refused.
    if (appRole && appRole !== values.roles?.[0]?.id) {
      try { await updateEmployeeRolesById(employeeId, { roleIds: [appRole] }); }
      catch (error: any) {
        errorConfirmation(apiErrorMessage(error, "The role was not changed."));
      }
    }

    if (meal === "0") vegMealPreference = true;
    if (meal === "1") nonVegMealPreference = true;
    if (meal === "2") veganMealPreference = true;

    const employeeUpdate: Record<string, unknown> = {
      // Always send avatar (even when empty) so removing the photo persists —
      // a guarded `...(avatar && {avatar})` would silently keep the old image.
      avatar: values.avatar || "", id: employeeId, userId, dateOfJoining, ctcInLpa,
      gender: normalizeEmployeeGender(gender), designationId, branchId,
      isActive: isEmployeeActive === "1",
      ...(employeeTypeId && { employeeTypeId }),
      ...(employeeTypeConfigId && { employeeTypeConfigId }),
      maritalStatus: parseInt(maritalStatus), sourceOfHireId,
      workingMethodId, departmentId, companyEmailId,
      ...(employeeStatusId && { employeeStatusId }),
      ...(employeeStatusConfigId && { employeeStatusConfigId }),
      companyId, method: parseInt(method), companyPhoneNumber, companyPhoneExtension, employeeCode,
      ...(isAdmin && { isAdmin: isAdmin === "1" }),
      ...(allowOverTime && { allowOverTime }),
      ...(exemptFromSiteHybridApproval !== undefined && { exemptFromSiteHybridApproval }),
      paymentMode: paymentMode || "inherit",
      ...(aadharNumber && { aadharNumber }), ...(aadharCardPath && { aadharCardPath }),
      ...(panNumber && { panNumber }), ...(panCardPath && { panCardPath }),
      ...(anniversary && { anniversary }), referredById: referredById || null, referredByName: referredByName || null,
      ...(dateOfExit && { dateOfExit }),
      ...(applyExitToProjects !== undefined && { applyExitToProjects }),
      ...(applyExitToProjects && exitDay && { projectEndDate: exitDay }),
      ...(managerReplacements && { managerReplacements }),
      ...(vegMealPreference && { vegMealPreference }),
      ...(nonVegMealPreference && { nonVegMealPreference }),
      ...(veganMealPreference && { veganMealPreference }),
      ...(teamId && { teamId }),
      ...(shift && { shift }), ...(experienceLevel && { experienceLevel }),
      ...(employeeLevelId && { employeeLevelId }),
      // Leave Settings section removed — no longer needed
      // ...(Array.isArray(values.leaveAllocations) && { leaveAllocations: values.leaveAllocations }),
    };

    Object.keys(employeeUpdate).forEach((key) => {
      // `avatar` must be exempt: an empty string here is the DELIBERATE signal
      // that the user removed their photo. Without this the generic falsy-prune
      // below strips it from the payload, so the removal never reaches the
      // backend and the old image survives the save — silently undoing the
      // "always send avatar" intent three lines above.
      if (key === "avatar" || key === "gender" || key === "maritalStatus") return;
      if (!employeeUpdate[key] && employeeUpdate[key] !== 0 && employeeUpdate[key] !== false) delete employeeUpdate[key];
    });
    // Sent whole, empty or not: a cleared fee or limit has to reach the server. Only when the stored pay
    // was loaded; otherwise the form's blank defaults would switch off the employee's real deductions.
    Object.assign(employeeUpdate, deductionsToSave(values, showPay), {
      isHiddenFromStaff: values.isHiddenFromStaff === true,
      reimbursementLimitPerRequest: reimbursementLimit(values.reimbursementLimitPerRequest),
    });

    const reqPromise = [
      () => updateUser(userId, userPayload),
      () => updateEmployee(employeeId, employeeUpdate),
    ];

    const { workExpInfo, bankInfo, educationalInfo, familyInfo, addressInfo, emergencyDetails } = values;

    const addrPayload = addressInfo.permanentAddressLine1 === addressInfo.presentAddressLine1
      ? { ...addressInfo, presentAddressLine1: undefined, presentAddressLine2: undefined, presentCountry: undefined, presentState: undefined, presentCity: undefined, presentPostalCode: undefined }
      : addressInfo;
    reqPromise.push(() => addressInfo?.id ? updateAddressDetails(addressInfo.id, addrPayload) : createAddressDetails({ ...addrPayload, employeeId }));

    workExpInfo.filter((w: any) => w?.id || hasWorkExpInfo(w)).forEach((w: any) =>
      reqPromise.push(() => w?.id ? updatePreviousExpDetails(w.id, w) : createPreviousExperienceDetails([{ ...(w.companyName && { companyName: w.companyName }), ...(w.jobTitle && { jobTitle: w.jobTitle }), ...(w.fromDate && { fromDate: w.fromDate }), ...(w.toDate && { toDate: w.toDate }), employeeId }])));

    getActiveEducationRows(educationalInfo).forEach((e: any) =>
      reqPromise.push(() => e?.id ? updateEducationalDetails(e.id, buildEducationPayload(e)) : createEducationalDetails([buildEducationPayload(e, employeeId)].filter(Boolean))));

    familyInfo.filter((f: any) => f?.id || hasFamilyInfo(f)).forEach((f: any) =>
      reqPromise.push(() => f?.id ? updateEmergencyContact(f.id, f) : createEmergencyContacts([{ ...(f.name && { name: f.name }), ...(f.mobileNumber && { mobileNumber: f.mobileNumber }), ...(f.relationship && { relation: f.relationship }), employeeId }])));

    const filteredRejoinHistory = rejoinHistory?.filter((r: any) => r.dateOfReJoining || r.dateOfReExit || r.reason);
    await deleteAllRejoinHistoryByEmployeeId(employeeId);
    if (filteredRejoinHistory.length > 0) {
      await createRejoinHistoryDetails(filteredRejoinHistory.map((r: any) => ({
        ...(r.dateOfReJoining && { dateOfReJoining: r.dateOfReJoining }),
        ...(r.dateOfReExit && { dateOfReExit: r.dateOfReExit }),
        ...(r.reason && { reason: r.reason }),
        employeeId,
      })));
    }

    reqPromise.push(() => bankInfo?.id
      ? updateBankDetails(bankInfo.id, bankInfo)
      : createBankDetails({ ...(bankInfo.accountNumber && { accountNumber: bankInfo.accountNumber }), ...(bankInfo.accountName && { accountName: bankInfo.accountName }), ...(bankInfo.bankName && { bankName: bankInfo.bankName }), ...(bankInfo.ifscCode && { ifscCode: bankInfo.ifscCode }), ...(bankInfo.filePath && { filePath: bankInfo.filePath }), ...(bankInfo.fileName && { fileName: bankInfo.fileName }), employeeId }));

    reqPromise.push(() => emergencyDetails?.id
      ? updateEmergencyDetails(emergencyDetails.id, emergencyDetails)
      : createEmergencyDetails({ ...(emergencyDetails.bloodGroup && { bloodGroup: emergencyDetails.bloodGroup }), ...(emergencyDetails.allergies && { allergies: emergencyDetails.allergies }), ...(emergencyDetails.emergencyContactName && { emergencyContactName: emergencyDetails.emergencyContactName }), ...(emergencyDetails.emergencyContactNumber && { emergencyContactNumber: emergencyDetails.emergencyContactNumber }), employeeId }));

    values.documentInfo.filter(hasDocumentInfo).forEach((docInfo: any) =>
      reqPromise.push(() => docInfo?.id ? updateDocumentDetails(docInfo.id, { ...docInfo, employeeId }) : createDocumentsDetails([{ ...docInfo, employeeId }])));

    try {
      await Promise.all(reqPromise.map((fn) => fn()));
      await successConfirmation("Employee data updated.");
      // Same destination as Cancel — a save and an abandon from the same screen
      // should not land in two different places.
      closeAfterSuccessfulSaveRef.current = true;
      handleClose();
    } catch (error: any) {
      if (error.response?.status === 422) {
        const validationErrors = error.response?.data?.validationError || [];
        const formattedErrors = validationErrors.map((e: any) => `• ${e.errors.join(", ")}`).join("<br>");
        if (formattedErrors.length > 0) { errorConfirmation(`Please fill all required fields:<br><br>${formattedErrors}`); return; }
      }
      errorConfirmation(apiErrorMessage(error, "The changes could not be saved. Check the form and try again."));
    }
  };

  // Approval Settings is mandatory before an edit can be saved: every workflow
  // (Attendance, Leave, Reimbursement) must have at least a Level-1 approver.
  // Verified against the backend so it doesn't depend on the section being open.
  const REQUIRED_APPROVAL_WORKFLOWS = [
    { key: "attendance", label: "Attendance" },
    { key: "leave", label: "Leave" },
    { key: "reimbursement", label: "Reimbursement" },
  ];
  /**
   * Writes the approval chains chosen during onboarding, once the employee row they
   * belong to exists.
   *
   * The chains cannot be saved as they are picked — every approvals endpoint is keyed
   * by employee id, which is why the section used to be hidden outright in create mode
   * and new employees ended up with no approval chains at all. Collected in the form
   * instead, and written here alongside the other dependent records.
   *
   * Deliberately non-fatal: the employee is already created by this point, so a failed
   * chain must not fail the onboarding. Anything skipped is still settable from the
   * employee's own App Settings, and the edit screen blocks a save until it is.
   */
  // Delegates to the shared writer in ApprovalSettings so this screen and App Settings
  // cannot drift on validation or on which chains get written.
  const saveApprovalChains = persistApprovalChains;

  /**
   * The single terminal save. `EnterpriseFormWizard` owns step navigation now, so
   * this no longer advances steps — it runs only when the user submits from the
   * final step (or the persistent Save button), and the wizard has already
   * enforced full-form validity before calling it.
   *
   * The create/edit split is deliberate and preserved: creating an employee POSTs
   * a user → uploads → employee → roles → employee data (with archive-on-failure
   * cleanup), while editing PATCHes existing records and first gates on approval
   * workflows being configured.
   */
  const handleFinalSubmit = async (values: any, actions: FormikValues) => {
    if (editMode) {
      // Checked against the FORM, not the server: the chains are ordinary unsaved form
      // fields now, so a server read here would judge the copy this save is about to
      // replace. Same bar as the create path below.
      const missingApproval = REQUIRED_APPROVAL_WORKFLOWS
        .filter(({ key }) => !values?.approvalChains?.[key]?.[0])
        .map(({ label }) => label);
      if (missingApproval.length) {
        errorConfirmation(
          `Please configure Approval Settings before saving.<br><br>Missing a Level 1 approver for: <strong>${missingApproval.join(", ")}</strong>.<br>Open the Payroll &amp; Access step → Approval Settings.`
        );
        return;
      }
      try {
        setIsSubmitting(true);
        await updateWizardData(values);
        await saveApprovalChains(values.approvalChains, employeeId as string);
      }
      catch (error) {
        // Never fail silently — surface the reason so the user knows what went wrong
        // (e.g. a half-filled row the backend rejected) instead of a dead-end submit.
        console.error("Update wizard error:", error);
        await handleSubmissionError(error);
      }
      finally { setIsSubmitting(false); }
      return;
    }

    {
      // Same bar the edit path enforces, checked against the form instead of the
      // backend because the employee does not exist yet. Without this, Approval
      // Settings wore a required mark that the final save ignored.
      const missingOnCreate = REQUIRED_APPROVAL_WORKFLOWS
        .filter(({ key }) => !values?.approvalChains?.[key]?.[0])
        .map(({ label }) => label);
      if (missingOnCreate.length) {
        errorConfirmation(
          `Please configure Approval Settings before saving.<br><br>Missing a Level 1 approver for: <strong>${missingOnCreate.join(", ")}</strong>.<br>Open the App Settings step → System Access → Approval Settings.`
        );
        return;
      }

      const missingFiles = onboarding ? filesNotUploaded(values) : [];
      if (onboarding?.isUploading()) {
        errorConfirmation("Files are still uploading. Try again in a moment.");
        return;
      }
      if (missingFiles.length) {
        alertDialog({
          icon: "error",
          title: "Some files were not uploaded",
          html: safeHtml`<p>Attach them again, or remove them: <strong>${missingFiles.join(", ")}</strong>.</p>`,
        });
        return;
      }

      try {
        setIsSubmitting(true);
        const { id, warnings, isCandidateUnlinked } = onboarding
          ? await hireFromCase(onboarding, values)
          : await hireFromBrowser(values, { files, educationFiles, bankFile });
        warnings.forEach((warning) => toast.warning(warning));

        if (values.appRole) {
          try { await updateEmployeeRolesById(id, { roleIds: [values.appRole] }); }
          catch (roleError: any) {
            // Everything else saved; say plainly that the role did not (e.g. your own role, or Admin given by a non-admin).
            errorConfirmation(apiErrorMessage(roleError, "The role was not changed."));
          }
        }

        if (isCandidateUnlinked) {
          alertDialog({
            icon: "warning",
            title: "Onboarded, with one issue",
            html: safeHtml`<p>The employee was created, but could not be linked back to the candidate they were hired from — that needs Recruitment update permission. The candidate will still show as awaiting conversion in the pipeline.</p>`,
          });
        } else {
          alertDialog({ icon: "success", title: "Onboarded an employee." });
        }
        void queryClient.invalidateQueries({ queryKey: queryKeys.onboarding.open() });
        // Order matters: latch BEFORE clearing, so the unmount flush that `handleClose()`
        // is about to trigger cannot write the finished values back into the slot.
        draftFinalizedRef.current = true;
        if (keepsDraftInBrowser) clearBrowserDraft();
        actions.resetForm();
        // Onboarding is done — return to the list rather than leaving a reset
        // form parked on the last step with no indication anything happened.
        closeAfterSuccessfulSaveRef.current = true;
        handleClose();
      } catch (error) {
        console.error("Submission error:", error);
        await handleSubmissionError(error);
      } finally { setIsSubmitting(false); }
    }
  };

  const handleSubmissionError = async (error: any) => {
    try {
      if (error?.response?.status === 422) {
        // Show EVERY field the backend rejected. This used to filter against a
        // hand-maintained "important fields" allowlist, so a rejection on anything
        // outside it — `ctcInLpa`, say — was thrown away and the user got "No specific
        // validation errors found" while the server had said exactly what was wrong.
        // Any list that has to be kept in step with a schema will fall behind it.
        const validationErrors: any[] = error.response?.data?.validationError || [];
        const messages = validationErrors
          .map((e: any) => {
            const text = Array.isArray(e?.errors) ? e.errors.join(" ") : String(e?.errors || "");
            return text ? `• ${text}` : "";
          })
          .filter(Boolean)
          .join("<br>");

        errorConfirmation(
          messages ||
            apiErrorMessage(error, "The server rejected the submission but did not say which field. Please review the form and try again.")
        );
        return;
      }
      const responseData = error?.response?.data || {};
      const errorMessage = responseData.detail || responseData.message || responseData.error || responseData.errors?.map((e: string) => `• ${e}`).join("\n") || error?.response?.statusText || "An unknown error occurred.";
      errorConfirmation(errorMessage.replace(/\n/g, "<br>"));
    } catch {
      const fallback = error instanceof Error ? `Error during submission: ${error.message}` : typeof error === "string" ? `Error during submission: ${error}` : "An unexpected error occurred during submission.";
      errorConfirmation(fallback);
    }
    if (!error?.response) errorConfirmation("A network error occurred. Please check your internet connection and try again.");
  };

  // Edit mode data load
  useEffect(() => {
    if (!editMode) return;
    async function wizard() {
      if (!employeeId) return;
      // Approval chains are loaded HERE, not left to the Approval Settings step to seed
      // when it mounts. Only the step you are looking at is rendered, so an edit that
      // never opened Payroll & Access reached the save gate below with empty chains and
      // was refused for missing approvers the employee already had. Non-fatal: a failed
      // read leaves the chains empty and the gate asks for them, which is the old
      // behaviour rather than a broken save.
      const [{ data: { wizardData } }, approvalConfigs] = await Promise.all([
        fetchWizardData(employeeId, false),
        fetchApprovalWorkflowConfigs(employeeId).catch(() => null),
      ]);

      let presentAddress = {};
      const { allowOverTime } = wizardData;
      const isSameAddress = wizardData.addressInfo?.presentAddressLine1 === null;
      if (isSameAddress) {
        const { permanentAddressLine1, permanentAddressLine2, permanentCountry, permanentState, permanentCity, permanentPostalCode } = wizardData.addressInfo;
        presentAddress = { presentAddressLine1: permanentAddressLine1, presentAddressLine2: permanentAddressLine2, presentCountry: permanentCountry, presentState: permanentState, presentCity: permanentCity, presentPostalCode: permanentPostalCode };
      }

      const newState = {
        ...initialState, ...wizardData, method: wizardData?.method != null ? String(wizardData.method) : "0", gender: normalizeEmployeeGender(wizardData?.gender),
        bankInfo: wizardData?.bankInfo ?? initialState.bankInfo,
        educationalInfo: withDefaultEducationInfo(wizardData?.educationalInfo),
        familyInfo: withDefaultFamilyInfo(wizardData?.familyInfo),
        workExpInfo: withDefaultWorkExpInfo(storedWorkExpForForm(wizardData?.workExpInfo)),
        ...(wizardData?.rejoinHistory?.length && { rejoinHistory: storedRejoinForForm(wizardData.rejoinHistory) }),
        addressInfo: { ...wizardData.addressInfo, ...presentAddress },
        emergencyDetails: wizardData?.emergencyDetails || { bloodGroup: "", allergies: "", emergencyContactName: "", emergencyContactNumber: "" },
        appRole: wizardData?.roles[0]?.id,
        isEmployeeActive: wizardData?.isActive ? "1" : "0",
        isAdmin: wizardData?.isAdmin ? "1" : "0",
        allowOverTime,
        paymentMode: wizardData?.paymentMode === "Hour Based" || wizardData?.paymentMode === "Day Based" || wizardData?.paymentMode === "Fixed Monthly" ? wizardData.paymentMode : "inherit",
        payBasis: wizardData?.payBasis ?? null,
        rateAmount: wizardData?.rateAmount != null ? Number(wizardData.rateAmount) : null,
        bloodGroup: wizardData?.users?.bloodGroup || wizardData?.bloodGroup || "",
        ...(wizardData?.employeeTypeConfigId && { employeeTypeConfigId: wizardData.employeeTypeConfigId }),
        ...(wizardData?.employeeStatusConfigId && { employeeStatusConfigId: wizardData.employeeStatusConfigId }),
        teamId: wizardData?.teamId || "",
        shift: wizardData?.shift || "", experienceLevel: wizardData?.experienceLevel || "",
        employeeLevelId: wizardData?.employeeLevelId || "",
        linkedInProfileUrl: wizardData?.users?.linkedInProfileUrl || "",
        instagramProfileUrl: wizardData?.users?.instagramProfileUrl || "",
        facebookProfileUrl: wizardData?.users?.facebookProfileUrl || "",
        hobbies: wizardData?.users?.hobbies || "", notes: wizardData?.users?.notes || "",
        isHiddenFromStaff: wizardData?.isHiddenFromStaff === true,
        professionalFeesEnabled: readProfessionalFeesEnabled(wizardData?.professionalFeesEnabled ?? (wizardData as any)?.professional_fees_enabled),
        professionalFeesAmount: (() => { const v = wizardData?.professionalFeesAmount ?? (wizardData as any)?.professional_fees_amount; return v != null && v !== "" ? String(v) : ""; })(),
        professionalFeesPercentage: (() => { const v = (wizardData as any)?.professionalFeesPercentage ?? (wizardData as any)?.professional_fees_percentage; return v != null && v !== "" ? String(v) : ""; })(),
        professionalFeesType: wizardData?.professionalFeesType || (wizardData as any)?.professional_fees_type || "FIXED",
        tds2Enabled: (() => { const v = (wizardData as any)?.tds2Enabled ?? (wizardData as any)?.tds2_enabled; return (v === true || v === 1 || v === '1' || v === 'true') ? "true" : "false"; })(),
        tds2Type: (wizardData as any)?.tds2Type || (wizardData as any)?.tds2_type || "FIXED",
        tds2Amount: (() => { const v = (wizardData as any)?.tds2Amount ?? (wizardData as any)?.tds2_amount; return v != null && v !== "" ? String(v) : ""; })(),
        tds2Percentage: (() => { const v = (wizardData as any)?.tds2Percentage ?? (wizardData as any)?.tds2_percentage; return v != null && v !== "" ? String(v) : ""; })(),
        retentionEnabled: (() => { const v = (wizardData as any)?.retentionEnabled; return (v === true || v === 1 || v === '1' || v === 'true') ? "true" : "false"; })(),
        retentionType: (wizardData as any)?.retentionType || "FIXED",
        retentionAmount: (() => { const v = (wizardData as any)?.retentionAmount; return v != null && v !== "" ? String(v) : ""; })(),
        retentionPercentage: (() => { const v = (wizardData as any)?.retentionPercentage; return v != null && v !== "" ? String(v) : ""; })(),
        // Dates arrive as ISO datetimes — keep only the date part for the pickers.
        retentionStartDate: calendarDay((wizardData as any)?.retentionStartDate),
        retentionEndDate: calendarDay((wizardData as any)?.retentionEndDate),
        ...storedDatesForForm(wizardData as any),
        reimbursementLimitPerRequest: wizardData?.reimbursementLimitPerRequest != null ? String(wizardData.reimbursementLimitPerRequest) : "",
        approvalChains: approvalChainsFromConfigs((approvalConfigs as any)?.data ?? approvalConfigs),
      };
      setShowPay(canViewCommercial("users") && wizardData?.tds2Enabled !== undefined);
      setDefaultState(newState);
    }
    wizard();
  }, [employeeId, defaultState.method]);

  // Ctrl+Enter shortcut
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.key === "Enter") { e.preventDefault(); formikRef.current?.submitForm(); }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  /**
   * Where Cancel / the close button / a finished save returns to.
   *
   * This used to be a hard-coded "/employees", so editing an employee from their own
   * profile — or from the salary directory — dropped you on the employee LIST instead of
   * the page you opened the wizard from, losing that page's tab and scroll position.
   *
   * Openers pass `state.returnTo`; the fallbacks cover deep links and refreshes, where
   * there is no navigation state to read: an edit belongs to one employee, so their
   * profile is the honest destination, and only a create with no origin lands on the list.
   *
   * This is the fallback destination only — see `handleClose`, which prefers stepping
   * back over pushing, so the wizard does not linger in history.
   */
  const returnPath = (() => {
    const fromState = (location.state as any)?.returnTo;
    if (typeof fromState === "string" && fromState.startsWith("/")) return fromState;
    if (editMode && employeeId) return `/employees/${employeeId}`;
    return "/employees";
  })();

  /**
   * Closing must POP the wizard out of history, never push the return page on top of it.
   *
   * Pushing left the wizard's own entry behind: from the page we returned to, Back
   * re-opened the form, and Cancel pushed the page again — a loop with no exit. Nothing
   * inside the wizard navigates, so it owns exactly one history entry, and the entry
   * behind it is the page that opened it — the same place `returnTo` points at.
   *
   * `idx` is the history position react-router maintains; 0 means the wizard IS the first
   * entry (deep link, refresh in a fresh tab) so there is nothing to step back to, and the
   * return path replaces the wizard entry rather than stacking on top of it.
   */
  const handleClose = async () => {
    if (closeAfterSuccessfulSaveRef.current) return closeWizard();
    if (!onboarding) return formikRef.current?.dirty ? setDiscardOpen(true) : closeWizard();

    onboarding.save(formikRef.current?.values ?? {});
    const isStored = !onboarding.isUploading() && (await onboarding.session.flush());
    if (!isStored) return setDiscardOpen(true);
    if (onboarding.session.isOpen) {
      void queryClient.invalidateQueries({ queryKey: queryKeys.onboarding.open() });
      toast.success("Draft saved. Continue it from Employees → In progress.");
    }
    closeWizard();
  };

  const saveBrowserForm = (values: WizardValues, isDirty: boolean) => {
    if (keepsDraftInBrowser && isDirty && !draftFinalizedRef.current) saveBrowserDraft(values, initialState);
  };

  const closeWizard = () => {
    setDiscardOpen(false);
    closeAfterSuccessfulSaveRef.current = false;
    setShow(false);
    if ((window.history.state?.idx ?? 0) > 0) navigate(-1);
    else navigate(returnPath, { replace: true });
  };

  return (
    <>
    <WtWizardDialog title={editMode ? "Edit Employee" : "Employee Onboarding"} subtitle={editMode ? "Update this employee's profile, employment terms and documents" : (onboarding && saveStatusText(onboarding)) || "Capture the new joiner's profile, employment terms and documents"} icon="profile-circle" closeGuard="host"
      open={show}
      onClose={handleClose}
      closeLabel="Close onboarding"
      bodyRef={modalBodyRef}
      className="onboarding-wizard-modal"
    >
          <Formik
            initialValues={defaultState}
            validationSchema={showPay ? onboardingSchema : onboardingSchemaWithoutPay}
            onSubmit={handleFinalSubmit}
            enableReinitialize={true}
          >
            {(formikProps) => {
              formikRef.current = formikProps;

              return (
                <Form noValidate id="employee_onboarding_form">
                  {!editMode && (
                    <DraftAutosave
                      delayMs={onboarding ? SERVER_SAVE_DELAY_MS : BROWSER_SAVE_DELAY_MS}
                      onSave={onboarding?.save ?? saveBrowserForm}
                    />
                  )}

                  <OnboardingWorkspace
                    formikProps={formikProps}
                    editMode={editMode}
                    showPay={showPay}
                    setFile={addFileToState}
                    removeFile={removeFileFromState}
                    setEducationFile={addEducationFileToState}
                    setBankFile={setBankFile}
                    uploadFile={onboarding?.upload}
                    uploadStates={onboarding ? uploadStates : undefined}
                    profilePhotoPreview={mobileProfilePhotoPreview}
                    defaultValues={initialState}
                    isSubmitting={isSubmitting}
                    onCancel={handleClose}
                    onFinalSave={() => formikRef.current?.submitForm()}
                    headerName={`${defaultState.firstName || ""} ${defaultState.lastName || ""}`.trim()}
                    employeeId={editMode ? employeeId : undefined}
                  />

                  {onboarding && <OnboardingSaveNotice status={onboarding.status} />}

                  {/* Draft-restored notice (create mode only). Floated over the
                      wizard so it never disturbs the sticky header/footer layout. */}
                  {!editMode && showDraftNotice && (
                    <Box sx={{ position: 'absolute', bottom: { xs: 112, sm: 88 }, left: 16, right: 16, maxWidth: 780, mx: 'auto', zIndex: 4 }}>
                      <Alert variant="info" role="status">
                        <Info aria-hidden />
                        <AlertDescription>
                          <Box sx={{ display: 'flex', gap: 1.5, alignItems: 'center', flexWrap: 'wrap' }}>
                            <Box sx={{ flex: 1, minWidth: 180 }}>
                              Restored your unsaved draft — pick up where you left off.
                              <Box sx={{ fontSize: 12, mt: 0.5 }}>Your profile photo was kept. Document uploads may need re-attaching.</Box>
                            </Box>
                            <WtButton ghost onClick={discardDraft}>Discard &amp; start fresh</WtButton>
                            <WtIconButton title="Dismiss draft notice" onClick={() => setShowDraftNotice(false)}><AppIcon name="cross" /></WtIconButton>
                          </Box>
                        </AlertDescription>
                      </Alert>
                    </Box>
                  )}
                </Form>
              );
            }}
          </Formik>
    </WtWizardDialog>
    <ManagerHandoverDialog
      open={!!handover}
      employeeId={handover?.employeeId ?? ""}
      employeeName={handover?.name ?? ""}
      projects={handover?.projects ?? []}
      onDone={(r) => { handover?.resolve(r); setHandover(null); }}
    />
    <ConfirmDiscardDialog
      open={discardOpen}
      title={editMode ? "Discard employee changes?" : "Leave onboarding?"}
      message={onboarding
        ? "Your latest changes or files could not be saved yet. Leaving now loses them; what was saved before is kept."
        : "Your unsaved changes will be lost."}
      onKeepEditing={() => setDiscardOpen(false)}
      onDiscard={closeWizard}
    />
    </>
  );
}

export default NewEmployeeWizard;
