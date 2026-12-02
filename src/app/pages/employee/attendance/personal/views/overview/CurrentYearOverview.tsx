import { EXTRA_DAYS, LATE_CHECKIN, PRESENT } from '@constants/statistics';
import { Attendance, CustomLeaves } from '@models/employee';
import { RootState, store } from '@redux/store';
import { parseWorkingDays } from '@utils/workingDays';
import { fetchAttendanceClassification, fetchEmployeeLeaveBalance, fetchEmployeeLeaves } from '@services/employee';
import { fetchDayWiseShifts } from '@services/dayWiseShift';
import { donutaDataLabel, getWorkingDaysInRange, getWorkingDaysInYear, totalWorkingTime } from '@utils/statistics';
import dayjs from 'dayjs';
import React, { useEffect, useMemo, useState } from 'react';
import { CalendarCheck, CalendarClock, Clock, Palmtree } from 'lucide-react';
import { useDispatch, useSelector } from 'react-redux';
import { customLeaves, filterLeavesPublicHolidays, handleDatesChange, leavesBalance } from "@utils/statistics";
import { saveLeaves } from '@redux/slices/attendanceStats';
import { calculateTotalDuration } from '@utils/calculateTotalDuration';
import { useEventBus } from '@hooks/useEventBus';
import { EVENT_KEYS } from '@constants/eventKeys';
import { EmptyState } from '@/ds/patterns/empty-state';
import { StatCard } from '@/ds/patterns/stat-card';
import { Button } from '@/ds/ui/button';
import { Card } from '@/ds/ui/card';

interface CurrentYearOverviewProps {
    yearlyStats: Attendance[];
    startDate?: string;
    endDate?: string;
    showLevesColumn?: boolean;
    fiscalYearDisplay?: string;
    fromAdmin?: boolean;
}

