import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useInfiniteQuery, useQuery, useMutation, useQueryClient, keepPreviousData } from "@tanstack/react-query";
import { Briefcase, RefreshCw, CloudUpload, FileText, CheckCircle2, ShieldOff, Pencil, Trash2, Plus, Eye, EyeOff, Info, Search, MapPin, BookOpen, X } from "lucide-react";
import { Badge } from '@/ds/ui/badge';
import { Card } from "@/ds/ui/card";
import { Spinner } from "@/ds/ui/spinner";
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "@/ds/ui/input-group";
import { AutoGrid } from "@/ds/patterns/auto-grid";
import { PageHeader } from "@/ds/patterns/page-header";
import { EmptyState } from "@/ds/patterns/empty-state";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/ds/ui/select";
import { Alert, AlertDescription } from "@/ds/ui/alert";
import { DataTable } from '@/ds/patterns/data-table';
import IconButton from "@/components/common/button/IconButton";
import { ButtonVariant } from "@/components/common/button/button-variants";
import {
    toast, confirmDialog,
    CardsListViewSwitch, type CardsListView,
} from "@app/modules/common/components/ui";
import Button from "@/components/common/button/Button";
import { ButtonSize } from "@/components/common/button/button-variants";

import { queryKeys } from "@/lib/queryKeys";
import { useRememberedChoice } from "@/hooks/useRememberedChoice";
import { COPY } from "./terms";
import { formatDate } from "@utils/dateFormats";
import { formatCurrencyCompact } from "@utils/currency";
import { apiErrorMessage } from "@utils/apiError";
import { canDelete, canSection } from "@utils/can";
import { useOrgScope } from "@/hooks/useOrgScope";
import {
    getApplicants, getApplicantById, updateApplicant, archiveApplicant, getApplicantSources, uploadApplicantResume,
    type Applicant, type ApplicantSource, type OrgScoped,
} from "@services/recruitment";
import { AddToRoleDialog } from "./AddToRoleDialog";
import { candidateColumns, experienceLabel, fullName } from "./candidateColumns";

/** Wait this long after the last keystroke before searching — one request per pause, not per letter. */
const SEARCH_DEBOUNCE_MS = 300;

/**
 * Candidates — the applicant directory (Recruitment › Candidates).
 *
 * Soft archive moves them to the Archive tab (restore / hard delete there). Blacklist stays a
 * separate flag for future applications. DPDP erase remains manage-only on the API.
 */
/** Columns the page toolbar already filters. */
const TOOLBAR_FILTERED = new Set(["source", "experience", "location"]);

const EXPERIENCE_OPTIONS = [
    { value: "0", label: "Any experience" },
    { value: "12", label: "1+ year" },
    { value: "24", label: "2+ years" },
    { value: "36", label: "3+ years" },
    { value: "60", label: "5+ years" },
    { value: "84", label: "7+ years" },
    { value: "120", label: "10+ years" },
];

