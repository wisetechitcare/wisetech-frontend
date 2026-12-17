import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { BrandHeader } from "@/ds/patterns/brand-header";
import { GlassDialog, WtEmptyState, WtField } from "@app/modules/common/components/ui";
import { queryKeys } from "@/lib/queryKeys";
import { getApplicants } from "@/services/recruitment";

interface Props {
    open: boolean;
    onClose: () => void;
    companyId?: string;
}

const DEBOUNCE_MS = 350;
const MIN_LEN = 2;

/**
 * Keyboard-accessible quick-search over the candidate pool.
 * Opened with Ctrl+K / ⌘K from anywhere inside RecruitmentMain.
 * Clicking a result navigates to the Candidates tab.
 */
const RecruitmentSearchDialog = ({ open, onClose, companyId }: Props) => {
    const navigate = useNavigate();

    const [input, setInput] = useState("");
    const [query, setQuery] = useState("");

    // Reset input whenever the dialog is closed or re-opened.
    useEffect(() => {
        if (!open) {
            setInput("");
            setQuery("");
        }
    }, [open]);

    // Debounce — one request per pause, not per keystroke.
    useEffect(() => {
        const t = setTimeout(() => setQuery(input.trim()), DEBOUNCE_MS);
        return () => clearTimeout(t);
    }, [input]);

    const enabled = query.length >= MIN_LEN;

    const { data, isLoading } = useQuery({
        queryKey: queryKeys.recruitment.applicants(query, companyId ?? ""),
        queryFn: () => getApplicants(query, companyId),
        enabled,
    });

    const results = data?.items ?? [];

    const handleSelect = () => {
        navigate("/recruitment/candidates");
        onClose();
    };

    return (
        <GlassDialog
            open={open}
            onClose={onClose}
            maxWidth="sm"
            header={
                <BrandHeader
                    title="Search Candidates"
                    subtitle="Name, email or phone"
                />
            }
        >
            <div className="px-6 pb-6 pt-3">
                <WtField
                    label="Name, email or phone"
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    autoFocus
                    fullWidth
                />

                {!enabled && (
                    <p className="mt-4 text-sm text-muted-foreground text-center">
                        Type at least 2 characters to search
                    </p>
                )}

                {enabled && isLoading && (
                    <p className="mt-4 text-sm text-muted-foreground text-center">
                        Searching…
                    </p>
                )}

                {enabled && !isLoading && results.length === 0 && (
                    <div className="mt-2">
                        <WtEmptyState
                            icon="user-search"
                            title="No candidates found"
                            hint={`No results for "${query}"`}
                            dense
                        />
                    </div>
                )}

                {results.length > 0 && (
                    <div className="mt-3 flex flex-col gap-1">
                        {results.map((a) => (
                            <button
                                key={a.id}
                                type="button"
                                onClick={handleSelect}
                                className="w-full cursor-pointer rounded-md px-3 py-2 text-left hover:bg-accent focus:bg-accent focus:outline-none"
                            >
                                <p className="text-sm font-semibold">
                                    {a.firstName}{a.lastName ? ` ${a.lastName}` : ""}
                                </p>
                                {(a.currentTitle || a.currentEmployer || a.currentLocation) && (
                                    <p className="text-xs text-muted-foreground">
                                        {[a.currentTitle, a.currentEmployer, a.currentLocation]
                                            .filter(Boolean)
                                            .join(" · ")}
                                    </p>
                                )}
                            </button>
                        ))}
                    </div>
                )}
            </div>
        </GlassDialog>
    );
};

export default RecruitmentSearchDialog;
