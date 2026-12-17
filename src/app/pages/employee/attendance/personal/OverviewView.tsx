import { useEffect, useMemo, useState, lazy, Suspense } from "react";
import dayjs from "dayjs";
import { useDispatch, useSelector } from "react-redux";

import { GlassCard, Spinner, ErrorState } from "@/app/modules/common/components/ui/tw";
import MarkAttendance from "./views/overview/MarkAttendance";
import RaiseRequestForEmployee from "./views/overview/RaiseRequestForEmployee";
import { AttendanceCorrectionDialog } from "@/app/modules/common/components/attendance/AttendanceCorrectionDialog";

import { resolveActiveOrgId } from '@/utils/activeOrg';
import { safeJsonParse } from '@/utils/safeJson';
import { ATTENDANCE_STATUS, LEAVE_STATUS, LeaveStatus } from "@/constants/attendance";
import { RootState, store } from "@/redux/store";
import type { IPublicHoliday } from "@/models/company";
import { Attendance, IAttendance, ILeaves } from "@/models/employee";
import { fetchAttendanceDetails, fetchEmployeeLeaves, getAttendanceRequest } from "@/services/employee";
import { convertToTimeZone, findTimeDifference, formatTime, generateDatesForMonth, getWeekDay, isDateAfterOrSameAsEmployeeOnboardingDate, isDateBeforeOrSameAsCurrDate, MUMBAI_TZ as mumbaiTz } from "@/utils/date";
import { saveCoordinates, savePersonalAttendance, toggleLocationPermission } from "@/redux/slices/attendance";
import { positionFromCoords } from "@/utils/deviceLocation";
import { savePersonalLeaves } from "@/redux/slices/leaves";
import { resolveCalendarAppearance } from "./views/overview/calendar/appearance";
import { permissionConstToUseWithHasPermission, resourceNameMapWithCamelCase } from "@/constants/statistics";
import { useAttendanceCalendar } from "@/hooks/useAttendanceCalendar";
import { hasPermission } from "@/utils/authAbac";
import { customLeaves, filterLeavesPublicHolidays } from "@/utils/statistics";
import { saveFilteredLeaves, saveFilteredPublicHolidays, saveLeaves, savePublicHolidays, saveToggleChange } from "@/redux/slices/attendanceStats";
import { fetchAllPublicHolidays, fetchCompanyOverview } from "@/services/company";
import { getSocket } from "@/utils/socketClient";

const EmployeeAttendanceCalendar = lazy(() => import("./views/overview/employee-attendance-calendar/EmployeeAttendanceCalendar"));
const AttendanceGraphicalOverview = lazy(() => import("./views/overview/AttendanceGraphicalOverview"));

export interface FormattedDate {
    date: string;
    dbDate: string;
}

interface LeaveResponse {
    id: string;
    employeeId: string;
    dateFrom: string;
    dateTo: string;
    status: number;
    leaveTypeId: string;
    isHalfDay?: boolean;
    halfDaySession?: string | null;
    leaveOptions: {
        leaveType: string;
    }
    reason: string | null;
    hasApprovalInstance?: boolean;
    createdAt?: string;
    updatedAt?: string;
    approvedByEmployee?: {
        users?: {
            firstName?: string;
            lastName?: string;
        };
    };
    rejectedByEmployee?: {
        users?: {
            firstName?: string;
            lastName?: string;
        };
    };
}

