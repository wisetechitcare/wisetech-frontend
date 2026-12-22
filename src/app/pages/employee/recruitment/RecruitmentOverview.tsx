import { useCallback, useState } from "react";
import { useQuery, keepPreviousData } from "@tanstack/react-query";
import {
  Bell,
  BarChart2,
  Clock,
  ExternalLink,
  Users,
  CheckCircle2,
  ClipboardList,
  UserCircle2,
  MessageSquare,
  UserCheck,
} from "lucide-react";
import { cn } from "@/ds/lib/utils";
import type { StatusTone, Tone } from "@/ds/lib/tone";
import { Badge } from "@/ds/ui/badge";
import { Tooltip } from "@/ds/ui/tooltip";
import { Spinner } from "@/ds/ui/spinner";
import { Card } from "@/ds/ui/card";
import { AutoGrid } from "@/ds/patterns/auto-grid";
import { StatCard } from "@/ds/patterns/stat-card";
import { PageHeader } from "@/ds/patterns/page-header";
import { SectionHeader } from "@/ds/patterns/section-header";
import { EmptyState } from "@/ds/patterns/empty-state";
import { CurrencySymbol } from "@app/modules/common/components/ui/CurrencySymbol";
import PeriodFilter, {
  type PeriodRange,
} from "@app/modules/common/components/PeriodFilter";
import { queryKeys } from "@/lib/queryKeys";
import ApplicationsDrillDown from "./ApplicationsDrillDown";
import { apiErrorMessage } from "@utils/apiError";
import { getRecruitmentOverview, type OrgScoped } from "@services/recruitment";
import { PeriodMode } from "@/constants/common";
import Button from "@/components/common/button/Button";

/** A bar whose stage has no configured colour. */
const FALLBACK_COLOR = "var(--muted-foreground)";

const OFFER_TONE: Record<string, StatusTone> = {
  ACCEPTED: "success",
  PENDING: "warning",
  DECLINED: "danger",
  EXPIRED: "brand",
};

const titleCase = (s: string) =>
  s ? s.charAt(0) + s.slice(1).toLowerCase() : s;

/** Horizontal magnitude bar. Fill uses the config (admin-set) identity colour. */
const BarRow = ({
  label,
  count,
  max,
  color,
  onOpen,
}: {
  label: string;
  count: number;
  max: number;
  color?: string | null;
  onOpen?: () => void;
}) => {
  const pct =
    max > 0 && count > 0 ? Math.max(5, Math.round((count / max) * 100)) : 0;
  const clickable = Boolean(onOpen) && count > 0;
  return (
    <div
      className={cn(
        "flex min-w-0 items-center gap-2.5",
        clickable &&
          "cursor-pointer -mx-1 rounded px-1 py-0.5 transition-colors hover:bg-muted/60",
      )}
      onClick={clickable ? onOpen : undefined}
      role={clickable ? "button" : undefined}
      tabIndex={clickable ? 0 : undefined}
      onKeyDown={
        clickable
          ? (e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onOpen?.();
              }
            }
          : undefined
      }
      aria-label={clickable ? `${label}: ${count}. Open the list.` : undefined}
    >
      <Tooltip content={label}>
        <span className="w-[88px] shrink-0 truncate text-xs font-semibold text-muted-foreground sm:w-[132px]">
          {label}
        </span>
      </Tooltip>
      <Tooltip content={clickable ? `${count} — click to see who` : `${count}`}>
        <div className="flex-1 min-w-0 h-5 rounded-full bg-muted overflow-hidden">
          <div
            className="h-full rounded-full transition-[width] duration-500"
            style={{
              width: `${pct}%`,
              backgroundColor: color ?? FALLBACK_COLOR,
            }}
          />
        </div>
      </Tooltip>
      <span className="w-7 shrink-0 text-right text-sm font-bold">{count}</span>
    </div>
  );
};

/**
 * A duration at the precision the data earns.
 */
const dayWord = (n: number): string => {
  if (n < 0.5) return "less than a day";
  const whole = Math.round(n);
  return `${whole} ${whole === 1 ? "day" : "days"}`;
};

/** Compact form for the KPI tile: "< 1 d", "7 d", "14 d". */
const compactDay = (n: number): string =>
  n < 0.5 ? "< 1 d" : `${Math.round(n)} d`;

/**
 * One step of the hiring process.
 */
