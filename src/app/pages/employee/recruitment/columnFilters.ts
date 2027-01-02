import type { ColumnFiltersState } from "@tanstack/react-table";

/** The option picked in a column's filter dropdown, "" when none. */
export const pickedFilter = (filters: ColumnFiltersState, columnId: string): string => {
    const value = filters.find((f) => f.id === columnId)?.value;
    return Array.isArray(value) ? String(value[0] ?? "") : "";
};
