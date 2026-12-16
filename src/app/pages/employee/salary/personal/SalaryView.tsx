import { Dayjs } from "dayjs";
import dayjs from "dayjs";
import SalaryReportToggle from "./views/my-salary/Toggle/SalaryReportToggle";
import { fetchEmpMonthlyStatistics, fetchEmpYearlyStatistics } from "@utils/statistics";
import EmployeeDetailsCard from "./views/my-salary/EmployeeDetailsCard";
import { useDispatch, useSelector } from "react-redux";
import { RootState } from "@redux/store";
import { useCallback, useEffect, useState } from "react";
import { fetchAppSettings } from "@redux/slices/appSettings";
import { fetchSalaryDataForDateRangeMonthly } from "@services/company";
import { setMonthlyApiData, setLoading, setError, setLastFetchedMonth } from "@redux/slices/salaryData";
import { useSensitiveData } from "@app/modules/common/components/SensitiveData";

export type SalaryToggleItemsCallBackFunctions = {
  monthly: (date: Dayjs) => void;
  yearly: (date: Dayjs) => void;
  alltime: () => void;
};

function SalaryView({ fromAdmin = false }: { fromAdmin?: boolean }) {
  const dispatch = useDispatch();
  const stats = useSelector((state: RootState) => state.attendanceStats.monthly);
  const employee = useSelector((state: RootState) => 
    fromAdmin ? state.employee?.selectedEmployee : state.employee.currentEmployee
  );
  
  // Get salary data from Redux
  const { monthlyApiData, isLoading: isApiDataLoading } = useSelector(
    (state: RootState) => state.salaryData
  );
  
  // Privacy state lives on the Salary page (SensitiveDataProvider), so the eye in its sticky
  // tab bar and the one in the admin detail dialog flip the same switch.
  const sensitive = useSensitiveData();
  const showSensitiveData = sensitive.visible;
  const toggleSensitiveData = sensitive.toggle;
  const [currentMonth, setCurrentMonth] = useState(dayjs());
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Function to fetch monthly salary data
  const fetchMonthlySalaryData = useCallback(async (date: Dayjs) => {
    if (!employee?.id) return;

    dispatch(setLoading(true));

    try {
      const startDate = date.startOf('month').format('YYYY-MM-DD');
      const endDate = date.endOf('month').format('YYYY-MM-DD');
      const monthKey = date.format('YYYY-MM');

      const response = await fetchSalaryDataForDateRangeMonthly({
        employeeId: employee.id,
        startDate,
        endDate
      });

      if (response?.message?.salaryData) {
        dispatch(setMonthlyApiData(response.message));
        dispatch(setLastFetchedMonth(monthKey));
      } else {
        dispatch(setError('No salary data available'));
      }
    } catch (error) {
      dispatch(setError((error as Error)?.message || 'Failed to fetch salary data'));
    }
  }, [employee?.id, dispatch]);

  // Refresh salary data after form submissions
  const refreshSalaryData = async () => {
    if (!employee?.id || !currentMonth) return;
    setIsRefreshing(true);
    // fetchMonthlySalaryData already handles its own errors; no outer catch needed.
    await fetchMonthlySalaryData(currentMonth).finally(() => setIsRefreshing(false));
  };

  const toggleItemsActions: SalaryToggleItemsCallBackFunctions = {
    monthly: function (month: Dayjs): void {
      setCurrentMonth(month);
      fetchEmpMonthlyStatistics(month);
      // Fetch salary data when month changes
      fetchMonthlySalaryData(month);
    },
    yearly: function (year: Dayjs): void {
      fetchEmpYearlyStatistics(year);
    },
    alltime: function (): void {
      // All time statistics fetch will be handled in AllTime component
    }
  };

  const toggleChange = useSelector((state: RootState) => state.attendanceStats.toggleChange);

  // Initial load - fetch current month data
  useEffect(() => {
    dispatch(fetchAppSettings() as any);
    if (employee?.id) {
      fetchMonthlySalaryData(currentMonth);
    }
  }, [employee?.id, toggleChange, fetchMonthlySalaryData]);

  return (
    // No side padding on phones: the tab panel around this already pads 12px, and stacking a
    // second 16px inside it left each card floating in a wide empty margin.
    <div className="w-full px-0 sm:px-6 md:px-8">
      <EmployeeDetailsCard
        fromAdmin={fromAdmin}
        stats={stats}
        showSensitiveData={showSensitiveData}
        onToggleSensitiveData={toggleSensitiveData}
        monthlyApiData={monthlyApiData}
      />
      <SalaryReportToggle
        toggleItemsActions={toggleItemsActions}
        fromAdmin={fromAdmin}
        showSensitiveData={showSensitiveData}
        monthlyApiData={monthlyApiData}
        isApiDataLoading={isApiDataLoading}
        onRefreshSalaryData={refreshSalaryData}
        isRefreshing={isRefreshing}
      />
    </div>
  );
}

export default SalaryView;