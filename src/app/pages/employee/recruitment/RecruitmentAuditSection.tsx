import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Spinner } from "@/ds/ui/spinner";
import { SettingsSection, TRIO } from "@app/modules/common/components/ui";
import { formatDateTime } from "@utils/dateFormats";
import { getRecruitmentAuditLogByTarget, type RecruitmentAuditEntry } from "@services/recruitment";

interface Props {
    targetType: string;
    targetId: string;
    companyId?: string;
}

const ACTION_LABEL: Record<string, string> = {
    "data.candidate.created": "Candidate created",
    "data.candidate.updated": "Candidate updated",
    "data.candidate.archived": "Candidate archived",
    "data.candidate.erased": "Candidate data erased",
    "data.application.created": "Application submitted",
    "workflow.application.stage_changed": "Stage changed",
    "data.offer.created": "Offer created",
    "data.offer.updated": "Offer updated",
    "data.interview.scheduled": "Interview scheduled",
    "data.interview.updated": "Interview updated",
};

const OUTCOME_COLOR: Record<string, string> = {
    success: "#22c55e",
    failure: "#ef4444",
    denied: "#f59e0b",
};

const EntryRow = ({ entry, isLast }: { entry: RecruitmentAuditEntry; isLast: boolean }) => {
    const [expanded, setExpanded] = useState(false);
    const hasChanges = entry.changes && Object.keys(entry.changes).length > 0;
    const dot = OUTCOME_COLOR[entry.outcome] ?? "#6b7280";

    return (
        <div style={{ display: "flex", gap: 10, position: "relative" }}>
            {!isLast && (
                <div
                    aria-hidden
                    style={{
                        position: "absolute",
                        left: 5,
                        top: 20,
                        bottom: -4,
                        width: 2,
                        backgroundColor: "var(--border)",
                    }}
                />
            )}
            <div
                aria-hidden
                style={{
                    flexShrink: 0,
                    width: 12,
                    height: 12,
                    borderRadius: "50%",
                    backgroundColor: dot,
                    marginTop: 5,
                    zIndex: 1,
                }}
            />
            <div style={{ flex: 1, minWidth: 0, paddingBottom: isLast ? 0 : 12 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }}>
                    <span style={{ fontWeight: 600, fontSize: 12.5, lineHeight: 1.4 }}>
                        {ACTION_LABEL[entry.action] ?? entry.action}
                    </span>
                    <span style={{ color: "var(--muted-foreground)", whiteSpace: "nowrap", fontSize: 11, flexShrink: 0 }}>
                        {formatDateTime(entry.occurredAt)}
                    </span>
                </div>
                <span style={{ color: "var(--muted-foreground)", display: "block", marginTop: 2, fontSize: 12 }}>
                    {entry.summary}
                </span>
                {hasChanges && (
                    <div style={{ marginTop: 4 }}>
                        <button
                            type="button"
                            onClick={() => setExpanded((p) => !p)}
                            style={{
                                cursor: "pointer",
                                color: "var(--primary)",
                                background: "none",
                                border: "none",
                                padding: 0,
                                fontSize: 11,
                            }}
                        >
                            {expanded
                                ? "Hide changes"
                                : `${Object.keys(entry.changes!).length} field${Object.keys(entry.changes!).length === 1 ? "" : "s"} changed`}
                        </button>
                        {expanded && (
                            <div style={{ marginTop: 4, display: "flex", flexDirection: "column", gap: 2 }}>
                                {Object.entries(entry.changes!).map(([field, diff]) => (
                                    <span key={field} style={{ display: "block", fontSize: 11, color: "var(--muted-foreground)" }}>
                                        <strong>{field}</strong>:{" "}
                                        <span style={{ opacity: 0.6 }}>{String(diff.old ?? "—")}</span>
                                        {" → "}
                                        <strong>{String(diff.new ?? "—")}</strong>
                                    </span>
                                ))}
                            </div>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
};

export const RecruitmentAuditSection = ({ targetType, targetId, companyId }: Props) => {
    const { data, isLoading, isError, refetch, isFetching } = useQuery({
        queryKey: ["recruitment-audit", targetType, targetId, companyId],
        queryFn: () => getRecruitmentAuditLogByTarget(targetType, targetId, { companyId }),
        staleTime: 30_000,
    });

    const entries = data?.entries ?? [];

    return (
        <SettingsSection
            tone={TRIO.amber}
            icon="time"
            title="Recruitment Audit Log"
            description={
                isLoading
                    ? "Loading…"
                    : `${data?.total ?? 0} event${(data?.total ?? 0) === 1 ? "" : "s"} recorded`
            }
        >
            {isLoading ? (
                <div style={{ display: "flex", justifyContent: "center", padding: "12px 0" }}>
                    <Spinner className="size-6" />
                </div>
            ) : isError ? (
                <span style={{ display: "block", textAlign: "center", padding: "8px 0", fontSize: 12, color: "var(--destructive)" }}>
                    Failed to load audit log.{" "}
                    <button
                        type="button"
                        style={{ cursor: "pointer", color: "var(--primary)", background: "none", border: "none", padding: 0, fontSize: 12 }}
                        onClick={() => void refetch()}
                    >
                        Retry
                    </button>
                </span>
            ) : entries.length === 0 ? (
                <span style={{ color: "var(--muted-foreground)", display: "block", textAlign: "center", padding: "8px 0", fontSize: 12 }}>
                    No audit events recorded yet.
                </span>
            ) : (
                <div>
                    {entries.map((entry, i) => (
                        <EntryRow key={entry.id} entry={entry} isLast={i === entries.length - 1} />
                    ))}
                    {data?.nextCursor && (
                        <button
                            type="button"
                            disabled={isFetching}
                            onClick={() => void refetch()}
                            style={{
                                marginTop: 8,
                                cursor: "pointer",
                                color: "var(--primary)",
                                background: "none",
                                border: "none",
                                padding: 0,
                                fontSize: 11,
                            }}
                        >
                            {isFetching ? "Loading…" : "Load older events"}
                        </button>
                    )}
                </div>
            )}
        </SettingsSection>
    );
};
