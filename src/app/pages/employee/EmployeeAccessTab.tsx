import React, { useEffect, useMemo, useState } from "react";
import { SecurityPinResetButton } from "@app/modules/common/components/SecurityPin";

import { toast } from "@/ds/ui/sonner";
import { Alert, AlertDescription } from "@/ds/ui/alert";
import { Info, Lock, Save, TriangleAlert } from "lucide-react";
import {
  getEmployeeAccessSummary,
  setSectionAccessLevel,
  setRecordAccess,
  setTabAccess,
  RecordAccess,
  RecordSection,
  getRbacAuditLogs,
  EmployeeAccessSummary,
  AccessLevel,
} from "@services/employeeAccess";
import { ACCESS_AREAS, AccessArea } from "@utils/accessAreas";
import Loader from "@app/modules/common/utils/Loader";
import AccessControlTree, {
  EffLevel,
  RecordCells,
} from "./components/AccessControlTree";
import AccessActivity from "./components/AccessActivity";
import { AppIcon, WtButton } from "@app/modules/common/components/ui";
import { ConfirmDialog } from "@/components/common/modal/ConfirmDialog";
import { useSelector } from "react-redux";
import type { RootState } from "@redux/store";
import {
  enrollAttendancePasskey,
  getAttendanceIdentityStatus,
  type AttendanceIdentityStatus,
} from "@services/attendanceIdentity";
import { canSection } from "@utils/can";
import { AttendanceFaceEnrollmentButton } from "./components/AttendanceFaceEnrollmentButton";
import { apiErrorMessage } from "@utils/apiError";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/ds/ui/dropdown-menu";
import { fetchRoles } from "@services/roles";
import { updateEmployeeRolesById } from "@services/employee";
import { assignableRoles } from "./wizard/forms/AppRoleField";

interface Props {
  employeeId: string;
}

// Flatten an area to its controllable leaf modules.
const getLeaves = (
  area: AccessArea,
): Array<{ module: string; label: string }> => {
  if (!area.children?.length)
    return [{ module: area.module, label: area.label }];
  const out: Array<{ module: string; label: string }> = [];
  const walk = (n: AccessArea) => {
    if (!n.children?.length) out.push({ module: n.module, label: n.label });
    else n.children.forEach(walk);
  };
  area.children.forEach(walk);
  return out;
};

const RECORD_SECTIONS: RecordSection[] = [
  "crm.leads",
  "projects",
  "users",
  "attendance.employees",
];
const RECORD_LABEL: Record<RecordSection, string> = {
  "crm.leads": "Leads",
  projects: "Projects",
  users: "People",
  "attendance.employees": "Attendance & Leaves",
};
const READ_ALL_TITLE: Partial<Record<RecordSection, string>> = {
  "crm.leads": "See every assigned lead, not only their own",
  projects: "See every project, not only those whose team they are on",
  "attendance.employees":
    "See every employee's attendance and leave, not only their team's",
};
const sameRecord = (a?: RecordAccess, b?: RecordAccess) =>
  a?.readAll === b?.readAll && a?.commercial === b?.commercial;

const levelText = (eff: EffLevel) =>
  eff === "delete"
    ? "Read + Write + Delete"
    : eff === "edit"
      ? "Read + Write"
      : eff === "view"
        ? "Read only"
        : "Blocked";