const StageRow = ({
  name,
  color,
  avgDays,
  samples,
  openCount,
  oldestOpenDays,
  oldestOpenBand,
}: {
  name: string;
  color?: string | null;
  avgDays: number | null;
  samples: number;
  openCount: number;
  oldestOpenDays: number | null;
  oldestOpenBand: "fresh" | "ageing" | "stalled" | null;
}) => (
  <div className="flex flex-wrap items-center gap-2.5 py-1">
    <span
      className="size-2 shrink-0 rounded-full"
      style={{ backgroundColor: color ?? FALLBACK_COLOR }}
    />
    <Tooltip content={name}>
      <span className="w-[96px] shrink-0 truncate text-xs font-semibold sm:w-[150px]">
        {name}
      </span>
    </Tooltip>
    <span className="min-w-36 flex-1 text-xs text-muted-foreground">
      {avgDays == null
        ? "No one has moved past this step yet"
        : samples < 3
          ? `Usually takes ${dayWord(avgDays)} — but only ${samples === 1 ? "1 person has" : `${samples} people have`} gone through so far`
          : `Usually takes ${dayWord(avgDays)}`}
    </span>
    {openCount > 0 && (
      <Tooltip
        content={`${openCount === 1 ? "1 person is" : `${openCount} people are`} waiting here. The one waiting longest has been here ${dayWord(oldestOpenDays ?? 0)}.`}
      >
        <Badge
          tabIndex={0}
          variant={
            oldestOpenBand === "stalled"
              ? "danger"
              : oldestOpenBand === "ageing"
                ? "warning"
                : "neutral"
          }
        >{`${openCount} waiting · longest ${dayWord(oldestOpenDays ?? 0)}`}</Badge>
      </Tooltip>
    )}
  </div>
);

const EmptyHint = ({ text }: { text: string }) => (
  <p className="py-3 text-xs text-muted-foreground">{text}</p>
);

/** Card lead-in using the kit's SectionHeader. */
const CardTitle = ({
  title,
  hint,
  tone,
  icon,
}: {
  title: string;
  hint?: string;
  tone: Tone | (string & {});
  icon: React.ReactNode;
}) => (
  <div className="mb-3">
    <SectionHeader tone={tone} icon={icon} title={title} description={hint} />
  </div>
);

