import { useOutletContext } from "react-router-dom";

interface BillingOutletContext {
  /** Undefined when "All organizations" is selected — the API reads that as no filter. */
  organizationId?: string;
}

/** The organization chosen in the Billing tab bar, for a page's API params. */
export const useBillingOrgId = (): string | undefined =>
  useOutletContext<BillingOutletContext | undefined>()?.organizationId;

export type { BillingOutletContext };
