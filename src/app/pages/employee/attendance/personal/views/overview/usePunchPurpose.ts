import { useCallback, useEffect, useMemo, useState } from 'react';
import { PunchPurposeType } from '@constants/attendance';
import type { SavedPunchPurpose } from '@models/employee';
import { searchPunchPurposeOptions } from '@services/attendancePurpose';
import { useServerSearch } from '@/ds/hooks/use-server-search';
import {
    isReferenced,
    purposeFromSaved,
    purposePayload,
    purposeProblem,
    withType,
    type PunchPurposeValue,
} from '@utils/punchPurpose';

/**
 * The purpose of an On-site or Hybrid punch while the punch screen is open: what the person has chosen,
 * what is still missing, the projects or leads they may pick from, and the fields the punch sends.
 *
 * `required` is whether this punch asks for a purpose at all (On-site and Hybrid do, Office does not).
 * The saved purpose (from the day's status) shows until the person changes something; their choice then
 * wins. Picking a different kind clears the record chosen for the old one, and the list for the new kind
 * is fetched fresh, so a stale project can never be sent under Lead.
 */
export function usePunchPurpose(required: boolean) {
    const [saved, setSaved] = useState<SavedPunchPurpose | null>(null);
    const [draft, setDraft] = useState<PunchPurposeValue | null>(null);
    /** The person pressed the button with something missing: only then do the fields turn red. */
    const [attempted, setAttempted] = useState<boolean>(false);
    const [query, setQuery] = useState<string>('');
    const [loadFailed, setLoadFailed] = useState<boolean>(false);

    const value = useMemo(() => draft ?? purposeFromSaved(saved), [draft, saved]);
    const referencedType = isReferenced(value.type) ? value.type : null;

    const search = useServerSearch<{ value: string; label: string }>(async (q, signal) => {
        if (!referencedType) return { items: [], hasMore: false };
        try {
            const page = await searchPunchPurposeOptions(referencedType, q, signal);
            setLoadFailed(false);
            return { items: page.options.map((o) => ({ value: o.id, label: o.label })), hasMore: page.hasMore };
        } catch (error) {
            if (!signal.aborted) setLoadFailed(true);
            throw error;
        }
    });
    const { load, clear } = search;

    // The first page for the chosen kind, and a clean list when the kind goes away.
    useEffect(() => {
        setQuery('');
        setLoadFailed(false);
        if (required && referencedType) load('');
        else clear();
    }, [required, referencedType, load, clear]);

    const update = useCallback((next: (current: PunchPurposeValue) => PunchPurposeValue) => {
        setDraft((current) => next(current ?? purposeFromSaved(saved)));
    }, [saved]);

    const problem = required ? purposeProblem(value) : null;

    return {
        value,
        /** What the screen shows as wrong, once a punch has been attempted. */
        shownProblem: attempted ? problem : null,
        /** True when the punch may go ahead. Marks the problem as shown when it may not. */
        check: (): boolean => {
            if (!problem) return true;
            setAttempted(true);
            return false;
        },
        /** What a check-in or check-out sends. */
        payload: required ? purposePayload(value) : {},
        setSaved,
        setType: (type: PunchPurposeType) => update((current) => withType(current, type)),
        setRecord: (leadId: string | null, label: string | null) => update((current) => ({ ...current, leadId, label })),
        setNote: (note: string) => update((current) => ({ ...current, note })),
        options: search.items,
        hasMore: search.hasMore,
        loading: search.loading,
        loadFailed,
        query,
        onSearch: (q: string) => {
            setQuery(q);
            search.search(q);
        },
        retry: () => load(query),
    };
}
