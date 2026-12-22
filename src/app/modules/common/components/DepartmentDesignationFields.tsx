import { useId } from 'react';
import { SearchSelect } from '@/ds/patterns/search-select';
import { useDepartmentDesignations } from '@/hooks/useDepartmentDesignations';

/**
 * Department and Designation, dependent on each other — the pair the requisition and offer forms use.
 *
 * - The designation list is narrowed to the chosen department's designations (once that department
 *   has been given some in Configure; until then it shows all, and says so).
 * - Changing the department clears a designation the new department does not offer, rather than
 *   leaving a pairing the server will refuse.
 * - Choosing a designation first fills in its department when it belongs to exactly one.
 * - An older record whose saved pairing no longer fits keeps its value visible and is flagged,
 *   instead of the designation silently appearing blank.
 *
 * The employee form uses the same hook with its own Formik controls; the rules are shared, not the
 * markup.
 */
export interface DepartmentDesignationValue {
    departmentId: string | null;
    designationId: string | null;
}

interface Props extends DepartmentDesignationValue {
    onChange: (next: DepartmentDesignationValue) => void;
    required?: boolean;
    disabled?: boolean;
}

export function DepartmentDesignationFields({ departmentId, designationId, onChange, required, disabled }: Props) {
    const id = useId();
    const dd = useDepartmentDesignations();

    const departmentOptions = dd.departments.map((d) => ({ value: d.id, label: d.name }));
    const designationOptions = dd.designationsFor(departmentId, designationId).map((d) => ({ value: d.id, label: d.role }));
    const { hint, error } = dd.designationHint(departmentId, designationId);
    const loadError = dd.isError ? 'Could not load departments and designations. Refresh to try again.' : undefined;
    const changeDepartment = (next: string | null) => {
        // Keep the designation only if the new department offers it.
        const keep = designationId && dd.isPairAllowed(next, designationId) ? designationId : null;
        onChange({ departmentId: next, designationId: keep });
    };

    const changeDesignation = (next: string | null) => {
        onChange({
            departmentId: departmentId ?? (next ? dd.onlyDepartmentOf(next) : null),
            designationId: next,
        });
    };

    return (
        <div className="grid gap-4 sm:grid-cols-2">
            <SearchSelect
                id={`${id}-department`}
                label="Department" required={required}
                value={departmentId}
                onValueChange={changeDepartment}
                options={departmentOptions}
                placeholder={dd.isLoading ? 'Loading…' : 'Choose a department'}
                disabled={disabled || dd.isLoading}
                error={loadError}
            />
            <SearchSelect
                id={`${id}-designation`}
                label="Designation" required={required}
                value={designationId}
                onValueChange={changeDesignation}
                options={designationOptions}
                placeholder={dd.isLoading ? 'Loading…' : 'Choose a designation'}
                disabled={disabled || dd.isLoading}
                error={disabled ? undefined : error}
                hint={hint}
            />
        </div>
    );
}

export default DepartmentDesignationFields;
