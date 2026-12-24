import React, { useState } from 'react';
import { Box, Typography } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import TrendingUpIcon from '@mui/icons-material/TrendingUp';
import dayjs, { Dayjs } from 'dayjs';
import { useSelector } from 'react-redux';
import { useSearchParams } from 'react-router-dom';
import { RootState } from '@redux/store';
import EmployeeDetailsCard from '@pages/employee/salary/personal/views/my-salary/EmployeeDetailsCard';
import PeriodTabs from "@app/modules/common/components/PeriodTabs";
import PeriodNavigator from "@app/modules/common/components/PeriodNavigator";
import { formatFiscalYearLabel } from '@utils/fiscalYearHelper';
import { canSection } from '@utils/can';
import { T } from '@app/modules/common/components/ui/tokens';
import AddEditIncrementDialog from '@app/modules/employee/salary/AddEditIncrementDialog';
import { IncrementRecord } from '@services/incrementService';
import { useIncrementData, IncrementMode } from './useIncrementData';
import IncrementDashboard from './components/IncrementDashboard';
import { WtButton } from '@app/modules/common/components/ui/buttons';

const YEAR_WINDOW = 50;
const FISCAL_START_MONTH_INDEX = 3;

/**
 * Parse ?year= into a plausible fiscal start year, falling back to the current year.
 * Future years are accepted here because an increment can be scheduled ahead; the
 * navigator limits how far forward the person can actually step.
 */
function resolveYear(param: string | null): string {
    const current = fiscalStartYearOf(dayjs());
    if (param && /^\d{4}$/.test(param)) {
        const num = Number(param);
        if (num >= current - YEAR_WINDOW && num <= current + YEAR_WINDOW) return param;
    }
    return String(current);
}

function fiscalStartYearOf(date: Dayjs): number {
    return date.month() < FISCAL_START_MONTH_INDEX ? date.year() - 1 : date.year();
}

/**
 * Latest fiscal start year worth showing: next fiscal year (a look ahead, where a raise scheduled
 * late this year shows as next year's starting pay), or later when an increment is scheduled there.
 */
function latestFiscalStartYear(history: IncrementRecord[]): number {
    return history.reduce((latest, record) => {
        const effective = dayjs(record.effectiveDate);
        return effective.isValid() ? Math.max(latest, fiscalStartYearOf(effective)) : latest;
    }, fiscalStartYearOf(dayjs()) + 1);
}

