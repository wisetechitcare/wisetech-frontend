import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Option } from '@models/dropdown';
import { fetchAllReimbursementTypesFromDb } from '@utils/statistics';
import { getAllCompanyTypes } from '@services/companies';
import {
    getAllProjectStatuses,
    getReimbursementOptionFacets,
    searchReimbursementCompanies,
    searchReimbursementProjects,
    type ReimbursementCompanyRow,
    type ReimbursementOptionFacets,
    type ReimbursementProjectRow,
} from '@services/projects';
import { useServerSearch } from '@/ds/hooks/use-server-search';

/**
 * Everything the expense form needs to populate and cascade its dropdowns.
 *
 * This logic existed three times — in the direct form, the drafts form and the edit modal — roughly 180 lines
 * apiece, and had drifted. It is a hook rather than a component because the forms' BEHAVIOUR is identical while
 * their layout is not.
 *
 * PROJECTS AND COMPANIES ARE SEARCHED, NOT DOWNLOADED. A large tenant has thousands of projects; the form used to
 * fetch all of them (and every File Location company) on open and filter in the browser. Now the small things
 * load once — categories, company types, statuses, and which types/statuses are in use ("facets", cached on the
 * server per org family) — and the two big lists are one typed-ahead page at a time, narrowed by the type /
 * company / status already chosen.
 */

type SetFieldValue = (field: string, value: unknown) => void;

const scopeKey = (typeId?: string | null, companyId?: string | null) => `${typeId ?? ''}|${companyId ?? ''}`;
const projectLabel = (p: ReimbursementProjectRow) => (p.projectPrefix ? `${p.projectPrefix} - ${p.title}` : (p.title ?? p.id));

export interface ReimbursementFormLookups {
    /** Expense categories, carrying their caps and requiresLocation flag. */
    reimbursementOptions: Option[];
    /** Company types that are actually used as a project's File Location. */
    companyTypeOptions: Option[];
    /** One page of companies under the selected type (matching what was typed), plus the chosen one. */
    filteredCompanies: ReimbursementCompanyRow[];
    /** One page of projects matching what was typed and the type/company/status chosen, plus the chosen one. */
    projectOptions: Option[];
    /** The first load (categories, types, statuses) has not finished. */
    projectsLoading: boolean;
    /** Statuses present among the projects the type/company selection leaves visible. */
    projectStatusOptions: Option[];

    /** Type-ahead for the Project field (`SearchSelect` `onSearch` / `loading` / `hasMore`). */
    searchProjects: (query: string) => void;
    projectsSearching: boolean;
    projectsHasMore: boolean;
    /** Type-ahead for the Company name field. */
    searchCompanies: (query: string) => void;
    companiesSearching: boolean;
    companiesHasMore: boolean;

    selectedReimbursementFor: Option | null;
    selectedClientType: Option | null;
    selectedClientCompany: Option | null;
    selectedProject: Option | null;
    selectedProjectStatus: Option | null;

    handleCategoryChange: (option: Option | null, setFieldValue: SetFieldValue) => void;
    handleClientTypeChange: (option: Option | null, setFieldValue: SetFieldValue) => void;
    handleClientCompanyChange: (option: Option | null, setFieldValue: SetFieldValue) => void;
    handleProjectChange: (option: Option | null, setFieldValue: SetFieldValue) => void;
    /** Narrows the project list. Purely a filter — it is not part of the saved record. */
    handleProjectStatusChange: (option: Option | null) => void;
    /** Clears every selection — for "add another" after a save. */
    reset: () => void;
}

/** The record being edited, when there is one. Its saved selections are restored on load. */
export interface LookupSeed {
    reimbursementTypeId?: string | null;
    clientTypeId?: string | null;
    clientCompanyId?: string | null;
    projectId?: string | null;
    leadId?: string | null;
}

/**
 * @param enabled  Load only once the form is actually shown. The dialog is mounted closed on every page that can
 *                 add an expense; nothing is fetched until it opens. Loads once, on the first enabled render.
 */
