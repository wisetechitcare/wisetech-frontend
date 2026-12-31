import { buildEducationPayload, hasStartedEducationInfo } from "@utils/educationUtils";
import { normalizeEmployeeGender } from "@utils/employeeGender";

import { identityFromDocuments } from "./identityDocuments";

/**
 * What the onboarding form sends when a person is hired. Pure, and used by both ways of saving, so the two cannot
 * send different things.
 */

type Row = Record<string, unknown>;

export interface WizardValues extends Row {
  educationalInfo?: Row[];
  familyInfo?: Row[];
  workExpInfo?: Row[];
  rejoinHistory?: Row[];
  documentFields?: Array<{ id?: string; fieldName?: string }>;
  documentInfo?: Array<{ documentId?: string; path?: string; fileName?: string; identityNumber?: string; previewUrl?: string; createdAt?: string; [key: string]: unknown }>;
  emergencyDetails?: Row;
  addressInfo?: Row;
  bankInfo?: Row;
}

const isFilled = (value: unknown) => value !== undefined && value !== null && value !== "";

/** The named fields that carry a value. */
const pick = (row: Row | undefined, ...keys: string[]): Row =>
  Object.fromEntries(keys.filter((key) => row?.[key]).map((key) => [key, row?.[key]]));
const unlessEmpty = (row: Row): Row | undefined => (Object.keys(row).length ? row : undefined);

export const hasWorkExpInfo = (row: Row | undefined) =>
  Boolean(row?.companyName || row?.jobTitle || row?.fromDate || row?.toDate);
export const hasFamilyInfo = (row: Row | undefined) => Boolean(row?.name || row?.relationship || row?.mobileNumber);
const hasRejoinInfo = (row: Row) => Boolean(row.dateOfReJoining || row.dateOfReExit || row.reason);

/**
 * Is there anything to persist for this document row? The form seeds ONE row per configured document type, so
 * saving them all would write an empty record per type. An already-saved row (`id`) always persists.
 */
export const hasDocumentInfo = (row: Row | undefined) =>
  Boolean(row?.id || row?.path || row?.fileName || row?.identityNumber);

export function toNumberOrNull(raw: unknown): number | null {
  if (typeof raw === "number") return Number.isFinite(raw) ? raw : null;
  if (typeof raw !== "string" || raw === "") return null;
  const parsed = parseFloat(raw.replace(/,/g, "").trim());
  return Number.isFinite(parsed) ? parsed : null;
}

export function readProfessionalFeesEnabled(raw: unknown): "true" | "false" {
  if (raw === true || raw === 1 || raw === "1" || raw === "true" || raw === "TRUE") return "true";
  if (typeof raw === "object" && raw !== null && "data" in raw) {
    return (raw as { data?: unknown[] }).data?.[0] ? "true" : "false";
  }
  return "false";
}

const isPercentage = (type: unknown) => type === "PERCENTAGE";

/** Amount or percentage, whichever the type uses; the other one is cleared. */
const deduction = (name: string, enabled: boolean, values: Row): Row => {
  const byPercentage = enabled && isPercentage(values[`${name}Type`]);
  return {
    [`${name}Enabled`]: enabled,
    [`${name}Type`]: byPercentage ? "PERCENTAGE" : "FIXED",
    [`${name}Amount`]: enabled && !byPercentage ? toNumberOrNull(values[`${name}Amount`]) : null,
    [`${name}Percentage`]: byPercentage ? toNumberOrNull(values[`${name}Percentage`]) : null,
  };
};

/** Professional fees, second TDS and retention. Sent whole, so switching one off clears it. */
export const deductionsPayload = (values: Row): Row => {
  const isRetained = String(values.retentionEnabled) === "true";
  return {
    ...deduction("professionalFees", readProfessionalFeesEnabled(values.professionalFeesEnabled) === "true", values),
    ...deduction("tds2", String(values.tds2Enabled) === "true", values),
    ...deduction("retention", isRetained, values),
    // A fresher bond starts with the job unless HR says otherwise.
    retentionStartDate: (isRetained && (values.retentionStartDate || values.dateOfJoining)) || null,
    retentionEndDate: (isRetained && values.retentionEndDate) || null,
  };
};

/**
 * What an EDIT save sends for the deductions. A form that never received the stored pay (the viewer lacks
 * Commercials, or the record came back without it) starts with every deduction off, so sending the block
 * would switch off what the employee actually has. Nothing is sent then, and the stored settings stay.
 */
export const deductionsToSave = (values: Row, payLoaded: boolean): Row => (payLoaded ? deductionsPayload(values) : {});

/**
 * The API returns calendar dates as `2022-07-25T00:00:00.000Z`; the date pickers take only `YYYY-MM-DD` and
 * render anything else as an empty field. Stored at UTC midnight, so the first ten characters ARE the day
 * (reading it through a local timezone could shift it).
 */
export const calendarDay = (raw: unknown): string => (raw ? String(raw).slice(0, 10) : "");

/** The employee's stored dates, in the shape the form's pickers read. Birth date lives on the nested user. */
export const storedDatesForForm = (stored: Row | undefined) => ({
  dateOfBirth: calendarDay((stored?.users as Row | undefined)?.dateOfBirth ?? stored?.dateOfBirth),
  dateOfJoining: calendarDay(stored?.dateOfJoining),
  dateOfExit: calendarDay(stored?.dateOfExit),
  anniversary: calendarDay(stored?.anniversary),
});

/** Stored jobs for the form. "Currently work here" is not a column: a job that started and has no end IS current. */
export const storedWorkExpForForm = (rows: Row[] | undefined): Row[] =>
  (rows ?? []).map((row) => ({
    ...row,
    fromDate: calendarDay(row.fromDate),
    toDate: calendarDay(row.toDate),
    isCurrentEmployer: Boolean(row.fromDate && !row.toDate),
  }));

