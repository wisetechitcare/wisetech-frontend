import React, { useEffect, useMemo } from 'react';
import { Container, Card, Row, Col } from 'react-bootstrap';
import { useLocation, useNavigate } from 'react-router-dom';
import dayjs from 'dayjs';
import { KTIcon } from '@metronic/helpers';

import PayrollStatsCards from '../components/cards/PayrollStatsCards';
import PaymentDetailsTable from '../components/table/PaymentDetailsTable';
import BreakdownTable from '../components/table/BreakdownTable';
import DeductionPanel from '../components/common/DeductionPanel';
import SalarySlipSection from '../components/SalarySlipSection';
import GrossDistributionModal from '../components/modals/GrossDistributionModal';
import PaymentModal from '../components/modals/PaymentModal';
import { DeductionDistributionModal } from '@pages/employee/salary/personal/views/my-salary/DeductionDistributionModal';

import { usePayrollData } from '../hooks/usePayrollData';
import { useSalaryCalculations } from '../hooks/useSalaryCalculations';
import { useSalaryReport } from '../hooks/useSalaryReport';
import { useGrossDistribution } from '../hooks/useGrossDistribution';
import { useSalaryMaster } from '../hooks/useSalaryComponentNames';

import { SalaryReportProps } from '../types/payroll.types';
import { BREAKDOWN_TYPES } from '../constants/payroll.constants';
import { transformApiDataToSalarySlipProps } from '@pages/employee/salary/utils/salarySlipDataTransformer';
import { Box } from '@mui/material';
import MonthlyOverviewCard from '@pages/employee/salary/personal/views/my-salary/Toggle/MonthlyOverviewCard';
import MonthlySalaryPieChart from '../components/charts/MonthlySalaryPieChart';
import { getEmployeeStatus, wasEmployedDuring } from '@utils/employeeStatus';
import { Button } from '@/ds/ui/button';
import { canSection } from '@utils/can';

