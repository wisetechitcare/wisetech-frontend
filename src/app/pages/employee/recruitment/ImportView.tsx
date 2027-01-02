import { useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, XCircle } from "lucide-react";
import { DataTable, type ColumnDef } from '@/ds/patterns/data-table';
import { Badge } from '@/ds/ui/badge';
import { Card } from "@/ds/ui/card";
import { Spinner } from "@/ds/ui/spinner";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/ds/ui/select";
import { PageHeader } from "@/ds/patterns/page-header";

import { toast, confirmDialog } from "@app/modules/common/components/ui";
import Button from "@/components/common/button/Button";
import { ButtonSize } from "@/components/common/button/button-variants";
import { queryKeys } from "@/lib/queryKeys";
import { apiErrorMessage } from "@utils/apiError";
import { canSection } from "@utils/can";
import {
    previewTrackerImport, executeTrackerImport, getApplicationStatuses, getRequisitions,
    type ImportPreview, type ImportAnswers, type TrackerSheet, type ApplicationStatus,
} from "@services/recruitment";

/**
 * Bring the HR tracker into the system.
 *
 * Order matters: a candidate is joined to a requisition by POSITION NAME, so importing people
 * into an organization with no requisitions leaves every one of them attached to nothing. The
 * candidates step is therefore locked only while the organization has NO requisitions at all —
 * not "until requisitions were imported in this sitting", which locked out anyone who imported
 * them yesterday, created them by hand, or simply switched tabs.
 *
 * Nothing is written until Import is pressed. Preview re-runs on every answer, so the operator
 * sees the effect of a decision before committing to it.
 */

const SHEETS: { key: TrackerSheet; label: string; hint: string }[] = [
    { key: "requisitions", label: "1 · Requisitions", hint: "The openings candidates attach to. Import these first." },
    { key: "candidates", label: "2 · Candidates", hint: "People, their interviews and their outcomes." },
];

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

const rowName = (row: ImportPreview["preview"]["rows"][number]): string => {
    const a = row.mapped.applicant;
    if (a) return [a.firstName, a.lastName].filter(Boolean).join(" ") || "(unnamed)";
    return row.mapped.positionName || "(no position)";
};

/**
 * What a preview row looks like in the table. Defined once here rather than inline so the
 * candidate sheet and the requisition sheet are read the same way — they share this screen
 * and differ only in which fields are populated.
 */
type PreviewRow = ImportPreview["preview"]["rows"][number];

const previewColumns: ColumnDef<PreviewRow>[] = [
    {
        // Sorts on the BOOLEAN, so one click brings every blocked row together — which is
        // the question a preview exists to answer.
        accessorFn: (r) => (r.importable ? "Will import" : "Blocked"),
        id: "state",
        header: "State",
        size: 130,
        cell: ({ row }) => (
            <div className="flex items-center gap-1.5">
                <span className={row.original.importable ? "inline-flex text-emerald-600 dark:text-emerald-400" : "inline-flex text-red-500 dark:text-red-400"}>
                    {row.original.importable ? <CheckCircle2 size={18} /> : <XCircle size={18} />}
                </span>
                <span className="text-[12.5px]">{row.original.importable ? "Will import" : "Blocked"}</span>
            </div>
        ),
    },
    {
        accessorFn: (r) => rowName(r),
        id: "row",
        header: "Row",
        size: 220,
        cell: ({ row }) => (
            <div className="min-w-0">
                <p className="font-semibold text-[13px] break-words">{rowName(row.original)}</p>
                {row.original.mapped.sourceRef && (
                    <p className="text-[11.5px] text-muted-foreground/60">{row.original.mapped.sourceRef}</p>
                )}
            </div>
        ),
    },
    {
        accessorFn: (r) => {
            const position = r.mapped.application?.positionName ?? r.mapped.positionName ?? "—";
            const status = r.mapped.application?.statusName;
            return status ? `${position} · ${status}` : position;
        },
        id: "detail",
        header: "Detail",
        size: 220,
    },
    {
        // Searchable as text, so "not an email" finds every row with that problem.
        accessorFn: (r) => r.issues.map((i) => `${i.field}: ${i.message}`).join(" · ") || "—",
        id: "issues",
        header: "Issues",
        size: 420,
        cell: ({ row }) =>
            row.original.issues.length === 0 ? (
                <span className="text-[12.5px] text-muted-foreground/60">—</span>
            ) : (
                <div className="flex flex-col gap-0.5">
                    {row.original.issues.map((issue, j) => (
                        <p key={j} className={`text-[12.5px] ${issue.level === "error" ? "text-red-500 dark:text-red-400" : "text-amber-600 dark:text-amber-400"}`}>
                            {issue.field}: {issue.message}
                        </p>
                    ))}
                </div>
            ),
    },
];