export const storedRejoinForForm = (rows: Row[] | undefined): Row[] =>
  (rows ?? []).map((row) => ({
    ...row,
    dateOfReJoining: calendarDay(row.dateOfReJoining),
    dateOfReExit: calendarDay(row.dateOfReExit),
  }));

export const reimbursementLimit = (raw: unknown): number | null =>
  isFilled(raw) && !Number.isNaN(Number(raw)) ? Number(raw) : null;

const MEAL_FIELD: Record<string, string> = { "0": "vegMealPreference", "1": "nonVegMealPreference", "2": "veganMealPreference" };

export const employeePayload = (values: WizardValues, companyId: string): Row => {
  const { aadharCardPath, panCardPath, aadharNumber, panNumber } = identityFromDocuments(values);
  const meal = MEAL_FIELD[String(values.meal)];
  return {
    isActive: true,
    ...pick({ ...values, companyId, aadharCardPath, panCardPath, aadharNumber, panNumber },
      "avatar", "employeeTypeId", "employeeTypeConfigId", "sourceOfHireId", "employeeStatusId", "employeeStatusConfigId",
      "companyId", "dateOfJoining", "branchId", "anniversary", "aadharNumber", "aadharCardPath", "panNumber",
      "panCardPath", "workingMethodId", "departmentId", "ctcInLpa", "payBasis", "designationId", "companyEmailId",
      "referredById", "referredByName", "companyPhoneNumber", "companyPhoneExtension", "employeeCode", "dateOfExit", "teamId",
      "shift", "experienceLevel", "employeeLevelId", "allowOverTime", "exemptFromSiteHybridApproval"),
    gender: normalizeEmployeeGender(values.gender),
    ...(!Number.isNaN(parseInt(String(values.method))) && { method: parseInt(String(values.method)) }),
    ...(values.isAdmin ? { isAdmin: values.isAdmin === "1" } : {}),
    ...(values.maritalStatus ? { maritalStatus: parseInt(String(values.maritalStatus)) } : {}),
    ...(isFilled(values.rateAmount) && { rateAmount: values.rateAmount }),
    ...(meal && { [meal]: true }),
    paymentMode: values.paymentMode || "inherit",
    ...deductionsPayload(values),
    isHiddenFromStaff: values.isHiddenFromStaff === true,
    reimbursementLimitPerRequest: reimbursementLimit(values.reimbursementLimitPerRequest),
  };
};

export const newLoginPayload = (values: WizardValues): Row => ({
  isActive: values.isEmployeeActive === "1",
  isAdmin: values.isAdmin === "1",
  ...pick(values, "firstName", "lastName", "dateOfBirth", "personalPhoneNumber", "personalEmailId", "personalPhoneNumberExtension",
    "alternatePhoneNumber", "bloodGroup", "notes", "hobbies", "linkedInProfileUrl", "instagramProfileUrl", "facebookProfileUrl"),
});

const addressPayload = (address: Row = {}): Row | undefined => {
  const isSame = address.permanentAddressLine1 === address.presentAddressLine1;
  const keys = Object.keys(address).filter((key) => key.startsWith("permanent") || (!isSame && key.startsWith("present")));
  return unlessEmpty(pick(address, ...keys));
};

export interface HireDetailsPayload {
  education: Row[];
  experience: Row[];
  rejoin: Row[];
  emergencyContacts: Row[];
  documents: Row[];
  emergency?: Row;
  address?: Row;
  bank?: Row;
}

export const detailsPayload = (values: WizardValues): HireDetailsPayload => ({
  education: (values.educationalInfo ?? []).filter(hasStartedEducationInfo)
    .map((row) => buildEducationPayload(row)).filter((row): row is Record<string, unknown> => row !== null),
  experience: (values.workExpInfo ?? []).filter(hasWorkExpInfo).map((row) => pick(row, "companyName", "jobTitle", "fromDate", "toDate")),
  rejoin: (values.rejoinHistory ?? []).filter(hasRejoinInfo).map((row) => pick(row, "dateOfReJoining", "dateOfReExit", "reason")),
  emergencyContacts: (values.familyInfo ?? []).filter(hasFamilyInfo).map((row) => ({
    ...pick(row, "name", "mobileNumber"),
    ...(row.relationship ? { relation: row.relationship } : {}),
  })),
  documents: (values.documentInfo ?? []).filter(hasDocumentInfo)
    .map((row) => pick(row, "documentId", "identityNumber", "path", "fileName")),
  emergency: unlessEmpty(pick(values.emergencyDetails, "bloodGroup", "allergies", "emergencyContactName", "emergencyContactNumber")),
  address: addressPayload(values.addressInfo),
  bank: unlessEmpty(pick(values.bankInfo, "accountNumber", "accountName", "bankName", "ifscCode", "filePath", "fileName")),
});

/** The form as it was saved, with a fresh link to view each stored file. */
export const restoreDraft = (draft: { values?: Row } | null, previews: Record<string, string>): Row => {
  const withPreview = (pathKey: string) => (row: Row): Row => {
    const previewUrl = previews[String(row?.[pathKey])];
    return previewUrl ? { ...row, previewUrl } : row;
  };
  const { values } = draft ?? {};
  if (!values) return {};
  const { bankInfo, documentInfo, educationalInfo } = values as WizardValues;
  return {
    ...values,
    ...(bankInfo && { bankInfo: withPreview("filePath")(bankInfo) }),
    ...(Array.isArray(documentInfo) && { documentInfo: documentInfo.map(withPreview("path")) }),
    ...(Array.isArray(educationalInfo) && { educationalInfo: educationalInfo.map(withPreview("filePath")) }),
  };
};
