import React, { useCallback, useEffect, useState } from "react";
import { CalendarCheck, ChartLine, HandCoins, History, ListChecks, Receipt, TrendingUp, UserRound, Wallet } from "lucide-react";
import { useLocation, useParams, useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { Box, Link, Stack, Typography } from "@mui/material";
import { SecurityPinGate } from "@app/modules/common/components/SecurityPin";
import { fetchCurrentEmployeeByEmpId } from "@services/employee";
import { RootState } from "@redux/store";
import { loadAllEmployeesIfNeeded } from "@redux/slices/allEmployees";
import { saveSelectedEmployee } from "@redux/slices/employee";
import type { AppDispatch } from "@redux/store";
import Loader from "@app/modules/common/utils/Loader";
import ShowEmployeeDetailsById from "./ShowEmployeeDetailsById";
import SmartAvatar from "@app/modules/common/components/SmartAvatar";
import { resourceNameMapWithCamelCase, permissionConstToUseWithHasPermission, uiControlResourceNameMapWithCamelCase } from "@constants/statistics";
import { MeetingsMode } from "@/lib/utils/meetings/meeting-row";
import { hasPermission } from "@utils/authAbac";
import { can, canSection, canViewCommercial } from "@utils/can";
import { isPackEnabled, isSectionPackEnabled } from "@utils/tenantPacks";
import { getEmployeeStatusString } from "@utils/employeeStatus";
import { formatPhoneWithCode } from "@utils/employeeFormat";
import EmployeeAccessTab from "./EmployeeAccessTab";
import EmployeeProject from "./EmployeeProject";
import AppSettingsModal from "./components/AppSettingsModal";
import MeetingsList from "@/components/meetings/MeetingsList";
import { useTabKeyRoute } from "@app/hooks/useTabRoute";
import { useEventBus } from "@hooks/useEventBus";
import { EVENT_KEYS } from "@constants/eventKeys";
import { AppIcon, GlassSurface, UnderlineTabs, WhatsAppIcon, WtButton, WtIconButton } from "@app/modules/common/components/ui";
import AssignToProjectsDialog from "@app/modules/common/components/AssignToProjectsDialog";
import NoAccessPage from "@app/modules/common/components/NoAccessPage";
import type { IconComponent } from "@/ds/ui/dynamic-icon";
import EmployeeSectionDialog, { preloadEmployeeSections, type EmployeeSectionKey } from "./components/EmployeeSectionDialog";

const readOthers = permissionConstToUseWithHasPermission.readOthers;
const canReadOthers = (resource: string) => hasPermission(resource, readOthers);
const canOpenSection = (section: string) => isSectionPackEnabled(section) && canSection(section);

/** Tab keys in render order — they ARE the path segment. "access" is permission-gated,
 *  and opening its URL without the permission resolves to the first tab.
 *  Projects / Meetings need the PSA pack (HR-only pilots hide them).
 *  A `popup` tab opens that section's per-employee view in a dialog on this page;
 *  `allowed` mirrors the guard of the section's own page. */
const EMPLOYEE_TABS: Array<{
  key: string; label: string; icon: string | IconComponent; pack?: "psa" | "pay"; popup?: boolean; allowed?: () => boolean;
}> = [
  { key: "overview", label: "Overview", icon: UserRound },
  { key: "details", label: "Details", icon: "bi bi-person-vcard" },
  {
    key: "attendance", label: "Attendance & Leaves", icon: CalendarCheck,
    popup: true,
    allowed: () => canOpenSection("attendance.employees")
      && (canReadOthers(uiControlResourceNameMapWithCamelCase.employeesUnderAttendanceAndLeaves) || can("attendance.employees.view.all")),
  },
  {
    key: "kpi", label: "KPI", icon: TrendingUp, popup: true,
    allowed: () => canOpenSection("reports.kpi") && canSection("kpi.search"),
  },
  { key: "tasks", label: "Tasks", icon: ListChecks, popup: true, allowed: () => canOpenSection("tasks") },
  {
    key: "timesheets", label: "Timesheets", icon: History, pack: "psa", popup: true,
    allowed: () => canSection("timesheets.employees"),
  },
  { key: "projects", label: "Projects", icon: "bi bi-kanban", pack: "psa" },
  { key: "meetings", label: "Meetings", icon: "bi bi-camera-video", pack: "psa" },
  {
    key: "salary", label: "Salary", icon: Wallet, pack: "pay", popup: true,
    allowed: () => canViewCommercial("users") && canReadOthers(uiControlResourceNameMapWithCamelCase.salaryUnderFinance) && canReadOthers(resourceNameMapWithCamelCase.salary),
  },
  {
    key: "increment", label: "Increment", icon: ChartLine, pack: "pay", popup: true,
    allowed: () => canViewCommercial("users") && canReadOthers(uiControlResourceNameMapWithCamelCase.incrementUnderFinance) && canReadOthers(resourceNameMapWithCamelCase.increment),
  },
  {
    key: "reimbursements", label: "Reimbursements", icon: Receipt, pack: "pay", popup: true,
    allowed: () => canReadOthers(uiControlResourceNameMapWithCamelCase.reimbursementsUnderFinance) && canReadOthers(resourceNameMapWithCamelCase.reimbursement),
  },
  {
    key: "loans", label: "Loans", icon: HandCoins, pack: "pay", popup: true,
    allowed: () => canReadOthers(resourceNameMapWithCamelCase.loan),
  },
  { key: "access", label: "Access", icon: "bi bi-shield-lock" },
];
const ShowEmployeeDetailsToggle = () => {
  const canWrite = canSection("users", "write");
  const canEdit = hasPermission(resourceNameMapWithCamelCase.employee, permissionConstToUseWithHasPermission.editOthers);
  const { employeeId } = useParams<{ employeeId: string }>();
  const [employee, setEmployee] = useState<any>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const [assignOpen, setAssignOpen] = useState(false);
  const [projectsReloadKey, setProjectsReloadKey] = useState(0);
  // ?openSettings=true (linked from elsewhere) opens App Settings once, then leaves the URL.
  const [showAppSettings, setShowAppSettings] = useState(
    () => new URLSearchParams(window.location.search).get("openSettings") === "true",
  );
  // Roles and per-section access are Admin / Super Admin only — the server refuses everyone else.
  const canManageAccess = useSelector((state: RootState) => (state as any).authz?.tier != null);
  const dispatch = useDispatch<AppDispatch>();
  const psaOn = isPackEnabled("psa");
  // Read on People opens Overview only (the server sends no more); every other tab needs Write — or it is your own.
  const isSelf = useSelector((state: RootState) => state.employee.currentEmployee?.id) === employeeId;
  const fullAccess = canWrite || isSelf;
  const visibleTabs = EMPLOYEE_TABS.filter((t) => {
    if (!fullAccess) return t.key === "overview";
    if (t.key === "access" && !canManageAccess) return false;
    if (t.pack && !isPackEnabled(t.pack)) return false;
    return t.allowed?.() ?? true;
  });
  // Popup tabs are not places, so only the in-page tabs are path segments here.
  const visibleTabKeys = visibleTabs.filter((t) => !t.popup).map((t) => t.key);
  const popupKeys = visibleTabs.filter((t) => t.popup).map((t) => t.key);
  const [openSection, setOpenSection] = useState<EmployeeSectionKey | null>(null);
  // The tab is a path segment (/employees/<id>/projects) — shareable, survives a refresh,
  // and survives the remount the header does at the mobile breakpoint.
  // Keys exclude PSA tabs when the pack is off so /projects deep-links fall back cleanly.
  const { activeKey: activeTab, setActiveKey: setActiveTab } = useTabKeyRoute(undefined, visibleTabKeys);

  useEffect(() => {
    dispatch(loadAllEmployeesIfNeeded());
    if (new URLSearchParams(window.location.search).has("openSettings")) {
      window.history.replaceState({}, "", window.location.pathname);
    }
  }, [dispatch]);

  // Guard against a non-employee path segment (e.g. a stale/mismatched link)
  // landing on /employees/:employeeId — without this the page spins forever.
  const fetchEmployee = useCallback(async () => {
    try {
      setLoadFailed(false);
      const { data } = await fetchCurrentEmployeeByEmpId(employeeId!);
      if (data?.employee) setEmployee(data.employee);
      else setLoadFailed(true);
    } catch {
      setLoadFailed(true);
    }
  }, [employeeId]);

  useEffect(() => {
    fetchEmployee();
  }, [fetchEmployee]);
  useEventBus(EVENT_KEYS.accessChanged, fetchEmployee);

  // Fetch the popups' code while the page sits idle, so opening one is immediate.
  const popupKeyList = popupKeys.join("|");
  useEffect(() => {
    if (!employee) return;
    const keys = popupKeyList.split("|");
    if (typeof window.requestIdleCallback === "function") {
      const id = window.requestIdleCallback(() => preloadEmployeeSections(keys));
      return () => window.cancelIdleCallback(id);
    }
    const id = window.setTimeout(() => preloadEmployeeSections(keys), 1500);
    return () => window.clearTimeout(id);
  }, [employee, popupKeyList]);

  if (loadFailed) {
    return (
      <NoAccessPage
        kind="record"
        title="You don't have access to this employee"
        message="The record may have moved, or your access doesn't include it. Ask an admin if you need it."
      />
    );
  }

  if (!employee) return <Loader />;

  const { users, designations, departments, branches, avatar, companyEmailId, companyPhoneNumber, companyPhoneExtension } = employee;
  const fullName = `${users.firstName} ${users.lastName}`.trim();
  const isActive = getEmployeeStatusString(employee) === "Active";
  const email = companyEmailId || users?.personalEmailId;
  const phone = companyPhoneNumber
    ? formatPhoneWithCode(companyPhoneNumber, companyPhoneExtension, "")
    : formatPhoneWithCode(users?.personalPhoneNumber, users?.personalPhoneNumberExtension, "");
  const tabs = visibleTabs;

  const openTab = (key: string) => {
    if (!popupKeys.includes(key)) return setActiveTab(key);
    // The section views read the selected employee; select this one before they mount.
    dispatch(saveSelectedEmployee(employee));
    setOpenSection(key as EmployeeSectionKey);
  };

  const handleWhatsAppShare = () => {
    const message = `CONTACT CARD

${fullName}
${designations?.role || "Employee"} | ${departments?.name || "Department"}
Email: ${companyEmailId || "N/A"}
Phone: ${companyPhoneNumber ? formatPhoneWithCode(companyPhoneNumber, companyPhoneExtension) : "N/A"}
Mobile: ${users.personalPhoneNumber ? formatPhoneWithCode(users.personalPhoneNumber, users.personalPhoneNumberExtension) : "N/A"}
Company: ${employee?.companyOverview?.name || "N/A"}
Branch: ${branches?.name || "N/A"}
Location: ${branches?.address || "N/A"}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(message)}`, "_blank");
  };

  const handleEditClick = () => {
    // Cancelling the wizard comes back HERE, not to the employee list.
    navigate(`/employees/edit/${employeeId}`, {
      state: { employeeId, returnTo: `${location.pathname}${location.search}` },
    });
  };

  return (
    <div className="p-2 md:p-4 max-w-[1600px] mx-auto">
      {/* Identity header — the same shape as a contact's: avatar carries active/inactive
          as its status ring, and the ways to reach the person are links, not just text. */}
      <GlassSurface
        variant="thin"
        radius={16}
        sx={{
          p: { xs: 2, md: 2.5 },
          mb: { xs: 2, md: 3 },
          display: "flex",
          alignItems: "flex-start",
          gap: { xs: 1.5, md: 2.5 },
          flexWrap: { xs: "wrap", lg: "nowrap" },
        }}
      >
        <WtIconButton
          onClick={() => navigate(-1)}
          title="Back"
          sx={{
            mt: 0.25, flexShrink: 0, width: 32, height: 32, borderRadius: "10px",
            bgcolor: "transparent", borderColor: "transparent", "& .fs-3": { fontSize: "1.05rem" },
          }}
        >
          <AppIcon name="arrow-left" className="fs-3" />
        </WtIconButton>

        <Box sx={{ flexShrink: 0 }}>
          <SmartAvatar
            name={fullName}
            id={employee?.id}
            imageUrl={avatar}
            size={84}
            shape="rounded"
            imageFit="cover"
            status={isActive ? "active" : "inactive"}
            enablePreview
          />
        </Box>

        <Stack spacing={0.75} sx={{ flex: 1, minWidth: 0 }}>
          <Typography variant="h5" sx={{ fontWeight: 700, lineHeight: 1.2 }}>
            {fullName}
          </Typography>

          <Stack direction="row" alignItems="center" gap={1} flexWrap="wrap">
            <Typography variant="body2" sx={{ fontWeight: 600 }}>
              {designations?.role || "Role not specified"}
            </Typography>
            {departments?.name && (
              <Typography variant="body2" color="text.secondary">
                {departments.name}
              </Typography>
            )}
            <Typography variant="body2" color="text.secondary" sx={{ fontVariantNumeric: "tabular-nums" }}>
              #{employee.employeeCode}
            </Typography>
          </Stack>

          <Stack direction="row" alignItems="center" gap={2} flexWrap="wrap" sx={{ pt: 0.25 }}>
            {phone && (
              <Link href={`tel:${phone.replace(/[^\d+]/g, "")}`} underline="hover" variant="body2" color="text.primary"
                sx={{ display: "inline-flex", alignItems: "center", gap: 0.75 }}>
                <AppIcon name="phone" className="fs-6" />
                {phone}
              </Link>
            )}
            {email && (
              <Link href={`mailto:${email}`} underline="hover" variant="body2" color="text.primary"
                sx={{ display: "inline-flex", alignItems: "center", gap: 0.75, minWidth: 0 }}>
                <AppIcon name="sms" className="fs-6" />
                <Box component="span" sx={{ overflow: "hidden", textOverflow: "ellipsis" }}>{email}</Box>
              </Link>
            )}
            {branches?.name && (
              <Typography variant="body2" color="text.secondary" sx={{ display: "inline-flex", alignItems: "center", gap: 0.75 }}>
                <AppIcon name="geolocation" className="fs-6" />
                {branches.name}
              </Typography>
            )}
          </Stack>
        </Stack>

        <Stack direction="row" gap={1} flexWrap="wrap"
          sx={{ flexShrink: 0, width: { xs: "100%", lg: "auto" }, justifyContent: { lg: "flex-end" } }}>
          <WtButton inverted size="small" onClick={handleWhatsAppShare} startIcon={<WhatsAppIcon size={16} />} sx={{ whiteSpace: "nowrap" }}>
            Share details
          </WtButton>
          {canEdit && (
            <>
              <WtButton inverted size="small" onClick={() => setShowAppSettings(true)}
                startIcon={<AppIcon name="setting-2" className="fs-5" />} sx={{ whiteSpace: "nowrap" }}>
                App settings
              </WtButton>
              <WtButton size="small" onClick={handleEditClick}
                startIcon={<AppIcon name="pencil" className="fs-5" />} sx={{ whiteSpace: "nowrap" }}>
                Edit details
              </WtButton>
            </>
          )}
        </Stack>
      </GlassSurface>

      {/* The button rides the tab bar's own action slot, so it sits on the tabs' rule at
          tab height instead of a full-size CTA hanging below the row. */}
      <UnderlineTabs
        tabs={tabs}
        value={activeTab}
        onChange={openTab}
        ariaLabel="Employee sections"
        actions={canWrite && canSection("projects", "write") && activeTab === "projects" ? (
          <WtButton size="small" startIcon={<AppIcon name="plus" className="fs-5" />} onClick={() => setAssignOpen(true)} sx={{ whiteSpace: "nowrap" }}>
            Add to projects
          </WtButton>
        ) : undefined}
      />
      <AssignToProjectsDialog
        open={assignOpen}
        onClose={() => setAssignOpen(false)}
        target={{ employeeId: employeeId! }}
        name={fullName}
        onAssigned={() => setProjectsReloadKey((k) => k + 1)}
      />

      <div className="tab-content">
        {(activeTab === "overview" || activeTab === "details") && <ShowEmployeeDetailsById employee={employee} part={activeTab} />}
        {activeTab === "projects" && psaOn && <EmployeeProject employeeId={employeeId!} reloadKey={projectsReloadKey} />}
        {activeTab === "meetings" && psaOn && <MeetingsList mode={MeetingsMode.EMPLOYEE} targetId={employeeId!} />}
        {activeTab === "access" && canManageAccess && (
          <SecurityPinGate area="app.roles-permissions"><EmployeeAccessTab employeeId={employeeId!} /></SecurityPinGate>
        )}
      </div>

      <EmployeeSectionDialog
        section={openSection && popupKeys.includes(openSection) ? openSection : null}
        label={visibleTabs.find((t) => t.key === openSection)?.label}
        employeeId={employee.id}
        title={`${fullName}${employee.employeeCode ? ` (${employee.employeeCode})` : ""}`}
        onClose={() => setOpenSection(null)}
      />

      <AppSettingsModal
        show={showAppSettings}
        onClose={() => setShowAppSettings(false)}
        onSuccess={fetchEmployee}
        employeeId={employeeId!}
      />
    </div>
  );
};

export default ShowEmployeeDetailsToggle;
