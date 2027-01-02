import React, { useState, useCallback, useEffect, useMemo } from "react";
import dayjs, { Dayjs } from "dayjs";
import { useSelector } from "react-redux";
import { RootState } from "@redux/store";
import { generateFiscalYearFromGivenYear } from "@utils/file";
import { formatFiscalYearLabel } from "@utils/fiscalYearHelper";
import { fetchSalaryRecordsBasedOnDateRange } from "@services/employee";
import MonthlySalary from "./MonthlySalary";
import YearlySalary from "./YearlySalary";
import SalaryPeriodToolbar from "../components/SalaryPeriodToolbar";
import PeriodNavigator from "@app/modules/common/components/PeriodNavigator";
import SupportRemoteSalary from "./SupportRemoteSalary";
import { useSecurityPin } from "@app/modules/common/components/SecurityPin";
import { supportCoversArea } from "@utils/securityPinBus";
import { useStoredState } from "@app/hooks/useStoredState";

const PERIOD_STORE = "salary:employee-payrolls:period";
const MONTH_KEY = "YYYY-MM";
// A full date: the fiscal year is worked out from it, and April onwards starts the next one.
const YEAR_KEY = "YYYY-MM-DD";

const SalaryEmployeeData = () => {
  const { supportGrant } = useSecurityPin();
  const supportRemote =
    !!supportGrant
    && supportCoversArea("finance.salary/employee-payrolls")
    && !!supportGrant.targetEmployeeId;

  // Remembered, so leaving the page and coming back keeps the period you were on. The month and year
  // last for the browser tab (a new session opens on today); Monthly / Yearly stays like other period tabs.
  const [alignment, setAlignment] = useStoredState<"monthly" | "yearly" | "allTime">(`${PERIOD_STORE}:view`, "monthly");
  const [today] = useState<Dayjs>(() => dayjs());
  const [monthKey, setMonthKey] = useStoredState<string>(`${PERIOD_STORE}:month`, today.format(MONTH_KEY), "session");
  const [yearKey, setYearKey] = useStoredState<string>(`${PERIOD_STORE}:year`, today.format(YEAR_KEY), "session");
  const month = useMemo(() => dayjs(`${monthKey}-01`), [monthKey]);
  const year = useMemo(() => dayjs(yearKey), [yearKey]);
  const setMonth = useCallback((next: Dayjs) => setMonthKey(next.format(MONTH_KEY)), [setMonthKey]);
  const setYear = useCallback((next: Dayjs) => setYearKey(next.format(YEAR_KEY)), [setYearKey]);
  const [fiscalYear, setFiscalYear] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [employeesData, setEmployeesData] = useState<any[]>([]);
  const [employeeStatus, setEmployeeStatus] = useState<'active' | 'inactive' | 'all'>('active');

  const toggleChange = useSelector((state: RootState) => state.attendanceStats.toggleChange);

  const handleStatusFilterChange = useCallback((status: 'Active' | 'Deactive' | 'All') => {
    setEmployeeStatus(status === 'Active' ? 'active' : status === 'Deactive' ? 'inactive' : 'all');
  }, []);

  const handlePrevMonth = useCallback(() => {
    setMonth(month.subtract(1, 'month'));
  }, [month, setMonth]);

  const handleNextMonth = useCallback(() => {
    setMonth(month.add(1, 'month'));
  }, [month, setMonth]);

  const handlePrevYear = useCallback(() => {
    setYear(year.subtract(1, 'year'));
  }, [year, setYear]);

  const handleNextYear = useCallback(() => {
    setYear(year.add(1, 'year'));
  }, [year, setYear]);

  useEffect(() => {
    if (!year || supportRemote) return;

    async function fetchFiscalYear() {
      try {
        const { startDate, endDate } = await generateFiscalYearFromGivenYear(year);
        setFiscalYear(`${startDate} to ${endDate}`);
      } catch (error) {
        console.error("Error generating fiscal year:", error);
      }
    }
    fetchFiscalYear();
  }, [year, supportRemote]);

  const dateRanges = useMemo(() => {
    if (alignment === 'monthly') {
      return {
        startDate: month.startOf('month').format('YYYY-MM-DD'),
        endDate: month.endOf('month').format('YYYY-MM-DD')
      };
    } else if (alignment === 'yearly' && fiscalYear) {
      const [fiscalStartDate, fiscalEndDate] = fiscalYear.split(' to ');
      return {
        startDate: fiscalStartDate,
        endDate: fiscalEndDate
      };
    } else if (alignment === 'allTime') {
      return { startDate: '1970-01-01', endDate: dayjs().format('YYYY-MM-DD') };
    }
    return { startDate: '', endDate: '' };
  }, [alignment, month, fiscalYear]);

  useEffect(() => {
    if (supportRemote) return;
    if (!dateRanges.startDate || !dateRanges.endDate) return;

    async function fetchData() {
      setIsLoading(true);
      try {
        const response = await fetchSalaryRecordsBasedOnDateRange(
          dateRanges.startDate,
          dateRanges.endDate,
          employeeStatus
        );
        setEmployeesData(response || []);
      } catch (error) {
        console.error("Error fetching salary records:", error);
        setEmployeesData([]);
      } finally {
        setIsLoading(false);
      }
    }

    fetchData();
  }, [dateRanges, toggleChange, employeeStatus, supportRemote]);

  // In the table's own toolbar, so the period can still be changed with the table in full screen.
  const periodPicker = alignment === 'allTime' ? null : (
    <PeriodNavigator
      label={alignment === 'monthly' ? month.format('MMM YYYY') : formatFiscalYearLabel(fiscalYear)}
      onPrevious={alignment === 'monthly' ? handlePrevMonth : handlePrevYear}
      onNext={alignment === 'monthly' ? handleNextMonth : handleNextYear}
      disablePrevious={isLoading}
      disableNext={isLoading}
      pickGranularity={alignment === 'monthly' ? 'month' : 'year'}
      pickValue={alignment === 'monthly' ? month.startOf('month').format('YYYY-MM-DD') : year.startOf('year').format('YYYY-MM-DD')}
      onPickDate={alignment === 'monthly' ? (v) => setMonth(dayjs(v).startOf('month')) : (v) => setYear(dayjs(v).startOf('year'))}
    />
  );

  if (supportRemote) {
    return (
      <SupportRemoteSalary
        targetEmployeeId={supportGrant!.targetEmployeeId}
        targetName={supportGrant!.targetName}
      />
    );
  }

  return (
    <>
      <SalaryPeriodToolbar
        alignment={alignment}
        onAlignmentChange={(value) => setAlignment(value as "monthly" | "yearly" | "allTime")}
      />

      {alignment === 'monthly' && (
        <MonthlySalary
          month={month}
          employeesData={employeesData}
          isLoading={isLoading}
          onStatusFilterChange={handleStatusFilterChange}
          periodPicker={periodPicker}
        />
      )}
      {alignment === 'yearly' && (
        <YearlySalary
          year={year}
          fiscalYear={fiscalYear}
          employeesData={employeesData}
          isLoading={isLoading}
          onStatusFilterChange={handleStatusFilterChange}
          periodPicker={periodPicker}
        />
      )}
      {alignment === 'allTime' && (
        <YearlySalary
          year={year}
          fiscalYear="All Time"
          employeesData={employeesData}
          isLoading={isLoading}
          title="All Time Salary"
          onStatusFilterChange={handleStatusFilterChange}
          periodPicker={periodPicker}
        />
      )}
    </>
  );
};

export default SalaryEmployeeData;