function IncrementView({ fromAdmin = false }: { fromAdmin?: boolean }) {
    const canWrite = fromAdmin && canSection('finance.increment', 'write');
    const stats = useSelector((state: RootState) => state.attendanceStats.monthly);
    const employee = useSelector((state: RootState) =>
        fromAdmin ? state.employee?.selectedEmployee : state.employee.currentEmployee
    );

    // View mode and year live in the URL so refresh/share/back all restore state.
    const [searchParams, setSearchParams] = useSearchParams();
    const mode: IncrementMode = searchParams.get('view') === 'alltime' ? 'alltime' : 'yearly';
    const yearStr = resolveYear(searchParams.get('year'));
    const year = dayjs(`${yearStr}-01-01`);

    const [showSensitiveData, setShowSensitiveData] = useState(false);
    const [showAddDialog, setShowAddDialog] = useState(false);

    const data = useIncrementData(employee?.id, yearStr);

    const employeeName = employee?.users?.firstName
        ? `${employee.users.firstName} ${employee.users.lastName ?? ''}`.trim()
        : 'Employee';

    const updateParams = (updates: Record<string, string>) => {
        setSearchParams(prev => {
            const next = new URLSearchParams(prev);
            Object.entries(updates).forEach(([k, v]) => next.set(k, v));
            return next;
        }, { replace: true });
    };

    const handleModeChange = (_: React.MouseEvent<HTMLElement>, newMode: string | null) => {
        if (newMode) updateParams({ view: newMode });
    };

    const setYear = (d: Dayjs) => updateParams({ year: d.format('YYYY') });
    const maxYear = latestFiscalStartYear(data.history);
    const isNextYearDisabled = year.year() >= maxYear;

    return (
        <>
            <EmployeeDetailsCard
                fromAdmin={fromAdmin}
                stats={stats}
                showSensitiveData={showSensitiveData}
                onToggleSensitiveData={() => setShowSensitiveData(v => !v)}
            />

            {/* ── Header: title + view toggle + year picker + add ── */}
            <Box sx={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: 2,
                mb: 3,
                mt: 2,
                pb: 2.5,
                borderBottom: `1px solid ${T.color.lineSoft}`,
            }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                    <Box sx={{
                        width: 38, height: 38, borderRadius: `${T.radius.sm}px`,
                        bgcolor: T.color.accent,
                        display: 'grid', placeItems: 'center',
                        flexShrink: 0,
                    }}>
                        <TrendingUpIcon sx={{ color: '#fff', fontSize: 20 }} />
                    </Box>
                    <Box>
                        <Typography sx={{ color: T.color.ink, fontSize: '1.1rem', fontWeight: 800, lineHeight: 1.2 }}>
                            Increment Report
                        </Typography>
                        <Typography sx={{ color: T.color.inkFaint, fontSize: '0.75rem', fontWeight: 500, mt: 0.2 }}>
                            Salary revision history &amp; progression analytics
                        </Typography>
                    </Box>
                </Box>

                <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, flexWrap: 'wrap' }}>
                    <PeriodTabs
                        value={mode}
                        options={[
                            { label: 'Yearly', value: 'yearly' },
                            { label: 'All Time', value: 'alltime' },
                        ]}
                        onChange={(v) => handleModeChange(null as any, v)}
                        ariaLabel="view selection"
                    />

                    {mode === 'yearly' && (
                        <PeriodNavigator
                            onPrevious={() => setYear(year.subtract(1, 'year'))}
                            onNext={() => {
                                if (isNextYearDisabled) return;
                                setYear(year.add(1, 'year'))
                            }}
                            label={formatFiscalYearLabel(`${yearStr}-${year.add(1, 'year').format('YYYY')}`)}
                            disableNext={isNextYearDisabled}
                            pickMaxDate={`${maxYear}-12-31`}
                            pickGranularity="year"
                            pickValue={year.startOf('year').format('YYYY-MM-DD')}
                            onPickDate={(v) => {
                                const next = dayjs(v).startOf('year');
                                if (next.year() > maxYear) return;
                                setYear(next);
                            }}
                        />
                    )}

                    {canWrite && (
                        <WtButton
                            variant="contained"
                            startIcon={<AddIcon sx={{ fontSize: 16 }} />}
                            onClick={() => setShowAddDialog(true)}
                            disabled={!employee?.id}
                            sx={{
                                backgroundColor: T.color.accent,
                                textTransform: 'none',
                                fontWeight: 700,
                                fontSize: '0.8rem',
                                borderRadius: `${T.radius.sm}px`,
                                px: 2,
                                height: 34,
                                '&:hover': { backgroundColor: '#9A2D21' },
                            }}
                        >
                            Add Increment
                        </WtButton>
                    )}
                </Box>
            </Box>

            <IncrementDashboard
                mode={mode}
                year={yearStr}
                fromAdmin={fromAdmin}
                showSensitiveData={showSensitiveData}
                data={data}
                employeeId={employee?.id}
                employeeName={employeeName}
                joiningDate={employee?.dateOfJoining ? String(employee.dateOfJoining) : undefined}
            />

            {canWrite && employee?.id && (
                <AddEditIncrementDialog
                    open={showAddDialog}
                    onClose={() => setShowAddDialog(false)}
                    employeeId={employee.id}
                    employeeName={employeeName}
                    history={data.history}
                    joiningDate={employee?.dateOfJoining ? String(employee.dateOfJoining) : undefined}
                    onSuccess={data.refetch}
                />
            )}
        </>
    );
}

export default IncrementView;
