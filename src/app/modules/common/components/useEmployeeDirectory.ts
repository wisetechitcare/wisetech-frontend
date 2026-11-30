import { useQuery } from "@tanstack/react-query";
import { fetchAllEmployeesSelectedData } from "@services/employee";
import type { EmployeeOption } from "./EmployeeSelectionDialog";

export const EMPLOYEE_DIRECTORY_KEY = ["employees", "directory"] as const;

/** Company employee directory (cached 5 min). Shared by every picker. No UI. */
export function useEmployeeDirectory() {
    return useQuery({
        queryKey: EMPLOYEE_DIRECTORY_KEY,
        queryFn: async (): Promise<EmployeeOption[]> => {
            const res = await fetchAllEmployeesSelectedData();
            const list: Array<Record<string, unknown>> = res?.data?.employees ?? [];
            return list
                .filter((e) => e?.isActive !== false)
                .map((e) => {
                    const users = e.users as { firstName?: string; lastName?: string } | undefined;
                    const designations = e.designations as { role?: string } | undefined;
                    const name = users
                        ? `${users.firstName ?? ""} ${users.lastName ?? ""}`.trim() || "Unknown"
                        : "Unknown";
                    return {
                        id: String(e.id),
                        name,
                        employeeCode: e.employeeCode ? String(e.employeeCode) : undefined,
                        designation: designations?.role || undefined,
                        avatar: typeof e.avatar === "string" ? e.avatar : "",
                    };
                });
        },
        staleTime: 5 * 60_000,
    });
}
