import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { ClipboardList, Plus, X } from "lucide-react";
import {
    TRIO, toast, confirmDialog,
    ConfigColorChip, ConfigChipGrid,
} from "@app/modules/common/components/ui";
import { Input } from "@/ds/ui/input";
import { EmptyState } from "@/ds/patterns/empty-state";
import { FieldShell } from "@/ds/ui/field";
import { FormDialog } from "@/ds/patterns/form-dialog";
import { SearchSelect } from "@/ds/patterns/search-select";
import { SwitchField } from "@/ds/patterns/switch-field";
import { WeightSliderList } from "@/ds/patterns/weight-sliders";
import Button from "@/components/common/button/Button";
import IconButton from "@/components/common/button/IconButton";
import { ButtonSize, ButtonVariant } from "@/components/common/button/button-variants";
import { ConfigSectionCard } from "@app/modules/configuration";
import { queryKeys } from "@/lib/queryKeys";
import { apiErrorMessage } from "@utils/apiError";
import { canDelete, canSection } from "@utils/can";
import { toPercentages } from "@utils/weightBalancer";
import { useDepartmentDesignations } from "@/hooks/useDepartmentDesignations";
import {
    getScorecardTemplates, createScorecardTemplate, updateScorecardTemplate, deleteScorecardTemplate,
    type ScorecardTemplate, type ScorecardTemplatePayload,
} from "@services/recruitment";
import { VersionHistory } from "@modules/audit/VersionHistory";

/**
 * One editable criterion. `key` is local only — the API assigns real ids on save.
 * `weight` is stored as a percentage string (sum 100 across named criteria) via WeightSliderList.
 */
interface FactorDraft {
    key: string;
    label: string;
    weight: string;
}

const newFactor = (): FactorDraft => ({ key: Math.random().toString(36).slice(2), label: "", weight: "0" });

const toDrafts = (t: ScorecardTemplate | null): FactorDraft[] => {
    if (!t?.factors?.length) return [newFactor()];
    const raw = Object.fromEntries(t.factors.map((f) => [f.id, Number(f.weight) || 0]));
    const pct = toPercentages(raw);
    return t.factors.map((f) => ({
        key: f.id,
        label: f.label,
        weight: String(pct[f.id] ?? 0),
    }));
};

/**
 * Scorecard templates — the interview rubric.
 *
 * A template is a named set of weighted criteria, optionally tied to a designation. A
 * panelist scoring an interview sees the template for that requisition's designation, or
 * the default. Until this screen existed the rubric could only be created through the API,
 * so every interview recorded one overall number regardless of what HR actually assesses.
 *
 * Factors are sent whole on save — the API replaces the set rather than diffing it, because
 * a rubric is "these are the criteria now" and a diff would have to guess whether a renamed
 * label is the same criterion or a new one. Scores already submitted keep their own copy, so
 * editing a template never rewrites a scorecard someone already filled in.
 */
