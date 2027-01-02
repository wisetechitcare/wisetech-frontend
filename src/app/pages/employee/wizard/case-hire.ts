import { approvalChainsToSave } from "@app/components/ApprovalSettings";
import type { OnboardingCaseHandle } from "@/hooks/use-onboarding-case";

import { detailsPayload, employeePayload, newLoginPayload, type WizardValues } from "./hire-payload";

/** Confirms the joining: the server creates the person, their details and their approval chains together, or nothing. */
export const hireFromCase = async (
  { save, session }: Pick<OnboardingCaseHandle, "save" | "session">, values: WizardValues,
): Promise<{ id: string; warnings: string[]; isCandidateUnlinked: boolean }> => {
  save(values);
  const chains = approvalChainsToSave(values.approvalChains as Parameters<typeof approvalChainsToSave>[0]);
  const { id, warnings = [] } = await session.activate({
    employee: {
      // Without an organization picked, the server uses the one the caller works in.
      ...employeePayload(values, String(values.subOrganizationId || values.organizationId || "")),
      newUser: newLoginPayload(values),
    },
    sendSetupEmail: values.sendSetupEmail === true,
    details: detailsPayload(values),
    approvalChains: Object.fromEntries(chains.map(({ type, levels }) => [type, levels])),
  });
  return { id, warnings, isCandidateUnlinked: false };
};