const SalaryReport: React.FC<SalaryReportProps> = (props) => {
    const {
        employee,
        year,
        month = dayjs().format('MM'),
        fromAdmin = false,
        isYearly = false,
        hideSummarySection = false,
        showSensitiveData,
        monthlyApiData,
        isApiDataLoading,
        onRefreshSalaryData
    } = props;
    const canWriteSalary = canSection('finance.salary', 'write');

    const payrollData = usePayrollData(employee, year, month, isYearly, fromAdmin);
    const ui = useSalaryReport();
    const grossDist = useGrossDistribution(employee, month, year, ui.handleRefresh, monthlyApiData);
    const { resolveName, resolveComponent } = useSalaryMaster({
        employeeId: employee?.id,
        date: `${year}-${String(month).padStart(2, '0')}-01`,
    });

    const { summaryData, tableRows, apiSalaryData, finalTotalGrossPayAmount } = useSalaryCalculations(
        monthlyApiData,
        employee,
        !!monthlyApiData,
        0,
        month,
        year
    );

    const salarySlipProps = useMemo(() => {
        if (!apiSalaryData) return null;
        return transformApiDataToSalarySlipProps(apiSalaryData, employee);
    }, [apiSalaryData, employee]);

    const location = useLocation();
    const navigate = useNavigate();

    // A payout must land on a generated payroll row (the backend refuses one otherwise).
    // `isFinalized` is the engine's "a salaries row exists for this month"; absent means an older
    // response, so keep the button rather than hide it by mistake.
    const payrollGenerated = (apiSalaryData as { isFinalized?: boolean } | null)?.isFinalized ?? true;

    useEffect(() => {
        const state = location.state as any;
        if (state?.openPaymentModal && apiSalaryData && payrollGenerated && !ui.showPaymentModal) {
            ui.setShowPaymentModal(true);
            
            // Clean up the state so it doesn't reopen if the user closes it and triggers a re-render
            const newState = { ...state };
            delete newState.openPaymentModal;
            navigate(location.pathname, { replace: true, state: newState });
        }
    }, [location.state, apiSalaryData, payrollGenerated, ui, navigate, location.pathname]);

    if (payrollData.isLoading || isApiDataLoading) {
        return (
            <Container fluid className="my-4 w-100 px-0 d-flex justify-content-center align-items-center" style={{ minHeight: '300px' }}>
                <div className="spinner-border text-primary" role="status">
                    <span className="visually-hidden">Loading...</span>
                </div>
            </Container>
        );
    }

    // The backend returns no salary record for a month the employee was not employed in,
    // which otherwise renders as an empty report indistinguishable from a failed load.
    // Gated on having actually exited, so a FUTURE month of a current employee (also
    // recordless) keeps the ordinary empty state instead of claiming they had left.
    const monthStart = dayjs(`${year}-${String(month).padStart(2, '0')}-01`);
    const showNotEmployedNotice =
        !isYearly &&
        !apiSalaryData &&
        monthStart.isValid() &&
        getEmployeeStatus(employee) === 0 &&
        !wasEmployedDuring(employee, monthStart.startOf('month').toDate(), monthStart.endOf('month').toDate());

    if (showNotEmployedNotice) {
        return (
            <Container fluid className="my-4 w-100 px-0">
                <Card className="shadow-sm w-100 border-0" style={{ borderRadius: '16px' }}>
                    <div className="p-6 p-lg-10 d-flex flex-column align-items-center text-center">
                        <div className="symbol symbol-50px mb-4">
                            <div className="symbol-label bg-light-danger">
                                <KTIcon iconName="exit-right-corner" className="fs-2x text-danger" />
                            </div>
                        </div>
                        <h4 className="fw-bolder text-gray-800 mb-2">Not employed during this period</h4>
                        <p className="text-muted fs-6 mb-0">
                            This employee had left the company by {monthStart.format('MMMM YYYY')}, so there is no
                            payroll for this month.
                        </p>
                    </div>
                </Card>
            </Container>
        );
    }

    return (
        <div className="payroll-module" style={{
            minHeight: '100%',
            paddingBottom: '2rem',
        }}>
            <style>{`
                .sensitive-data-hidden { filter: blur(5px); user-select: none; }
                .sensitive-data-visible { filter: none; }
                .wt-btn-primary {
                    background-color: #1E3A8A !important;
                    border-color: #1E3A8A !important;
                    color: #fff !important;
                }
            `}</style>

            <div>
                {!hideSummarySection && (
                    <div className="my-5 w-100">
                        <div className="mb-6">
                            <PayrollStatsCards summaryData={summaryData} showSensitiveData={showSensitiveData} month={month} year={year} />
                        </div>
                        <Box
                            sx={{
                                display: { xs: 'none', md: 'grid' },
                                gridTemplateColumns: {
                                    xs: '1fr',
                                    md: 'repeat(2, minmax(0, 1fr))',
                                    lg: 'minmax(0, 1fr) minmax(0, 1.4fr)',
                                },
                                gap: 1.25,
                                alignItems: 'start',
                                mb: 6
                            }}
                        >
                            <MonthlyOverviewCard
                                workingDays={(apiSalaryData as any)?.workingdays != null ? Math.round((apiSalaryData as any).workingdays) : '-'}
                                presentDays={(apiSalaryData as any)?.extraData?.presentDays ?? 0}
                                payableDays={salarySlipProps?.totalPayableDays ?? ((apiSalaryData as any)?.totalPayableDays != null ? Math.round((apiSalaryData as any).totalPayableDays) : '-')}
                                paidLeaves={salarySlipProps?.paidLeaves || 0}
                                unpaidLeaves={salarySlipProps?.unpaidLeaves || 0}
                                lateCheckins={(apiSalaryData as any)?.extraData?.lateCheckins ?? 0}
                            />
                            <Box sx={{ minWidth: 0, '& > .card, & > .MuiPaper-root': { height: '100%', mb: '0 !important' } }}>
                                <MonthlySalaryPieChart salarySlipProps={salarySlipProps} showSensitiveData={showSensitiveData} />
                            </Box>
                        </Box>
                    </div>
                )}

                <div className="my-4 w-100">
                    <Card className="shadow-sm w-100 border-0 overflow-hidden" style={{ borderRadius: '16px' }}>
                        {/* Header */}
                        <div className="p-4 p-lg-6 border-bottom bg-light bg-opacity-50 d-flex flex-column flex-sm-row justify-content-between align-items-start align-items-sm-center gap-3">
                            <div>
                                <h4 className="fw-bolder text-gray-800 mb-1">Financial Breakdown</h4>
                                <p className="text-muted fs-7 mb-0">Detailed analysis of earnings and deductions for the selected period</p>
                            </div>
                            {fromAdmin && !isYearly && canWriteSalary && (
                                <div className="d-flex flex-row gap-2 w-100 w-sm-auto mt-3 mt-sm-0">
                                    <Button variant="tinted" size="sm" className="w-50 w-sm-auto" onClick={() => grossDist.fetchGrossDistributionData().then(() => ui.setShowGrossModal(true))}>
                                        Modify Gross
                                    </Button>
                                    <Button variant="tinted" size="sm" className="w-50 w-sm-auto [--tint:var(--cta-danger)]" onClick={() => ui.setShowDeductionModal(true)}>
                                        Modify Deductions
                                    </Button>
                                </div>
                            )}
                        </div>

                        <div className="p-4 p-lg-6">
                            {/* Download / Email buttons */}
                            <SalarySlipSection
                                salarySlipProps={salarySlipProps}
                                userId={employee.userId}
                                employeeId={employee.id}
                                salaryId={apiSalaryData?.id as string}
                                month={Number(month)}
                                year={Number(year)}
                                loading={ui.loading}
                                setLoading={ui.setLoading}
                                employee={employee}
                                apiSalaryData={apiSalaryData}
                                summaryData={summaryData}
                                paymentRows={tableRows}
                                resolveName={resolveName}
                                resolveComponent={resolveComponent}
                            />

                            {/* Breakdown tables */}
                            <Row className="g-4 g-lg-6 mb-4 mb-lg-6">
                                <Col xs={12} lg={6}>
                                    {/* Earnings and deductions are two different sections, so each card
                                        carries its own colour: a faint green or red border matching its
                                        icon, and a centred heading — enough to tell them apart at a
                                        glance without shouting. */}
                                    <div className="rounded-4 h-100 bg-white d-flex flex-column overflow-hidden" style={{ border: '1px solid #bfe8cd' }}>
                                        {/* Filled header band in the section's colour; the icon sits on a white tile so it
                                            still reads against the tint. */}
                                        <div className="d-flex align-items-center justify-content-center px-4 py-2" style={{ backgroundColor: '#f0fdf4', borderBottom: '1px solid #bfe8cd' }}>
                                            <div className="symbol symbol-30px me-2">
                                                <div className="symbol-label bg-white" style={{ border: '1px solid #bfe8cd' }}>
                                                    <KTIcon iconName="wallet" className="fs-4 text-success" />
                                                </div>
                                            </div>
                                            <h5 className="fw-bolder mb-0 text-gray-800 fs-6">Salary Breakdown</h5>
                                        </div>
                                        <div className="p-4 p-lg-6 d-flex flex-column flex-grow-1">
                                        <BreakdownTable
                                            data={apiSalaryData?.grossPayBreakdown || { fixed: {}, variable: {} }}
                                            type={BREAKDOWN_TYPES.GROSS}
                                            title="Earnings"
                                            showSensitiveData={showSensitiveData}
                                            hourlySalary={apiSalaryData?.hourlySalary}
                                            dailySalary={apiSalaryData?.hourlySalary ? apiSalaryData.hourlySalary * 8 : undefined}
                                            resolveName={resolveName}
                                            resolveComponent={resolveComponent}
                                        />
                                        </div>
                                    </div>
                                </Col>
                                <Col xs={12} lg={6}>
                                    <div className="rounded-4 h-100 bg-white d-flex flex-column overflow-hidden" style={{ border: '1px solid #f3c9c9' }}>
                                        {/* Filled header band in the section's colour; the icon sits on a white tile so it
                                            still reads against the tint. */}
                                        <div className="d-flex align-items-center justify-content-center px-4 py-2" style={{ backgroundColor: '#fef2f2', borderBottom: '1px solid #f3c9c9' }}>
                                            <div className="symbol symbol-30px me-2">
                                                <div className="symbol-label bg-white" style={{ border: '1px solid #f3c9c9' }}>
                                                    <KTIcon iconName="minus-circle" className="fs-4 text-danger" />
                                                </div>
                                            </div>
                                            <h5 className="fw-bolder mb-0 text-gray-800 fs-6">Salary Deductions</h5>
                                        </div>
                                        <div className="p-4 p-lg-6 d-flex flex-column flex-grow-1">
                                        <DeductionPanel
                                            deductionBreakdown={apiSalaryData?.deductionBreakdown || { fixed: {}, variable: {} }}
                                            grossPay={finalTotalGrossPayAmount}
                                            showSensitiveData={showSensitiveData}
                                            dailySalary={apiSalaryData?.hourlySalary ? apiSalaryData.hourlySalary * 8 : undefined}
                                            resolveName={resolveName}
                                            resolveComponent={resolveComponent}
                                        />
                                        </div>
                                    </div>
                                </Col>
                            </Row>
                        </div>
                    </Card>
                </div>

                {!hideSummarySection && (
                    <div className="my-5 w-100">
                        <PaymentDetailsTable
                            tableRows={tableRows as any}
                            showSensitiveData={showSensitiveData}
                            fromAdmin={fromAdmin && canWriteSalary}
                            canRecordPayout={payrollGenerated}
                            onAddPayment={() => ui.handlePaymentEdit()}
                            onEditPayment={ui.handlePaymentEdit}
                            onDeletePayment={(item) => ui.handleDeletePayment(item, onRefreshSalaryData)}
                        />
                    </div>
                )}
            </div>

            {/* Modals */}
            <GrossDistributionModal
                show={ui.showGrossModal}
                onHide={() => ui.setShowGrossModal(false)}
                loading={grossDist.loading}
                initialValues={grossDist.initialValues}
                validationSchema={grossDist.validationSchema}
                grossDistributionData={grossDist.grossDistributionData}
                workEarningsData={grossDist.workEarningsData}
                dynamicFields={grossDist.dynamicFields}
                deletedFields={grossDist.deletedFields}
                onAddComment={grossDist.addNewField}
                onRemoveField={grossDist.removeField}
                onUpdateFieldName={grossDist.updateFieldName}
                onSubmit={grossDist.handleSubmit}
            />

            <DeductionDistributionModal
                show={ui.showDeductionModal}
                onClose={() => ui.setShowDeductionModal(false)}
                employeeId={employee.id}
                month={month}
                year={year}
                onSuccess={() => ui.handleRefresh(onRefreshSalaryData)}
                monthlyApiData={monthlyApiData}
            />

            <PaymentModal
                show={ui.showPaymentModal}
                onHide={() => ui.setShowPaymentModal(false)}
                loading={ui.loading}
                initialValues={ui.paymentInitialValues}
                editMode={ui.editMode}
                onSubmit={(values) => {
                    ui.handlePaymentSubmit(values, apiSalaryData?.id, employee.id, month, year, employee.companyId, onRefreshSalaryData);
                }}
                employeeName={`${employee.users.firstName} ${employee.users.lastName}`}
                month={dayjs().month(parseInt(month as string) - 1).format('MMMM')}
                year={year.toString()}
                netPayable={summaryData.netSalary}
                salaryPaid={summaryData.salaryPaid}
                governmentPaid={summaryData.governmentPaid}
                grossSalary={summaryData.totalGrossPay}
                variableDeductions={summaryData.totalVariableDeduction}
                fixedDeductions={summaryData.totalFixedDeduction}
                statutoryBreakdown={apiSalaryData?.deductionBreakdown?.fixed || {}}
                govtPayments={(apiSalaryData as any)?.govtPayments || []}
            />
        </div>
    );
};

export default SalaryReport;
