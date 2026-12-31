import { useEffect, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import dayjs from "dayjs";
import { Link2, Plus, X, Pencil, ClipboardList, Clock, MessageSquareText } from "lucide-react";
import { toast } from "@app/modules/common/components/ui/feedback";
import { useEmployeeDirectory } from "@app/modules/common/components/useEmployeeDirectory";
import Button from "@/components/common/button/Button";
import IconButton from "@/components/common/button/IconButton";
import { ButtonSize, ButtonVariant } from "@/components/common/button/button-variants";
import { EmptyState } from "@/ds/patterns/empty-state";
import { FormDialog } from "@/ds/patterns/form-dialog";
import { ItemCard } from "@/ds/patterns/item-card";
import { PersonPicker } from "@/ds/patterns/person-picker";
import { SettingsSection } from "@/ds/patterns/settings-section";
import { Badge } from "@/ds/ui/badge";
import { DatePickerField } from "@/ds/ui/date-picker-field";
import { Field, FieldDescription, FieldLabel } from "@/ds/ui/field";
import { Input } from "@/ds/ui/input";
import { NumberField } from "@/ds/ui/number-field";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/ds/ui/select";
import { Spinner } from "@/ds/ui/spinner";
import { Switch } from "@/ds/ui/switch";
import { Textarea } from "@/ds/ui/textarea";
import { TimePickerField } from "@/ds/ui/time-picker-field";
import { queryKeys } from "@/lib/queryKeys";
import { formatDateTime } from "@utils/dateFormats";
import { apiErrorMessage } from "@utils/apiError";
import { canSection } from "@utils/can";
import { COPY } from "./terms";
import { EmailToggle } from "./EmailToggle";
import { ConfirmDialog, ConfirmDialogKind } from "@/components/common/modal/ConfirmDialog";
import {
    getApplicationInterviews, createInterview, updateInterview, submitScorecard, getApplicationEvaluation,
    type Interview, type InterviewPayload, type ScorecardPayload, type ApplicationInterviewsResult,
    getScorecardTemplateForInterview,
    type DecisionOutcome, type RatingScale,
} from "@services/recruitment";
import RecruitmentVersionHistoryDialog from "./RecruitmentVersionHistoryDialog";
import { useShare } from "@/components/common/share/useShare";

/** Stored codes → what a person reads. The codes stay on the wire; only the labels are for people. */
const TYPES = [
    { value: "PHONE", label: "Phone screen" },
    { value: "VIDEO", label: "Video" },
    { value: "ONSITE", label: "On-site" },
    { value: "TECHNICAL", label: "Technical" },
    { value: "HR", label: "HR" },
];
const MODES = [
    { value: "ONLINE", label: "Online" },
    { value: "OFFLINE", label: "In person" },
];
const STATUSES = [
    { value: "SCHEDULED", label: "Scheduled" },
    { value: "RESCHEDULED", label: "Rescheduled" },
    { value: "COMPLETED", label: "Completed" },
    { value: "NO_SHOW", label: "No-show" },
    { value: "CANCELLED", label: "Cancelled" },
];
/**
 * Statuses past which an interview cannot be edited.
 *
 * Nothing is gained by moving an interview that has already happened, and everything is lost by
 * mailing a panel "this has moved" about it. Cancelling then booking a fresh round is the right
 * shape for "it is happening after all".
 */
const CLOSED_STATUSES = new Set(["COMPLETED", "CANCELLED", "NO_SHOW"]);

const labelOf = (list: { value: string; label: string }[], code: string) => list.find((o) => o.value === code)?.label ?? code;
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
// The rating scale and the decision wording are NOT declared here. They are
// properties of the scorecard template and arrive with it, because the company
// scores interviews three different ways depending on which of its own forms you
// read — Good/Average/Poor on the printed Master Form, out of 10 in the tracker
// workbook, out of 5 in this app. A list in this file would be a fourth.

/** Tone for a decision, from its MEANING rather than its label. */
const outcomeTone = (outcome?: DecisionOutcome) =>
    outcome === "ADVANCE" ? "success" : outcome === "REJECT" ? "danger" : "warning";

/** A neutral opening rating: the middle of whatever scale applies. */
const midpointOf = (scale: RatingScale) => Math.round((scale.min + scale.max) / 2);

/**
 * A scorecard draft before the rubric has said which vocabulary applies. The rating and the
 * decision are deliberately out of range, so the effect below always replaces them with the
 * rubric's own midpoint and first decision — never a hardcoded "4 / YES" that starts every
 * candidate above the middle.
 */
const blankScorecard = (): ScorecardPayload => ({ overallRating: -1, recommendation: "", comments: "", factorScores: null });

/** A kit Select over `{ value, label }` options; `items` is what makes the trigger show the label, not the code. */
const OptionSelect = ({
    id, value, options, onChange, disabled, ariaLabel, className,
}: {
    id?: string;
    value: string;
    options: { value: string; label: string }[];
    onChange: (value: string) => void;
    disabled?: boolean;
    ariaLabel?: string;
    className?: string;
}) => (
    <Select items={options} value={value || null} onValueChange={(v) => onChange(String(v))} disabled={disabled}>
        <SelectTrigger id={id} aria-label={ariaLabel} className={className ?? "w-full"}>
            <SelectValue />
        </SelectTrigger>
        <SelectContent>
            {options.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
        </SelectContent>
    </Select>
);

/**
 * One rating input, rendered in whatever vocabulary the rubric carries: a worded
 * scale becomes a select of those exact words, a numeric scale a bounded number
 * field. Used for the criteria AND the overall rating, so the two cannot disagree
 * about what counts as a valid score.
 *
 * An emptied number box reports `null` — a value not yet given, never a zero or the minimum.
 * Out-of-range typing is clamped by the field, and again on the server.
 */
const RatingControl = ({
    scale, value, onChange, ariaLabel, className,
}: {
    scale: RatingScale;
    value: number | "";
    onChange: (value: number | null) => void;
    ariaLabel: string;
    className?: string;
}) =>
    scale.levels?.length ? (
        <OptionSelect
            ariaLabel={ariaLabel}
            className={className ?? "w-36"}
            value={value === "" ? "" : String(value)}
            onChange={(v) => onChange(Number(v))}
            options={scale.levels.map((level) => ({ value: String(level.value), label: level.label }))}
        />
    ) : (
        <NumberField
            aria-label={ariaLabel}
            className={className ?? "w-28"}
            minValue={scale.min}
            maxValue={scale.max}
            value={value === "" ? NaN : value}
            onChange={(n) => onChange(Number.isNaN(n) ? null : n)}
        />
    );

/** The date-time field speaks LOCAL wall-clock `YYYY-MM-DDTHH:mm`; toISOString would hand it UTC. */
const toLocalInput = (d: Date) => dayjs(d).format("YYYY-MM-DDTHH:mm");
const DEFAULT_START_TIME = "09:00";
const datePart = (local: string) => local.slice(0, 10);
const timePart = (local: string) => local.slice(11, 16);
/** A date with no time yet starts at 09:00; a time with no date yet lands on today. */
const joinLocal = (date: string, time: string) =>
    date || time ? `${date || dayjs().format("YYYY-MM-DD")}T${time || DEFAULT_START_TIME}` : "";

interface Props {
    applicationId: string;
    applicantName: string;
}

const emptySchedule = (): InterviewPayload => ({
    applicationId: "",
    type: "VIDEO",
    mode: "ONLINE",
    scheduledStart: "",
    scheduledEnd: "",
    meetingLink: "",
    location: "",
    panelistIds: [],
});

/**
 * Interviews + scorecards for one application: schedule (emails the candidate + panel), list
 * with status control, per-panelist scorecard capture, and a weighted evaluation summary.
 * Framed as a kit SettingsSection, so it sits in the candidate modal and in its own dialog alike.
 */
const InterviewsPanel = ({ applicationId, applicantName }: Props) => {
    const canWrite = canSection("recruitment", "write");
    const qc = useQueryClient();
    const [scheduleOpen, setScheduleOpen] = useState(false);
    /**
     * The interview being edited, or null when the dialog is booking a new one.
     *
     * ONE dialog for both. A booked interview could not be changed at all before this: the only
     * control on a row was Status, so moving one meant cancelling it and booking a second, which
     * left the candidate holding an invitation to a slot nobody was attending. A separate
     * "reschedule" form would have been a second copy of every field and every validation rule.
     */
    const [editingId, setEditingId] = useState<string | null>(null);
    const [form, setForm] = useState<InterviewPayload>({ ...emptySchedule(), applicationId });
    // NaN is an emptied box, so clearing it leaves it cleared.
    const [round, setRound] = useState(1);
    const [scoreFor, setScoreFor] = useState<Interview | null>(null);
    const [score, setScore] = useState<ScorecardPayload>(blankScorecard());
    const [scoreChanged, setScoreChanged] = useState<boolean>(false);
    const [historyId, setHistoryId] = useState<string | null>(null);
    // When true, the slot is offered for self-scheduling instead of directly booked.
    const [offered, setOffered] = useState(false);
    // Consent for the dialog in front of the user: scheduling, or cancelling.
    const [notify, setNotify] = useState(false);
    const [cancelFor, setCancelFor] = useState<Interview | null>(null);
    const [openedSchedule, setOpenedSchedule] = useState<string>("");

    // The rubric for the interview being scored. Resolved server-side from the
    // requisition's designation, falling back to the tenant default; null is an ordinary
    // answer, and the dialog then behaves exactly as it did before rubrics existed.
    const { data: rubric } = useQuery({
        queryKey: queryKeys.recruitment.scorecardTemplateFor(scoreFor?.id ?? ""),
        queryFn: () => getScorecardTemplateForInterview(scoreFor!.id),
        enabled: !!scoreFor,
    });

    const factors = rubric?.template?.factors ?? [];
    const scale = rubric?.scale;
    const decisions = rubric?.decisions;
    /** A rating the server would accept. Its absence is why Save was failing on press. */
    const ratingGiven = !!scale && score.overallRating >= scale.min && score.overallRating <= scale.max;
    const editScore = (patch: Partial<ScorecardPayload>) => {
        setScoreChanged(true);
        setScore((prev) => ({ ...prev, ...patch }));
    };
    const setFactor = (factorId: string, value: number | null) => {
        setScoreChanged(true);
        setScore((prev) => {
            const { [factorId]: _cleared, ...rest } = prev.factorScores ?? {};
            return { ...prev, factorScores: value === null ? rest : { ...rest, [factorId]: value } };
        });
    };

    // Once the server says which vocabulary applies, values the rubric would REJECT are
    // replaced; a rating the interviewer already entered inside the range is left alone.
    // Keyed on the interview too: reopening the same one reuses the cached rubric object, and
    // without it the fresh blank draft would never be filled.
    useEffect(() => {
        if (!scale || !decisions) return;
        setScore((prev) => {
            const decisionOk = decisions.options.some((o) => o.value === prev.recommendation);
            const ratingOk = prev.overallRating >= scale.min && prev.overallRating <= scale.max;
            if (decisionOk && ratingOk) return prev;
            return {
                ...prev,
                recommendation: decisionOk ? prev.recommendation : (decisions.options[0]?.value ?? ""),
                overallRating: ratingOk ? prev.overallRating : midpointOf(scale),
            };
        });
    }, [scale, decisions, scoreFor?.id]);

    const { data: interviewData, isLoading, isError } = useQuery<ApplicationInterviewsResult>({ queryKey: queryKeys.recruitment.interviews(applicationId), queryFn: () => getApplicationInterviews(applicationId) });
    const interviews = interviewData?.interviews ?? [];
    const statusToken = interviewData?.statusToken ?? null;
    const { share, shareDialog } = useShare();
    const hasOfferedSlots = interviews.some((iv) => iv.status === "OFFERED");
    const { data: evaluation } = useQuery({ queryKey: queryKeys.recruitment.evaluation(applicationId), queryFn: () => getApplicationEvaluation(applicationId) });

    const invalidate = () => {
        qc.invalidateQueries({ queryKey: queryKeys.recruitment.interviews(applicationId) });
        qc.invalidateQueries({ queryKey: queryKeys.recruitment.evaluation(applicationId) });
    };

    const { data: employees = [] } = useEmployeeDirectory();
    const people = employees.map((e) => ({ id: e.id, name: e.name, code: e.employeeCode, subtitle: e.designation, avatarUrl: e.avatar }));

    const roundValid = Number.isInteger(round) && round >= 1;

    const scheduleMut = useMutation({
        mutationFn: () => {
            const payload = {
                ...form,
                applicationId,
                round,
                scheduledStart: form.scheduledStart ? new Date(form.scheduledStart).toISOString() : "",
                scheduledEnd: form.scheduledEnd ? new Date(form.scheduledEnd).toISOString() : "",
                status: offered ? "OFFERED" as const : "SCHEDULED" as const,
                notify,
            };
            return editingId ? updateInterview(editingId, payload) : createInterview(payload);
        },
        onSuccess: () => {
            // The server decides whether this was a reschedule or an ordinary edit and words the
            // mail accordingly, so the toast says who was told rather than guessing which.
            const title = editingId
                ? notify ? "Interview updated — the panel and the candidate were emailed" : "Interview updated — no email sent"
                : offered
                    ? "Slot offered — share the scheduling link with the candidate"
                    : notify ? "Interview scheduled — invites sent" : "Interview scheduled — no email sent";
            toast({ icon: "success", title });
            closeSchedule();
            invalidate();
        },
        onError: (err) => toast({
            icon: "error",
            title: apiErrorMessage(err, editingId ? "Could not update the interview" : "Could not schedule the interview"),
        }),
    });

    const statusMut = useMutation({
        mutationFn: (vars: { id: string; status: string; notify?: boolean }) => updateInterview(vars.id, { status: vars.status, notify: vars.notify }),
        onSuccess: () => { toast({ icon: "success", title: "Interview updated" }); invalidate(); },
        onError: (err) => toast({ icon: "error", title: apiErrorMessage(err, "Could not update the interview") }),
    });

    const scoreMut = useMutation({
        mutationFn: () => submitScorecard(scoreFor!.id, score),
        onSuccess: () => { toast({ icon: "success", title: "Scorecard saved" }); setScoreFor(null); invalidate(); },
        onError: (err) => toast({ icon: "error", title: apiErrorMessage(err, "Could not save the scorecard") }),
    });

    const openSchedule = () => {
        // Tomorrow, on the hour — a clean slot rather than "this exact minute plus a day".
        const start = dayjs().add(1, "day").startOf("hour").toDate();
        const end = dayjs(start).add(45, "minute").toDate();
        // The mode is part of the form, and this is where the form is defined. Clearing it on
        // CLOSE instead would work today only because the dialog cannot go from edit to new
        // without closing — a dependency on teardown order that nothing states.
        setEditingId(null);
        setOffered(false);
        setNotify(false);
        const opened = { ...emptySchedule(), applicationId, scheduledStart: toLocalInput(start), scheduledEnd: toLocalInput(end) };
        setForm(opened);
        setRound(interviews.length + 1);
        setOpenedSchedule(JSON.stringify([opened, interviews.length + 1, false, false]));
        setScheduleOpen(true);
    };

    const openEdit = (iv: Interview) => {
        setEditingId(iv.id);
        // What was chosen for this interview before, shown so it can be changed.
        setNotify(iv.emailNotify ?? false);
        const opened = {
            applicationId,
            type: iv.type,
            mode: iv.mode,
            scheduledStart: toLocalInput(new Date(iv.scheduledStart)),
            scheduledEnd: toLocalInput(new Date(iv.scheduledEnd)),
            meetingLink: iv.meetingLink ?? "",
            location: iv.location ?? "",
            panelistIds: iv.panelistIds ?? [],
        };
        setForm(opened);
        setRound(iv.round);
        setOpenedSchedule(JSON.stringify([opened, iv.round, offered, iv.emailNotify ?? false]));
        setScheduleOpen(true);
    };

    const closeSchedule = () => setScheduleOpen(false);
    /** Cancelling is the one status change that mails people, so it asks first. */
    const changeStatus = (iv: Interview, status: string) => {
        if (status !== "CANCELLED") { statusMut.mutate({ id: iv.id, status }); return; }
        setNotify(iv.emailNotify ?? false);
        setCancelFor(iv);
    };
    const openScorecard = (iv: Interview) => { setScore(blankScorecard()); setScoreChanged(false); setScoreFor(iv); };

    const endAfterStart = !!form.scheduledStart && !!form.scheduledEnd && dayjs(form.scheduledEnd).isAfter(dayjs(form.scheduledStart));
    // OFFERED slots don't require panelists — the panel is invited after the candidate books.
    const canSchedule = roundValid && endAfterStart && (offered || (form.panelistIds?.length ?? 0) > 0);

    const summary = evaluation && evaluation.scorecardCount > 0
        ? `${evaluation.averageOverall !== null
            ? `Average ${evaluation.averageOverall}`
            // Falls back to the comparable percentage when the panel spans two scales,
            // where a single mean would describe neither of them.
            : evaluation.averagePercent !== null ? `Average ${Math.round(evaluation.averagePercent * 100)}%` : "No average"
        } · ${plural(evaluation.scorecardCount, "scorecard")}`
        : interviews.length ? plural(interviews.length, "round") : undefined;

    return (
        <SettingsSection
            tone="success"
            icon={<MessageSquareText />}
            divided={false}
            hoverable={false}
            title="Interviews"
            description={summary}
            action={canWrite && (
                <div className="flex items-center gap-2">
                    {hasOfferedSlots && statusToken && (
                        <IconButton
                            icon={<Link2 size={16} />}
                            label="Share scheduling link — send to the candidate so they can pick their slot"
                            variant={ButtonVariant.TINTED} size={ButtonSize.SM}
                            tooltip
                            onClick={() => {
                                const link = `${import.meta.env.VITE_APP_WISE_TECH_BACKEND}/api/public/careers/status/${statusToken}`;
                                share({ title: `Interview scheduling — ${applicantName}`, url: link });
                            }}
                        />
                    )}
                    <Button size={ButtonSize.SM} startIcon={<Plus size={16} />} onClick={openSchedule} aria-label={`Schedule an interview with ${applicantName}`}>
                        Schedule
                    </Button>
                </div>
            )}
        >
            {evaluation && evaluation.scorecardCount > 0 && evaluation.verdict && (
                <div className="mb-3">
                    <Badge
                        variant={evaluation.verdict === "MIXED" ? "warning" : outcomeTone(evaluation.verdict)}>{`Panel verdict: ${evaluation.verdict === "MIXED" ? "Mixed" : evaluation.verdict.charAt(0) + evaluation.verdict.slice(1).toLowerCase()}`}</Badge>
                </div>
            )}

            {isLoading ? (
                <div className="flex justify-center py-6"><Spinner aria-label="Loading interviews" /></div>
            ) : isError ? (
                <EmptyState variant="error" size="sm" title="Could not load interviews" />
            ) : interviews.length === 0 ? (
                <EmptyState size="sm" title={COPY.noInterviews.title} description={COPY.noInterviews.hint} />
            ) : (
                <div className="flex flex-col gap-2">
                    {interviews.map((iv) => (
                        <ItemCard
                            key={iv.id}
                            title={`Round ${iv.round} · ${labelOf(TYPES, iv.type)} · ${labelOf(MODES, iv.mode)}`}
                            description={`${formatDateTime(iv.scheduledStart)} · ${plural(iv.panelistIds?.length ?? 0, "panelist")} · ${plural(iv.scorecards?.length ?? 0, "scorecard")}`}
                            actions={(
                                <div className="flex flex-wrap items-center gap-2">
                                    {!canWrite ? (
                                        <Badge variant={iv.status === "OFFERED" ? "warning" : "neutral"}>
                                            {iv.status === "OFFERED" ? "Awaiting candidate" : labelOf(STATUSES, iv.status)}
                                        </Badge>
                                    ) : iv.status === "OFFERED" ? (
                                        // Offered slots: candidate hasn't picked yet — show "awaiting" badge and a cancel-only
                                        // control. No scorecard until the slot becomes a booked interview.
                                        <>
                                            <Badge variant="warning">Awaiting candidate</Badge>
                                            <IconButton
                                                icon={<X size={16} />}
                                                label="Cancel this offered slot"
                                                variant={ButtonVariant.TINTED} size={ButtonSize.SM}
                                                tooltip
                                                onClick={() => changeStatus(iv, "CANCELLED")}
                                                disabled={statusMut.isPending}
                                            />
                                        </>
                                    ) : (
                                        <>
                                            <OptionSelect
                                                ariaLabel="Status"
                                                className="w-40"
                                                value={iv.status}
                                                onChange={(v) => changeStatus(iv, v)}
                                                options={STATUSES.some((o) => o.value === iv.status) ? STATUSES : [...STATUSES, { value: iv.status, label: iv.status }]}
                                                disabled={statusMut.isPending}
                                            />
                                            {/* Hidden once the interview is over or off: there is nothing
                                                left to move, and an edit would mail a panel about a slot
                                                that has already been and gone. */}
                                            {!CLOSED_STATUSES.has(iv.status) && (
                                                <IconButton icon={<Pencil size={16} />} label="Reschedule or Edit" variant={ButtonVariant.TINTED} size={ButtonSize.SM} tooltip onClick={() => openEdit(iv)} />
                                            )}
                                            <IconButton icon={<ClipboardList size={16} />} label="Add Scorecard" variant={ButtonVariant.TINTED} size={ButtonSize.SM} tooltip onClick={() => openScorecard(iv)} />
                                        </>
                                    )}
                                    <IconButton icon={<Clock size={16} />} label="Version History" variant={ButtonVariant.TINTED} size={ButtonSize.SM} tooltip onClick={() => setHistoryId(iv.id)} />
                                </div>
                            )}
                        />
                    ))}
                </div>
            )}

            {/* Schedule interview */}
            <FormDialog
                open={scheduleOpen}
                onOpenChange={(o) => { if (!o) closeSchedule(); }}
                size="default"
                icon={<MessageSquareText />}
                title={editingId ? "Reschedule Interview" : "Schedule Interview"}
                description={offered && !editingId
                    ? `Share the scheduling link so ${applicantName} can pick a slot`
                    : notify
                        ? `${applicantName} and the panel are emailed`
                        : "Nothing is emailed unless you switch it on below"}
                formId="interview-schedule"
                submitLabel={editingId ? (notify ? "Save & Notify" : "Save") : offered ? "Offer slot" : notify ? "Schedule & Invite" : "Schedule"}
                submitting={scheduleMut.isPending}
                submitDisabled={!canSchedule}
                hasUnsavedChanges={JSON.stringify([form, round, offered, notify]) !== openedSchedule}
            >
                <form
                    id="interview-schedule"
                    className="flex flex-col gap-4"
                    onSubmit={(e) => { e.preventDefault(); if (canSchedule && !scheduleMut.isPending) scheduleMut.mutate(); }}
                >
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                        <NumberField label="Round" isRequired steppers={false} minValue={1} formatOptions={{ maximumFractionDigits: 0 }}
                            value={round} onChange={setRound} />
                        <Field>
                            <FieldLabel htmlFor="interview-type">Type</FieldLabel>
                            <OptionSelect id="interview-type" value={form.type ?? ""} options={TYPES} onChange={(v) => setForm({ ...form, type: v })} />
                        </Field>
                        <Field>
                            <FieldLabel htmlFor="interview-mode">Mode</FieldLabel>
                            <OptionSelect id="interview-mode" value={form.mode ?? ""} options={MODES} onChange={(v) => setForm({ ...form, mode: v })} />
                        </Field>
                    </div>
                    {/* Only show the self-scheduling toggle for new slots, not reschedules. */}
                    {!editingId && (
                        <div className="flex items-center gap-2.5">
                            <Switch size="sm" checked={offered} onCheckedChange={setOffered} id="slot-offered-toggle" />
                            <label htmlFor="slot-offered-toggle" className="cursor-pointer text-sm select-none">
                                Let the candidate pick their slot
                            </label>
                        </div>
                    )}
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <DatePickerField label="Start date" value={datePart(form.scheduledStart)}
                            onChange={(d) => setForm({ ...form, scheduledStart: d ? joinLocal(d, timePart(form.scheduledStart)) : "" })} />
                        <TimePickerField label="Start time" value={timePart(form.scheduledStart)}
                            onChange={(t) => setForm({ ...form, scheduledStart: joinLocal(datePart(form.scheduledStart), t) })} />
                        {/* An interview cannot end before it starts. */}
                        <DatePickerField label="End date" minValue={datePart(form.scheduledStart) || undefined} value={datePart(form.scheduledEnd)}
                            onChange={(d) => setForm({ ...form, scheduledEnd: d ? joinLocal(d, timePart(form.scheduledEnd)) : "" })} />
                        <TimePickerField label="End time" value={timePart(form.scheduledEnd)}
                            onChange={(t) => setForm({ ...form, scheduledEnd: joinLocal(datePart(form.scheduledEnd), t) })} />
                    </div>
                    {form.scheduledStart && form.scheduledEnd && !endAfterStart && (
                        <p className="text-xs text-destructive">The end has to be after the start.</p>
                    )}
                    <Field>
                        <FieldLabel htmlFor="interview-place">{form.mode === "ONLINE" ? "Meeting link" : "Location"}</FieldLabel>
                        <Input
                            id="interview-place"
                            placeholder={form.mode === "ONLINE" ? "https://…" : "Office, room or address"}
                            value={(form.mode === "ONLINE" ? form.meetingLink : form.location) ?? ""}
                            onChange={(e) => setForm(form.mode === "ONLINE" ? { ...form, meetingLink: e.target.value } : { ...form, location: e.target.value })}
                        />
                    </Field>
                    <Field>
                        <FieldLabel id="interview-panel-label">Panelists</FieldLabel>
                        <PersonPicker
                            multiple
                            aria-labelledby="interview-panel-label"
                            placeholder="Add interviewers…"
                            people={people}
                            value={form.panelistIds ?? []}
                            onChange={(ids) => setForm({ ...form, panelistIds: ids })}
                        />
                        <FieldDescription>
                            {offered
                                ? "Optional — panelists are invited after the candidate books their slot."
                                : "Interviewers to invite and who can score this round."}
                        </FieldDescription>
                    </Field>
                    <EmailToggle
                        checked={notify}
                        onChange={setNotify}
                        label={offered && !editingId ? "Email the candidate and panel once a slot is booked" : "Email the candidate and panel"}
                    />
                </form>
            </FormDialog>

            <ConfirmDialog
                open={!!cancelFor}
                onClose={() => setCancelFor(null)}
                variant={ConfirmDialogKind.WARNING}
                title="Cancel this interview?"
                message={cancelFor ? `Round ${cancelFor.round} with ${applicantName}` : ""}
                confirmLabel="Cancel interview"
                cancelLabel="Keep it"
                loading={statusMut.isPending}
                onConfirm={() => { if (cancelFor) statusMut.mutate({ id: cancelFor.id, status: "CANCELLED", notify }, { onSettled: () => setCancelFor(null) }); }}
            >
                <EmailToggle checked={notify} onChange={setNotify} label="Email the candidate and panel" />
            </ConfirmDialog>

            {/* Scorecard capture */}
            <FormDialog
                open={!!scoreFor}
                onOpenChange={(o) => { if (!o) setScoreFor(null); }}
                size="sm"
                icon={<ClipboardList />}
                title="Interview Scorecard"
                description={scoreFor ? `${applicantName} · Round ${scoreFor.round}` : undefined}
                formId="interview-scorecard"
                submitLabel="Save Scorecard"
                submitting={scoreMut.isPending}
                // Held until the rubric is in AND a rating has actually been given: the server
                // validates the rating against the scale, so an unset one was an enabled button
                // that failed on press.
                submitDisabled={!ratingGiven || !decisions || !score.recommendation}
                hasUnsavedChanges={scoreChanged}
            >
                <form
                    id="interview-scorecard"
                    className="flex flex-col gap-4"
                    onSubmit={(e) => { e.preventDefault(); if (ratingGiven && decisions && score.recommendation && !scoreMut.isPending) scoreMut.mutate(); }}
                >
                    {/* The rubric, when one is configured. Each criterion is stored against its
                        factor id, so a later rename of the label cannot silently re-point a score
                        that was already given. */}
                    {factors.length > 0 && scale && (
                        <div>
                            <p className="mb-2 text-xs text-muted-foreground">{rubric?.template?.name ?? "Criteria"}</p>
                            <div className="flex flex-col gap-2.5">
                                {factors.map((factor) => (
                                    <div key={factor.id} className="flex items-center gap-3">
                                        <span className="min-w-0 flex-1 text-sm">
                                            {factor.label}
                                            {Number(factor.weight) !== 1 && (
                                                <span className="ml-1.5 text-xs text-muted-foreground">×{Number(factor.weight)}</span>
                                            )}
                                        </span>
                                        <RatingControl
                                            scale={scale}
                                            value={score.factorScores?.[factor.id] ?? ""}
                                            onChange={(v) => setFactor(factor.id, v)}
                                            ariaLabel={`${factor.label} — ${scale.label}`}
                                        />
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}
                    {/* Both controls wait for the server to say which vocabulary applies,
                        rather than guessing one and correcting it a moment later. */}
                    {!scale || !decisions ? (
                        <div className="flex justify-center py-3"><Spinner aria-label="Loading scorecard" /></div>
                    ) : (
                        <>
                            <div>
                                <p className="mb-1.5 text-xs text-muted-foreground">Overall Rating · {scale.label}</p>
                                <RatingControl
                                    scale={scale}
                                    value={score.overallRating >= scale.min ? score.overallRating : ""}
                                    onChange={(v) => editScore({ overallRating: v ?? -1 })}
                                    ariaLabel={`Overall rating — ${scale.label}`}
                                    className="w-full"
                                />
                            </div>
                            <Field>
                                {/* The set's own name is the label when it is short enough to read
                                    as one ("Hire / Hold / Reject"); otherwise it would wrap and the
                                    generic word is clearer. */}
                                <FieldLabel htmlFor="interview-decision">{decisions.label.length > 40 ? "Decision" : decisions.label}</FieldLabel>
                                <OptionSelect
                                    id="interview-decision"
                                    value={score.recommendation}
                                    onChange={(v) => editScore({ recommendation: v })}
                                    options={decisions.options.map((o) => ({ value: o.value, label: o.label }))}
                                />
                            </Field>
                        </>
                    )}
                    {scale && !ratingGiven && (
                        <p className="text-xs text-muted-foreground">Give an overall rating to save this scorecard.</p>
                    )}
                    <Field>
                        <FieldLabel htmlFor="interview-comments">Comments</FieldLabel>
                        <Textarea
                            id="interview-comments"
                            rows={3}
                            value={score.comments ?? ""}
                            onChange={(e) => editScore({ comments: e.target.value })}
                            placeholder="What did you see? Evidence beats adjectives."
                        />
                    </Field>
                    {scoreFor && (scoreFor.scorecards?.length ?? 0) > 0 && (
                        <div>
                            <p className="mb-1 text-xs text-muted-foreground">Existing Scorecards</p>
                            <div className="flex flex-wrap gap-1">
                                {scoreFor.scorecards!.map((sc) => (
                                    <Badge variant='neutral' key={sc.id}>{`${sc.overallRating}${
                                            sc.ratingScale && scale && sc.ratingScale === scale.id ? `/${scale.max}` : ""
                                        } · ${
                                            decisions?.options.find((o) => o.value === sc.recommendation)?.label
                                                ?? sc.recommendation.replace(/_/g, " ").toLowerCase()
                                        }`}</Badge>
                                ))}
                            </div>
                        </div>
                    )}
                </form>
            </FormDialog>

            <RecruitmentVersionHistoryDialog
                open={!!historyId}
                onClose={() => setHistoryId(null)}
                type="INTERVIEW"
                id={historyId ?? ""}
                title="Interview History"
            />
            {shareDialog}
        </SettingsSection>
    );
};

export default InterviewsPanel;
