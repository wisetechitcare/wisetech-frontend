import MyTimeSheetToggle from "../../mytimesheet/component/MyTimeSheetToggle";
import MyEmployeesTimeSheetPorject from "./MyEmployeesTimeSheetPorject";

// Same period controls as My Timesheet (one implementation); only the list differs.
const MyEmployeeTimeSheetToggle = ({ employeeId, ...props }: { dateSettingsEnabled: boolean; fromAdmin?: boolean; employeeId?: string }) => (
    <MyTimeSheetToggle
        {...props}
        storageKey="employeeTimesheetPeriodMode"
        renderTable={(startDate, endDate) => <MyEmployeesTimeSheetPorject startDate={startDate} endDate={endDate} onlyEmployeeId={employeeId} />}
    />
);

export default MyEmployeeTimeSheetToggle;
