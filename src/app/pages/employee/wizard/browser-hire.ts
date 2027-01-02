import { persistApprovalChains } from "@app/components/ApprovalSettings";
import { resolveActiveOrgId } from "@utils/activeOrg";
import { fetchCompanyOverview } from "@services/company";
import {
  createAddressDetails,
  createBankDetails,
  createDocumentsDetails,
  createEducationalDetails,
  createEmergencyContacts,
  createEmergencyDetails,
  createNewEmployee,
  createPreviousExperienceDetails,
  createRejoinHistoryDetails,
} from "@services/employee";
import { linkConvertedEmployee, takeConversion } from "@services/recruitment";
import { uploadUserAsset } from "@services/uploader";

import { detailsPayload, employeePayload, newLoginPayload, type WizardValues } from "./hire-payload";
import { storePickedFiles, type PickedFiles } from "./picked-files";

/**
 * Hiring as a sequence of requests from the browser, used only while `ONBOARDING_CASES` is off. A failure part-way
 * leaves the person hired with parts missing, which is why a case does all of it in one transaction. Delete this
 * file with the flag.
 */

const createEmployee = async (values: WizardValues) => {
  const { data: { companyOverview } } = await fetchCompanyOverview();
  const companyId = String(values.subOrganizationId || values.organizationId || (resolveActiveOrgId(companyOverview) ?? ""));
  const { data } = await createNewEmployee({ ...employeePayload(values, companyId), newUser: newLoginPayload(values), sendSetupEmail: values.sendSetupEmail === true });
  if (!data?.id || !data?.userId) throw new Error("Failed to create employee account");
  return { id: data.id as string, userId: data.userId as string, warnings: (data.warnings ?? []) as string[] };
};

const storeCertificates = async (values: WizardValues, files: PickedFiles, userId: string) => {
  await Promise.all(Object.entries(files).map(async ([key, file]) => {
    const index = Number(key);
    const education = values.educationalInfo?.[index];
    if (!education || education.filePath) return;
    const person = `${values.firstName || "employee"}-${values.lastName || "education"}`.toLowerCase().replace(/\s+/g, "");
    const fileName = `${person}-education-${index + 1}.${file.name.split(".").pop()}`;
    const form = new FormData();
    form.append("file", new File([file], fileName, { type: file.type }));
    const { data } = await uploadUserAsset(form, userId, fileName, "education-docs");
    values.educationalInfo![index] = { ...education, filePath: data.path, fileName: file.name };
  }));
};

const storeBankProof = async (values: WizardValues, file: File | null, userId: string) => {
  if (!file || values.bankInfo?.filePath) return;
  try {
    const form = new FormData();
    form.append("file", file);
    const { data } = await uploadUserAsset(form, userId, "passbook", "bank-docs");
    values.bankInfo = { ...values.bankInfo, filePath: data.path, fileName: file.name };
  } catch (error) {
    // The employee matters more than the attachment, which can be added from their profile.
    console.error("Failed to upload bank document:", error);
  }
};

const saveDetails = async (values: WizardValues, employeeId: string) => {
  const { education, experience, rejoin, emergencyContacts, documents, emergency, address, bank } = detailsPayload(values);
  const forEmployee = (rows: Array<Record<string, unknown>>) => rows.map((row) => ({ ...row, employeeId }));
  const answers = await Promise.all([
    createPreviousExperienceDetails(forEmployee(experience)),
    createRejoinHistoryDetails(forEmployee(rejoin)),
    createEmergencyContacts(forEmployee(emergencyContacts)),
    createEducationalDetails(forEmployee(education)),
    createAddressDetails({ ...address, employeeId }),
    createBankDetails({ ...bank, employeeId }),
    createEmergencyDetails({ ...emergency, employeeId }),
    createDocumentsDetails(forEmployee(documents)),
  ]);
  if (!answers.every((answer) => answer?.statusCode === 200)) throw new Error("Some operations failed to complete.");
};

export interface PickedAttachments {
  files: PickedFiles;
  educationFiles: PickedFiles;
  bankFile: File | null;
}

export const hireFromBrowser = async (
  values: WizardValues, { files, educationFiles, bankFile }: PickedAttachments,
): Promise<{ id: string; warnings: string[]; isCandidateUnlinked: boolean }> => {
  const { id, userId, warnings } = await createEmployee(values);
  await storePickedFiles(values, files, userId);
  await storeCertificates(values, educationFiles, userId);
  await storeBankProof(values, bankFile, userId);
  await persistApprovalChains(values.approvalChains as Parameters<typeof persistApprovalChains>[0], id);
  try {
    await saveDetails(values, id);
  } catch (error) {
    console.error("Failed to save employee details:", error);
    warnings.push("The employee was created, but some details could not be saved. Please edit the employee to complete the missing information.");
  }
  const applicationId = takeConversion();
  const isLinked = !applicationId || (await linkConvertedEmployee(applicationId, id).then(() => true, (error: unknown) => {
    console.error("Failed to link application to new employee:", error);
    return false;
  }));
  return { id, warnings, isCandidateUnlinked: !isLinked };
};