const RecruitmentOverview = ({ companyId }: OrgScoped) => {
  const [period, setPeriod] = useState<{
    from?: string;
    to?: string;
    label: string;
  }>({ label: "All Time" });

  const onPeriodChange = useCallback((r: PeriodRange) => {
    setPeriod({
      from: r.start?.toISOString(),
      to: r.end?.toISOString(),
      label: r.label || "All Time",
    });
  }, []);

  const range = { from: period.from, to: period.to };

  const { data, isLoading, isFetching, isError, error, refetch } = useQuery({
    queryKey: queryKeys.recruitment.overview({ ...range, companyId }),
    queryFn: () => getRecruitmentOverview(range, companyId),
    placeholderData: keepPreviousData,
  });

  const [drillDown, setDrillDown] = useState<{
    title: string;
    statusId?: string;
    sourceId?: string;
  } | null>(null);

  // NEVER return early above the header — the PeriodFilter lives in it and must stay mounted.
  const header = (
    <PageHeader
      title="Recruitment Overview"
      description={
        period.label === "Pick a range"
          ? "Choose a start and end date to see that period."
          : `How hiring is going — showing ${period.label}.`
      }
      actions={
        <PeriodFilter
          initialMode={PeriodMode.ALL_YEAR}
          allowedModes={[
            PeriodMode.DAILY,
            PeriodMode.WEEKLY,
            PeriodMode.MONTHLY,
            PeriodMode.YEARLY,
            PeriodMode.ALL_YEAR,
            PeriodMode.CUSTOM,
          ]}
          storageKey="recruitment:overview:period"
          dateStyle="compact"
          navMinWidth={150}
          onChange={onPeriodChange}
        />
      }
    />
  );

  if (!data) {
    return (
      <div className="mx-auto max-w-[1600px] p-2 sm:p-4">
        {header}
        <div className="mt-4">
          {isLoading ? (
            <div className="flex justify-center py-16">
              <Spinner className="size-8 text-primary" aria-label="Loading overview" />
            </div>
          ) : isError ? (
            <EmptyState
              variant="error"
              title="Could not load the overview"
              description={apiErrorMessage(error, "Check your connection and try again.")}
              action={
                <Button onClick={() => refetch()}>Retry</Button>
              }
            />
          ) : (
            <EmptyState
              title="Nothing to Show Yet"
              description="Numbers appear here once requisitions and applications exist."
            />
          )}
        </div>
      </div>
    );
  }

  const {
    kpis,
    funnel,
    candidatesBySource,
    referralsByEmployee = [],
    requisitionsByStatus,
    offersByAcceptance,
    stageDurations,
    timeToHire,
  } = data;

  const funnelMax = Math.max(1, ...funnel.map((f) => f.count));
  const sourceMax = Math.max(1, ...candidatesBySource.map((s) => s.count));
  const referralMax = Math.max(1, ...referralsByEmployee.map((r) => r.count));
  const conversion =
    kpis.totalApplications > 0
      ? Math.round((kpis.hires / kpis.totalApplications) * 100)
      : 0;

  const kpiTiles: Array<{
    label: string;
    value: number | string;
    tone: Tone;
    icon: React.ReactNode;
  }> = [
    { label: "Open Roles", value: kpis.openRequisitions, tone: "blue", icon: <ClipboardList size={20} /> },
    { label: "In Process", value: kpis.activeCandidates, tone: "purple", icon: <UserCircle2 size={20} /> },
    { label: "Scheduled", value: kpis.interviewsScheduled, tone: "cyan", icon: <MessageSquare size={20} /> },
    { label: "Offers Out", value: kpis.offersOutstanding, tone: "amber", icon: <CurrencySymbol /> },
    { label: "Hired", value: kpis.hires, tone: "green", icon: <UserCheck size={20} /> },
    {
      label: "Time to Hire",
      value: timeToHire.medianDays == null ? "—" : compactDay(timeToHire.medianDays),
      tone: "slate",
      icon: <BarChart2 size={20} />,
    },
  ];

  const stalledStages = stageDurations.filter((d) => d.oldestOpenBand === "stalled");
  const needsAttentionItems: Array<{ text: string; tone: StatusTone }> = [
    ...(requisitionsByStatus.pending > 0
      ? [{ text: `${requisitionsByStatus.pending} role${requisitionsByStatus.pending > 1 ? "s" : ""} waiting for approval`, tone: "warning" as const }]
      : []),
    ...(kpis.offersOutstanding > 0
      ? [{ text: `${kpis.offersOutstanding} offer${kpis.offersOutstanding > 1 ? "s" : ""} outstanding`, tone: "brand" as const }]
      : []),
    ...stalledStages.map((d) => ({
      text: `Someone stuck in "${d.name}"${d.oldestOpenDays != null ? ` — ${dayWord(d.oldestOpenDays)}` : ""}`,
      tone: "danger" as const,
    })),
  ];

  return (
    <div className="mx-auto max-w-[1600px] p-2 sm:p-4">
      {header}

      {/* Thin refresh indicator — stays mounted so the period filter doesn't remount. */}
      <div className="mt-2 h-[3px] mb-2 overflow-hidden rounded-full">
        {isFetching && (
          <div className="h-full w-full animate-pulse rounded-full bg-primary/60" />
        )}
      </div>

      {isError && (
        <p className="mb-3 text-[13px] text-destructive">
          Could not load {period.label}. Showing the last figures that loaded.{" "}
          {apiErrorMessage(error, "")}
        </p>
      )}

      {needsAttentionItems.length > 0 && (
        <Card variant="panel" className="mb-4 p-4">
          <CardTitle
            tone="amber"
            icon={<Bell size={20} />}
            title="Needs Attention"
            hint="Items that may need action today."
          />
          <div className="flex flex-wrap gap-1.5">
            {needsAttentionItems.map((item) => (
              <Badge key={item.text} variant={item.tone}>
                {item.text}
              </Badge>
            ))}
          </div>
        </Card>
      )}

      {/* KPI strip — single scrollable row; each tile shrinks to 185 px before triggering scroll */}
      <div className="mb-4 flex gap-3 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {kpiTiles.map((t) => (
          <StatCard
            key={t.label}
            size="sm"
            className="flex-1 min-w-[185px]"
            label={t.label}
            value={t.value}
            tone={t.tone}
            icon={t.icon}
          />
        ))}
      </div>

      <Card variant="panel" className="mb-4 p-4">
        <CardTitle
          tone="blue"
          icon={<BarChart2 size={20} />}
          title="Where Candidates Are"
          hint={`${kpis.totalApplications} people applied · ${conversion} in every 100 were hired · ${kpis.publishedPostings} jobs live on the careers page`}
        />
        {funnel.length === 0 ? (
          <EmptyHint text="No hiring steps set up yet. Add them in the Configure tab." />
        ) : (
          <div className="flex flex-col gap-2">
            {funnel.map((f) => (
              <BarRow
                key={f.id}
                label={f.name}
                count={f.count}
                max={funnelMax}
                color={f.color}
                onOpen={() =>
                  setDrillDown({
                    title: `${f.name} — ${f.count} ${f.count === 1 ? "candidate" : "candidates"}`,
                    statusId: f.id,
                  })
                }
              />
            ))}
          </div>
        )}
      </Card>

      <Card variant="panel" className="mb-4 p-4">
        <CardTitle
          tone="amber"
          icon={<Clock size={20} />}
          title="How Long Each Step Takes"
          hint={
            timeToHire.count >= 5
              ? `Across ${timeToHire.count} hires, most people were hired within ${dayWord(timeToHire.medianDays ?? 0)}, and 9 out of 10 within ${dayWord(timeToHire.p90Days ?? 0)}.`
              : timeToHire.count > 0
                ? `Based on ${timeToHire.count === 1 ? "1 hire" : `${timeToHire.count} hires`} so far, hiring took about ${dayWord(timeToHire.medianDays ?? 0)} — too few to read as a trend yet.`
                : "How long people usually wait at each step, and who is waiting right now."
          }
        />
        {stageDurations.length === 0 ? (
          <EmptyHint text="Nobody has moved between steps yet, so there is nothing to measure." />
        ) : (
          <div className="flex flex-col gap-1">
            {stageDurations.map((d) => (
              <StageRow
                key={d.statusId}
                name={d.name}
                color={d.color}
                avgDays={d.avgDays}
                samples={d.samples}
                openCount={d.openCount}
                oldestOpenBand={d.oldestOpenBand}
                oldestOpenDays={d.oldestOpenDays}
              />
            ))}
          </div>
        )}
      </Card>

      <AutoGrid min={340}>
        <Card variant="panel" className="p-4">
          <CardTitle
            tone="purple"
            icon={<ExternalLink size={20} />}
            title="Where Applications Come From"
            hint="The bar counts applications from each source; hired is the number worth spending on."
          />
          {candidatesBySource.length === 0 ? (
            <EmptyHint text="No applications yet." />
          ) : (
            <div className="flex flex-col gap-2">
              {candidatesBySource.map((s) => (
                <div key={s.id}>
                  <BarRow
                    label={s.name}
                    count={s.count}
                    max={sourceMax}
                    color={s.color}
                    onOpen={() =>
                      setDrillDown({
                        title: `From ${s.name} — ${s.count} ${s.count === 1 ? "candidate" : "candidates"}`,
                        sourceId: s.id,
                      })
                    }
                  />
                  {s.hires > 0 && (
                    <p className="mt-0.5 pl-[100px] text-[11.5px] text-muted-foreground sm:pl-[136px]">
                      {s.hires} hired — {s.hireRatePct} in every 100 who applied
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card variant="panel" className="p-4">
          <CardTitle
            tone="cyan"
            icon={<Users size={20} />}
            title="Employee Referrals"
            hint="Who referred candidates — from the referrer named on the applicant record."
          />
          {referralsByEmployee.length === 0 ? (
            <EmptyHint text="No employee referrals recorded in this period." />
          ) : (
            <div className="flex flex-col gap-2">
              {referralsByEmployee.map((r) => (
                <div key={r.id}>
                  <BarRow
                    label={r.name}
                    count={r.count}
                    max={referralMax}
                    color={null}
                  />
                  {r.hires > 0 && (
                    <p className="mt-0.5 pl-[100px] text-[11.5px] text-muted-foreground sm:pl-[136px]">
                      {r.hires} hired — {r.hireRatePct} in every 100 referred applications
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card variant="panel" className="p-4">
          <CardTitle
            tone="success"
            icon={<CheckCircle2 size={20} />}
            title="Approvals & Offers"
            hint="Roles waiting for sign-off, and how candidates have replied to their offers."
          />
          <div className="flex flex-col gap-4">
            <div>
              <p className="heading-case mb-1.5 text-xs font-medium text-muted-foreground">
                Role Requests
              </p>
              <div className="flex flex-wrap gap-1.5">
                <Badge variant="warning">{`Waiting for Approval ${requisitionsByStatus.pending}`}</Badge>
                <Badge variant="success">{`Open ${requisitionsByStatus.approved}`}</Badge>
                <Badge variant="danger">{`Turned Down ${requisitionsByStatus.rejected}`}</Badge>
              </div>
            </div>
            <div>
              <p className="heading-case mb-1.5 text-xs font-medium text-muted-foreground">
                Offers
              </p>
              {offersByAcceptance.length === 0 ? (
                <p className="text-xs text-muted-foreground">No offers sent yet.</p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {offersByAcceptance.map((o) => (
                    <Badge variant={OFFER_TONE[o.status] ?? "brand"} key={o.status}>
                      {`${titleCase(o.status)} ${o.count}`}
                    </Badge>
                  ))}
                </div>
              )}
            </div>
          </div>
        </Card>
      </AutoGrid>

      {drillDown && (
        <ApplicationsDrillDown
          open
          onClose={() => setDrillDown(null)}
          title={drillDown.title}
          statusId={drillDown.statusId}
          sourceId={drillDown.sourceId}
          from={period.from}
          to={period.to}
          companyId={companyId}
        />
      )}
    </div>
  );
};

export default RecruitmentOverview;