const ScorecardTemplateSection = () => {
    const canWrite = canSection("recruitment", "write");
    const qc = useQueryClient();
    const [open, setOpen] = useState(false);
    const [editing, setEditing] = useState<ScorecardTemplate | null>(null);
    const [name, setName] = useState("");
    const [isDefault, setIsDefault] = useState(false);
    const [designationId, setDesignationId] = useState("");
    const [factors, setFactors] = useState<FactorDraft[]>([newFactor()]);
    // Empty string means "use the app default", which is what a null column means
    // server-side. Kept as "" rather than null so the select stays controlled.
    const [ratingScale, setRatingScale] = useState("");
    const [decisionSet, setDecisionSet] = useState("");
    const [openedTemplate, setOpenedTemplate] = useState<string>("");

    // The endpoint answers with the templates AND the vocabularies the API will
    // accept, so this editor cannot offer a scale the server would reject. The lists
    // are deliberately not declared in this file — see utils/scorecardRubric.ts.
    const { data, isLoading, isError, error, refetch } = useQuery({
        queryKey: queryKeys.recruitment.scorecardTemplates(),
        queryFn: getScorecardTemplates,
    });
    const templates = data?.templates ?? [];
    const scales = data?.scales ?? [];
    const decisionSets = data?.decisionSets ?? [];

    // The same list every other form picks a designation from — one source, so a scorecard
    // cannot be tied to a designation a requisition could never have.
    const { designations } = useDepartmentDesignations();
    const designationName = (id?: string | null) => designations.find((d) => d.id === id)?.role;

    const invalidate = () => qc.invalidateQueries({ queryKey: queryKeys.recruitment.scorecardTemplates() });

    const payload = (): ScorecardTemplatePayload => ({
        name: name.trim(),
        isDefault,
        designationId: designationId || null,
        ratingScale: ratingScale || null,
        decisionSet: decisionSet || null,
        // Blank rows are the natural residue of an "add row" button; drop them rather than
        // saving criteria with no name. A weight of 0 is kept as 0 — it used to become 1.
        factors: factors
            .filter((f) => f.label.trim())
            .map((f, i) => ({ label: f.label.trim(), weight: f.weight.trim() === "" ? 1 : Number(f.weight), sortOrder: i })),
    });

    const saveMut = useMutation({
        mutationFn: () => (editing ? updateScorecardTemplate(editing.id, payload()) : createScorecardTemplate(payload())),
        onSuccess: () => {
            toast({ icon: "success", title: editing ? `"${name.trim()}" updated` : `"${name.trim()}" added` });
            setOpen(false);
            invalidate();
        },
        onError: (err) => toast({ icon: "error", title: apiErrorMessage(err, "Could not save the scorecard") }),
    });

    const deleteMut = useMutation({
        mutationFn: (id: string) => deleteScorecardTemplate(id),
        onSuccess: () => { toast({ icon: "success", title: "Scorecard removed" }); invalidate(); },
        onError: (err) => toast({ icon: "error", title: apiErrorMessage(err, "Could not remove the scorecard") }),
    });

    const openNew = () => {
        setEditing(null);
        setName("");
        setIsDefault(templates.length === 0); // the first template is the obvious default
        setDesignationId("");
        const opened = [newFactor()];
        setFactors(opened);
        setRatingScale("");
        setDecisionSet("");
        setOpenedTemplate(JSON.stringify(["", templates.length === 0, "", opened, "", ""]));
        setOpen(true);
    };

    const openEdit = (t: ScorecardTemplate) => {
        setEditing(t);
        setName(t.name);
        setIsDefault(t.isDefault);
        setDesignationId(t.designationId ?? "");
        const opened = toDrafts(t);
        setFactors(opened);
        setRatingScale(t.ratingScale ?? "");
        setDecisionSet(t.decisionSet ?? "");
        setOpenedTemplate(JSON.stringify([t.name, t.isDefault, t.designationId ?? "", opened, t.ratingScale ?? "", t.decisionSet ?? ""]));
        setOpen(true);
    };

    const remove = async (t: ScorecardTemplate) => {
        const ok = await confirmDialog({
            icon: "warning",
            title: `Remove "${t.name}"?`,
            text: "Scorecards already submitted keep the scores they recorded against it.",
        });
        if (ok) deleteMut.mutate(t.id);
    };

    const setFactorAt = (key: string, patch: Partial<FactorDraft>) =>
        setFactors((rows) => rows.map((r) => (r.key === key ? { ...r, ...patch } : r)));

    /** The rest are rebalanced so the named criteria still total 100. */
    const removeFactor = (key: string) =>
        setFactors((rows) => {
            const next = rows.filter((r) => r.key !== key);
            const named = next.filter((r) => r.label.trim());
            if (named.length < 1) return next;
            const pct = toPercentages(Object.fromEntries(named.map((r) => [r.key, Number(r.weight) || 0])));
            return next.map((r) => (pct[r.key] != null ? { ...r, weight: String(pct[r.key]) } : r));
        });

    /**
     * A template reachable by nobody is the one real trap here: the server picks a scorecard by
     * the role's designation, falling back to the default. So a template that is neither the
     * default nor tied to a designation is never used by anything — say so instead of saving it
     * and letting someone wonder why their criteria never appear.
     */
    const unreachable = !isDefault && !designationId;
    /**
     * One scorecard per designation — the server refuses a second one, because it resolves a
     * template by designation and two would make "which criteria did we use?" unanswerable.
     * Checked here as well so the clash is visible before Save, naming the one that has it.
     */
    const clash = designationId
        ? templates.find((t) => t.id !== editing?.id && t.designationId === designationId && t.isActive !== false)
        : undefined;
    const named = Boolean(name.trim());
    const hasCriterion = factors.some((f) => f.label.trim());
    const canSave = named && hasCriterion && !unreachable && !clash && !saveMut.isPending;

    return (
        <ConfigSectionCard
            title="Interview Scorecards"
            description="The criteria a panelist rates. One per designation, plus a default for everything else."
            icon="bi-clipboard-check"
            iconColor="amber"
            badge={templates.length > 0 ? { label: String(templates.length) } : undefined}
            loading={isLoading}
            primaryAction={canWrite ? {
                label: "New",
                icon: "bi-plus-lg",
                onClick: openNew,
                variant: "primary",
            } : undefined}
        >
            {isError ? (
                <EmptyState
                    variant="error"
                    size="sm"
                    title="Could not load the scorecards"
                    description={apiErrorMessage(error, "Check your connection and try again.")}
                    action={<Button size={ButtonSize.SM} onClick={() => refetch()}>Retry</Button>}
                />
            ) : templates.length === 0 && !isLoading ? (
                <EmptyState
                    size="sm"
                    icon={<ClipboardList />}
                    title="No Scorecard Yet"
                    description="Every interview records a single overall rating until there is one. Add a scorecard to capture the criteria your panel actually assesses."
                    action={canWrite ? <Button size={ButtonSize.SM} onClick={openNew}>Add a Scorecard</Button> : undefined}
                />
            ) : (
                <ConfigChipGrid>
                    {templates.map((t) => {
                        const busy = deleteMut.isPending && deleteMut.variables === t.id;
                        const target = t.designationId ? designationName(t.designationId) : null;
                        const badge = t.isDefault
                            ? "Default"
                            : target
                                ? target
                                : !t.designationId
                                    ? "Never Used"
                                    : undefined;
                        const caption = [
                            t.factors.length
                                ? t.factors.map((f) => f.label).join(" · ")
                                : "Overall rating only",
                            scales.find((sc) => sc.id === t.ratingScale)?.label ?? "Default scale",
                        ].join(" · ");
                        return (
                            <ConfigColorChip
                                key={t.id}
                                name={t.name}
                                color={TRIO.amber.c}
                                badge={badge}
                                caption={caption}
                                captionStrong
                                disabled={busy}
                                onEdit={canWrite ? () => openEdit(t) : undefined}
                                // The default is never deletable — set another template as default first.
                                action={canDelete("recruitment") && !t.isDefault ? {
                                    icon: "bi-trash",
                                    title: `Delete ${t.name}`,
                                    danger: true,
                                    onClick: () => void remove(t),
                                } : undefined}
                            />
                        );
                    })}
                </ConfigChipGrid>
            )}

            <FormDialog
                open={open}
                onOpenChange={setOpen}
                title={editing ? `Edit ${editing.name}` : "New Scorecard"}
                description="The criteria a panel rates, and the words they rate them in"
                icon={<ClipboardList />}
                formId="scorecard-form"
                submitting={saveMut.isPending}
                submitDisabled={!canSave}
                hasUnsavedChanges={JSON.stringify([name, isDefault, designationId, factors, ratingScale, decisionSet]) !== openedTemplate}
            >
                <form
                    id="scorecard-form"
                    className="flex flex-col gap-4"
                    onSubmit={(e) => { e.preventDefault(); if (canSave) saveMut.mutate(); }}
                >
                    <FieldShell label="Name" htmlFor="scorecard-name" disabled={saveMut.isPending}>
                        {(a11y) => (
                            <Input
                                {...a11y}
                                id="scorecard-name"
                                aria-required
                                value={name}
                                onChange={(e) => setName(e.target.value)}
                                placeholder="e.g. MEP Design Engineer interview"
                                disabled={saveMut.isPending}
                            />
                        )}
                    </FieldShell>
                    {/* WHO GETS THIS SCORECARD. The server resolves a template by the role's
                        designation and falls back to the default, so without one of the two a
                        template is dead weight. */}
                    <SearchSelect
                        id="scorecard-designation"
                        label="Use for Designation"
                        value={designationId}
                        onValueChange={(v) => setDesignationId(v ?? "")}
                        options={designations.map((d) => ({ value: d.id, label: d.role }))}
                        placeholder={designations.length ? "Any designation (use the default instead)" : "No designations set up yet"}
                        disabled={saveMut.isPending}
                        error={
                            clash
                                ? `"${clash.name}" already covers this designation. Change that one first, or pick another designation.`
                                : unreachable
                                    ? "Choose a designation, or make this the default — otherwise nothing would ever use it"
                                    : undefined
                        }
                        hint="An interview for a role with this designation uses this scorecard."
                    />
                    <SwitchField
                        label="Use as the Default"
                        hint={editing?.isDefault
                            ? "This is the default. To change it, set another one as the default instead."
                            : "Applied to any interview whose designation has no scorecard of its own."}
                        checked={isDefault}
                        disabled={Boolean(editing?.isDefault) || saveMut.isPending}
                        onChange={setIsDefault}
                    />

                    {/* Match these to the form the panel actually holds: an interviewer translating
                        their own paperwork mid-interview is not listening to the candidate.
                        Options come from the API, never from a list in this file. Nothing chosen
                        stores null, meaning "follow the module default". */}
                    <div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2">
                        <SearchSelect
                            id="scorecard-scale"
                            label="Rating Scale"
                            value={ratingScale}
                            onValueChange={(v) => setRatingScale(v ?? "")}
                            options={scales.map((sc) => ({ value: sc.id, label: sc.label }))}
                            placeholder="App default"
                            hint="How each criterion is rated. Empty uses the app default."
                            disabled={saveMut.isPending}
                        />
                        <SearchSelect
                            id="scorecard-decision"
                            label="Final Decision"
                            value={decisionSet}
                            onValueChange={(v) => setDecisionSet(v ?? "")}
                            options={decisionSets.map((ds) => ({ value: ds.id, label: ds.label }))}
                            placeholder="App default"
                            hint="How the panel closes. Empty uses the app default."
                            disabled={saveMut.isPending}
                        />
                    </div>

                    <div className="flex flex-col gap-2">
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                            <p className="text-sm font-semibold">Criteria</p>
                            <p className="text-xs text-muted-foreground">
                                Weights total 100%. Shown to the panel as importance; the average is still of overall ratings.
                            </p>
                        </div>
                        {factors.map((f, index) => (
                            <div key={f.key} className="flex items-center gap-2">
                                <Input
                                    className="flex-1"
                                    aria-label={`Criterion ${index + 1}`}
                                    placeholder="e.g. Communication"
                                    value={f.label}
                                    onChange={(e) => setFactorAt(f.key, { label: e.target.value })}
                                    disabled={saveMut.isPending}
                                />
                                <IconButton
                                    icon={<X size={16} />}
                                    label="Remove Criterion"
                                    variant={ButtonVariant.TINTED} size={ButtonSize.SM}
                                    tooltip
                                    disabled={factors.length === 1 || saveMut.isPending}
                                    onClick={() => removeFactor(f.key)}
                                />
                            </div>
                        ))}
                        <div>
                            <Button
                                variant={ButtonVariant.GHOST}
                                size={ButtonSize.SM}
                                startIcon={<Plus size={16} />}
                                onClick={() => setFactors((rows) => [...rows, newFactor()])}
                                disabled={saveMut.isPending}
                            >
                                Add Criterion
                            </Button>
                        </div>
                        {hasCriterion && (
                            <WeightSliderList
                                fields={factors
                                    .filter((f) => f.label.trim())
                                    .map((f) => ({ key: f.key, label: f.label.trim() }))}
                                weights={Object.fromEntries(factors.map((f) => [f.key, Number(f.weight) || 0]))}
                                onChange={(next) => setFactors((rows) => rows.map((r) => (
                                    next[r.key] != null ? { ...r, weight: String(next[r.key]) } : r
                                )))}
                                disabled={saveMut.isPending}
                            />
                        )}
                        {named && !hasCriterion && (
                            <p className="text-xs text-destructive-foreground">
                                Name at least one criterion — a scorecard with none records only an overall rating.
                            </p>
                        )}
                    </div>
                    {editing?.id && (
                        <div className="flex flex-col gap-2">
                            <p className="text-sm font-semibold">Version History</p>
                            <VersionHistory type="SCORECARD_TEMPLATE" id={editing.id} isAdmin={false} />
                        </div>
                    )}
                </form>
            </FormDialog>
        </ConfigSectionCard>
    );
};

export default ScorecardTemplateSection;