export const transformAttendance = (dates: FormattedDate[], attendance: Attendance[], leaves: ILeaves[] = [], publicHolidays: IPublicHoliday[] = []): IAttendance[] => {
    
    const attendanceData: IAttendance[] = dates.map((date: FormattedDate) => {
        const { date: transformedDate, dbDate } = date;
        const employeeDetails = store.getState().employee.currentEmployee;
        const workingAndOffDays = safeJsonParse(employeeDetails?.branches?.workingAndOffDays);
        const isPastOrPresentDate = isDateBeforeOrSameAsCurrDate(dbDate);
        const isDateOnOrAfterEmployeeOnboardingDate = isDateAfterOrSameAsEmployeeOnboardingDate(dbDate);
        const weekDay = getWeekDay(transformedDate);
        
        const [day, month, year] = dbDate?.split('/') || [];
        const formattedDbDate = day && month && year ? `${year}-${month}-${day}` : '';
        
        const isPublicHoliday = publicHolidays.some(holiday => {
            const holidayDate = dayjs(holiday.date).format('YYYY-MM-DD');
            return holidayDate === formattedDbDate && holiday?.isActive;
        });
        
        const isOnLeave = leaves.some(leave => {
            if (leave.statusNumber !== 1) return false;
            
            const leaveStartDate = leave.dateFrom; 
            const leaveEndDate = leave.dateTo;
            
            if (leaveStartDate === leaveEndDate) {
                return formattedDbDate === leaveStartDate;
            }
            
            const startDate = dayjs(leaveStartDate);
            const endDate = dayjs(leaveEndDate);
            const currentDate = dayjs(formattedDbDate);
            
            return currentDate.isSame(startDate) || 
                   currentDate.isSame(endDate) || 
                   (currentDate.isAfter(startDate) && currentDate.isBefore(endDate));
        });
        
        const attendanceRecord = attendance.find((el: Attendance) => {
            const formattedUtcCheckIn = dayjs(convertToTimeZone(el.checkIn, mumbaiTz)).format('DD/MM/YYYY');
            return formattedUtcCheckIn == dbDate;
        });

        const { checkIn = '', checkOut = '', employeeId } = attendanceRecord || {};
        const { PRESENT, ABSENT, CHECK_IN_MISSING, CHECK_OUT_MISSING, LEAVE, WEEKEND, WORKING_WEEKEND, HOLIDAY } = ATTENDANCE_STATUS;
        const formattedCheckIn = formatTime(convertToTimeZone(checkIn, mumbaiTz));
        const formattedCheckOut = formatTime(convertToTimeZone(checkOut, mumbaiTz));        
        const isWeekend = Object.keys(workingAndOffDays).includes(weekDay.toLowerCase()) && workingAndOffDays[weekDay.toLowerCase()]==="0";

        // Old data can hold a leave and a check-in for one day: the check-in wins.
        if (isOnLeave && !checkIn) {
            return {
                id: attendanceRecord?.id,
                date: transformedDate,
                formattedDate: dbDate,
                day: weekDay,
                employeeId,
                checkIn: checkIn ? formattedCheckIn : '-NA-',
                checkOut: checkOut ? formattedCheckOut : '-NA-',
                duration: findTimeDifference(formattedCheckIn, formattedCheckOut),
                workingMethod: attendanceRecord?.workingMethod?.type || '-NA-',
                status: LEAVE
            }
        }

        if (isPublicHoliday) {
            return {
                id: attendanceRecord?.id || "-",
                date: transformedDate,
                formattedDate: dbDate,
                day: weekDay,
                employeeId,
                checkIn: checkIn ? formattedCheckIn : '-',
                checkOut: checkOut ? formattedCheckOut : '-',
                duration: checkIn && checkOut ? findTimeDifference(formattedCheckIn, formattedCheckOut) : '',
                workingMethod: attendanceRecord?.workingMethod?.type || '-',
                status: HOLIDAY
            }
        }

        if (!isPastOrPresentDate || !isDateOnOrAfterEmployeeOnboardingDate) {
            return {
                id: "-",
                day: weekDay,
                date: transformedDate,
                employeeId,
                formattedDate: dbDate,
                checkIn: "-",
                checkOut: "-",
                duration: "",
                workingMethod: '-',
                status: isWeekend ? WEEKEND : '-'
            }
        }

        return {
            id: attendanceRecord?.id,
            date: transformedDate,
            formattedDate: dbDate,
            day: weekDay,
            employeeId,
            checkIn: checkIn ? formattedCheckIn : '-NA-',
            checkOut: checkOut ? formattedCheckOut : '-NA-',
            duration: findTimeDifference(formattedCheckIn, formattedCheckOut),
            workingMethod: attendanceRecord?.workingMethod?.type || '-NA-',
            status: checkIn && checkOut
            ? (isWeekend ? WORKING_WEEKEND : PRESENT)
            : checkIn && !checkOut
            ? CHECK_OUT_MISSING
            : !checkIn && checkOut
            ? CHECK_IN_MISSING
            : attendanceRecord?.leaveTrackedId
            ? LEAVE
            : isPublicHoliday
            ? HOLIDAY
            : isWeekend
            ? WEEKEND
            : ABSENT
        }
    });

    return attendanceData;
}

export const transformLeaves = (leaves: LeaveResponse[]): ILeaves[] => {
    const leavesData = leaves.map((leave: LeaveResponse) => {
        const dateFrom = dayjs(leave.dateFrom).format('DD MMM, YYYY');
        const dateTo = dayjs(leave.dateTo).format('DD MMM, YYYY');
        const dateFromWeekday = getWeekDay(dateFrom);
        const dateToWeekday = getWeekDay(dateTo);

        return {
            id: leave.id,
            employeeId: leave.employeeId,
            dateFrom: dayjs(leave.dateFrom).format('YYYY-MM-DD'),
            dateTo: dayjs(leave.dateTo).format('YYYY-MM-DD'),
            leaveTypeId: leave.leaveTypeId,
            statusNumber: leave.status,
            isHalfDay: leave.isHalfDay ?? false,
            halfDaySession: leave.halfDaySession ?? null,
            date: `${dateFrom} - ${dateTo}`,
            day: `${dateFromWeekday} - ${dateToWeekday}`,
            remark: leave.reason,
            reason: leave.reason,
            status: LEAVE_STATUS[leave.status as LeaveStatus],
            type: leave.leaveOptions.leaveType,
            createdAt: leave.createdAt,
            updatedAt: leave.updatedAt,
            approvedByName: leave.approvedByEmployee?.users ? `${leave.approvedByEmployee.users.firstName || ''} ${leave.approvedByEmployee.users.lastName || ''}`.trim() : '',
            rejectedByName: leave.rejectedByEmployee?.users ? `${leave.rejectedByEmployee.users.firstName || ''} ${leave.rejectedByEmployee.users.lastName || ''}`.trim() : '',
            hasApprovalInstance: leave.hasApprovalInstance ?? false,
        }
    });

    return leavesData;
}

