import React, { useCallback, useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { useTabRoute } from "@app/hooks/useTabRoute";
import { PageLink, PageTitle } from "@metronic/layout/core";
import ModuleTabBar, { type TabItem } from "@app/modules/common/components/ModuleTabBar";
import Reimbursement from "./Reimbursement";
import AllEmployee from "./views/admin/AllEmployee";
import SearchEmployee from "./views/admin/SearchEmployee";
import PaymentTab from "./views/admin/PaymentTab";
import { useDispatch } from "react-redux";
import ReimbursementConfiguration from "./views/admin/ReimbursementConfiguration";
import { fetchRolesAndPermissions } from "@redux/slices/rolesAndPermissions";
import { hasPermission } from "@utils/authAbac";
import { canSection } from "@utils/can";
import { fetchReimbursementPaymentQueueCount } from "@services/employee";
import { useEventBus } from "@hooks/useEventBus";
import { EVENT_KEYS } from "@constants/eventKeys";
import { permissionConstToUseWithHasPermission, resourceNameMapWithCamelCase } from "@constants/statistics";
import { SensitiveProvider, SensitiveToggle } from "@/ds/patterns/sensitive";
import { ReceiptText, Clipboard, Search, CreditCard, Settings } from 'lucide-react';

/**
 * Tabs whose figures are wired for the eye — both render ReimbursementWorkspace, whose
 * amounts are <SensitiveValue>s (the KPI row keeps its own `sensitive-data-*` classes,
 * fed from the same switch). The remaining tabs are left exactly as they are: blurring a
 * figure on a tab with no switch would hide it with no way to read it back.
 */
const EYE_TABS = ["My Reimbursements", "Search Employee"];


function AdminAndEmployeeReimbursementViewer() {
  const dispatch = useDispatch();
  const location = useLocation();

  useEffect(()=>{
    dispatch(fetchRolesAndPermissions() as any);
  },[])

  useEffect(() => {
    if ((location.state as any)?.goToSearchEmployee) {
      const idx = tabItems.findIndex(t => t.title === "Search Employee");
      if (idx !== -1) setActiveTab(idx);
    }
  }, [location.state]);

  const [pendingPaymentCount, setPendingPaymentCount] = useState(0);

  const loadBadgeCounts = useCallback(async () => {
    if (!canSection('finance.reimbursements', 'write')) return;
    try {
      // Server COUNT — same eligibility as the Payment queue, without downloading every batch.
      const res = await fetchReimbursementPaymentQueueCount();
      setPendingPaymentCount(Number(res?.data?.count ?? res?.count ?? 0));
    } catch {
      setPendingPaymentCount(0);   // a badge is a hint; failing to load one must not break the page
    }
  }, []);

  useEffect(() => { loadBadgeCounts(); }, [loadBadgeCounts]);
  useEventBus(EVENT_KEYS.reimbursementChanged, () => { loadBadgeCounts(); });

  const tabItems: TabItem[] = [
    ...(hasPermission(resourceNameMapWithCamelCase.reimbursement, permissionConstToUseWithHasPermission.readOwn) ? [{
      title: "My Reimbursements",
      component: <Reimbursement />,
      icon: ReceiptText,
    }]:[]),
    // Charts, then the employee table, then the per-project rollup — all three read one
    // period-scoped fetch. "By Project" used to be a separate tab over the same data.
    ...(hasPermission(resourceNameMapWithCamelCase.reimbursement, permissionConstToUseWithHasPermission.readOthers) ? [{
      title: "Reimbursement Details",
      component: <AllEmployee />,
      // Not ReceiptText — that is the glyph My Reimbursements already uses.
      icon: Clipboard,
    }]:[]),
    ...(hasPermission(resourceNameMapWithCamelCase.reimbursement, permissionConstToUseWithHasPermission.readOthers) ? [{
      title: "Search Employee",
      component: <SearchEmployee />,
      icon: Search,
    }]:[]),
    // Payment and Configure are WRITE surfaces — recording payouts, and rewriting expense
    // categories and per-employee spending limits. All five tabs used to gate on `readOthers`
    // (`finance.view.team`), so anyone who could view the team could also pay and reconfigure.
    // These two now require an explicit finance write grant.
    ...(canSection('finance.reimbursements', 'write') ? [{
      title: "Payment",
      component: <PaymentTab />,
      icon: CreditCard,
      badge: pendingPaymentCount,
    }]:[]),
    ...(canSection('finance.reimbursements', 'write') ? [{
      title: "Configure",
      component: <ReimbursementConfiguration />,
      icon: Settings,
    }]:[]),
  ];

  // The tab is the URL (/finance/reimbursements/payment), so it survives a refresh, a
  // shared link, and the remount the header does at the mobile breakpoint. Derived from
  // the titles, so a tab hidden by permissions can't shift the others.
  const { activeTab, setActiveTab } = useTabRoute(
    "/finance/reimbursements",
    tabItems.map((t) => t.title),
  );

  const ReimbursementWizardBreadcrumb: Array<PageLink> = [
    {
      title: "Finance",
      path: "/finance/reimbursements",
      isSeparator: false,
      isActive: false,
    },
    {
      title: "Reimbursement",
      path: "",
      isSeparator: true,
      isActive: false,
    },
  ];

  const hasEye = EYE_TABS.includes(tabItems[activeTab]?.title ?? "");

  return (
    <>
      <PageTitle breadcrumbs={ReimbursementWizardBreadcrumb}>
        Reimbursements
      </PageTitle>
      
      {/* Above the tabs, so the eye in the sticky bar governs every figure below it. The
          workspace has a provider of its own; a nested one defers to this, so there is one
          switch and it keeps its state while you move between the two tabs that offer it. */}
      <SensitiveProvider disabled={!hasEye}>
        <ModuleTabBar
          tabItems={tabItems}
          activeTab={activeTab}
          onTabChange={setActiveTab}
          accessSection="finance.reimbursements"
          headerAction={hasEye ? <SensitiveToggle variant="onPrimary" /> : undefined}
        />
      </SensitiveProvider>
    </>
  );
}

export default AdminAndEmployeeReimbursementViewer;
