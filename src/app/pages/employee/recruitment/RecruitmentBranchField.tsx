import { useId } from "react";
import { SearchSelect } from "@/ds/patterns/search-select";
import { useRecruitmentBranches } from "@/hooks/useRecruitmentBranches";

/**
 * The Branch field on a requisition or an offer.
 *
 * One component for both forms, because the branch is what decides the currency of every
 * salary on the record, and two copies would disagree about labels, the empty state or what
 * "no branch" means. Currency is shown on the CTC fields, not repeated as a hint under Branch.
 * The company is part of the name only when the list spans orgs.
 *
 * Pass `companyId` from the recruitment org filter so the list matches the board you are on
 * (Audit M15). Without it, every family branch appears.
 */
interface Props {
    value: string | null | undefined;
    onChange: (branchId: string) => void;
    required?: boolean;
    /** Read-only, e.g. on a record whose terms are frozen. */
    disabled?: boolean;
    /** A server or form message under the field. */
    error?: string;
    /**
     * Narrow the offered branches to one organization — the shell's organization filter.
     *
     * Without it a user working inside one sub-org was offered every other org's branches, and
     * picking one silently set the record's currency from a company they were not looking at.
     * The branch the record ALREADY has stays listed either way, so an existing record does not
     * lose its own value from its own field. Audit M15.
     */
    companyId?: string;
}

export const RecruitmentBranchField = ({ value, onChange, required, disabled, error, companyId }: Props) => {
    const id = useId();
    const { branches, byId, isLoading, isError, spansOrgs } = useRecruitmentBranches({ companyId, keepId: value });
    const selected = value ? byId.get(value) : undefined;

    const options = branches.map((b) => ({
        value: b.id,
        // Company only when the list spans orgs (disambiguates "Head Office").
        label: spansOrgs && b.companyName ? `${b.name} · ${b.companyName}` : b.name,
    }));

    const message = error
        ?? (isError ? "Could not load branches. Refresh to try again." : undefined)
        ?? (!isLoading && !branches.length ? "No active branches yet — add one under Company › Branches first." : undefined);

    return (
        <SearchSelect
            id={id}
            label="Branch"
            required={required}
            clearable={false}
            value={selected ? selected.id : null}
            onValueChange={(v) => { if (v) onChange(v); }}
            options={options}
            // A locked record with no branch says so, rather than inviting a choice it will not accept.
            placeholder={isLoading ? "Loading branches…" : disabled ? "Not set" : "Choose a branch"}
            disabled={disabled || isLoading || isError || !branches.length}
            error={message}
        />
    );
};

export default RecruitmentBranchField;