/** A preview request: the file travels WITH the request, never read back from state. */
interface PreviewVars { file: File; sheet: TrackerSheet; answers: ImportAnswers }

/** One question the importer cannot answer alone: a label on the left, a choice on the right. Stacks on a phone. */
const QuestionRow = ({ label, meta, children }: { label: string; meta?: string; children: React.ReactNode }) => (
    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-1.5 sm:gap-3">
        <p className="flex-1 text-[13.5px] min-w-0 break-words">
            {label}
            {meta && <span className="ml-1.5 text-xs text-muted-foreground/60">{meta}</span>}
        </p>
        <div className="w-full sm:w-[260px] flex-shrink-0">{children}</div>
    </div>
);

const ImportView = () => {
    const canWrite = canSection("recruitment", "write");
    const qc = useQueryClient();
    const fileRef = useRef<HTMLInputElement | null>(null);

    const [sheet, setSheet] = useState<TrackerSheet>("requisitions");
    const [file, setFile] = useState<File | null>(null);
    const [preview, setPreview] = useState<ImportPreview | null>(null);
    const [answers, setAnswers] = useState<ImportAnswers>({});

    // Stages, so an unrecognised sheet word can be pointed at one.
    const { data: statuses = [] } = useQuery({
        queryKey: queryKeys.recruitment.applicationStatuses(),
        queryFn: getApplicationStatuses,
    });
    // Whether the organization has any requisition to attach candidates to — however it got there.
    const { data: requisitions = [], isLoading: requisitionsLoading } = useQuery({
        queryKey: queryKeys.recruitment.requisitions(""),
        queryFn: () => getRequisitions(),
    });

    // The file, sheet and answers are passed INTO the mutation. Reading them from component state
    // inside `mutationFn` sent the PREVIOUS render's file: React Query refreshes a mutation's options
    // only after the next commit, so the first pick uploaded nothing ("A CSV file is required") and
    // every later pick previewed the file chosen before it.
    const previewMut = useMutation({
        mutationFn: (vars: PreviewVars) => previewTrackerImport(vars.sheet, vars.file, vars.answers),
        onSuccess: (data) => setPreview(data),
        onError: (err) => {
            setPreview(null);
            toast({ icon: "error", title: apiErrorMessage(err, "Could not read that file") });
        },
    });

    const importMut = useMutation({
        mutationFn: (vars: PreviewVars) => executeTrackerImport(vars.sheet, vars.file, vars.answers),
        onSuccess: (result: { created?: number; updated?: number; applicantsCreated?: number; applicantsUpdated?: number } | undefined, vars) => {
            toast({
                icon: "success",
                title: vars.sheet === "requisitions"
                    ? `${plural(result?.created ?? 0, "requisition")} created, ${result?.updated ?? 0} updated`
                    : `${plural(result?.applicantsCreated ?? 0, "candidate")} created, ${result?.applicantsUpdated ?? 0} updated`,
            });
            // Everything downstream reads these — the board, the directory, the dashboard, and
            // the requisition count that unlocks the candidates step.
            qc.invalidateQueries({ queryKey: queryKeys.recruitment.all });
            setPreview(null);
            setFile(null);
        },
        onError: (err) => toast({ icon: "error", title: apiErrorMessage(err, "The import failed") }),
    });

    const chooseFile = () => {
        if (fileRef.current) fileRef.current.value = "";
        fileRef.current?.click();
    };

    const onFile = (e: React.ChangeEvent<HTMLInputElement>) => {
        const picked = e.target.files?.[0];
        if (!picked) return;
        setFile(picked);
        setAnswers({});
        setPreview(null);
        previewMut.mutate({ file: picked, sheet, answers: {} });
    };

    /** Re-preview immediately, so an answer's effect is visible before committing. */
    const answer = (next: ImportAnswers) => {
        setAnswers(next);
        if (file) previewMut.mutate({ file, sheet, answers: next });
    };

    const changeSheet = (next: string) => {
        setSheet(next as TrackerSheet);
        setFile(null);
        setPreview(null);
        setAnswers({});
    };

    const commit = async () => {
        const p = preview?.preview;
        if (!p || !file) return;
        const ok = await confirmDialog({
            icon: "warning",
            title: `Import ${plural(p.importable, "row")}?`,
            text: p.blocked
                ? `${plural(p.blocked, "row")} will be skipped. You can fix them in the sheet and run this again — re-importing updates rather than duplicating.`
                : "Re-running later updates these records rather than duplicating them.",
        });
        if (ok) importMut.mutate({ file, sheet, answers });
    };

    const p = preview?.preview;
    const questions = p?.questions;
    const blockedByOrder = sheet === "candidates" && !requisitionsLoading && requisitions.length === 0;
    const busy = previewMut.isPending || importMut.isPending;

    return (
        <div className="mx-auto max-w-[1400px] p-3 sm:p-4">
            <PageHeader
                title="Import from the HR Tracker"
                description="Upload one sheet at a time. Nothing is written until you press Import."
            />

            <input ref={fileRef} type="file" accept=".csv,text/csv" hidden onChange={onFile} />

            <Card variant="panel" size="sm" className="mb-4 px-(--card-spacing)">
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                    <Select items={SHEETS.map((s) => ({ value: s.key, label: s.label }))} value={sheet} onValueChange={(next) => { if (next) changeSheet(next); }} disabled={busy}>
                        <SelectTrigger className="h-9 w-full sm:w-[220px] flex-shrink-0 text-[13px]" aria-label="Sheet">
                            <SelectValue placeholder="Select sheet" />
                        </SelectTrigger>
                        <SelectContent>
                            {SHEETS.map((s) => (
                                <SelectItem key={s.key} value={s.key}>{s.label}</SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                    <p className="flex-1 text-[13px] text-muted-foreground">
                        {SHEETS.find((s) => s.key === sheet)?.hint}
                    </p>
                    {canWrite && (
                        <Button size={ButtonSize.SM} onClick={chooseFile} disabled={blockedByOrder || busy}>
                            {file ? "Choose a different file" : "Choose CSV"}
                        </Button>
                    )}
                </div>

                {blockedByOrder && (
                    <p className="mt-3 text-[13px] text-amber-600 dark:text-amber-400">
                        Add or import requisitions first. A candidate is matched to an opening by position name,
                        so importing people with no requisitions leaves every one of them attached to nothing.
                    </p>
                )}

                {file && (
                    <p className="mt-3 text-[12.5px] text-muted-foreground break-words">
                        {file.name}
                        {preview && ` · header found on line ${preview.headerLine} · ${plural(preview.headers.length, "column")}`}
                    </p>
                )}
            </Card>

            {previewMut.isPending && (
                <div className="flex items-center justify-center py-8">
                    <Spinner className="size-6 text-primary" />
                </div>
            )}

            {p && !previewMut.isPending && (
                <>
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 mb-4">
                        <div className="flex flex-row flex-wrap gap-2 flex-1">
                            <Badge variant='success'>{`${p.importable} will import`}</Badge>
                            {p.blocked > 0 && <Badge variant='danger'>{`${p.blocked} blocked`}</Badge>}
                            {!!p.withWarnings && <Badge variant='warning'>{`${p.withWarnings} with warnings`}</Badge>}
                        </div>
                        {canWrite && (
                            <Button
                                disabled={p.importable === 0 || importMut.isPending}
                                onClick={commit}
                            >
                                {importMut.isPending ? "Importing…" : `Import ${plural(p.importable, "row")}`}
                            </Button>
                        )}
                    </div>

                    {/* Questions first: answering one can unblock many rows at once. */}
                    {!!questions?.unmappedStatuses?.length && (
                        <Card variant="panel" size="sm" className="mb-4 px-(--card-spacing)">
                            <p className="font-bold text-[14px] mb-1">Some statuses do not match a stage</p>
                            <p className="text-[12.5px] text-muted-foreground mb-3">
                                Point each at one of your stages. Your pipeline is not renamed — the sheet is mapped onto it.
                            </p>
                            <div className="flex flex-col gap-3">
                                {questions.unmappedStatuses.map((q) => (
                                    <QuestionRow key={q.value} label={q.value} meta={plural(q.rowCount, "row")}>
                                        <Select
                                            items={statuses.map((s: ApplicationStatus) => ({ value: s.id, label: s.name }))}
                                            value={answers.statusAliases?.[q.value.toLowerCase()] ?? ""}
                                            onValueChange={(v) => { if (v) answer({ ...answers, statusAliases: { ...(answers.statusAliases ?? {}), [q.value.toLowerCase()]: v } }); }}
                                        >
                                            <SelectTrigger className="h-9 text-[13px] w-full" aria-label="Maps To">
                                                <SelectValue placeholder="Choose a stage" />
                                            </SelectTrigger>
                                            <SelectContent>
                                                {statuses.map((s: ApplicationStatus) => (
                                                    <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>
                                                ))}
                                            </SelectContent>
                                        </Select>
                                    </QuestionRow>
                                ))}
                            </div>
                        </Card>
                    )}

                    {!!questions?.ambiguousNames?.length && (
                        <Card variant="panel" size="sm" className="mb-4 px-(--card-spacing)">
                            <p className="font-bold text-[14px] mb-1">Some names match more than one person</p>
                            <p className="text-[12.5px] text-muted-foreground mb-3">
                                Left unanswered these import unassigned — the record is kept, the attribution is not.
                            </p>
                            <div className="flex flex-col gap-3">
                                {questions.ambiguousNames.map((q) => (
                                    <QuestionRow key={q.name} label={q.name}>
                                        <Select
                                            items={q.employees.map((e) => ({ value: e.id, label: e.label }))}
                                            value={answers.nameOverrides?.[q.name.toLowerCase()] ?? ""}
                                            onValueChange={(v) => { if (v) answer({ ...answers, nameOverrides: { ...(answers.nameOverrides ?? {}), [q.name.toLowerCase()]: v } }); }}
                                        >
                                            <SelectTrigger className="h-9 text-[13px] w-full" aria-label="Is">
                                                <SelectValue placeholder="Choose the person" />
                                            </SelectTrigger>
                                            <SelectContent>
                                                {q.employees.map((e) => (
                                                    <SelectItem key={e.id} value={e.id}>{e.label}</SelectItem>
                                                ))}
                                            </SelectContent>
                                        </Select>
                                    </QuestionRow>
                                ))}
                            </div>
                        </Card>
                    )}

                    <Card variant="panel" className="p-0 overflow-hidden">
                        {/* The shared engine, so HR can search sixty rows and filter to just the
                            blocked ones instead of scrolling. A preview is exactly where
                            that matters: the point of it is finding what will fail. */}
                        <DataTable
                            caption={`Import Preview ${sheet}`}
                            columns={previewColumns as any}
                            data={p.rows}
                            getRowId={(_r, i) => String(i)}
                            stateKey={`recruitment.importPreview.${sheet}`}
                            groupableColumns={false}
                            tools={false}
                            virtualized
                            virtualMaxHeight={420}
                            searchPlaceholder="Search preview…"
                        />
                    </Card>
                </>
            )}
        </div>
    );
};

export default ImportView;
