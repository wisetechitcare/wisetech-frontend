import { LEAVE_MANAGEMENT } from "@constants/configurations-key";
import { KTIcon } from "@metronic/helpers";
import { Box, Stack, Typography } from "@mui/material";
import { SmartAvatar } from "@/ds/ui/smart-avatar";
import { RootState } from "@redux/store";
import { fetchConfiguration } from "@services/company";
import { formatMoneyString } from "@utils/statistics";
// One rule for what an entry's duration is, mirroring the backend's. The four
// hand-rolled copies this replaces all derived it from the clock while the money
// followed the logged figure, so the table and the invoice disagreed.
import { entryHours, entrySeconds, formatSpan, logSubject, totalSpan, describeSplit, billingMultiplierOf } from "../../timesheetDuration";
import { SubjectCell, DurationCell } from "../../components/TimeLogCells";
import dayjs, { Dayjs } from "dayjs";
import { memo, useCallback, useEffect, useState, useMemo } from "react";
import { useSelector } from "react-redux";
import {
  deleteTimeSheetById,
  getAllTimeSheetsByStartDateEndDate,
} from "@services/tasks";
import { deleteConfirmation } from "@utils/modal";
import { canDelete } from "@utils/can";
import { toast } from '@/ds/ui/sonner';
import { getAllEmployeeWithMonthDailyHourlySalary } from "@services/employee";
import { useEventBus } from "@hooks/useEventBus";
import { EVENT_KEYS } from "@constants/eventKeys";
import eventBus from "@utils/EventBus";
import { usePermission } from "@hooks/usePermission";
import TimeLogDetailDialog from "../../components/TimeLogDetailDialog";
import NewTimeLogForm from "../../employeetimesheet/component/NewTimeLogForm";
import { getTimeTokens } from '@utils/timeFormat';
import { Pencil, Trash2 } from "lucide-react";
import { DataTable, type ColumnDef } from '@/ds/patterns/data-table';
import { RowAction } from '@/ds/patterns/row-action';