const EmployeeAccessTab: React.FC<Props> = ({ employeeId }) => {
  const currentEmployeeId = useSelector(
    (state: RootState) => state.employee.currentEmployee?.id,
  );
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [summary, setSummary] = useState<EmployeeAccessSummary | null>(null);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [identity, setIdentity] = useState<AttendanceIdentityStatus | null>(
    null,
  );
  const [enrollingIdentity, setEnrollingIdentity] = useState(false);

  // Staged (unsaved) edits.
  const [levels, setLevels] = useState<Record<string, EffLevel>>({});
  const [expiries, setExpiries] = useState<Record<string, string | null>>({});
  const [showConfirm, setShowConfirm] = useState(false);
  const tier = useSelector(
    (state: RootState) => (state as any).authz?.tier ?? null,
  );
  const [allRoles, setAllRoles] = useState<
    Array<{ id: string; name: string; code?: string | null }>
  >([]);
  const [pendingRole, setPendingRole] = useState<{
    id: string;
    name: string;
  } | null>(null);
  const [changingRole, setChangingRole] = useState(false);
  useEffect(() => {
    fetchRoles()
      .then((res: any) => setAllRoles(res?.data ?? []))
      .catch(() => setAllRoles([]));
  }, []);

  // Server-truth baselines, to detect "dirty".
  const [origLevels, setOrigLevels] = useState<Record<string, EffLevel>>({});
  const [origExpiries, setOrigExpiries] = useState<
    Record<string, string | null>
  >({});
  const [records, setRecords] = useState<
    Partial<Record<RecordSection, RecordAccess>>
  >({});
  const [origRecords, setOrigRecords] = useState<
    Partial<Record<RecordSection, RecordAccess>>
  >({});
  // Tabs (Access -> Advanced): off, and whether set for this person rather than by their roles.
  type TabState = { denied: boolean; custom: boolean };
  const [tabStates, setTabStates] = useState<Record<string, TabState>>({});
  const [origTabStates, setOrigTabStates] = useState<Record<string, TabState>>(
    {},
  );

  const allLeaves = useMemo(() => ACCESS_AREAS.flatMap(getLeaves), []);

  // Role-only level (ignoring per-employee overrides), used to decide whether a
  // staged change can simply inherit ("default") instead of writing an override.
  const roleLevelOf = (module: string): EffLevel =>
    summary?.roleLevels?.[module] || "none";

  const applySummary = (s: EmployeeAccessSummary) => {
    setSummary(s);

    // Checkboxes reflect the employee's *effective* access (role + overrides).
    const lv: Record<string, EffLevel> = {};
    for (const leaf of allLeaves)
      lv[leaf.module] = s.effectiveLevels?.[leaf.module] || "none";
    setLevels(lv);
    setOrigLevels(lv);

    // Surface existing expiries from the override rows so timers show on load.
    const exp: Record<string, string | null> = {};
    for (const leaf of allLeaves)
      exp[leaf.module] = s.overrides?.[leaf.module]?.expiresAt ?? null;
    setExpiries(exp);
    setOrigExpiries(exp);

    const rec: Partial<Record<RecordSection, RecordAccess>> = {};
    for (const section of RECORD_SECTIONS) {
      const r = s.records?.[section];
      if (r) rec[section] = { readAll: r.readAll, commercial: r.commercial };
    }
    setRecords(rec);
    setOrigRecords(rec);

    setTabStates(s.tabs || {});
    setOrigTabStates(s.tabs || {});
    setResetModules(new Set());
  };

  const load = async () => {
    try {
      setLoading(true);
      const [summaryData, logs] = await Promise.all([
        getEmployeeAccessSummary(employeeId),
        getRbacAuditLogs({
          targetType: "employee",
          targetId: employeeId,
          limit: 25,
        }),
      ]);
      applySummary(summaryData);
      setAuditLogs(logs || []);
    } catch (err) {
      toast.error("Couldn't load this employee's access");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (employeeId) load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [employeeId]);

  useEffect(() => {
    if (employeeId)
      getAttendanceIdentityStatus(employeeId)
        .then(setIdentity)
        .catch(() => setIdentity(null));
  }, [employeeId]);

  const enrollPasskey = async () => {
    try {
      setEnrollingIdentity(true);
      setIdentity(await enrollAttendancePasskey(employeeId));
      toast.success("Attendance passkey enrolled");
    } catch (error: any) {
      toast.error(
        apiErrorMessage(error, "Could not enroll attendance passkey"),
      );
    } finally {
      setEnrollingIdentity(false);
    }
  };

  const customModules = useMemo(
    () => new Set(Object.keys(summary?.overrides || {})),
    [summary],
  );

  // Sections sent back to their role. Saved even when the role's level equals the override's —
  // otherwise nothing looks changed and the override (which stops role changes reaching this
  // person) stays.
  const [resetModules, setResetModules] = useState<Set<string>>(new Set());

  const changedModules = useMemo(
    () =>
      allLeaves
        .map((l) => l.module)
        .filter(
          (m) =>
            resetModules.has(m) ||
            (levels[m] || "none") !== (origLevels[m] || "none") ||
            (expiries[m] ?? null) !== (origExpiries[m] ?? null),
        ),
    [levels, origLevels, expiries, origExpiries, allLeaves, resetModules],
  );

  const changedRecords = useMemo(
    () =>
      RECORD_SECTIONS.filter((s) => !sameRecord(records[s], origRecords[s])),
    [records, origRecords],
  );

  const changedTabs = useMemo(
    () =>
      Object.keys(tabStates).filter(
        (k) =>
          tabStates[k]?.denied !== origTabStates[k]?.denied ||
          tabStates[k]?.custom !== origTabStates[k]?.custom,
      ),
    [tabStates, origTabStates],
  );
  const tabs = useMemo(
    () => ({
      denied: new Set(
        Object.keys(tabStates).filter((k) => tabStates[k].denied),
      ),
      custom: new Set(
        Object.keys(tabStates).filter((k) => tabStates[k].custom),
      ),
      // `null` = follow their roles again; shown as on until the save reloads what the roles say.
      onSet: (key: string, allowed: boolean | null) =>
        setTabStates((prev) => ({
          ...prev,
          [key]:
            allowed === null
              ? {
                  denied: origTabStates[key]?.custom
                    ? false
                    : !!origTabStates[key]?.denied,
                  custom: false,
                }
              : { denied: !allowed, custom: true },
        })),
    }),
    [tabStates, origTabStates],
  );

  const dirty =
    changedModules.length > 0 ||
    changedRecords.length > 0 ||
    changedTabs.length > 0;
  const dirtyModules = useMemo(() => new Set(changedModules), [changedModules]);

  const onSetLevel = (module: string, level: EffLevel) => {
    setLevels((prev) => ({ ...prev, [module]: level }));
    if (level === "none") setExpiries((prev) => ({ ...prev, [module]: null })); // blocked carries no timer
    setResetModules((prev) => {
      const n = new Set(prev);
      n.delete(module);
      return n;
    });
  };
  const onResetToRole = (module: string) => {
    setLevels((prev) => ({ ...prev, [module]: roleLevelOf(module) }));
    setExpiries((prev) => ({ ...prev, [module]: null }));
    if (customModules.has(module))
      setResetModules((prev) => new Set(prev).add(module));
  };

  // "Read all" / "Commercials" columns on the Leads and Projects rows (People: Commercials only, their
  // pay) — per employee only, never per role. Greyed out while the section itself has no Read.
  const recordCells = useMemo(() => {
    const out: Record<string, RecordCells> = {};
    for (const section of RECORD_SECTIONS) {
      const r = records[section];
      if (!r) continue;
      const blocked = (levels[section] || "none") === "none";
      const set = (patch: Partial<RecordAccess>) =>
        setRecords((prev) => ({ ...prev, [section]: { ...r, ...patch } }));
      out[section] = {
        readAll:
          section === "users"
            ? undefined
            : {
                checked: r.readAll,
                disabled: blocked,
                onChange: () => set({ readAll: !r.readAll }),
                title: blocked ? "Give Read first" : READ_ALL_TITLE[section],
              },
        commercial:
          section === "attendance.employees"
            ? undefined
            : {
                checked: r.commercial,
                disabled: blocked,
                onChange: () => set({ commercial: !r.commercial }),
                title: blocked
                  ? "Give Read first"
                  : section === "users"
                    ? "See and edit colleagues' pay"
                    : "See values, budgets and costs",
              },
      };
    }
    return out;
  }, [records, levels]);

  const activeModuleCount = useMemo(
    () =>
      ACCESS_AREAS.filter((a) =>
        getLeaves(a).some((l) => (levels[l.module] || "none") !== "none"),
      ).length,
    [levels],
  );

  // Translate a staged effective level into the value the backend expects.
  const sendLevelFor = (m: string): AccessLevel => {
    const eff = levels[m] || "none";
    const exp = expiries[m] ?? null;
    if (exp && eff !== "none") return eff; // explicit timed override
    if (eff === roleLevelOf(m)) return "default"; // matches role → inherit (drops override)
    if (eff === "none") return "blocked"; // explicit deny
    return eff; // view / edit / delete override
  };

  const saveAll = async () => {
    try {
      setSaving(true);
      setShowConfirm(false);
      for (const section of changedRecords)
        await setRecordAccess(employeeId, section, records[section]!);
      for (const key of changedTabs) {
        const [section, tab] = key.split("/");
        await setTabAccess(
          employeeId,
          section,
          tab,
          tabStates[key].custom ? !tabStates[key].denied : null,
        );
      }
      for (const m of changedModules) {
        const send = sendLevelFor(m);
        const exp =
          send === "view" || send === "edit" || send === "delete"
            ? (expiries[m] ?? null)
            : null;
        await setSectionAccessLevel(employeeId, m, send, exp);
      }
      toast.success("Access updated");
      await load();
    } catch (err: any) {
      toast.error(apiErrorMessage(err, "Couldn't save changes"));
      await load();
    } finally {
      setSaving(false);
    }
  };

  const currentRole = summary?.roles?.[0] ?? null;
  const roleChoices = assignableRoles(allRoles, currentRole?.id, tier);
  // Same rules the server enforces (assertRoleChangeAllowed); unsaved section edits would be lost on reload.
  const roleLockReason =
    employeeId === currentEmployeeId
      ? "You can't change your own role."
      : dirty
        ? "Save or discard your changes first."
        : null;
  const canChangeRole = !roleLockReason && roleChoices.length > 1;

  const changeRole = async () => {
    if (!pendingRole) return;
    setChangingRole(true);
    try {
      await updateEmployeeRolesById(employeeId, { roleIds: [pendingRole.id] });
      toast.success(`Role changed to ${pendingRole.name}`);
      setPendingRole(null);
      await load();
    } catch (err) {
      toast.error(apiErrorMessage(err, "Couldn't change the role"));
    } finally {
      setChangingRole(false);
    }
  };

  const onSaveClick = () => {
    if (dirty) setShowConfirm(true);
  };

  if (loading) return <Loader />;
  if (!summary) return <div className="text-muted p-5">No access data.</div>;

  return (
    <div style={{ width: "100%", paddingBottom: 112 }}>
      {/* The role this person holds; the chip opens the roles this viewer may give. */}
      <div className="d-flex align-items-center flex-wrap gap-2 mb-6 mt-2">
        <span className="text-muted fw-semibold fs-7 me-1">Role</span>
        <DropdownMenu>
          <DropdownMenuTrigger
            disabled={!canChangeRole}
            title={roleLockReason ?? "Change role"}
            className="d-inline-flex align-items-center gap-2 rounded-pill px-3 py-1 fs-7 fw-semibold"
            style={{
              color: "#1E3A8A",
              background: "rgba(30,58,138,0.08)",
              border: "1px solid rgba(30,58,138,0.2)",
              cursor: canChangeRole ? "pointer" : "default",
            }}
          >
            <AppIcon name="bi-person-badge" className="fs-7" />
            {currentRole?.name ?? "No role assigned"}
            {canChangeRole && (
              <AppIcon name="bi-chevron-down" className="fs-8" />
            )}
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="min-w-[220px]">
            {/* Base UI requires a label inside a group. */}
            <DropdownMenuGroup>
              <DropdownMenuLabel>Change role</DropdownMenuLabel>
              <DropdownMenuRadioGroup
                value={currentRole?.id ?? ""}
                onValueChange={(id) => {
                  const next = roleChoices.find((r) => r.id === id);
                  if (next && next.id !== currentRole?.id) setPendingRole(next);
                }}
              >
                {roleChoices.map((r) => (
                  <DropdownMenuRadioItem key={r.id} value={r.id} closeOnClick>
                    {r.name}
                  </DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>
        {roleLockReason && (
          <span className="text-muted fs-8">{roleLockReason}</span>
        )}
        <span className="ms-auto">
          <SecurityPinResetButton employeeId={employeeId} />
        </span>
      </div>

      <div className="row g-5">
        {/* LEFT: Module specific access — most of the width, so a row holds 4–5 cards */}
        <div className="col-12 col-xl-9">
          <div
            className="card border shadow-sm mb-6"
            style={{ borderRadius: 14 }}
          >
            <div className="card-body d-flex flex-wrap align-items-center justify-content-between gap-4">
              <div>
                <div className="fw-bold fs-5">Attendance identity</div>
                <div className="text-muted fs-7 mt-1">
                  {identity?.passkeys.length || 0} passkey
                  {identity?.passkeys.length === 1 ? "" : "s"} enrolled
                  {identity?.faceEnrolled ? " · Face enrolled" : ""}. Enrollment
                  must be completed with HR present.
                </div>
              </div>
              {canSection("attendance.employees", "write") && (
                <div className="d-flex gap-2">
                  <WtButton
                    disabled={enrollingIdentity}
                    onClick={enrollPasskey}
                    startIcon={<AppIcon name="bi-fingerprint" />}
                  >
                    {enrollingIdentity ? "Enrolling…" : "Enroll passkey"}
                  </WtButton>
                  <AttendanceFaceEnrollmentButton
                    employeeId={employeeId}
                    onEnrolled={setIdentity}
                  />
                </div>
              )}
            </div>
          </div>
          <div
            className="text-muted fw-bold fs-7 mb-3"
            style={{ letterSpacing: 1 }}
          >
            MODULE SPECIFIC ACCESS
          </div>
          <div
            className="card border shadow-sm mb-8"
            style={{ borderRadius: 14 }}
          >
            <div className="card-body">
              {summary.fullAccess ? (
                <div className="text-center py-10">
                  <AppIcon
                    name="bi-shield-lock-fill"
                    className="fs-3x text-primary mb-3 d-block"
                  />
                  <div className="fw-bold fs-5">Full access as Super Admin</div>
                  <div className="text-muted fs-7 mt-2">
                    A Super Admin can see and edit every section in every
                    organization, so per-section settings don't apply.
                  </div>
                </div>
              ) : (
                <>
                  {summary.editable === false && (
                    <div className="mb-4">
                      <Alert variant="info">
                        <Lock aria-hidden />
                        <AlertDescription>
                          {employeeId === currentEmployeeId
                            ? "You can't change your own access. A Super Admin sets it."
                            : "Only a Super Admin can change an Admin's access."}
                        </AlertDescription>
                      </Alert>
                    </div>
                  )}
                  {summary.editable !== false && customModules.size > 0 && (
                    <div className="d-flex align-items-center justify-content-between gap-3 mb-4">
                      <span className="text-muted fs-7">
                        {customModules.size} section
                        {customModules.size > 1 ? "s are" : " is"} set for this
                        person and won't follow changes to their role.
                      </span>
                      <WtButton
                        ghost
                        size="small"
                        onClick={() => customModules.forEach(onResetToRole)}
                        startIcon={<AppIcon name="bi-arrow-counterclockwise" />}
                      >
                        Reset all to role
                      </WtButton>
                    </div>
                  )}
                  <AccessControlTree
                    readOnly={summary.editable === false}
                    levels={levels}
                    customModules={customModules}
                    dirtyModules={dirtyModules}
                    onSetLevel={onSetLevel}
                    onResetToRole={onResetToRole}
                    recordCells={recordCells}
                    tabs={tabs}
                    pinSubject={{ kind: "employee", employeeId }}
                  />
                </>
              )}
            </div>
          </div>
        </div>

        {/* RIGHT: recent access changes — a slim, dense column. Security PINs are set inside the
            access tree (Advanced dialog / Roles & Permissions chip), not in a panel of their own. */}
        <div className="col-12 col-xl-3">
          <div>
            <AccessActivity logs={auditLogs} />
          </div>
        </div>
      </div>

      {/* Save bar pinned to the window, just above the fixed app footer and beside the sidebar
          (same offsets the footer uses), so it stays visible however far the page is scrolled. */}
      <div
        className="d-flex align-items-center justify-content-between bg-white border-top px-6 py-4"
        style={{
          position: "fixed",
          bottom: "var(--bs-app-footer-height, 0px)",
          left: "calc(var(--bs-app-sidebar-width, 0px) + var(--bs-app-sidebar-gap-start, 0px) + var(--bs-app-sidebar-gap-end, 0px))",
          right: 0,
          // Clear of the floating scroll-to-top button (36px, 20px from the right edge).
          paddingRight: 76,
          zIndex: 100,
          boxShadow: "0 -4px 16px rgba(0,0,0,0.06)",
        }}
      >
        <div>
          <div className="text-muted fs-8 fw-semibold">Current access</div>
          <div className="fs-5">
            <span className="fw-bolder">{activeModuleCount}</span>{" "}
            <span className="text-muted">Modules Active</span>
          </div>
        </div>
        <WtButton
          disabled={!dirty || saving}
          onClick={onSaveClick}
          startIcon={<AppIcon name="bi-save" />}
        >
          {saving ? "Saving…" : "Save Changes"}
        </WtButton>
      </div>

      {/* Role change confirmation */}
      <ConfirmDialog
        open={!!pendingRole}
        onClose={() => setPendingRole(null)}
        onConfirm={changeRole}
        title={`Change role to ${pendingRole?.name ?? ""}?`}
        message={`Access follows the ${pendingRole?.name ?? "new"} role from now on. Sections set only for this employee keep their own setting.`}
        icon="bi-person-badge"
        confirmLabel="Change role"
        loading={changingRole}
        loadingLabel="Changing…"
      />

      {/* Save confirmation */}
      <ConfirmDialog
        open={showConfirm}
        onClose={() => setShowConfirm(false)}
        onConfirm={saveAll}
        title="Save access changes?"
        message="Review what will change for this employee"
        icon={<Save aria-hidden />}
        confirmLabel="Yes, Save"
      >
        <div className="space-y-3">
          {changedTabs.map((key) => (
            <Alert key={key} variant="info">
              <Info aria-hidden />
              <AlertDescription>
                {key.replace("/", " → ")} tab:{" "}
                {tabStates[key].custom
                  ? tabStates[key].denied
                    ? "off"
                    : "on"
                  : "follow role"}
                .
              </AlertDescription>
            </Alert>
          ))}
          {changedRecords.map((section) => (
            <Alert key={section} variant="info">
              <Info aria-hidden />
              <AlertDescription>
                {RECORD_LABEL[section]}:{" "}
                {[
                  section !== "users" &&
                    `read all ${records[section]?.readAll ? "on" : "off"}`,
                  section !== "attendance.employees" &&
                    `commercials ${records[section]?.commercial ? "on" : "off"}`,
                ]
                  .filter(Boolean)
                  .join(", ")}
                .
              </AlertDescription>
            </Alert>
          ))}
          {changedModules.length > 0 ? (
            <>
              <p className="mb-0 text-sm">
                You're changing access for{" "}
                <strong>{changedModules.length}</strong> section
                {changedModules.length > 1 ? "s" : ""}:
              </p>
              <ul className="mb-0 list-disc space-y-1 pl-5 text-sm">
                {changedModules.map((m) => {
                  const label =
                    allLeaves.find((l) => l.module === m)?.label || m;
                  const eff = levels[m] || "none";
                  const exp = expiries[m] ?? null;
                  return (
                    <li key={m}>
                      <strong>{label}</strong> → {levelText(eff)}
                      {exp && eff !== "none" ? (
                        <span className="text-muted-foreground">
                          {" "}
                          (until {new Date(exp).toLocaleString()})
                        </span>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            </>
          ) : (
            !changedRecords.length &&
            !changedTabs.length && (
              <p className="mb-0 text-sm text-muted-foreground">
                No changes to save.
              </p>
            )
          )}
          <Alert variant="warning">
            <TriangleAlert aria-hidden />
            <AlertDescription>
              These apply only to this employee. Sections you didn't change keep
              inheriting from their role.
            </AlertDescription>
          </Alert>
        </div>
      </ConfirmDialog>
    </div>
  );
};

export default EmployeeAccessTab;
