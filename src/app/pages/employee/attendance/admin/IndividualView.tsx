import { safeJsonParse } from '@utils/safeJson';
import AllEmployeesSearchDropdown from '@app/modules/common/components/AllEmployeesSearchDropdown';
import MyAttendanceView from '../personal/MyAttendanceView';
import BalanceProgress from '../personal/views/my-leaves/BalanceProgress';
import CurrentYearOverview from '../personal/views/overview/CurrentYearOverview';
import { useEffect, useState } from 'react';
import { Attendance } from '@models/employee';
import { useSelector } from 'react-redux';
import { RootState } from '@redux/store';
import dayjs, { Dayjs } from 'dayjs';
import { fetchEmpAttendanceStatistics } from '@services/employee';
import { Badge } from '@/ds/ui/badge';
import { Card } from '@/ds/ui/card';
import { SmartAvatar } from '@/ds/ui/smart-avatar';
import Leaves from '../personal/views/my-leaves/Leaves';
import { resourceNameMapWithCamelCase } from '@constants/statistics';
import { fetchRolesAndPermissions } from '@redux/slices/rolesAndPermissions';
import { useDispatch } from 'react-redux';
import { DateNavigation } from '../personal/MyLeaveView';
import { generateFiscalYearFromGivenYear } from '@utils/file';
import { fetchConfiguration } from '@services/company';
import { DATE_SETTINGS_KEY } from '@constants/configurations-key';
import { clearPersonalLeaves } from '@redux/slices/leaves';