const CandidatesView = ({ companyId }: OrgScoped) => {
    const canWrite = canSection("recruitment", "write");
    const canRemove = canDelete("recruitment");
    const navigate = useNavigate();
    const qc = useQueryClient();
    // Labels only — shell already owns the filter; we resolve write-company names for R3 badges.
    const { selectOptions: orgOptions } = useOrgScope({ allLabel: "All organizations" });
    const orgName = (id?: string | null) =>
        (id && orgOptions.find((o) => o.value === id)?.label) || null;

    const [searchInput, setSearchInput] = useState("");
    const [search, setSearch] = useState("");
    useEffect(() => {
        const t = setTimeout(() => setSearch(searchInput.trim()), SEARCH_DEBOUNCE_MS);
        return () => clearTimeout(t);
    }, [searchInput]);

    // ── Filters ──────────────────────────────────────────────────────────────
    // sourceId: server-side (backend accepts this param directly)
    const [sourceId, setSourceId] = useState<string>("");
    // Experience-min, location, qualification: client-side over loaded pages.
    // Note: these only filter the already-loaded set; unloaded pages are not covered.
    const [minExpMonths, setMinExpMonths] = useState<number>(0);
    const [locationInput, setLocationInput] = useState("");
    const [locationFilter, setLocationFilter] = useState("");
    useEffect(() => {
        const t = setTimeout(() => setLocationFilter(locationInput.trim().toLowerCase()), SEARCH_DEBOUNCE_MS);
        return () => clearTimeout(t);
    }, [locationInput]);
    const [qualInput, setQualInput] = useState("");
    const [qualFilter, setQualFilter] = useState("");
    useEffect(() => {
        const t = setTimeout(() => setQualFilter(qualInput.trim().toLowerCase()), SEARCH_DEBOUNCE_MS);
        return () => clearTimeout(t);
    }, [qualInput]);

    const hasClientFilters = minExpMonths > 0 || locationFilter !== "" || qualFilter !== "";
    const hasAnyFilter = hasClientFilters || sourceId !== "" || searchInput !== "";
    const clearFilters = useCallback(() => {
        setSearchInput("");
        setSearch("");
        setSourceId("");
        setMinExpMonths(0);
        setLocationInput("");
        setLocationFilter("");
        setQualInput("");
        setQualFilter("");
    }, []);

    const [addToRole, setAddToRole] = useState<Applicant | null>(null);
    /** Cards or list — remembered like Pipeline / Roles / Adverts. */
    const [mode, setMode] = useRememberedChoice<CardsListView>(
        "recruitment:candidates-view", ["cards", "list"], "cards",
    );
    /** When on, names, photos and demographic-proxy fields are masked server-side. Session only. */
    const [blind, setBlind] = useState(false);

    // The server does the searching; sourceId and blind are also server-side. Key includes all so
    // React Query refetches when any changes. Cursor pages append via Load more.
    const {
        data: pages,
        isLoading,
        isFetching,
        isError,
        error,
        refetch,
        fetchNextPage,
        hasNextPage,
        isFetchingNextPage,
    } = useInfiniteQuery({
        queryKey: queryKeys.recruitment.applicants(search, companyId ?? "", false, sourceId, blind),
        queryFn: ({ pageParam }) => getApplicants(search || undefined, companyId, pageParam, { sourceId: sourceId || undefined, blind }),
        initialPageParam: undefined as string | undefined,
        getNextPageParam: (last) => last.nextCursor ?? undefined,
        placeholderData: keepPreviousData,
    });
    const allApplicants = useMemo(() => pages?.pages.flatMap((p) => p.items) ?? [], [pages]);

    // Client-side filters applied over the already-loaded pages (experience, location, qualification).
    // These only cover loaded pages; unloaded pages may contain more matches — the "Load more" banner
    // already tells users they are seeing a partial set.
    const applicants = useMemo(() => {
        let list = allApplicants;
        if (minExpMonths > 0) list = list.filter((a) => (a.totalExperienceMonths ?? 0) >= minExpMonths);
        if (locationFilter) list = list.filter((a) => a.currentLocation?.toLowerCase().includes(locationFilter));
        if (qualFilter) list = list.filter((a) => a.qualification?.toLowerCase().includes(qualFilter));
        return list;
    }, [allApplicants, minExpMonths, locationFilter, qualFilter]);
    /**
     * Family-wide board + per-org unique keys → same email can appear twice under sister orgs.
     * Surface the count when viewing All so recruiters know (360 R3). Full merge is a later tool.
     * Runs on all loaded data before client-side filters so the warning reflects the full set.
     */
    const duplicateIdentityCount = useMemo(() => {
        if (companyId) return 0;
        const emails = new Map<string, number>();
        const phones = new Map<string, number>();
        for (const a of allApplicants) {
            const em = a.email?.trim().toLowerCase();
            if (em) emails.set(em, (emails.get(em) ?? 0) + 1);
            const ph = a.phone?.replace(/\D/g, "");
            if (ph && ph.length >= 8) phones.set(ph, (phones.get(ph) ?? 0) + 1);
        }
        let n = 0;
        for (const c of emails.values()) if (c > 1) n += 1;
        for (const c of phones.values()) if (c > 1) n += 1;
        return n;
    }, [allApplicants, companyId]);
    const { data: sources = [] } = useQuery({
        queryKey: queryKeys.recruitment.applicantSources(),
        queryFn: getApplicantSources,
    });

    // Every recruitment list reads candidates — the board, the drill-downs, the candidate modal.
    const invalidate = () => qc.invalidateQueries({ queryKey: queryKeys.recruitment.all });

    // Resume upload from a card. One hidden input for the whole grid rather than one per tile.
    const fileInputRef = useRef<HTMLInputElement | null>(null);
    const [uploadFor, setUploadFor] = useState<Applicant | null>(null);
    const [uploadingId, setUploadingId] = useState<string | null>(null);

    const pickResume = (a: Applicant) => {
        setUploadFor(a);
        // Clearing the value first means picking the SAME file twice still fires onChange.
        if (fileInputRef.current) fileInputRef.current.value = "";
        fileInputRef.current?.click();
    };

    const onResumeChosen = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        const target = uploadFor;
        if (!file || !target) return;
        setUploadingId(target.id);
        try {
            await uploadApplicantResume(target.id, file);
            invalidate();
            toast({ icon: "success", title: `Resume attached to ${target.firstName}` });
        } catch (err) {
            // The server validates type, size and magic bytes; its reason tells HR what to do differently.
            toast({ icon: "error", title: apiErrorMessage(err, "Could not upload the resume") });
        } finally {
            setUploadingId(null);
            setUploadFor(null);
        }
    };

    /**
     * Open a resume through a FRESH signed link. The links in the list expire after five minutes, so a
     * page left open handed out dead links. The tab is opened on the click itself (before the request)
     * so a popup blocker does not treat it as unprompted.
     */
    const openResume = async (a: Applicant) => {
        const tab = window.open("about:blank", "_blank");
        try {
            const fresh = await getApplicantById(a.id);
            if (tab && fresh?.resumeS3Url) {
                tab.opener = null;
                tab.location.href = fresh.resumeS3Url;
            } else {
                tab?.close();
                toast({ icon: "error", title: "This resume could not be opened." });
            }
        } catch (err) {
            tab?.close();
            toast({ icon: "error", title: apiErrorMessage(err, "This resume could not be opened.") });
        }
    };

    const blacklistMut = useMutation({
        mutationFn: (vars: { id: string; isBlacklisted: boolean }) => updateApplicant(vars.id, { isBlacklisted: vars.isBlacklisted }),
        onSuccess: (_d, vars) => { toast({ icon: "success", title: vars.isBlacklisted ? "Candidate blacklisted" : "Removed from blacklist" }); invalidate(); },
        onError: (err) => toast({ icon: "error", title: apiErrorMessage(err, "Could not update the candidate") }),
    });

    const archiveMut = useMutation({
        mutationFn: (id: string) => archiveApplicant(id),
        onSuccess: () => { toast({ icon: "success", title: "Candidate archived" }); invalidate(); },
        onError: (err) => toast({ icon: "error", title: apiErrorMessage(err, "Could not archive the candidate") }),
    });

    const withShellOrg = (path: string) => {
        if (!companyId) return path;
        const sep = path.includes("?") ? "&" : "?";
        return `${path}${sep}companyId=${encodeURIComponent(companyId)}`;
    };

    const openEdit = (a: Applicant) => {
        navigate(withShellOrg(`/recruitment/candidates/${a.id}/edit`));
    };

    const startAdd = () => {
        navigate(withShellOrg("/recruitment/candidates/new"));
    };

    const toggleBlacklist = async (a: Applicant) => {
        if (a.isBlacklisted) { blacklistMut.mutate({ id: a.id, isBlacklisted: false }); return; }
        const ok = await confirmDialog({
            icon: "warning",
            title: `Blacklist ${fullName(a)}?`,
            text: "They stay on record (and in the audit trail) but are flagged for future applications.",
            confirmText: "Blacklist",
        });
        if (ok) blacklistMut.mutate({ id: a.id, isBlacklisted: true });
    };

    const archive = async (a: Applicant) => {
        const ok = await confirmDialog({
            icon: "warning",
            title: `Archive ${fullName(a)}?`,
            text: "They move to Archive with their active applications. Restore or permanently delete from the Archive tab.",
            confirmText: "Archive",
        });
        if (ok) archiveMut.mutate(a.id);
    };

    const sourceName = useMemo(
        () => (id?: string | null) => sources.find((s: ApplicantSource) => s.id === id)?.name ?? null,
        [sources],
    );

    /**
     * List actions stay a single non-wrapping icon row. "Added" lives in its own column;
     * Edit is the row click (same as Pipeline list) so it is not repeated here.
     */
    const listActions = (a: Applicant) => (
        <div
            className="flex items-center gap-1 flex-nowrap whitespace-nowrap"
            onClick={(e) => e.stopPropagation()}
        >
            {canWrite && (
                <IconButton icon={<Briefcase size={16} />} label="Add to a Role" variant={ButtonVariant.TINTED} size={ButtonSize.SM} tooltip onClick={() => setAddToRole(a)} />
            )}
            {canWrite && (
                <IconButton
                    icon={uploadingId === a.id ? <Spinner className="size-3.5" /> : (a.resumeS3Url ? <RefreshCw size={16} /> : <CloudUpload size={16} />)}
                    label={uploadingId === a.id ? "Uploading…" : a.resumeS3Url ? "Replace resume" : "Attach resume"}
                    variant={ButtonVariant.TINTED} size={ButtonSize.SM}
                    tooltip
                    disabled={uploadingId === a.id}
                    onClick={() => pickResume(a)}
                />
            )}
            {a.resumeS3Url ? (
                <IconButton
                    icon={<FileText size={16} />}
                    label={a.resumeFileName ? `Open resume — ${a.resumeFileName}` : "Open resume"}
                    variant={ButtonVariant.TINTED} size={ButtonSize.SM}
                    tooltip
                    onClick={() => openResume(a)}
                />
            ) : null}
            {canWrite && (
                <IconButton
                    icon={a.isBlacklisted ? <CheckCircle2 size={16} /> : <ShieldOff size={16} />}
                    label={a.isBlacklisted ? "Remove from blacklist" : "Blacklist"}
                    variant={ButtonVariant.TINTED} size={ButtonSize.SM} className={a.isBlacklisted ? "[--tint:var(--cta-success)]" : "[--tint:var(--cta-danger)]"}
                    tooltip
                    disabled={blacklistMut.isPending}
                    onClick={() => toggleBlacklist(a)}
                />
            )}
            {canRemove && (
                <IconButton
                    icon={<Trash2 size={16} />}
                    label="Archive"
                    variant={ButtonVariant.TINTED} size={ButtonSize.SM} className="[--tint:var(--cta-danger)]"
                    tooltip
                    disabled={archiveMut.isPending}
                    onClick={() => archive(a)}
                />
            )}
        </div>
    );

    /** Card footer: date + full action set (Edit stays visible — cards have no row-click). */
    const cardActions = (a: Applicant) => (
        <div className="flex flex-wrap items-center gap-1 w-full">
            <span className="text-[11.5px] font-semibold text-muted-foreground">
                Added {formatDate(a.createdAt)}
            </span>
            <div className="flex-1" />
            {canWrite && (
                <IconButton icon={<Briefcase size={16} />} label="Add to a Role" variant={ButtonVariant.TINTED} size={ButtonSize.SM} tooltip onClick={() => setAddToRole(a)} />
            )}
            {canWrite && (
                <IconButton
                    icon={uploadingId === a.id ? <Spinner className="size-3.5" /> : (a.resumeS3Url ? <RefreshCw size={16} /> : <CloudUpload size={16} />)}
                    label={uploadingId === a.id ? "Uploading…" : a.resumeS3Url ? "Replace resume" : "Attach resume"}
                    variant={ButtonVariant.TINTED} size={ButtonSize.SM}
                    tooltip
                    disabled={uploadingId === a.id}
                    onClick={() => pickResume(a)}
                />
            )}
            {a.resumeS3Url ? (
                <IconButton
                    icon={<FileText size={16} />}
                    label={a.resumeFileName ? `Open resume — ${a.resumeFileName}` : "Open resume"}
                    variant={ButtonVariant.TINTED} size={ButtonSize.SM}
                    tooltip
                    onClick={() => openResume(a)}
                />
            ) : null}
            {canWrite && (
                <IconButton icon={<Pencil size={16} />} label="Edit" variant={ButtonVariant.TINTED} size={ButtonSize.SM} tooltip onClick={() => openEdit(a)} />
            )}
            {canWrite && (
                <IconButton
                    icon={a.isBlacklisted ? <CheckCircle2 size={16} /> : <ShieldOff size={16} />}
                    label={a.isBlacklisted ? "Remove from blacklist" : "Blacklist"}
                    variant={ButtonVariant.TINTED} size={ButtonSize.SM} className={a.isBlacklisted ? "[--tint:var(--cta-success)]" : "[--tint:var(--cta-danger)]"}
                    tooltip
                    disabled={blacklistMut.isPending}
                    onClick={() => toggleBlacklist(a)}
                />
            )}
            {canRemove && (
                <IconButton
                    icon={<Trash2 size={16} />}
                    label="Archive"
                    variant={ButtonVariant.TINTED} size={ButtonSize.SM} className="[--tint:var(--cta-danger)]"
                    tooltip
                    disabled={archiveMut.isPending}
                    onClick={() => archive(a)}
                />
            )}
        </div>
    );

    const listColumns = useMemo(
        () => candidateColumns({
            orgName,
            sourceName,
            actions: listActions,
            omit: companyId ? ["org"] : undefined,
        // Source, experience and location are filtered by the toolbar above: one control per field.
        }).map((c) => (TOOLBAR_FILTERED.has(c.id ?? "") ? { ...c, enableColumnFilter: false } : c)),
        // eslint-disable-next-line react-hooks/exhaustive-deps -- actions use live mutators / upload state
        [companyId, sources, orgOptions, canWrite, canRemove, uploadingId, blacklistMut.isPending, archiveMut.isPending],
    );

    const listChrome = (
        <>
            {blind && (
                <div className="mb-3">
                    <Alert variant="info">
                        <EyeOff size={16} aria-hidden />
                        <AlertDescription>
                            Blind screening is on — names, photos and demographic-proxy fields are hidden.
                        </AlertDescription>
                    </Alert>
                </div>
            )}
            {duplicateIdentityCount > 0 && (
                <div className="mb-3">
                    <Alert variant="info">
                        <Info aria-hidden />
                        <AlertDescription>
                            {duplicateIdentityCount === 1
                                ? "One email or phone appears on more than one candidate card — usually the same person entered under two organizations. Filter by organization to tell them apart."
                                : `${duplicateIdentityCount} emails or phones appear on more than one candidate card — usually the same people entered under two organizations. Filter by organization to tell them apart.`}
                        </AlertDescription>
                    </Alert>
                </div>
            )}
            {hasNextPage && (
                <div className="mb-3">
                    <Alert variant="info">
                        <Info aria-hidden />
                        <AlertDescription>
                            Showing {applicants.length} candidates. More remain — load the next page,
                            or search by name, email, job title or employer.
                        </AlertDescription>
                    </Alert>
                    <div className="mt-2">
                        <Button
                            size={ButtonSize.SM}
                            disabled={isFetchingNextPage}
                            onClick={() => fetchNextPage()}
                        >
                            {isFetchingNextPage ? "Loading…" : "Load more"}
                        </Button>
                    </div>
                </div>
            )}
        </>
    );

    return (
        <div className="mx-auto max-w-[1600px] p-3 sm:p-4">
            {/* One hidden picker for the whole grid — see pickResume. accept is a hint only;
                the server re-validates type, extension and magic bytes before storing. */}
            <input ref={fileInputRef} type="file" accept=".pdf,.doc,.docx,application/pdf" hidden onChange={onResumeChosen} />
            <PageHeader
                title="Candidates"
                description="Everyone on record — search by name, email, job title or employer."
                actions={
                    <div className="flex flex-col sm:flex-row sm:items-center gap-2 w-full sm:w-auto">
                        <InputGroup className="w-full sm:w-[280px]">
                            <InputGroupAddon align="inline-start">
                                <Search size={16} />
                            </InputGroupAddon>
                            <InputGroupInput
                                value={searchInput}
                                onChange={(e) => setSearchInput(e.target.value)}
                                placeholder="Name, email, title or employer"
                                aria-label="Search Candidates"
                            />
                            {searchInput && (
                                <InputGroupAddon align="inline-end">
                                    <InputGroupButton size="icon-xs" onClick={() => setSearchInput("")} aria-label="Clear search">
                                        <X size={14} />
                                    </InputGroupButton>
                                </InputGroupAddon>
                            )}
                        </InputGroup>
                        <CardsListViewSwitch
                            ariaLabel="Candidates view"
                            value={mode}
                            onChange={setMode}
                        />
                        <IconButton
                            icon={blind ? <Eye size={16} /> : <EyeOff size={16} />}
                            label={blind ? "Disable blind screening" : "Enable blind screening"}
                            variant={blind ? ButtonVariant.TINTED : ButtonVariant.GHOST}
                            tooltip
                            onClick={() => setBlind((v) => !v)}
                            style={blind ? { "--tint": "var(--primary)" } as React.CSSProperties : undefined}
                        />
                        {canWrite && (
                            <Button size={ButtonSize.SM} startIcon={<Plus size={16} />} onClick={startAdd}>
                                Add Candidate
                            </Button>
                        )}
                    </div>
                }
            />

            {/* Refreshing a search keeps the last results readable; this line says it is updating. */}
            <div className="h-[3px] mb-2">
                {isFetching && !isLoading && (
                    <div className="h-full animate-pulse rounded-full bg-primary/60" aria-label="Updating" />
                )}
            </div>

            {/* ── Filter bar ───────────────────────────────────────────────────────────
                Source is server-side (backend accepts ?sourceId); experience, location
                and qualification are client-side over already-loaded pages.             */}
            <div className="mb-4">
                <div className="flex flex-col sm:flex-row flex-wrap items-start sm:items-center gap-2">
                    {/* Source — server-side: changing this triggers a fresh API request */}
                    <Select items={[{ value: "__all__", label: "All sources" }, ...sources.map((s) => ({ value: s.id, label: s.name }))]} value={sourceId || "__all__"} onValueChange={(v) => setSourceId(v === "__all__" ? "" : (v ?? ""))}>
                        <SelectTrigger className="h-9 w-[180px] text-[13px]" aria-label="Filter by source">
                            <SelectValue placeholder="All sources" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="__all__">All sources</SelectItem>
                            {sources.map((s) => (
                                <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>
                            ))}
                        </SelectContent>
                    </Select>

                    {/* Min experience — client-side */}
                    <Select items={EXPERIENCE_OPTIONS} value={String(minExpMonths)} onValueChange={(v) => setMinExpMonths(Number(v))}>
                        <SelectTrigger className="h-9 w-[160px] text-[13px]" aria-label="Filter by minimum experience">
                            <SelectValue placeholder="Any experience" />
                        </SelectTrigger>
                        <SelectContent>
                            {EXPERIENCE_OPTIONS.map((o) => (
                                <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                            ))}
                        </SelectContent>
                    </Select>

                    {/* Location — client-side text filter */}
                    <InputGroup className="w-full sm:w-[180px] h-9">
                        <InputGroupAddon align="inline-start">
                            <MapPin size={16} />
                        </InputGroupAddon>
                        <InputGroupInput
                            value={locationInput}
                            onChange={(e) => setLocationInput(e.target.value)}
                            placeholder="Filter by location"
                            aria-label="Filter by location"
                        />
                        {locationInput && (
                            <InputGroupAddon align="inline-end">
                                <InputGroupButton size="icon-xs" onClick={() => setLocationInput("")} aria-label="Clear location filter">
                                    <X size={14} />
                                </InputGroupButton>
                            </InputGroupAddon>
                        )}
                    </InputGroup>

                    {/* Qualification — client-side text filter */}
                    <InputGroup className="w-full sm:w-[200px] h-9">
                        <InputGroupAddon align="inline-start">
                            <BookOpen size={16} />
                        </InputGroupAddon>
                        <InputGroupInput
                            value={qualInput}
                            onChange={(e) => setQualInput(e.target.value)}
                            placeholder="Filter by qualification"
                            aria-label="Filter by qualification"
                        />
                        {qualInput && (
                            <InputGroupAddon align="inline-end">
                                <InputGroupButton size="icon-xs" onClick={() => setQualInput("")} aria-label="Clear qualification filter">
                                    <X size={14} />
                                </InputGroupButton>
                            </InputGroupAddon>
                        )}
                    </InputGroup>

                    {hasAnyFilter && (
                        <Button size={ButtonSize.SM} variant={ButtonVariant.DESTRUCTIVE} onClick={clearFilters}>
                            Clear filters
                        </Button>
                    )}
                </div>
                {hasClientFilters && hasNextPage && (
                    <p className="mt-1.5 text-[11.5px] text-muted-foreground">
                        Client filters apply only to loaded candidates — load more pages to include the full set.
                    </p>
                )}
            </div>

            {isLoading ? (
                <div className="flex items-center justify-center py-12">
                    <Spinner className="size-7 text-primary" />
                </div>
            ) : isError ? (
                <EmptyState
                    variant="error"
                    title="Could not load candidates"
                    description={apiErrorMessage(error, "Check your connection and try again.")}
                    action={<Button size={ButtonSize.SM} onClick={() => refetch()}>Retry</Button>}
                />
            ) : applicants.length === 0 ? (
                // A failed search, active filters, and an empty list are three different problems.
                search || hasAnyFilter ? (
                    <EmptyState
                        variant="no-match"
                        title="No candidates match"
                        description={hasAnyFilter ? "Try clearing one or more filters, or search by a different term." : COPY.noSearchMatch(search).hint}
                        action={
                            <Button size={ButtonSize.SM} variant={ButtonVariant.DESTRUCTIVE} onClick={clearFilters}>
                                Clear filters
                            </Button>
                        }
                    />
                ) : (
                    <EmptyState
                        icon={<Briefcase size={24} />}
                        title={COPY.noCandidates.title}
                        description={COPY.noCandidates.hint}
                        action={canWrite ? (
                            <Button size={ButtonSize.SM} startIcon={<Plus size={16} />} onClick={startAdd}>
                                Add Candidate
                            </Button>
                        ) : undefined}
                    />
                )
            ) : (
                <>
                {listChrome}
                {mode === "list" ? (
                    <DataTable
                        caption="Recruitment Candidates"
                        columns={listColumns as any}
                        data={applicants}
                        getRowId={(r) => r.id}
                        loading={isLoading}
                        stateKey="recruitment.candidates"
                        groupableColumns={false}
                        selectable={canRemove}
                        selectionActions={(rows) => {
                            const selected = rows.map((r) => r.original);
                            return (
                                <Button
                                    size={ButtonSize.SM}
                                    variant={ButtonVariant.DESTRUCTIVE}
                                    disabled={archiveMut.isPending}
                                    onClick={async () => {
                                        const ok = await confirmDialog({
                                            icon: "warning",
                                            title: `Archive ${selected.length} candidates?`,
                                            text: "They move to Archive with their active applications. Restore or permanently delete from the Archive tab.",
                                            confirmText: "Archive",
                                        });
                                        if (!ok) return;
                                        await Promise.allSettled(selected.map((a) => archiveMut.mutateAsync(a.id)));
                                    }}
                                >
                                    Archive selected
                                </Button>
                            );
                        }}
                        onRowClick={canWrite ? (r) => openEdit(r) : undefined}
                        rowLabel={(r) => `${r.firstName ?? ""} ${r.lastName ?? ""}`.trim() || "Open candidate"}
                        // The page's own search asks the server, so it covers every candidate, not just this page.
                        searchable={false}
                    />
                ) : (
                <AutoGrid min={320}>
                    {applicants.map((a: Applicant) => {
                        const exp = experienceLabel(a.totalExperienceMonths);
                        const src = sourceName(a.sourceId);
                        const org = orgName(a.companyId);
                        // Phone-only candidates are the intake this form was built for; show whichever they have.
                        const contact = [a.email, a.phone].filter(Boolean).join(" · ");
                        return (
                            <Card key={a.id} variant="panel" className="h-full gap-2 p-3.5">
                                <div className="flex items-start gap-2 min-w-0">
                                    <div className="flex-1 min-w-0">
                                        <p className="font-bold text-[15px] leading-[1.3] break-words">
                                            {fullName(a)}
                                        </p>
                                        {org && !companyId && (
                                            <p className="text-xs text-muted-foreground mt-0.5">{org}</p>
                                        )}
                                        {contact && (
                                            <p className="text-xs text-muted-foreground break-words mt-0.5">
                                                {contact}
                                            </p>
                                        )}
                                    </div>
                                    {a.isBlacklisted && <Badge variant='danger'>Blacklisted</Badge>}
                                </div>

                                {(a.currentTitle || a.currentEmployer) && (
                                    <p className="text-[12.5px] text-muted-foreground leading-[1.45] break-words">
                                        {[a.currentTitle, a.currentEmployer].filter(Boolean).join(" · ")}
                                    </p>
                                )}

                                <div className="flex flex-wrap gap-1.5 mt-0.5">
                                    {exp && <Badge variant='neutral'>{exp}</Badge>}
                                    {a.expectedCtc != null && (
                                        <Badge variant='brand'>{`${formatCurrencyCompact(Number(a.expectedCtc))} expected`}</Badge>
                                    )}
                                    {a.noticePeriodDays != null && (
                                        <Badge variant={a.noticePeriodDays === 0 ? "success" : "neutral"}>{a.noticePeriodDays === 0 ? "Immediate joiner" : `${a.noticePeriodDays} days notice`}</Badge>
                                    )}
                                    {src && <Badge variant='indigo'>{src}</Badge>}
                                </div>

                                <div className="flex-1" />

                                <div className="pt-2 border-t border-border">
                                    {cardActions(a)}
                                </div>
                            </Card>
                        );
                    })}
                </AutoGrid>
                )}
                </>
            )}

            {addToRole && (
                <AddToRoleDialog
                    open
                    onClose={() => setAddToRole(null)}
                    applicantId={addToRole.id}
                    applicantName={fullName(addToRole)}
                    companyId={companyId}
                />
            )}
        </div>
    );
};

export default CandidatesView;