const CurrentYearOverview: React.FC<CurrentYearOverviewProps> = ({ yearlyStats, showLevesColumn, startDate, endDate, fiscalYearDisplay, fromAdmin }) => {
    const checkInCheckOut = useSelector((state: RootState) => state.attendance.openModal);
    const holidays = useSelector((state: RootState) => state.attendanceStats.filteredPublicHolidays);  
    // Weekends/working days must follow the VIEWED employee (selected when admin), not the
    // logged-in user — otherwise the working-days count uses the admin's branch weekoffs.
    const weekends = fromAdmin
        ? (store.getState().employee.selectedEmployee?.branches?.workingAndOffDays || store.getState().employee.currentEmployee.branches?.workingAndOffDays)
        : store.getState().employee.currentEmployee.branches?.workingAndOffDays;
    const leaveManagement = store.getState().featureConfiguration?.leaveManagement;
    const disableLunchTimeDeduction = store.getState().featureConfiguration?.disableLaunchDeductionTime;

    const lunchTime = leaveManagement?.["Lunch Time"];
    const allWeekends = parseWorkingDays(weekends);
    const presentDay = donutaDataLabel(yearlyStats, [], [], fromAdmin).get(PRESENT);
    const extraDay = donutaDataLabel(yearlyStats, [], [], fromAdmin).get(EXTRA_DAYS);
    
    
    const totalWorkingDay = getWorkingDaysInRange(dayjs(startDate), dayjs(endDate), true, allWeekends, holidays );

    const selectedEmployeeId = useSelector((state: RootState) => state.employee.selectedEmployee?.id);
    const currentEmployeeId = useSelector((state:RootState) => state?.employee?.currentEmployee?.id);

    // Resolve the viewed employee's org/branch so the display's per-day shifts match what
    // payroll uses (branch override → org → global). No scoped shift = global (unchanged).
    const currentEmployeeCompanyId = useSelector((state: RootState) => state.employee?.currentEmployee?.companyId);
    const currentEmployeeBranchId = useSelector((state: RootState) => state.employee?.currentEmployee?.branchId);
    const selectedEmployeeCompanyId = useSelector((state: RootState) => state.employee?.selectedEmployee?.companyId);
    const selectedEmployeeBranchId = useSelector((state: RootState) => state.employee?.selectedEmployee?.branchId);
    const shiftScope = {
        companyId: fromAdmin ? (selectedEmployeeCompanyId || currentEmployeeCompanyId) : currentEmployeeCompanyId,
        branchId: fromAdmin ? (selectedEmployeeBranchId || currentEmployeeBranchId) : currentEmployeeBranchId,
    };

    const [totalLeavesCount, setTotalLeavesCount] = useState(0);
    const [leaveBalances, setLeaveBalances] = useState<number>(0);
    const [leavesTaken, setLeavesTaken] = useState(0);
    const [dayWiseShifts, setDayWiseShifts] = useState<any[]>([]);
    const [lateCheckIns, setLateCheckIns] = useState<number>(0);
    const [errored, setErrored] = useState(false);
    const [reloadKey, setReloadKey] = useState(0);
    const dispatch = useDispatch();

    const totalWorkedTime = calculateTotalDuration(yearlyStats);

    useEffect(() => {
        async function fetchLeaves() {
            const employeeId = (selectedEmployeeId && selectedEmployeeId !== '' && fromAdmin) ? selectedEmployeeId : currentEmployeeId;
        
            if (!employeeId) return;
            
            const { data: { leaves } } = await fetchEmployeeLeaves(employeeId);
            const totalLeaves = await customLeaves(leaves);
            dispatch(saveLeaves(totalLeaves));
            const filteredLeavesHolidays = filterLeavesPublicHolidays(startDate!, endDate!, true);
            // Half-day leaves count as 0.5 of a leave day.
            const totalLeaveDays = (filteredLeavesHolidays?.customLeaves || []).reduce(
                (sum: number, l: any) => sum + (l.isHalfDay ? 0.5 : 1),
                0,
            );
            setTotalLeavesCount(totalLeaveDays || 0);
        }

        fetchLeaves();

    }, [selectedEmployeeId, checkInCheckOut, startDate, endDate]);

    // Fetch day-wise shifts
    useEffect(() => {
        async function loadDayWiseShifts() {
            try {
                const response = await fetchDayWiseShifts(shiftScope);
                setDayWiseShifts(response.data || []);
            } catch (error) {
                console.error("Error fetching day-wise shifts:", error);
                setDayWiseShifts([]); // Use empty array as fallback
            }
        }
        loadDayWiseShifts();
    }, [shiftScope.companyId, shiftScope.branchId]);

    // Fetch late check-in count from backend (scoped config — matches salary deductions).
    useEffect(() => {
        const employeeId = (selectedEmployeeId && selectedEmployeeId !== '' && fromAdmin) ? selectedEmployeeId : currentEmployeeId;
        if (!employeeId || !startDate || !endDate) return;
        fetchAttendanceClassification(employeeId, startDate, endDate)
            .then(({ data: c }) => setLateCheckIns(c.lateCheckins))
            .catch(console.error);
    }, [selectedEmployeeId, currentEmployeeId, fromAdmin, startDate, endDate]);

   const fetchEmployeeLeaveBlance = async () => {
    if(!selectedEmployeeId) return;
    try {
        setErrored(false);
        const { data: { leavesSummary } } = await fetchEmployeeLeaveBalance(selectedEmployeeId);
        
        const allLeaveBlanceCount = leavesSummary?.filter((leave:any) => leave.leaveType !== 'Unpaid Leaves').reduce((total:any, leave:any) => total + leave.numberOfDays, 0);
        const leavesTakenCount = leavesSummary?.map((l:any) => l.leaveTaken).reduce((a:any, b:any) => a + b, 0) || 0;
        
        setLeaveBalances(allLeaveBlanceCount);
        setLeavesTaken(leavesTakenCount)
        
    } catch (error) {
        console.error("Error fetching leave balances:", error);
        setErrored(true);
    }
};
    

    useEffect(() => {
        fetchEmployeeLeaveBlance();
    }, [selectedEmployeeId, checkInCheckOut, startDate, endDate, reloadKey]);

    // Real-time: refresh leave balances when leave config / addon tiers change.
    useEventBus(EVENT_KEYS.leaveOptionsUpdated, fetchEmployeeLeaveBlance);
    useEventBus(EVENT_KEYS.addonLeavesAllowanceUpdated, fetchEmployeeLeaveBlance);


    // const totalWorkingDayInYear = useMemo(() => {
    //     return getWorkingDaysInRange(year, endDate, dateSettingsEnabled, allWeekends, filteredPublicHolidays);
    // }, [year, endDate, dateSettingsEnabled, allWeekends, filteredPublicHolidays]);

    // const findIsWeekendTrueAndCount = filteredPublicHolidays.filter((holiday: any) => holiday.isWeekend === true).length;
    // const workedOnHolidaOrWeekend = donutaDataLabel(yearlyStats).get(EXTRA_DAYS) || 0;
    // const actualTotalWorkingDayInYear = (totalWorkingDayInYear - findIsWeekendTrueAndCount) + workedOnHolidaOrWeekend;
    

    const workingDays = !Number.isNaN(presentDay! + extraDay!) ? presentDay! + extraDay! : 0;

    if (errored) {
        return (
            <EmptyState
                variant="error"
                size="sm"
                title="Couldn’t load this section"
                description="Something went wrong while fetching the data. Check your connection and try again."
                action={
                    <Button type="button" variant="outline" onClick={() => setReloadKey((k) => k + 1)}>
                        Try again
                    </Button>
                }
            />
        );
    }

    return (
        <Card variant="panel" className="mt-4 p-4">
            <h2 className="text-lg font-bold">
                Attendance Summary{' '}
                {fiscalYearDisplay ? <span className="text-base font-normal text-muted-foreground">{fiscalYearDisplay}</span> : null}
            </h2>
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
                <StatCard size="sm" tone="success" icon={<CalendarCheck aria-hidden />} label="Working Days" value={`${workingDays}/${totalWorkingDay}`} />
                <StatCard size="sm" tone="info" icon={<Clock aria-hidden />} label="Working Time" value={totalWorkedTime} />
                <StatCard size="sm" tone="danger" icon={<CalendarClock aria-hidden />} label="Late Check-Ins" value={`${lateCheckIns} Days`} />
                {showLevesColumn ? (
                    <StatCard size="sm" tone="warning" icon={<Palmtree aria-hidden />} label="Leaves Taken" value={`${leavesTaken}/${leaveBalances}`} />
                ) : null}
            </div>
        </Card>
    );
}

export default CurrentYearOverview;