const MyEmployeesTimeSheetPorject = ({
  startDate,
  endDate,
  onlyEmployeeId,
}: {
  startDate: Dayjs | null;
  endDate: Dayjs | null;
  /** Show one person's entries only. */
  onlyEmployeeId?: string;
}) => {
  const employeeId = useSelector(
    (state: RootState) => state?.employee?.currentEmployee?.id
  );
  const allEmployees = useSelector(
    (state: RootState) => state?.allEmployees?.list
  );

  const [configuration, setConfiguration] = useState<any>([]);
  const [workingTime, setWorkingTime] = useState("");
  const [data, setData] = useState<any>({ timeSheets: [] });
  /** The company-wide billing multiplier, for rows whose project has none of its own. */
  const [defaultMultiplier, setDefaultMultiplier] = useState(1);
  const [hourlySalaryMap, setHourlySalaryMap] = useState<
    Record<string, number>
  >({});
  const [openTimeSheet, setOpenTimeSheet] = useState(false);
  const [selectedTimeSheet, setSelectedTimeSheet] = useState<any>(null);

  /**
   * Who may see labour cost.
   *
   * The API already decides this — `canViewTaskCost` narrows it to an explicit finance grant or
   * the project's PRIMARY manager, and strips the fields for everyone else. This only stops the
   * column being drawn for somebody the server will never fill it for.
   *
   * ⚠️ A HINT, not the gate: `usePermission` treats a blanket `*.*.all` wildcard as satisfying
   * any key, so it can read true for somebody the API still refuses. That is fine — the server
   * remains the boundary.
   */
  const canSeeAllFinance = usePermission('finance.view.all');
  const canSeeDeptFinance = usePermission('finance.view.department');
  const canSeeCost = canSeeAllFinance || canSeeDeptFinance;
  // The time log opens as a dialog over this table rather than as a page of
  // its own: it is a detail OF this list, and reading one used to mean leaving.
  const [openLogId, setOpenLogId] = useState<string | null>(null);

  const calculateCostOfTimesheet = useCallback(
    (timesheet: any) => {
      const employeeId = timesheet.employee?.id;
      const employeeHourlySalary = hourlySalaryMap[employeeId];

      if (!employeeHourlySalary) {
        return "-NA-";
      }
      const isBillable = timesheet.billable;
      // The LOGGED hours, not the clock window. Billing the window charged for a slot rather
      // than for the work in it — an hour-long meeting somebody left after twenty minutes
      // cost the project three times what it should have.
      // ...times what THIS project bills an hour at. The employee's salary is unchanged;
      // this is the difference between what an hour costs and what it is charged at.
      const cost = entryHours(timesheet)
        * employeeHourlySalary
        * billingMultiplierOf(timesheet, defaultMultiplier);
      return isBillable ? formatMoneyString(cost) : "-";
    },
    [hourlySalaryMap, defaultMultiplier]
  );

  const prepareTableData = useCallback(
    (timeSheets: any[]) => {
      return timeSheets.map((sheet) => ({
        id: sheet.id,
        subjectName: logSubject(sheet).name,
        totalLogTime: formatSpan(entrySeconds(sheet)),
        startTime: sheet.startTime,
        endTime: sheet.endTime,
        billable: sheet.billable,
        cost: calculateCostOfTimesheet(sheet),
        projectTitle: sheet.project?.title || "-",
        createdAt: sheet.createdAt,
        updatedAt: sheet.updatedAt,
        createdBy: sheet.employee,
        original: sheet,
        employeeId: sheet.employee?.id,
        // The person, on the row — this page's whole reason for existing.
        employeeName: `${sheet.employee?.users?.firstName ?? ""} ${sheet.employee?.users?.lastName ?? ""}`.trim() || "—",
        employeeAvatar: sheet.employee?.avatar || null,
      }));
    },
    [calculateCostOfTimesheet]
  );

  const fetchTimesheets = useCallback(
    async (start: Dayjs, end: Dayjs) => {
      try {
        if (!start || !end) return;
        const response = await getAllTimeSheetsByStartDateEndDate(
          start.format("YYYY-MM-DD"),
          end.format("YYYY-MM-DD")
        );
        setData(response);
      } catch (error) {
        console.error("Error fetching timesheets:", error);
      }
    },
    []
  );

  const handleDeleteTimeSheet = useCallback(
    async (project: any) => {
      const isConfirmed = await deleteConfirmation("Deleted Successfully");
      if (isConfirmed) {
        try {
          await deleteTimeSheetById(project.id);
          if (startDate && endDate) {
            await fetchTimesheets(startDate, endDate);
          }
        } catch (err) {
          toast.error("Failed to delete timesheet");
          console.error(err);
        }
      }
    },
    [startDate, endDate, fetchTimesheets]
  );

  const handleEditTimeSheet = useCallback((project: any) => {
    setOpenTimeSheet(true);
    setSelectedTimeSheet(project);
  }, []);

  const handleCloseTimeSheet = useCallback(() => {
    setOpenTimeSheet(false);
    setSelectedTimeSheet(null);
  }, []);

  // group by employeeId instead of projectId
  /**
   * EVERY entry, in ONE table — the same shape My Timesheet now uses, so the two pages read
   * identically and a manager moving between them is not re-learning a layout.
   *
   * A card per employee meant a team of nine was nine tables, each with its own search and
   * paginator and no way to see the team's day as one thing. The person is a COLUMN here, which
   * the table can sort, filter and group on — and which the employee page keeps and the personal
   * page does not, since on your own timesheet every row is you.
   */
  const allTimeSheets = useMemo(() => {
    const sheets = data?.timeSheets?.timeSheets ?? [];
    return onlyEmployeeId ? sheets.filter((t: any) => t?.employee?.id === onlyEmployeeId) : sheets;
  }, [data?.timeSheets, onlyEmployeeId]);

  const startDates = startDate?.format("YYYY-MM-DD");
  const endDates = endDate?.format("YYYY-MM-DD");

  const columns = useMemo<ColumnDef<any>[]>(
    () => [
      {
        accessorKey: "id",
        header: "ID",
        size: 80,
        cell: ({ row }) => row.index + 1,
      },
      {
        // "Task Name" was the wrong question: a day is tasks AND meetings, and every meeting
        // entry answered it with a blank.
        header: "Logged against",
        accessorKey: "subjectName",
        size: 220,
        cell: ({ row }) => (
          <SubjectCell
            entry={row.original?.original}
            onOpen={() => setOpenLogId(row.original?.id ?? null)}
          />
        ),
      },
      {
        header: "Employee",
        accessorKey: "employeeName",
        size: 200,
        cell: ({ row }) => (
          <Stack direction="row" spacing={1} alignItems="center" sx={{ minWidth: 0 }}>
            <SmartAvatar
              name={row.original?.employeeName}
              src={row.original?.employeeAvatar}
              seed={row.original?.employeeId}
              size={26}
              decorative
            />
            <Typography variant="body2" noWrap sx={{ fontWeight: 600 }}>
              {row.original?.employeeName || "—"}
            </Typography>
          </Stack>
        ),
      },
      {
        header: "Time logged",
        accessorKey: "totalLogTime",
        size: 150,
        cell: ({ row }) => <DurationCell entry={row.original?.original} />,
      },
      {
        header: "Start Time",
        accessorKey: "startTime",
        size: 150,
        cell: ({ cell }) =>
          cell.getValue()
            ? dayjs(cell.getValue() as string).format(`DD-MM-YYYY ${getTimeTokens().TIME}`)
            : "-",
      },
      {
        header: "End Time",
        accessorKey: "endTime",
        size: 150,
        cell: ({ cell }) =>
          cell.getValue()
            ? dayjs(cell.getValue() as string).format(`DD-MM-YYYY ${getTimeTokens().TIME}`)
            : "-",
      },
      {
        header: "Billable",
        accessorKey: "billable",
        size: 100,
        cell: ({ cell }) => (cell.getValue() ? "Yes" : "No"),
      },
      // Labour cost is derived from internal SALARY data. It is a manager's figure, not the
      // employee's own — an ordinary person reading their timesheet should not be able to
      // work backwards from it to anybody's pay, their own included. Omitted rather than
      // blanked: a column of dashes still advertises that a number exists.
      ...(canSeeCost
        ? [{
            header: "Cost",
            accessorKey: "cost",
            size: 120,
          }]
        : []),
      {
        header: "Project",
        accessorKey: "projectTitle",
        size: 200,
      },
      {
        header: "Created At",
        accessorKey: "createdAt",
        size: 150,
        cell: ({ cell }) =>
          cell.getValue()
            ? dayjs(cell.getValue() as string).format(`DD-MM-YYYY ${getTimeTokens().TIME}`)
            : "-",
      },
      {
        header: "Last Edited At",
        accessorKey: "updatedAt",
        size: 150,
        cell: ({ cell }) =>
          cell.getValue()
            ? dayjs(cell.getValue() as string).format(`DD-MM-YYYY ${getTimeTokens().TIME}`)
            : "-",
      },
      {
        id: "actions",
        header: "Actions",
        enableSorting: false,
        meta: { export: false, pin: "end" },
        cell: ({ row }) => (
          <div className="flex gap-2">
            <RowAction label="Edit" onClick={() => handleEditTimeSheet(row.original)}>
              <Pencil className="size-4" aria-hidden />
            </RowAction>
            {canDelete("timesheets.employees") && (
              <RowAction label="Delete" tint="danger" onClick={() => handleDeleteTimeSheet(row.original)}>
                <Trash2 className="size-4" aria-hidden />
              </RowAction>
            )}
          </div>
        ),
      },
    ],
    [handleEditTimeSheet, handleDeleteTimeSheet, canSeeCost]
  );

  /**
   * The period's entries for the whole team, as one table — the same card My Timesheet renders,
   * so the two pages are the same screen with one extra column.
   */
  const TimesheetCard = memo(({ timeSheets }: { timeSheets: any[] }) => {
    const totalTime = useMemo(
      () => totalSpan(timeSheets),
      [timeSheets]
    );

    const tableData = useMemo(() => prepareTableData(timeSheets), [timeSheets]);

    const peopleCount = useMemo(
      () => new Set(timeSheets.map((t: any) => t?.employee?.id).filter(Boolean)).size,
      [timeSheets]
    );
    const projectCount = useMemo(
      () => new Set(timeSheets.map((t: any) => t?.project?.id).filter(Boolean)).size,
      [timeSheets]
    );

    return (
      <Box
        sx={{
          mb: 3, borderRadius: 2, bgcolor: "background.paper",
          border: "1px solid", borderColor: "divider",
        }}
      >
        <Box sx={{ px: { xs: 2, md: 3 }, py: 2.5 }}>
          <Stack
            direction={{ xs: "column", sm: "row" }}
            justifyContent="space-between"
            alignItems={{ sm: "center" }}
            spacing={1}
            sx={{ mb: 2 }}
          >
            <Box>
              <Typography variant="subtitle1" sx={{ fontWeight: 700, color: "text.primary" }}>
                Team time logs
              </Typography>
              <Typography variant="caption" sx={{ color: "text.secondary" }}>
                {tableData.length} {tableData.length === 1 ? "entry" : "entries"}
                {peopleCount > 0 && ` from ${peopleCount} ${peopleCount === 1 ? "person" : "people"}`}
                {projectCount > 0 && ` across ${projectCount} project${projectCount === 1 ? "" : "s"}`}
              </Typography>
            </Box>
            <Box sx={{ textAlign: { sm: "right" } }}>
              <Typography variant="h6" sx={{ fontWeight: 800, lineHeight: 1.2, color: "text.primary" }}>
                {totalTime}
              </Typography>
              <Typography variant="caption" sx={{ color: "text.secondary", display: "block" }}>
                logged in this period
              </Typography>
              {/* What the total is made of. "How much of this week went to meetings" is the
                  question this page is opened with, and the single figure above could not
                  answer it. */}
              {describeSplit(timeSheets) && (
                <Typography variant="caption" sx={{ color: "text.disabled", display: "block", fontSize: 11 }}>
                  {describeSplit(timeSheets)}
                </Typography>
              )}
            </Box>
          </Stack>
            <DataTable
              caption="Team time logs"
              columns={columns}
              data={tableData}
              getRowId={(r, i) => String(r.id ?? i)}
              stateKey="TimeSheetsAdmin"
            />
        </Box>
      </Box>
    );
  });

  useEffect(() => {
    fetchConfiguration(LEAVE_MANAGEMENT).then((res) => {
      const configStr = res?.data?.configuration?.configuration || "{}";
      setConfiguration(configStr);
      const configurationObj = JSON.parse(configStr);
      setWorkingTime(configurationObj["Working time"]);
    });
  }, []);

  // The rates only feed the cost column, so they are fetched for people who see that column, and quietly:
  // a locked salary leaves the cost blank rather than putting the salary PIN prompt over the timesheet.
  useEffect(() => {
    if (!canSeeCost || !startDate) return;
    getAllEmployeeWithMonthDailyHourlySalary(
      undefined,
      startDate?.format("YYYY-MM-DD"),
      { background: true }
    )
      .then((res) => {
        const salaryMap: Record<string, number> = {};
        res?.salaries?.forEach((salary: any) => {
          if (salary.employeeId && salary.hourlySalary) {
            salaryMap[salary.employeeId] = salary.hourlySalary;
          }
        });
        setHourlySalaryMap(salaryMap);
        setDefaultMultiplier(Number(res?.defaultBillingMultiplier) || 1);
      })
      .catch((err) => {
        console.error("Error fetching employee salaries:", err);
      });
  }, [canSeeCost, startDate]);

  useEventBus(EVENT_KEYS.NewTimeLogFromCreated, () => {
    if (startDate && endDate) {
      fetchTimesheets(startDate, endDate);
    }
  });

  useEffect(() => {
    const start = dayjs();
    const end = dayjs();
    fetchTimesheets(start, end);
  }, [fetchTimesheets]);

  useEffect(() => {
    if (startDate && endDate) {
      fetchTimesheets(startDate, endDate);
    }
  }, [startDate, endDate]);

  return (
    <div className="mt-6">
      {allTimeSheets.length === 0 ? (
        <Box sx={{ textAlign: "center", py: 6, color: "text.disabled" }}>
          <KTIcon iconName="time" className="fs-3x" />
          <Typography variant="body2" sx={{ mt: 1 }}>
            Nobody logged time in this period.
          </Typography>
        </Box>
      ) : (
        <TimesheetCard timeSheets={allTimeSheets} />
      )}
      {openTimeSheet && (
        <NewTimeLogForm
          show={openTimeSheet}
          onClose={handleCloseTimeSheet}
          timeSheetId={selectedTimeSheet?.id}
        />
      )}

      {/* The row's own detail, over the table it belongs to. `onChanged` reuses the key this
          screen already refetches on, so an edit or a delete lands without a second mechanism. */}
      <TimeLogDetailDialog
        open={!!openLogId}
        timesheetId={openLogId}
        onClose={() => setOpenLogId(null)}
        onChanged={() => eventBus.emit(EVENT_KEYS.NewTimeLogFromCreated, { id: openLogId ?? '' })}
      />
    </div>
  );
};

export default memo(MyEmployeesTimeSheetPorject);
