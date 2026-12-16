import { lazy, Suspense, useState, type ComponentType } from "react";
import { useNavigate } from "react-router-dom";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/ds/ui/dialog";
import { SensitiveProvider, SensitiveToggle } from "@/ds/patterns/sensitive";
import { SecurityPinGate } from "@app/modules/common/components/SecurityPin";
import SensitiveDataProvider from "@app/modules/common/components/SensitiveData";
import Loader from "@app/modules/common/utils/Loader";
import { InitialPeriodContext } from "@app/modules/common/hooks/usePersistedState";
import { useTaskList } from "../tasks/useTaskQueries";
import { apiErrorMessage } from "../tasks/taskDomain";
import { resourceNameMapWithCamelCase } from "@constants/statistics";

/**
 * One employee's section (KPI, salary, leaves, …) in a popup on their page. Every body is the
 * section's own admin view, which reads `state.employee.selectedEmployee` — the caller selects
 * the employee before opening — so nothing here re-implements a section. Each body is its own
 * chunk, fetched on first open (or earlier, via `preloadEmployeeSections`).
 */
const loaders = {
  attendance: () => import("../attendance/admin/IndividualView"),
  kpi: () => import("../kpis/personal/views/MyKpiView"),
  tasks: () => import("../tasks/components/TaskTable"),
  timesheets: () => import("../timesheet/employeetimesheet/component/MyEmployeeTimeSheetPage"),
  salary: () => import("../salary/personal/SalaryView"),
  increment: () => import("../increment/IncrementView"),
  reimbursements: () => import("../reimbursement/views/admin/SearchEmployee"),
  loans: () => import("../loans/personal/views/PersonalLoan"),
};
export type EmployeeSectionKey = keyof typeof loaders;

/** Warm the chunks while the page is idle, so a popup opens without a code download. */
export const preloadEmployeeSections = (keys: string[]) =>
  keys.forEach((k) => (loaders as Record<string, (() => Promise<unknown>) | undefined>)[k]?.());

const IndividualView = lazy(loaders.attendance);
const MyKpi = lazy(loaders.kpi);
const TaskTable = lazy(() => loaders.tasks().then((m) => ({ default: m.TaskTable })));
const TimesheetPage = lazy(loaders.timesheets);
const SalaryView = lazy(loaders.salary);
const IncrementView = lazy(loaders.increment);
const ReimbursementView = lazy(loaders.reimbursements);
const PersonalLoan = lazy(loaders.loans);

/** The person's tasks across every project, newest first — the task list's own table. */
function EmployeeTasks({ employeeId }: { employeeId: string }) {
  const navigate = useNavigate();
  const [page, setPage] = useState<number>(0);
  const [rowsPerPage, setRowsPerPage] = useState<number>(25);
  const [sort, setSort] = useState<{ sortBy: string; sortDir: "asc" | "desc" }>({ sortBy: "createdAt", sortDir: "desc" });
  const query = useTaskList({
    assignedToId: employeeId, ...sort, page: String(page + 1), limit: String(rowsPerPage),
  });
  const tasks = query.data?.data?.tasks ?? [];
  return (
    <TaskTable
      tasks={tasks}
      total={query.data?.data?.pagination?.totalRecords ?? tasks.length}
      page={page}
      rowsPerPage={rowsPerPage}
      sortBy={sort.sortBy}
      sortDir={sort.sortDir}
      now={new Date()}
      isLoading={query.isLoading}
      isError={query.isError}
      errorMessage={apiErrorMessage(query.error, "Could not load tasks.")}
      canViewCost={Boolean(query.data?.data?.costVisible)}
      onOpenTask={(id) => navigate(`/tasks/${id}`)}
      onPageChange={setPage}
      onRowsPerPageChange={(rows) => { setRowsPerPage(rows); setPage(0); }}
      onSortChange={(sortBy, sortDir) => setSort({ sortBy, sortDir })}
    />
  );
}

const SECTION_BODIES: Record<EmployeeSectionKey, ComponentType<{ employeeId: string }>> = {
  attendance: () => <IndividualView showPicker={false} />,
  kpi: () => <MyKpi fromAdmin />,
  tasks: EmployeeTasks,
  timesheets: ({ employeeId }) => <TimesheetPage fromAdmin employeeId={employeeId} />,
  // Pay screens keep the PIN their own tabs ask for.
  // SalaryView's eye flips the Salary page's switch; without that provider it would flip nothing.
  salary: () => (
    <SecurityPinGate area="finance.salary/employee-payrolls">
      <SensitiveDataProvider><SalaryView fromAdmin /></SensitiveDataProvider>
    </SecurityPinGate>
  ),
  increment: () => <SecurityPinGate area="finance.increment/employee-increment"><IncrementView fromAdmin /></SecurityPinGate>,
  // On its own page the eye sits in the tab bar; here it gets one of its own.
  reimbursements: () => (
    <SensitiveProvider>
      <div className="mb-3 flex justify-end"><SensitiveToggle /></div>
      <ReimbursementView showPicker={false} />
    </SensitiveProvider>
  ),
  loans: () => <PersonalLoan resource={resourceNameMapWithCamelCase.loan} viewOthers viewOwn isSelecteEmployee />,
};

interface EmployeeSectionDialogProps {
  section: EmployeeSectionKey | null;
  /** The section's name, shown under the employee's. */
  label?: string;
  employeeId: string;
  title: string;
  onClose: () => void;
}

export default function EmployeeSectionDialog({ section, label, employeeId, title, onClose }: EmployeeSectionDialogProps) {
  const Body = section ? SECTION_BODIES[section] : null;
  return (
    // Non-modal, no outside-press close: these views host legacy MUI pickers whose popups portal
    // outside the dialog (same host settings as FormDialog / FullscreenWizard).
    <Dialog open={!!Body} onOpenChange={(open) => !open && onClose()} modal={false} disablePointerDismissal>
      {/* The body scrolls, not the dialog: inset from the rounded corners, so the scrollbar is a
          straight track inside the card instead of one clipped by the curve. */}
      <DialogContent className="flex max-h-11/12 flex-col gap-0 overflow-hidden p-3 sm:max-w-6xl">
        {/* Each section shows the person itself, so the heading is for screen readers only. */}
        <DialogTitle className="sr-only">{title}</DialogTitle>
        <DialogDescription className="sr-only">{label}</DialogDescription>
        {/* pt clears the close button, which sits over the top-right corner. */}
        <div className="min-h-0 flex-1 overflow-y-auto px-3 pt-12 pb-3">
          {/* Every period toggle inside opens on the month, without touching the saved preference. */}
          <InitialPeriodContext.Provider value="monthly">
            <Suspense fallback={<Loader />}>{Body && <Body employeeId={employeeId} />}</Suspense>
          </InitialPeriodContext.Provider>
        </div>
      </DialogContent>
    </Dialog>
  );
}