function OverviewView() {
    const { employeeId, attendance } = useSelector((state: RootState) => {
        const { employee, attendance } = state;
        return {
            employeeId: employee.currentEmployee.id,
            attendance: attendance.personalAttendance,
        }
    });
    const [activeStartDate, setActiveStartDate] = useState<Date>(new Date());
    const dispatch = useDispatch();
    const [errored, setErrored] = useState<boolean>(false);
    const [reloadKey, setReloadKey] = useState<number>(0);

    const month = dayjs(activeStartDate).format('YYYY-MM');
    const calendar = useAttendanceCalendar(employeeId ?? '', month);
    const customColors = useSelector((state: RootState) => state.customColors);
    const calendarAppearance = useMemo(() => resolveCalendarAppearance(customColors), [customColors]);
    const [requestDate, setRequestDate] = useState<string>(() => dayjs().format('YYYY-MM-DD'));
    const [isCorrectionOpen, setIsCorrectionOpen] = useState<boolean>(false);
    const [isRaiseForEmployeeOpen, setIsRaiseForEmployeeOpen] = useState<boolean>(false);
    const canRaiseForEmployee = hasPermission(
        resourceNameMapWithCamelCase.attendanceRequest,
        permissionConstToUseWithHasPermission.editOthers,
    );

    useEffect(() => {
        if (!employeeId || !activeStartDate) return;
        const month = activeStartDate.getMonth() + 1;
        const year = activeStartDate.getFullYear();
        const dates = generateDatesForMonth(`${year}-${month}-01`);
        
        async function fetchData() {
            try {
                setErrored(false);
                const [
                    { data: { companyOverview } },
                    { data: { leaves } },
                    { data: { attendance } }
                ] = await Promise.all([
                    fetchCompanyOverview(),
                    fetchEmployeeLeaves(employeeId),
                    fetchAttendanceDetails(employeeId, month, year)
                ]);
                
                const companyId = (resolveActiveOrgId(companyOverview) ?? '');
                const { data: { publicHolidays } } = await fetchAllPublicHolidays('India', companyId);
                dispatch(savePublicHolidays(publicHolidays));
                const personalLeaves = transformLeaves(leaves);
                dispatch(savePersonalLeaves(personalLeaves));
                const personalAttendance = transformAttendance(dates, attendance, personalLeaves, publicHolidays);
                
                const [startDateDay, startDateMonth, startDateYear] = dates[0]?.dbDate?.split('/') || [];
                const [endDateDay, endDateMonth, endDateYear] = dates[dates.length - 1]?.dbDate?.split('/') || [];
                const startDate = startDateDay && startDateMonth && startDateYear
                    ? dayjs(`${startDateYear}-${startDateMonth}-${startDateDay}`).startOf('month').format('YYYY-MM-DD')
                    : dayjs().startOf('month').format('YYYY-MM-DD');
                const endDate = endDateDay && endDateMonth && endDateYear
                    ? dayjs(`${endDateYear}-${endDateMonth}-${endDateDay}`).endOf('month').format('YYYY-MM-DD')
                    : dayjs().endOf('month').format('YYYY-MM-DD');
                
                const { data: { attendanceRequests } } = await getAttendanceRequest(employeeId, startDate, endDate);
                const approvedRequests = attendanceRequests?.filter((request: { status?: number }) => request?.status === LeaveStatus.Approved);
                const approvedDates = new Set(
                    transformAttendance(dates, approvedRequests, personalLeaves, publicHolidays)
                        .filter((request) => request.id && request.id !== '-')
                        .map((request) => request.date),
                );
                dispatch(savePersonalAttendance(personalAttendance.map((record) =>
                    approvedDates.has(record.date)
                        ? { ...record, status: ATTENDANCE_STATUS.MARKED_PRESENT_VIA_REQUEST_RAISED }
                        : record,
                )));
            } catch (error) {
                console.error('Error in fetchData:', error);
                setErrored(true);
            }
        }
        fetchData();
    }, [employeeId, activeStartDate, reloadKey]);

    useEffect(() => {
        if (navigator.geolocation) {
            navigator.geolocation.getCurrentPosition((position: GeolocationPosition) => {
                dispatch(saveCoordinates(positionFromCoords(position.coords)));
                dispatch(toggleLocationPermission(true));
            },()=>{ 
                console.warn('Error in fetching ocation from OverviewView.tsx: Unable to retrieve your location')
            },{ 
                enableHighAccuracy: true,
            });
        } else {
            dispatch(toggleLocationPermission(false));
        }
    }, []);

    // An approval changes the attendance record.
    useEffect(() => {
        const socket = getSocket();
        const handler = () => {
            setActiveStartDate(prev => new Date(prev.getTime()));
            dispatch(saveToggleChange(!store.getState().attendanceStats.toggleChange));
        };
        socket.on('approval:updated', handler);
        socket.on('approval:cancelled', handler);
        socket.on('leaveRequests:updated', handler);
        return () => {
            socket.off('approval:updated', handler);
            socket.off('approval:cancelled', handler);
            socket.off('leaveRequests:updated', handler);
        };
    }, []);

    const checkInCheckOut = useSelector((state: RootState) => state.attendance.openModal);
    const startDate = dayjs(activeStartDate).startOf('year').format('YYYY-MM-DD');
    const endDate = dayjs(activeStartDate).endOf('year').format('YYYY-MM-DD');

    useEffect(() => {
        async function fetchLeavesPublicHolidays() {
            try {
                const { data: { companyOverview } } = await fetchCompanyOverview();
                const companyId = (resolveActiveOrgId(companyOverview) ?? '');

                const { data: { leaves } } = await fetchEmployeeLeaves(employeeId);
                const { data: { publicHolidays } } = await fetchAllPublicHolidays('India', companyId);

                const totalLeaves = await customLeaves(leaves);

                dispatch(saveLeaves(totalLeaves));
                dispatch(savePublicHolidays(publicHolidays));

                const filteredLeavesHolidays = filterLeavesPublicHolidays(startDate, endDate, true);

                dispatch(saveFilteredLeaves(filteredLeavesHolidays?.customLeaves));
                dispatch(saveFilteredPublicHolidays(filteredLeavesHolidays?.publicHolidays));
            } catch (error) {
                console.warn('Error fetching data',error);
            }
        }

        fetchLeavesPublicHolidays();
    }, [employeeId, checkInCheckOut])

    if (errored) {
        return (
            <div className="mt-10">
                <ErrorState
                    title="Couldn’t load your attendance"
                    onRetry={() => setReloadKey((k) => k + 1)}
                />
            </div>
        );
    }

    return (
        <>
            <div className="mt-4 grid min-w-0 grid-cols-1 items-start gap-3 lg:grid-cols-12">
                <div className="min-w-0 lg:col-span-5 lg:col-start-8 lg:row-start-1">
                    <GlassCard preset="section" className="p-2 sm:p-3">
                        <MarkAttendance />
                    </GlassCard>
                </div>

                <div className="min-w-0 lg:col-span-7 lg:col-start-1 lg:row-start-1">
                    <Suspense fallback={<div className="d-flex justify-content-center py-10"><Spinner size={32} /></div>}>
                        <EmployeeAttendanceCalendar
                            month={month}
                            onMonthChange={(next) => setActiveStartDate(dayjs(`${next}-01`).toDate())}
                            data={calendar.data}
                            isLoading={calendar.isLoading}
                            isError={calendar.isError}
                            onRetry={calendar.refetch}
                            appearance={calendarAppearance}
                            onRaiseRequest={({ date }) => {
                                setRequestDate(date);
                                setIsCorrectionOpen(true);
                            }}
                            onRaiseForEmployee={canRaiseForEmployee ? ({ date }) => {
                                setRequestDate(date);
                                setIsRaiseForEmployeeOpen(true);
                            } : undefined}
                        />
                    </Suspense>
                </div>
            </div>
            <Suspense fallback={
                <div className="d-flex justify-content-center align-items-center mt-8" style={{ minHeight: '200px' }}>
                    <Spinner size={40} />
                </div>
            }>
                <AttendanceGraphicalOverview />
            </Suspense>
            <AttendanceCorrectionDialog
                open={isCorrectionOpen}
                onClose={() => setIsCorrectionOpen(false)}
                date={requestDate}
                employeeId={employeeId}
                successMessage="Attendance request saved."
                onSaved={calendar.refetch}
            />
            <RaiseRequestForEmployee
                show={isRaiseForEmployeeOpen}
                onHide={() => setIsRaiseForEmployeeOpen(false)}
                selectedDate={requestDate}
            />
        </>
    );
}

export default OverviewView;
