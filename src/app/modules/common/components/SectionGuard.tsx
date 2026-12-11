import React from "react";
import { useSelector } from "react-redux";
import type { RootState } from "@redux/store";
import { canSection, type SectionLevel } from "@utils/can";
import { getPacksFromState, isSectionPackEnabled } from "@utils/tenantPacks";
import NoAccessPage from "./NoAccessPage";
import { packForSection } from "@constants/entitlements";

interface SectionGuardProps {
  /** Section/sub-section key, e.g. "projects" or "reports.kpi". */
  module: string;
  /** What the page needs: Read to view (default), Write for a page that only creates or edits. */
  level?: SectionLevel;
  children: React.ReactNode;
}

/**
 * Route guard for a sidebar section: without Read on it, the No access page — instead of a page
 * whose requests would all be refused. Subscribes to the authz slice, so access an admin revokes
 * while the person is on the page swaps it for No access at once (and back when it's given).
 */
export const SectionGuard: React.FC<SectionGuardProps> = ({ module, level = "read", children }) => {
  const flags = useSelector((s: RootState) => (s as any).authz?.packs);
  useSelector((s: RootState) => (s as any).authz?.access);
  const packs = getPacksFromState(flags);
  const requiredPack = packForSection(module);
  if (requiredPack && !isSectionPackEnabled(module, packs)) {
    return <NoAccessPage kind="entitlement" pack={requiredPack} />;
  }
  if (!canSection(module, level)) return <NoAccessPage section={module} />;
  return <>{children}</>;
};

export default SectionGuard;