/** `showPicker={false}` when the employee is already chosen (the employee page's popup). */
const IndividualView = ({ showPicker = true }: { showPicker?: boolean }) => {
    const dispatch = useDispatch();

    const [year, setYear] = useState(dayjs());
    const [startDateNew, setStartDateNew] = useState('')
    const [endDateNew, setEndDateNew] = useState('')
    const [fiscalYear, setFiscalYear] = useState('');
    const [dateSettingsEnabled, setDateSettingsEnabled] = useState(false);
    const [yearStart, setYearStart] = useState<Dayjs | null>(null);
    const [yearEnd, setYearEnd] = useState<Dayjs | null>(null);
    const [fiscalYearDisplay, setFiscalYearDisplay] = useState("");
    const dateOfJoining = useSelector((state: RootState) => state?.employee?.selectedEmployee?.dateOfJoining);

    useEffect(() => {
        async function fetchDateSettings() {
            try {
                const { data: { configuration } } = await fetchConfiguration(DATE_SETTINGS_KEY);
                const parsed = typeof configuration?.configuration === "string"
                    ? safeJsonParse(configuration.configuration)
                    : configuration?.configuration;
                setDateSettingsEnabled(parsed?.useDateSettings ?? false);
            } catch (err) {
                console.error("Error fetching date settings", err);
                setDateSettingsEnabled(false);
            }
        }

        fetchDateSettings();
    }, []);

    const isCurrentFiscalYear = (
        fiscalStart: Dayjs,
        fiscalEnd: Dayjs
    ): boolean => {
        return (
            year.isSameOrAfter(fiscalStart, "day") &&
            year.isSameOrBefore(fiscalEnd, "day")
        );
    };


    useEffect(() => {
        if (!year) return;

        async function calculateFiscalYear() {
            const { startDate, endDate } = await generateFiscalYearFromGivenYear(
                year
            );
            setFiscalYear(`${startDate} to ${endDate}`)
            setStartDateNew(startDate)
            setEndDateNew(endDate)
            // Original fiscal year dates for display purposes
            const originalFiscalStart = dayjs(startDate);
            const originalFiscalEnd = isCurrentFiscalYear(originalFiscalStart, dayjs(endDate)) && dateSettingsEnabled
                ? dayjs() // Use current date if date settings enabled
                : dayjs(endDate);

            // For data fetching, respect date of joining
            const fiscalStart = originalFiscalStart;
            const joiningDate = dayjs(dateOfJoining);

            // If joining date is after fiscal start and before today, use joining date as start for data fetching
            // if (joiningDate.isAfter(fiscalStart) && joiningDate.isBefore(dayjs())) {
            //   fiscalStart = joiningDate;
            // }

            // Set the actual dates used for data fetching
            setYearStart(fiscalStart);
            setYearEnd(originalFiscalEnd);

            // Format the display text based on original fiscal dates (not affected by joining date)
            const displayEndDate = isCurrentFiscalYear(originalFiscalStart, dayjs(endDate)) && dateSettingsEnabled
                ? dayjs().format("YYYY") // Today's date if date settings enabled
                : originalFiscalEnd.format("YYYY"); // Otherwise use fiscal year end

            setFiscalYearDisplay(
                `${originalFiscalStart.format("YYYY")} - ${displayEndDate}`
            );

        }

        calculateFiscalYear();
    }, [dateSettingsEnabled, year]);


    const resourseAndView = [
        {
            resource: resourceNameMapWithCamelCase.attendanceRequest,
            viewOwn: false,
            viewOthers: true
        },
        {
            resource: resourceNameMapWithCamelCase.attendanceReport,
            viewOwn: false,
            viewOthers: true
        }
    ]
    const fromAdmin = true;
    const selectedEmployeeId = useSelector((state: RootState) => state.employee.selectedEmployee?.id);
    const selectedEmployee = useSelector((state: RootState) => state.employee.selectedEmployee);

    const [yearlyStats, setYearlyStats] = useState<Attendance[]>([]);

    // FIX: Split into two effects so clearPersonalLeaves() only fires on employee change.
    // Previously a single effect on [selectedEmployeeId, yearStart, yearEnd] caused
    // clearPersonalLeaves() to run when yearStart/yearEnd resolved asynchronously after
    // fetchDateSettings() completed — wiping already-fetched leave records and producing
    // a permanent "No records to display" in the Leaves table.
    useEffect(() => {
        if (!selectedEmployeeId) return;
        dispatch(clearPersonalLeaves());
    }, [selectedEmployeeId]);

    useEffect(() => {
        if (!selectedEmployeeId || !yearStart || !yearEnd) return;
        const employeeId = selectedEmployeeId;
        const startDate = yearStart.format("YYYY-MM-DD");
        const endDate = yearEnd.format("YYYY-MM-DD");

        async function fetchStats() {
            const { data: { empAttendanceStatistics } } = await fetchEmpAttendanceStatistics(employeeId, startDate, endDate);
            setYearlyStats(empAttendanceStatistics);
        }

        fetchStats();
    }, [selectedEmployeeId, yearStart, yearEnd]);

    useEffect(() => {
        dispatch(fetchRolesAndPermissions() as any);
    }, [])

    return (
        <>
            {showPicker && <AllEmployeesSearchDropdown attendanceScope />}
            {showPicker && <div className='mt-8'></div>}
            {/* Sticky profile header. Was a <style jsx> block — banned by the UI standard,
                and `jsx` is a Next.js-only attribute that React does not understand, so this
                shipped as a literal stylesheet rendered into the DOM. The two media queries
                were one rule at two offsets, which is exactly a responsive Tailwind prefix.
                `background-color: white` also became theme-aware — a hardcoded white bar was
                a bright band on the dark canvas. */}
            <div className={showPicker ? "sticky top-[50px] z-10 overflow-visible bg-card p-2.5 lg:top-[125px]" : "p-2.5"}>
                <ProfileCard employee={selectedEmployee} />
            </div>
            <CurrentYearOverview yearlyStats={yearlyStats} showLevesColumn={false} fromAdmin={true} startDate={yearStart?.format("YYYY-MM-DD")} endDate={yearEnd?.format("YYYY-MM-DD")} />
            <div className='mt-8'> </div>
 
            <MyAttendanceView fromAdmin={fromAdmin} resourseAndView={resourseAndView} checkOwnWithOthers={true} />
            {/* <div className='mt-8'></div> */}

            <div className="mt-5 flex flex-row items-center justify-between">
                <h3 className="mb-0 text-lg font-bold">Leaves</h3>
                <DateNavigation fiscalYear={fiscalYear} setYear={setYear} />
            </div>

            <Leaves fromAdmin={fromAdmin} resource={resourceNameMapWithCamelCase.leave} viewOwn={true} viewOthers={true} startDateNew={startDateNew} endDateNew={endDateNew} />
            {/* <div className='mt-8'></div> */}
            <BalanceProgress fromAdmin={true} resource={resourceNameMapWithCamelCase.leave} viewOwn={true} viewOthers={true} startDateNew={startDateNew} endDateNew={endDateNew} />
        </>
    );
}

export default IndividualView;

const ProfileCard = ({ employee }: { employee: any }) => {
    const user = {
        name: employee.users.firstName + " " + employee.users.lastName,
        id: employee.employeeCode,
        role: employee.designations?.role,
        imageUrl: employee.avatar,
        gender: employee.gender,
        isActive: employee.isActive,
    };

    return (
        <Card variant="panel" className="flex min-h-20 w-full flex-row flex-wrap items-center justify-between gap-4 p-3">
            <div className="flex flex-row items-center gap-3">
                <SmartAvatar
                    src={user.imageUrl}
                    name={user.name}
                    seed={employee.id}
                    size={60}
                    preview
                    decorative
                />
                <div>
                    <h5 className="mb-0 text-base font-semibold">{user.name}</h5>
                    <p className="text-xs text-muted-foreground">{user?.role ? `${user.id} | ${user.role}` : user.id}</p>
                </div>
            </div>
            <Badge variant={user.isActive ? 'success' : 'neutral'}>{user.isActive ? 'Active' : 'Inactive'}</Badge>
        </Card>
    );
}