export function useReimbursementFormLookups(seed?: LookupSeed | null, enabled = true): ReimbursementFormLookups {
    const [reimbursementOptions, setReimbursementOptions] = useState<Option[]>([]);
    const [allCompanyTypeOptions, setAllCompanyTypeOptions] = useState<Option[]>([]);
    const [allStatuses, setAllStatuses] = useState<{ id: string; name: string }[]>([]);
    const [facets, setFacets] = useState<{ key: string; data: ReimbursementOptionFacets } | null>(null);
    const [projectsLoading, setProjectsLoading] = useState<boolean>(true);

    const [selectedReimbursementFor, setSelectedReimbursementFor] = useState<Option | null>(null);
    const [selectedClientType, setSelectedClientType] = useState<Option | null>(null);
    const [selectedClientCompany, setSelectedClientCompany] = useState<Option | null>(null);
    const [selectedProject, setSelectedProject] = useState<Option | null>(null);
    const [selectedProjectStatus, setSelectedProjectStatus] = useState<Option | null>(null);

    // Every project row the form has seen, by id — the reverse autofill (project → type / company / status)
    // reads the chosen project's File Location from here, since the full list no longer exists in memory.
    const projectRows = useRef<Map<string, ReimbursementProjectRow>>(new Map());

    const seedTypeId = seed?.clientTypeId ?? null;
    const seedCategoryId = seed?.reimbursementTypeId ?? null;
    const seedCompanyId = seed?.clientCompanyId ?? null;
    const typeId = selectedClientType?.value ?? null;
    const companyId = selectedClientCompany?.value ?? null;
    const statusId = selectedProjectStatus?.value ?? null;

    const projectSearch = useServerSearch<ReimbursementProjectRow>(async (q, signal) => {
        const page = await searchReimbursementProjects(
            { q, companyId: companyId ?? undefined, companyTypeId: typeId ?? undefined, statusId: statusId ?? undefined },
            signal,
        );
        page.projects.forEach((p) => projectRows.current.set(p.id, p));
        return { items: page.projects, hasMore: page.hasMore };
    });
    const companySearch = useServerSearch<ReimbursementCompanyRow>(async (q, signal) => {
        const page = await searchReimbursementCompanies({ q, companyTypeId: typeId ?? undefined }, signal);
        return { items: page.companies, hasMore: page.hasMore };
    });

    // ── Load once ─────────────────────────────────────────────────────────────
    // allSettled, so one failing lookup cannot blank the whole form — every dropdown that CAN load still loads.
    // Set only when results are APPLIED — a load cancelled mid-flight (closed early, or React's dev double-run of
    // effects) leaves it false, so the next enabled render loads again instead of being skipped.
    const [loaded, setLoaded] = useState<boolean>(false);
    useEffect(() => {
        if (!enabled || loaded) return;
        let cancelled = false;
        setProjectsLoading(true);

        Promise.allSettled([
            fetchAllReimbursementTypesFromDb(),
            getAllCompanyTypes(),
            getAllProjectStatuses(),
        ]).then((results) => {
            if (cancelled) return;
            setLoaded(true);
            const val = (r: PromiseSettledResult<any>) => (r.status === 'fulfilled' ? r.value : undefined);
            const [typesR, typeListR, statusesR] = results;

            const types: any[] = val(typesR) || [];
            setReimbursementOptions(
                types
                    .map((r) => ({
                        value: r.id,
                        label: r.type,
                        icon: r.icon,
                        amountLimit: r.amountLimit ?? null,
                        // Owned by the category config — the form no longer guesses From/To from the category name.
                        requiresLocation: r.requiresLocation ?? true,
                    }))
                    .sort((a, b) => a.label.localeCompare(b.label)),
            );

            setAllCompanyTypeOptions(
                ((val(typeListR)?.companyTypes) || [])
                    .map((ct: any) => ({ value: ct.id, label: ct.name }))
                    .sort((a: Option, b: Option) => a.label.localeCompare(b.label)),
            );

            const statuses: any[] = val(statusesR)?.projectStatuses || [];
            setAllStatuses(
                statuses.filter((s) => s?.id && s?.name).map((s) => ({ id: s.id, name: String(s.name).trim() })),
            );
        }).finally(() => { if (!cancelled) setProjectsLoading(false); });

        return () => { cancelled = true; };
    }, [enabled, loaded]);

    // ── Facets: which company types / statuses are in use, for the scope chosen so far ──────────────────────────
    const currentScope = scopeKey(typeId, companyId);
    useEffect(() => {
        if (!enabled || !loaded) return;
        const ctrl = new AbortController();
        getReimbursementOptionFacets({ companyTypeId: typeId ?? undefined, companyId: companyId ?? undefined }, ctrl.signal)
            .then((data) => { if (!ctrl.signal.aborted) setFacets({ key: currentScope, data }); })
            .catch(() => { /* the dropdowns stay as they were; the fields still work */ });
        return () => ctrl.abort();
    }, [enabled, loaded, typeId, companyId, currentScope]);

    const companyTypeOptions = useMemo(
        () => {
            const used = new Set(facets?.data.companyTypeIds ?? []);
            return allCompanyTypeOptions.filter((t) => used.has(String(t.value)));
        },
        [allCompanyTypeOptions, facets],
    );

    const projectStatusOptions = useMemo(
        () => {
            const present = new Set(facets?.data.statusIds ?? []);
            return allStatuses
                .filter((s) => present.has(s.id))
                .map((s) => ({ value: s.id, label: s.name }))
                .sort((a, b) => a.label.localeCompare(b.label));
        },
        [allStatuses, facets],
    );

    // A status chosen under one company may not exist under the next. Drop it rather than leaving a filter applied
    // that the user can see no way to satisfy — but only judged against facets computed for THIS scope, so a status
    // just autofilled from a project is not cleared by the previous scope's list while the new one is in flight.
    useEffect(() => {
        if (!selectedProjectStatus || facets?.key !== currentScope) return;
        if (!projectStatusOptions.some((o) => o.value === selectedProjectStatus.value)) {
            setSelectedProjectStatus(null);
        }
    }, [projectStatusOptions, selectedProjectStatus, facets, currentScope]);

    // ── Pages: first page of each list, and again whenever the scope around it changes ──────────────────────────
    // `load` reads the current filters through a ref, so the filters are listed here only to re-run it.
    const loadProjects = projectSearch.load;
    useEffect(() => {
        if (!enabled || !loaded) return;
        loadProjects('');
    }, [enabled, loaded, typeId, companyId, statusId, loadProjects]);

    const loadCompanies = companySearch.load;
    const clearCompanies = companySearch.clear;
    useEffect(() => {
        if (!enabled || !loaded) return;
        if (typeId) loadCompanies('');
        else clearCompanies();
    }, [enabled, loaded, typeId, loadCompanies, clearCompanies]);

    // ── Restore a saved record's selections once the lookups have loaded ──────
    // Lead-as-master: a saved row carries leadId; the picker speaks in project ids.
    const seedProjectId = seed?.leadId || seed?.projectId || null;

    useEffect(() => {
        if (!loaded) return;
        if (seedCategoryId && reimbursementOptions.length > 0) {
            setSelectedReimbursementFor(reimbursementOptions.find((o) => o.value === seedCategoryId) ?? null);
        }
        if (seedTypeId) {
            // Resolved against the FULL type list, not the in-use one, so editing an older record never shows a blank Type.
            setSelectedClientType(allCompanyTypeOptions.find((c) => c.value === seedTypeId) ?? null);
        }
    }, [seedCategoryId, seedTypeId, loaded, allCompanyTypeOptions, reimbursementOptions]);

    useEffect(() => {
        if (!seedCompanyId || !loaded) return;
        const ctrl = new AbortController();
        searchReimbursementCompanies({ ids: [seedCompanyId] }, ctrl.signal)
            .then(({ companies }) => {
                const match = companies[0];
                if (match && !ctrl.signal.aborted) setSelectedClientCompany({ value: match.id, label: match.companyName });
            })
            .catch(() => { /* leave the company blank rather than block editing */ });
        return () => ctrl.abort();
    }, [seedCompanyId, loaded]);

    useEffect(() => {
        if (!seedProjectId || !loaded) return;
        const ctrl = new AbortController();
        searchReimbursementProjects({ ids: [seedProjectId] }, ctrl.signal)
            .then(({ projects }) => {
                const match = projects[0];
                if (!match || ctrl.signal.aborted) return;
                projectRows.current.set(match.id, match);
                setSelectedProject({ value: match.id, label: projectLabel(match) });
            })
            .catch(() => { /* leave the project blank rather than block editing */ });
        return () => ctrl.abort();
    }, [seedProjectId, loaded]);

    // ── Options handed to the fields: the page, plus the chosen item so it never vanishes from its own list ─────
    const projectOptions = useMemo<Option[]>(() => {
        const opts: Option[] = projectSearch.items.map((p) => ({ value: p.id, label: projectLabel(p) }));
        return selectedProject && !opts.some((o) => o.value === selectedProject.value)
            ? [selectedProject, ...opts]
            : opts;
    }, [projectSearch.items, selectedProject]);

    const filteredCompanies = useMemo<ReimbursementCompanyRow[]>(() => {
        const rows = companySearch.items;
        return selectedClientCompany && !rows.some((c) => c.id === selectedClientCompany.value)
            ? [{ id: String(selectedClientCompany.value), companyName: selectedClientCompany.label, companyTypeId: typeId }, ...rows]
            : rows;
    }, [companySearch.items, selectedClientCompany, typeId]);

    // ── Cascade ───────────────────────────────────────────────────────────────

    const handleCategoryChange = useCallback((option: Option | null, setFieldValue: SetFieldValue) => {
        setSelectedReimbursementFor(option);
        setFieldValue('reimbursementTypeId', option?.value || '');
    }, []);

    const handleClientTypeChange = useCallback((option: Option | null, setFieldValue: SetFieldValue) => {
        setSelectedClientType(option);
        setFieldValue('clientTypeId', option?.value || '');
        setSelectedClientCompany(null);
        setFieldValue('clientCompanyId', '');
        setSelectedProject(null);
        setFieldValue('projectId', '');
    }, []);

    const handleClientCompanyChange = useCallback((option: Option | null, setFieldValue: SetFieldValue) => {
        setSelectedClientCompany(option);
        setFieldValue('clientCompanyId', option?.value || '');
        // The project page reloads for the new company.
        setSelectedProject(null);
        setFieldValue('projectId', '');
    }, []);

    /**
     * Status is a VIEW filter, not part of the record — it sets no Formik field. Changing it clears the chosen
     * project when that project is not in the new status, because a selection invisible in its own dropdown is how
     * you submit something you cannot see.
     */
    const handleProjectStatusChange = useCallback((option: Option | null) => {
        setSelectedProjectStatus(option);
        setSelectedProject((prev) => {
            if (!prev || !option) return prev;
            return projectRows.current.get(String(prev.value))?.status?.id === option.value ? prev : null;
        });
    }, []);

    /**
     * Reverse autofill: picking a project backfills its company type and company from the project's File
     * Location, so the two directions agree however the user got there.
     */
    const handleProjectChange = useCallback((option: Option | null, setFieldValue: SetFieldValue) => {
        setSelectedProject(option);
        setFieldValue('projectId', option?.value || '');
        if (!option?.value) return;

        const project = projectRows.current.get(String(option.value));
        if (!project) return;

        if (project.fileLocationCompanyType) {
            const typeMatch = allCompanyTypeOptions.find((t) => t.value === project.fileLocationCompanyType);
            if (typeMatch) {
                setSelectedClientType(typeMatch);
                setFieldValue('clientTypeId', typeMatch.value);
            }
        }
        if (project.fileLocationCompany) {
            // Only the id travels with the project; its name is one small lookup away.
            const companyIdToFill = project.fileLocationCompany;
            searchReimbursementCompanies({ ids: [companyIdToFill] })
                .then(({ companies }) => {
                    const match = companies[0];
                    if (!match) return;
                    setSelectedClientCompany({ value: match.id, label: match.companyName });
                    setFieldValue('clientCompanyId', match.id);
                })
                .catch(() => { /* the project is still selected; the company just stays as it was */ });
        }
        // The status filter follows too, so the dropdowns describe the project that is actually selected
        // instead of contradicting it.
        if (project.status?.id && project.status?.name) {
            setSelectedProjectStatus({ value: project.status.id, label: project.status.name });
        }
    }, [allCompanyTypeOptions]);

    const reset = useCallback(() => {
        setSelectedReimbursementFor(null);
        setSelectedClientType(null);
        setSelectedClientCompany(null);
        setSelectedProject(null);
        setSelectedProjectStatus(null);
    }, []);

    return useMemo(() => ({
        reimbursementOptions, companyTypeOptions, filteredCompanies, projectOptions, projectsLoading,
        projectStatusOptions,
        searchProjects: projectSearch.search, projectsSearching: projectSearch.loading, projectsHasMore: projectSearch.hasMore,
        searchCompanies: companySearch.search, companiesSearching: companySearch.loading, companiesHasMore: companySearch.hasMore,
        selectedReimbursementFor, selectedClientType, selectedClientCompany, selectedProject,
        selectedProjectStatus,
        handleCategoryChange, handleClientTypeChange, handleClientCompanyChange, handleProjectChange,
        handleProjectStatusChange,
        reset,
    }), [
        reimbursementOptions, companyTypeOptions, filteredCompanies, projectOptions, projectsLoading,
        projectStatusOptions,
        projectSearch.search, projectSearch.loading, projectSearch.hasMore,
        companySearch.search, companySearch.loading, companySearch.hasMore,
        selectedReimbursementFor, selectedClientType, selectedClientCompany, selectedProject,
        selectedProjectStatus,
        handleCategoryChange, handleClientTypeChange, handleClientCompanyChange, handleProjectChange,
        handleProjectStatusChange, reset,
    ]);
}
