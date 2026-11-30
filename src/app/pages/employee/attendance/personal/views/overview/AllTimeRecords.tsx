import { AttendanceRecords } from '@models/employee';
import { RootState } from '@redux/store';
import { fetchEmpAttendanceAllTimeRecords } from '@services/employee';
import { convertMinutesIntoHrMinFormat } from '@utils/statistics';
import { AlarmClock, CalendarCheck, CalendarOff, Clock } from 'lucide-react';
import dayjs from 'dayjs';
import React, { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { EmptyState } from '@/ds/patterns/empty-state';
import { StatCard } from '@/ds/patterns/stat-card';
import type { Tone } from '@/ds/lib/tone';
import { Button } from '@/ds/ui/button';
import { Card } from '@/ds/ui/card';
import { Spinner } from '@/ds/ui/spinner';

function RecordValue({ value, detail }: { value: string; detail?: string }) {
    return (
        <span className="flex min-w-0 flex-col">
            <span>{value}</span>
            {detail ? <span className="text-xs font-normal text-muted-foreground">{detail}</span> : null}
        </span>
    );
}

const AllTimeRecords: React.FC = () => {
    const checkInCheckOut = useSelector((state: RootState) => state.attendance.openModal);
    const employeeId = useSelector((state: RootState) => state.employee.currentEmployee.id);
    const companyId = useSelector((state: RootState) => state.company.currentCompany.id);
    const dateOfJoining = useSelector((state: RootState) => state.employee.currentEmployee.dateOfJoining);
    const joiningDate = dateOfJoining && dayjs(dateOfJoining).isValid()
        ? dayjs(dateOfJoining).format('YYYY-MM-DD')
        : '';
    const observedIn = 'India';
    const [records, setRecords] = useState<AttendanceRecords>({
        totalWorkingTimeMinutes: 0,
        totalExtraWorkingDays: 0,
        leaveDays: 0,
        lateDays: 0,
    });
    const [isLoading, setIsLoading] = useState(true);
    const [hasError, setHasError] = useState(false);
    const [reloadKey, setReloadKey] = useState(0);

    useEffect(() => {
        let cancelled = false;

        async function fetchRecords() {
            setIsLoading(true);
            setHasError(false);
            try {
                if (!employeeId || !companyId) {
                    throw new Error('Employee and company are required to load attendance records.');
                }
                const { data: { empAttendanceRecords } } = await fetchEmpAttendanceAllTimeRecords(employeeId, observedIn, companyId);
                if (!empAttendanceRecords) {
                    throw new Error('Attendance records were missing from the server response.');
                }
                if (!cancelled) setRecords(empAttendanceRecords);
            } catch (error) {
                console.error('Error fetching all-time attendance records:', error);
                if (!cancelled) setHasError(true);
            } finally {
                if (!cancelled) setIsLoading(false);
            }
        }

        fetchRecords();
        return () => {
            cancelled = true;
        };
    }, [employeeId, companyId, checkInCheckOut, reloadKey]);

    const totalWorkedTime = convertMinutesIntoHrMinFormat(records.totalWorkingTimeMinutes)
        .replace('h : ', 'H ')
        .replace('m', 'M');
    const sinceJoining = joiningDate ? `Since ${dayjs(joiningDate).format('D MMM YYYY')}` : undefined;
    const statCards: { tone: Tone; icon: React.ReactNode; value: React.ReactNode; label: string }[] = [
        {
            tone: 'brand',
            icon: <Clock aria-hidden />,
            value: <RecordValue value={totalWorkedTime} detail={sinceJoining} />,
            label: 'Total Working Time',
        },
        {
            tone: 'success',
            icon: <CalendarCheck aria-hidden />,
            value: `${records.totalExtraWorkingDays} Days`,
            label: 'Extra Working Days',
        },
        {
            tone: 'warning',
            icon: <CalendarOff aria-hidden />,
            value: `${records.leaveDays} Days`,
            label: 'Total Leave Days',
        },
        {
            tone: 'danger',
            icon: <AlarmClock aria-hidden />,
            value: `${records.lateDays} Days`,
            label: 'Late Check-Ins',
        },
    ];

    if (isLoading) {
        return (
            <Card variant="panel" className="p-4">
                <div className="flex justify-center py-8">
                    <Spinner aria-label="Loading all-time attendance records" />
                </div>
            </Card>
        );
    }

    if (hasError) {
        return (
            <Card variant="panel" className="p-4">
                <EmptyState
                    variant="error"
                    size="sm"
                    title="Couldn’t load all-time records"
                    description="Something went wrong while fetching the data. Check your connection and try again."
                    action={
                        <Button type="button" variant="outline" onClick={() => setReloadKey((key) => key + 1)}>
                            Try again
                        </Button>
                    }
                />
            </Card>
        );
    }

    return (
        <Card variant="panel" className="p-4">
            <h2 className="heading-case mb-3 text-base font-bold">All Time Records</h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
                {statCards.map((card) => (
                    <StatCard key={card.label} size="sm" tone={card.tone} icon={card.icon} label={card.label} value={card.value} />
                ))}
            </div>
        </Card>
    );
};

export default AllTimeRecords;
