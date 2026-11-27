import React, { useEffect, useMemo, useState } from "react";
import {
  CalendarDays,
  CornerDownRight,
  Info,
  Link2,
  Link2Off,
  Network,
  Save,
  TriangleAlert,
  X,
} from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { Badge } from "@/ds/ui/badge";
import { Button } from "@/ds/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/ds/ui/dialog";
import { Input } from "@/ds/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/ds/ui/select";
import { Spinner } from "@/ds/ui/spinner";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/ds/ui/tooltip";
import { cn } from "@/ds/lib/utils";
import { toast } from "@/ds/ui/sonner";
import { FiscalYearRangeField } from "@app/modules/common/components/ui/FiscalYearRangeField";
import {
  createPrefixSetting,
  fetchAllPrefixSettings,
  fetchDocumentNumberPreview,
  fetchLeadNumberPreview,
  fetchProjectNumberPreview,
  setPrefixSequenceLink,
  updatePrefixSetting,
} from "@services/options";
import { fetchCompanyOverview } from "@services/company";
import { useOrgScope } from "@hooks/useOrgScope";
import { getDefaultFiscalYear, toCanonicalFiscalYearRange } from "@utils/fiscalYearRange";
import {
  FISCAL_YEAR_FORMAT_OPTIONS,
  SEQUENCE_PAD_OPTIONS,
  asFiscalYearFormat,
  formatFiscalYearSegment,
  formatSequence,
  resolveSequencePad,
  type FiscalYearFormat,
} from "@utils/fiscalYearSegment";

interface PerOrgPrefixSettingsProps {
  /** Human label, e.g. 'Lead'. */
  typeLabel: string;
  /** Enum value, e.g. 'LEAD'. */
  typeValue: string;
  /**
   * The series is ONE continuous company-wide counter rather than one per
   * organization. Each organization still sets its own prefix TEXT; the number
   * runs across all of them and never resets on a fiscal-year rollover.
   *
   * PROJECT is the only such series today.
   */
  singleSeries?: boolean;
}

/** Local copy of the prefix_settings row shape — avoids importing PrefixSettingsForm (MUI/Formik). */
interface PrefixSetting {
  id: string;
  year: string;
  prefix: string;
  identifier: string;
  yearFormat?: string | null;
  numberPad?: number | null;
  organizationId?: string | null;
  sequenceSourceOrganizationId?: string | null;
}

interface RowState {
  organizationId: string;
  organizationName: string;
  settingId?: string;
  savedPrefix: string;
  prefix: string;
  sequenceSourceOrganizationId: string | null;
  yearFormat: FiscalYearFormat;
  numberPad: number;
  savedYearFormat: FiscalYearFormat;
  savedNumberPad: number;
}

interface Series {
  leader: RowState;
  followers: RowState[];
}

const PREFIX_SETTINGS_KEY = ["prefix-settings"] as const;
const COMPANY_OVERVIEW_KEY = ["company-overview"] as const;

const GRID_COLS = "minmax(180px,1fr) 132px 178px 210px 150px";

const PerOrgPrefixSettings: React.FC<PerOrgPrefixSettingsProps> = ({
  typeLabel,
  typeValue,
  singleSeries = false,
}) => {
  const { organizations: allOrganizations, isLoading: orgsLoading } = useOrgScope({
    includeAll: false,
    initialScopeId: "",
  });

  const organizations = useMemo(
    () => allOrganizations.filter((org) => !org.isRoot),
    [allOrganizations],
  );

  const [rows, setRows] = useState<RowState[]>([]);
  const [fiscalYear, setFiscalYear] = useState("");
  const [savedFiscalYear, setSavedFiscalYear] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [linkingOrgId, setLinkingOrgId] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);
  const queryClient = useQueryClient();
  const reload = () => {
    queryClient.removeQueries({ queryKey: PREFIX_SETTINGS_KEY });
    setReloadToken((n) => n + 1);
  };
  const [previews, setPreviews] = useState<Record<string, string>>({});
  const [infoOpen, setInfoOpen] = useState(false);

  useEffect(() => {
    if (!organizations.length) return;
    let cancelled = false;

    (async () => {
      try {
        setLoading(true);
        const [prefixResponse, companyResponse] = await Promise.all([
          queryClient.fetchQuery({ queryKey: PREFIX_SETTINGS_KEY, queryFn: fetchAllPrefixSettings, staleTime: 30_000 }),
          queryClient.fetchQuery({ queryKey: COMPANY_OVERVIEW_KEY, queryFn: fetchCompanyOverview, staleTime: 5 * 60_000 }),
        ]);
        if (cancelled) return;

        const settings: PrefixSetting[] = (prefixResponse?.data?.prefixSettings ?? []).filter(
          (s: PrefixSetting) => s.identifier === typeValue,
        );

        const newRows = organizations.map((org) => {
          const saved = settings.find((s) => s.organizationId === org.id);
          const rowFormat = asFiscalYearFormat(saved?.yearFormat);
          const rowPad = resolveSequencePad(saved?.numberPad, typeValue);
          return {
            organizationId: org.id,
            organizationName: org.name,
            settingId: saved?.id,
            savedPrefix: saved?.prefix ?? "",
            prefix: saved?.prefix ?? "",
            sequenceSourceOrganizationId: saved?.sequenceSourceOrganizationId ?? null,
            yearFormat: rowFormat,
            numberPad: rowPad,
            savedYearFormat: rowFormat,
            savedNumberPad: rowPad,
          };
        });
        setRows(newRows);

        const existingYear = settings.find((s) => s.year)?.year;
        const resolvedYear = toCanonicalFiscalYearRange(
          existingYear ||
            companyResponse?.data?.companyOverview?.fiscalYear ||
            getDefaultFiscalYear(),
        ) || getDefaultFiscalYear();
        setFiscalYear(resolvedYear);
        setSavedFiscalYear(toCanonicalFiscalYearRange(existingYear || "") || "");
      } catch {
        if (!cancelled) {
          toast.error(`Could not load ${typeLabel.toLowerCase()} prefix settings.`);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => { cancelled = true; };
  }, [organizations, typeValue, typeLabel, reloadToken, queryClient]);

  const configuredOrgIds = rows.filter((r) => r.settingId).map((r) => r.organizationId).join(",");
  useEffect(() => {
    const configured = configuredOrgIds ? configuredOrgIds.split(",").map((organizationId) => ({ organizationId })) : [];
    if (!configured.length) return;
    let cancelled = false;

    const previewFor = (organizationId: string) => {
      if (typeValue === "LEAD") return fetchLeadNumberPreview(organizationId);
      if (typeValue === "PROJECT") return fetchProjectNumberPreview(organizationId);
      if (typeValue === "PROFORMA" || typeValue === "INVOICE") {
        return fetchDocumentNumberPreview(typeValue, organizationId);
      }
      return null;
    };

    (async () => {
      const entries = await Promise.all(
        configured.map(async (row) => {
          try {
            const res = await previewFor(row.organizationId);
            return [row.organizationId, String(res?.data?.preview ?? "")] as const;
          } catch {
            return [row.organizationId, ""] as const;
          }
        }),
      );
      if (cancelled) return;
      setPreviews(Object.fromEntries(entries.filter(([, v]) => v)));
    })();

    return () => { cancelled = true; };
  }, [configuredOrgIds, typeValue, reloadToken]);

  const patchRow = (organizationId: string, patch: Partial<RowState>) =>
    setRows((prev) =>
      prev.map((row) => (row.organizationId === organizationId ? { ...row, ...patch } : row)),
    );

  const setPrefix = (organizationId: string, value: string) =>
    patchRow(organizationId, { prefix: value });

  const applyToAllRows = (patch: Partial<RowState>) =>
    setRows((prev) => prev.map((row) => ({ ...row, ...patch })));

  const commonOf = <T,>(pick: (row: RowState) => T): T | null => {
    if (!rows.length) return null;
    const first = pick(rows[0]);
    return rows.every((row) => pick(row) === first) ? first : null;
  };

  const effectiveShape = (row: RowState): { yearFormat: FiscalYearFormat; numberPad: number } => {
    const source = row.sequenceSourceOrganizationId
      ? rows.find((r) => r.organizationId === row.sequenceSourceOrganizationId)
      : undefined;
    return {
      yearFormat: source?.yearFormat ?? row.yearFormat,
      numberPad: source?.numberPad ?? row.numberPad,
    };
  };

  const commonFormat = commonOf((row) => effectiveShape(row).yearFormat);
  const commonPad = commonOf((row) => effectiveShape(row).numberPad);

  const yearOptions = FISCAL_YEAR_FORMAT_OPTIONS.map((o) => ({
    value: o.value,
    label: formatFiscalYearSegment(fiscalYear, o.value) || o.sample,
    hint: o.label,
  }));

  const rowSampleTail = (row: RowState, sequence: number) => {
    const shape = effectiveShape(row);
    const segment = formatFiscalYearSegment(fiscalYear, shape.yearFormat);
    const n = formatSequence(sequence, shape.numberPad);
    return segment ? `/${segment}/${n}` : `/${n}`;
  };

  const previewSequence = (row: RowState): number => {
    const preview = previews[row.organizationId] || "";
    if (!preview) return 1;
    const tail = preview.split("/").pop() ?? "";
    const parsed = parseInt(tail, 10);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 1;
  };

  const dirtyRows = rows.filter((row) => {
    const shape = effectiveShape(row);
    return (
      row.prefix.trim() !== row.savedPrefix
      || shape.yearFormat !== row.savedYearFormat
      || shape.numberPad !== row.savedNumberPad
    );
  });
  const yearDirty = !!fiscalYear && fiscalYear !== savedFiscalYear;
  const hasChanges = dirtyRows.length > 0 || yearDirty;

  const rowsToSave = yearDirty
    ? rows.filter((row) => row.prefix.trim() || row.settingId)
    : dirtyRows;
  const rowFor = (organizationId: string | null | undefined) =>
    organizationId ? rows.find((r) => r.organizationId === organizationId) : undefined;

  const series: Series[] = useMemo(() => {
    const leaderIds = new Set(
      rows.filter((r) => !r.sequenceSourceOrganizationId).map((r) => r.organizationId),
    );
    const isLeader = (r: RowState) =>
      !r.sequenceSourceOrganizationId || !leaderIds.has(r.sequenceSourceOrganizationId);

    return rows.filter(isLeader).map((leader) => ({
      leader,
      followers: rows.filter(
        (r) => r.sequenceSourceOrganizationId === leader.organizationId && r.organizationId !== leader.organizationId,
      ),
    }));
  }, [rows]);

  const seriesIdOf = (row: RowState) => row.sequenceSourceOrganizationId || row.organizationId;

  const duplicatePrefixes = useMemo(() => {
    const seriesByPrefix = new Map<string, Set<string>>();
    for (const row of rows) {
      const key = row.prefix.trim().toLowerCase();
      if (!key) continue;
      if (!seriesByPrefix.has(key)) seriesByPrefix.set(key, new Set());
      seriesByPrefix.get(key)!.add(seriesIdOf(row));
    }
    return new Set(
      [...seriesByPrefix.entries()].filter(([, ids]) => ids.size > 1).map(([key]) => key),
    );
  }, [rows]);

  const isDuplicate = (row: RowState) =>
    !!row.prefix.trim() && duplicatePrefixes.has(row.prefix.trim().toLowerCase());

  const canLink = (row: RowState) =>
    !singleSeries
    && !!row.settingId
    && !rows.some((r) => r.sequenceSourceOrganizationId === row.organizationId);

  const linkTargets = (row: RowState) =>
    rows.filter(
      (candidate) =>
        candidate.organizationId !== row.organizationId &&
        !!candidate.settingId &&
        !candidate.sequenceSourceOrganizationId,
    );

  const changeLink = async (row: RowState, targetId: string | null) => {
    if (!row.settingId) return;
    setLinkingOrgId(row.organizationId);
    try {
      await setPrefixSequenceLink(row.settingId, targetId);
      toast.success(
        targetId
          ? `${row.organizationName} now shares numbers with ${rowFor(targetId)?.organizationName ?? "the selected organization"}.`
          : `${row.organizationName} now numbers independently.`,
      );
      reload();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "Could not change the numbering link.");
    } finally {
      setLinkingOrgId(null);
    }
  };

  const handleSave = async () => {
    if (!fiscalYear) {
      toast.error("Set the fiscal year first.");
      return;
    }
    if (duplicatePrefixes.size) {
      toast.error("Two organizations on separate number series cannot share a prefix — their numbers would collide.");
      return;
    }

    setSaving(true);
    try {
      for (const row of rowsToSave) {
        const prefix = row.prefix.trim();
        if (!prefix) continue;
        if (row.settingId) {
          const shape = effectiveShape(row);
          await updatePrefixSetting(row.settingId, {
            prefix,
            year: fiscalYear,
            yearFormat: shape.yearFormat,
            numberPad: shape.numberPad,
          });
        } else {
          await createPrefixSetting({
            identifier: typeValue,
            year: fiscalYear,
            prefix,
            organizationId: row.organizationId,
            ...effectiveShape(row),
          });
        }
      }
      toast.success("Prefix settings saved.");
      reload();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "Could not save prefix settings.");
    } finally {
      setSaving(false);
    }
  };

  const getNextNumberDisplay = (row: RowState) => {
    const tail = rowSampleTail(row, previewSequence(row));
    const currentPrefixText = row.prefix.trim();
    return {
      fullText: currentPrefixText ? `${currentPrefixText}${tail}` : `[PREFIX]${tail}`,
      hasCustomPrefix: Boolean(currentPrefixText),
    };
  };

  if (loading || orgsLoading) {
    return (
      <div className="flex items-center justify-center gap-3 py-8">
        <Spinner className="size-5" aria-label="Loading" />
        <p className="text-sm font-medium text-muted-foreground">
          Loading {typeLabel.toLowerCase()} prefix settings…
        </p>
      </div>
    );
  }

  const formatDirty = rows.some((r) => r.yearFormat !== r.savedYearFormat);
  const padDirty = rows.some((r) => r.numberPad !== r.savedNumberPad);

  return (
    <div className="flex w-full flex-col gap-3">
      {/* Toolbar */}
      <div className="rounded-xl border border-border bg-muted/30 p-3 sm:p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 flex-wrap items-center gap-2 sm:flex-nowrap">
            <div className="flex items-center gap-1">
              <p className="whitespace-nowrap text-sm font-bold text-foreground">Fiscal Year</p>
              <Tooltip>
                <TooltipTrigger
                  render={
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      aria-label="How numbering series work"
                      className="text-primary"
                      onClick={() => setInfoOpen(true)}
                    />
                  }
                >
                  <Info aria-hidden />
                </TooltipTrigger>
                <TooltipContent>How numbering series work</TooltipContent>
              </Tooltip>
            </div>
            <div className="w-full min-w-0 sm:max-w-[420px] sm:flex-1 sm:basis-80">
              <FiscalYearRangeField
                value={fiscalYear}
                onChange={setFiscalYear}
                label=""
                startLabel="Start"
                endLabel="End"
                density="compact"
                changed={yearDirty}
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:flex-nowrap sm:justify-end">
            <p className="heading-case w-full text-[11px] font-bold tracking-wide text-muted-foreground sm:w-auto">
              Apply to all
            </p>

            <Select
              value={commonFormat ?? undefined}
              onValueChange={(value) => {
                if (value) applyToAllRows({ yearFormat: value as FiscalYearFormat });
              }}
            >
              <SelectTrigger
                size="sm"
                aria-label="Year format for all organizations"
                className={cn(
                  "min-w-[136px] font-semibold",
                  formatDirty && "border-warning",
                )}
              >
                <span className="mr-1 text-[11.5px] font-semibold text-muted-foreground">Year</span>
                <SelectValue placeholder="Mixed">
                  {commonFormat
                    ? formatFiscalYearSegment(fiscalYear, commonFormat) || commonFormat
                    : "Mixed"}
                </SelectValue>
              </SelectTrigger>
              <SelectContent align="end">
                {FISCAL_YEAR_FORMAT_OPTIONS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    <span className="font-bold">
                      {formatFiscalYearSegment(fiscalYear, option.value) || option.sample}
                    </span>
                    <span className="text-muted-foreground">{option.label}</span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select
              value={commonPad != null ? String(commonPad) : undefined}
              onValueChange={(value) => {
                if (value) applyToAllRows({ numberPad: Number(value) });
              }}
            >
              <SelectTrigger
                size="sm"
                aria-label="Number width for all organizations"
                className={cn(
                  "min-w-[132px] font-semibold",
                  padDirty && "border-warning",
                )}
              >
                <span className="mr-1 text-[11.5px] font-semibold text-muted-foreground">Number</span>
                <SelectValue placeholder="Mixed">
                  {commonPad != null ? formatSequence(1, commonPad) : "Mixed"}
                </SelectValue>
              </SelectTrigger>
              <SelectContent align="end">
                {SEQUENCE_PAD_OPTIONS.map((pad) => (
                  <SelectItem key={pad} value={String(pad)}>
                    <span className="font-bold">{formatSequence(1, pad)}</span>
                    <span className="text-muted-foreground">
                      {pad === 1 ? "no padding" : `${pad} digits`}
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Button
              type="button"
              size="sm"
              onClick={() => void handleSave()}
              disabled={saving || !hasChanges || !!duplicatePrefixes.size}
              className="shrink-0"
            >
              {saving ? <Spinner data-icon="inline-start" className="size-3.5" /> : <Save data-icon="inline-start" aria-hidden />}
              {saving ? "Saving…" : "Save"}
            </Button>
          </div>
        </div>
      </div>

      {duplicatePrefixes.size > 0 && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-destructive"
        >
          <TriangleAlert aria-hidden className="size-4 shrink-0" />
          <p className="text-xs font-medium">
            Duplicate Prefix: Multiple independent series share the same prefix. Please link them or use unique prefixes.
          </p>
        </div>
      )}

      <div className="overflow-hidden rounded-xl border border-border bg-background">
        <div className="md:overflow-x-auto">
          <div className="md:min-w-[880px]">
            <div
              className="hidden border-b border-border bg-muted/40 px-4 py-2 md:grid md:items-center md:gap-3"
              style={{ gridTemplateColumns: GRID_COLS }}
            >
              <p className="heading-case text-[11px] font-bold tracking-wide text-muted-foreground">Organization</p>
              <p className="heading-case text-[11px] font-bold tracking-wide text-muted-foreground">Prefix Code</p>
              <div className="flex items-center gap-1.5">
                <p className="heading-case flex-1 text-[11px] font-bold tracking-wide text-muted-foreground">Year</p>
                <span className="w-1.5 shrink-0" />
                <p className="heading-case flex-1 text-[11px] font-bold tracking-wide text-muted-foreground">Number</p>
              </div>
              <p className="heading-case text-[11px] font-bold tracking-wide text-muted-foreground">
                Next {typeLabel} No.
              </p>
              <p className="heading-case text-right text-[11px] font-bold tracking-wide text-muted-foreground">
                Series & Actions
              </p>
            </div>

            <div className="flex flex-col">
              {series.map(({ leader, followers }, index) => {
                const isSharedSeries = followers.length > 0;
                return (
                  <div
                    key={leader.organizationId}
                    className={cn(
                      index < series.length - 1 && "border-b border-border/60",
                      isSharedSeries && "bg-primary/5",
                    )}
                  >
                    <OrgRowItem
                      row={leader}
                      typeLabel={typeLabel}
                      singleSeries={singleSeries}
                      shape={effectiveShape(leader)}
                      yearOptions={yearOptions}
                      role="leader"
                      isSharedSeries={isSharedSeries}
                      followerCount={followers.length}
                      leaderName={leader.organizationName}
                      isDuplicate={isDuplicate(leader)}
                      busy={linkingOrgId === leader.organizationId}
                      canLink={canLink(leader)}
                      linkTargets={linkTargets(leader)}
                      onPrefixChange={(val) => setPrefix(leader.organizationId, val)}
                      onShapeChange={(patch) => patchRow(leader.organizationId, patch)}
                      onChangeLink={(targetId) => void changeLink(leader, targetId)}
                      displayData={getNextNumberDisplay(leader)}
                    />
                    {followers.map((follower) => (
                      <OrgRowItem
                        key={follower.organizationId}
                        row={follower}
                        typeLabel={typeLabel}
                        singleSeries={singleSeries}
                        shape={effectiveShape(follower)}
                        yearOptions={yearOptions}
                        role="follower"
                        isSharedSeries
                        followerCount={0}
                        leaderName={leader.organizationName}
                        isDuplicate={isDuplicate(follower)}
                        busy={linkingOrgId === follower.organizationId}
                        canLink={false}
                        linkTargets={[]}
                        onPrefixChange={(val) => setPrefix(follower.organizationId, val)}
                        onShapeChange={(patch) => patchRow(follower.organizationId, patch)}
                        onChangeLink={(targetId) => void changeLink(follower, targetId)}
                        displayData={getNextNumberDisplay(follower)}
                      />
                    ))}
                  </div>
                );
              })}

              {!series.length && (
                <p className="py-8 text-center text-sm text-muted-foreground">No organizations found.</p>
              )}
            </div>
          </div>
        </div>
      </div>

      <Dialog open={infoOpen} onOpenChange={setInfoOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Info aria-hidden className="size-5 text-primary" />
              How Auto-Numbering Works
            </DialogTitle>
            <DialogDescription>
              Prefix, shared counters, and the fiscal-year segment that every {typeLabel.toLowerCase()} number carries.
            </DialogDescription>
          </DialogHeader>

          <div className="flex flex-col gap-3">
            <InfoPanel
              title="Prefix Code"
              icon={<span className="font-bold text-primary">#</span>}
            >
              Each company configures its own alphanumeric prefix (e.g. <code>WT/OFFER</code>). New {typeLabel.toLowerCase()}s
              generated in that company prepend this code.
            </InfoPanel>
            <InfoPanel title="Shared Numbering Series" icon={<Network aria-hidden className="size-4 text-success-foreground" />}>
              Linking sister organizations enables them to draw from the same sequential number counter while retaining
              their distinct prefix codes, preventing duplicated numbers.
            </InfoPanel>
            <InfoPanel title="Fiscal Year Suffix" icon={<CalendarDays aria-hidden className="size-4 text-warning-foreground" />}>
              When the active fiscal year changes, all organizations automatically synchronize their year suffix code
              (e.g. <code>/26-27/</code>).
            </InfoPanel>
            <div className="rounded-xl border border-primary/25 bg-primary/10 p-3">
              <p className="mb-1 text-[11.5px] font-semibold text-primary">
                Sample {typeLabel} No. Breakdown:
              </p>
              <p className="font-mono text-[12.5px] font-bold text-foreground">
                WT/OFFER <span className="opacity-50">+</span> /26-27/ <span className="opacity-50">+</span> 129{" "}
                <span className="opacity-50">→</span> WT/OFFER/26-27/129
              </p>
            </div>
          </div>

          <div className="flex justify-end">
            <Button type="button" variant="outline" size="sm" onClick={() => setInfoOpen(false)}>
              <X data-icon="inline-start" aria-hidden />
              Close
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

const InfoPanel: React.FC<{ title: string; icon: React.ReactNode; children: React.ReactNode }> = ({
  title,
  icon,
  children,
}) => (
  <div className="rounded-xl border border-border bg-muted/30 p-3">
    <p className="mb-1 flex items-center gap-1.5 text-sm font-bold text-foreground">
      {icon}
      {title}
    </p>
    <p className="text-xs leading-relaxed text-muted-foreground">{children}</p>
  </div>
);

const ShapeSelect: React.FC<{
  value: string | number;
  dirty?: boolean;
  disabled?: boolean;
  ariaLabel: string;
  onChange: (value: string) => void;
  options: { value: string | number; label: string; hint: string }[];
}> = ({ value, dirty, disabled, ariaLabel, onChange, options }) => (
  <Select
    value={String(value)}
    onValueChange={(next) => {
      if (next != null) onChange(next);
    }}
    disabled={disabled}
  >
    <SelectTrigger
      size="sm"
      aria-label={ariaLabel}
        className={cn(
        "h-8 min-w-0 flex-1 px-2 font-mono text-xs font-semibold",
        dirty && "border-warning",
        disabled && "opacity-70",
      )}
    >
      <SelectValue />
    </SelectTrigger>
    <SelectContent>
      {options.map((option) => (
        <SelectItem key={String(option.value)} value={String(option.value)} className="font-mono text-xs">
          <span className="font-bold">{option.label}</span>
          <span className="font-sans text-muted-foreground">{option.hint}</span>
        </SelectItem>
      ))}
    </SelectContent>
  </Select>
);

interface OrgRowItemProps {
  row: RowState;
  typeLabel: string;
  singleSeries: boolean;
  shape: { yearFormat: FiscalYearFormat; numberPad: number };
  yearOptions: { value: FiscalYearFormat; label: string; hint: string }[];
  role: "leader" | "follower";
  isSharedSeries: boolean;
  followerCount: number;
  leaderName: string;
  isDuplicate: boolean;
  busy: boolean;
  canLink: boolean;
  linkTargets: RowState[];
  onPrefixChange: (val: string) => void;
  onShapeChange: (patch: { yearFormat?: FiscalYearFormat; numberPad?: number }) => void;
  onChangeLink: (targetId: string | null) => void;
  displayData: { fullText: string; hasCustomPrefix: boolean };
}

const OrgRowItem: React.FC<OrgRowItemProps> = ({
  row,
  typeLabel,
  singleSeries,
  shape,
  yearOptions,
  onShapeChange,
  role,
  isSharedSeries,
  followerCount,
  leaderName,
  isDuplicate,
  busy,
  canLink,
  linkTargets,
  onPrefixChange,
  onChangeLink,
  displayData,
}) => {
  const isDirty = row.prefix.trim() !== row.savedPrefix;
  const initials = row.organizationName.substring(0, 2).toUpperCase();

  const seriesActions = (
    <>
      {busy ? (
        <Spinner className="size-4" aria-label="Updating link" />
      ) : role === "follower" ? (
        <Tooltip>
          <TooltipTrigger
            render={
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-7 border-destructive/40 px-2.5 text-[11.5px] font-semibold text-destructive hover:bg-destructive/10"
                onClick={() => onChangeLink(null)}
              />
            }
          >
            <Link2Off data-icon="inline-start" aria-hidden className="size-3.5" />
            Stop sharing
          </TooltipTrigger>
          <TooltipContent>{`Give ${row.organizationName} its own independent number series.`}</TooltipContent>
        </Tooltip>
      ) : !isSharedSeries && canLink && linkTargets.length > 0 ? (
        <Select
          onValueChange={(value) => {
            if (typeof value === 'string' && value) onChangeLink(value);
          }}
          disabled={!row.settingId}
        >
          <SelectTrigger
            size="sm"
            className="h-7 border-primary/40 px-2 text-[11.5px] font-semibold text-primary"
          >
            <Link2 aria-hidden className="size-3.5" />
            <SelectValue placeholder="Share with…" />
          </SelectTrigger>
          <SelectContent align="end">
            {linkTargets.map((target) => (
              <SelectItem key={target.organizationId} value={target.organizationId}>
                Link to {target.organizationName}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      ) : (
        <p className="text-[11.5px] text-muted-foreground italic">
          {singleSeries
            ? "Company-wide series"
            : isSharedSeries
              ? "Master counter"
              : "Independent"}
        </p>
      )}
    </>
  );

  return (
    <div
      className={cn(
        "px-3 py-3 transition-colors hover:bg-muted/40 md:px-4 md:py-3",
        isSharedSeries && "border-l-[3px] border-l-primary",
        !isSharedSeries && "border-l-[3px] border-l-transparent",
      )}
    >
      {/* Desktop */}
      <div
        className="hidden w-full items-center gap-3 md:grid"
        style={{ gridTemplateColumns: GRID_COLS }}
      >
        <div className={cn("flex min-w-0 items-center gap-2", role === "follower" && "pl-4")}>
          {role === "follower" ? (
            <CornerDownRight aria-hidden className="size-4 shrink-0 text-primary" />
          ) : (
            <span
              className={cn(
                "inline-flex size-6 shrink-0 items-center justify-center rounded-md text-[10.5px] font-bold",
                isSharedSeries ? "bg-primary/15 text-primary" : "bg-muted text-muted-foreground",
              )}
            >
              {initials}
            </span>
          )}
          <div className="flex min-w-0 flex-wrap items-center gap-1.5">
            <p
              className={cn(
                "truncate text-[13px] text-foreground",
                role === "leader" ? "font-semibold" : "font-medium",
              )}
              title={role === "follower" ? `${row.organizationName} (shares with ${leaderName})` : row.organizationName}
            >
              {row.organizationName}
            </p>
            {role === "leader" && isSharedSeries && (
              <Badge variant="brand" className="h-5 text-[0.7rem]">
                Series Owner ({followerCount + 1})
              </Badge>
            )}
            {role === "follower" && (
              <Badge variant="cyan" className="h-5 text-[0.7rem]">Linked</Badge>
            )}
          </div>
        </div>

        <div className="flex w-full items-center gap-1.5">
          {isDuplicate ? (
            <Tooltip>
              <TooltipTrigger
                render={
                  <Input
                    value={row.prefix}
                    onChange={(e) => onPrefixChange(e.target.value)}
                    placeholder="WT/OFFER"
                    maxLength={20}
                    aria-label={`${row.organizationName} prefix`}
                    aria-invalid
                    className={cn("h-8 font-mono text-xs font-semibold", isDirty && "border-warning")}
                  />
                }
              />
              <TooltipContent>Duplicate prefix in separate series.</TooltipContent>
            </Tooltip>
          ) : (
            <Input
              value={row.prefix}
              onChange={(e) => onPrefixChange(e.target.value)}
              placeholder="WT/OFFER"
              maxLength={20}
              aria-label={`${row.organizationName} prefix`}
              className={cn("h-8 font-mono text-xs font-semibold", isDirty && "border-warning")}
            />
          )}
          {isDirty && <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-warning" />}
          <span className="shrink-0 font-mono text-xs text-muted-foreground">/</span>
        </div>

        <div
          className="flex w-full min-w-0 items-center gap-1.5"
          title={
            role === "follower"
              ? `Follows ${leaderName} — organizations sharing one counter print the same shape, so consecutive numbers look consecutive.`
              : undefined
          }
        >
          <ShapeSelect
            value={shape.yearFormat}
            dirty={shape.yearFormat !== row.savedYearFormat}
            disabled={role === "follower"}
            ariaLabel={`${row.organizationName} year format`}
            onChange={(value) => onShapeChange({ yearFormat: value as FiscalYearFormat })}
            options={yearOptions}
          />
          <span className="shrink-0 font-mono text-xs text-muted-foreground">/</span>
          <ShapeSelect
            value={shape.numberPad}
            dirty={shape.numberPad !== row.savedNumberPad}
            disabled={role === "follower"}
            ariaLabel={`${row.organizationName} number width`}
            onChange={(value) => onShapeChange({ numberPad: Number(value) })}
            options={SEQUENCE_PAD_OPTIONS.map((pad) => ({
              value: pad,
              label: formatSequence(1, pad),
              hint: pad === 1 ? "no padding" : `${pad} digits`,
            }))}
          />
        </div>

        <div className="flex w-full items-center">
          <span
            className={cn(
              "inline-flex max-w-full items-center rounded-md border px-2 py-0.5",
              displayData.hasCustomPrefix
                ? "border-border bg-muted/60"
                : "border-border/60 bg-muted/30",
            )}
          >
            <span
              className={cn(
                "truncate font-mono text-xs font-bold",
                displayData.hasCustomPrefix ? "text-foreground" : "text-muted-foreground",
              )}
            >
              {displayData.fullText}
            </span>
          </span>
        </div>

        <div className="flex w-full items-center justify-end gap-2">{seriesActions}</div>
      </div>

      {/* Mobile */}
      <div className={cn("flex flex-col gap-3 md:hidden", role === "follower" && "pl-3")}>
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 flex-1 items-center gap-1.5">
            {role === "follower" ? (
              <CornerDownRight aria-hidden className="size-4 shrink-0 text-primary" />
            ) : (
              <span
                className={cn(
                  "inline-flex size-6 shrink-0 items-center justify-center rounded-md text-[10px] font-bold",
                  isSharedSeries ? "bg-primary/15 text-primary" : "bg-muted text-muted-foreground",
                )}
              >
                {initials}
              </span>
            )}
            <p className="truncate text-[13px] font-bold text-foreground" title={row.organizationName}>
              {row.organizationName}
            </p>
          </div>
          <div className="shrink-0">
            {role === "leader" && isSharedSeries && (
              <Badge variant="brand" className="h-5 text-[0.7rem]">
                Series Owner ({followerCount + 1})
              </Badge>
            )}
            {role === "follower" && (
              <Badge variant="cyan" className="h-5 text-[0.7rem]">Linked</Badge>
            )}
          </div>
        </div>

        <div className="flex flex-col gap-2 rounded-lg border border-border bg-muted/30 p-3">
          <div className="flex items-end gap-2">
            <div className="min-w-0 basis-[44%]">
              <p className="heading-case mb-1 text-[10px] font-bold tracking-wide text-muted-foreground">Prefix</p>
              <Input
                value={row.prefix}
                onChange={(e) => onPrefixChange(e.target.value)}
                placeholder="WT/OFFER"
                maxLength={20}
                aria-label={`${row.organizationName} prefix`}
                aria-invalid={isDuplicate || undefined}
                className={cn("h-8 font-mono text-xs font-semibold", isDirty && "border-warning")}
              />
            </div>
            <span className="shrink-0 font-mono text-xs leading-8 text-muted-foreground">/</span>
            <div className="min-w-0 flex-1">
              <p className="heading-case mb-1 text-[10px] font-bold tracking-wide text-muted-foreground">
                Year / Number
              </p>
              <div className="flex items-center gap-1">
                <ShapeSelect
                  value={shape.yearFormat}
                  dirty={shape.yearFormat !== row.savedYearFormat}
                  disabled={role === "follower"}
                  ariaLabel={`${row.organizationName} year format`}
                  onChange={(value) => onShapeChange({ yearFormat: value as FiscalYearFormat })}
                  options={yearOptions}
                />
                <span className="shrink-0 font-mono text-xs text-muted-foreground">/</span>
                <ShapeSelect
                  value={shape.numberPad}
                  dirty={shape.numberPad !== row.savedNumberPad}
                  disabled={role === "follower"}
                  ariaLabel={`${row.organizationName} number width`}
                  onChange={(value) => onShapeChange({ numberPad: Number(value) })}
                  options={SEQUENCE_PAD_OPTIONS.map((pad) => ({
                    value: pad,
                    label: formatSequence(1, pad),
                    hint: pad === 1 ? "no padding" : `${pad} digits`,
                  }))}
                />
              </div>
            </div>
          </div>

          <div>
            <p className="heading-case mb-1 text-[10px] font-bold tracking-wide text-muted-foreground">
              Next {typeLabel} No.
            </p>
            <div
              className={cn(
                "flex min-h-8 items-center rounded-md border px-2 py-1",
                displayData.hasCustomPrefix ? "border-border bg-muted/50" : "border-border bg-background",
              )}
            >
              <span
                className={cn(
                  "font-mono text-[12.5px] font-bold wrap-anywhere",
                  displayData.hasCustomPrefix ? "text-foreground" : "text-muted-foreground",
                )}
              >
                {displayData.fullText}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2">
          <p className="truncate text-[11px] text-muted-foreground">
            {singleSeries
              ? "One continuous series, shared by every organization"
              : role === "follower"
                ? `Draws from ${leaderName}`
                : isSharedSeries
                  ? "Master numbering counter"
                  : "Independent sequence counter"}
          </p>
          <div className="shrink-0">
            {busy ? (
              <Spinner className="size-4" aria-label="Updating link" />
            ) : role === "follower" ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-7 border-destructive/40 px-2.5 text-[11px] font-semibold text-destructive"
                onClick={() => onChangeLink(null)}
              >
                <Link2Off data-icon="inline-start" aria-hidden className="size-3.5" />
                Stop sharing
              </Button>
            ) : !isSharedSeries && canLink && linkTargets.length > 0 ? (
              <Select
                onValueChange={(value) => {
                  if (typeof value === 'string' && value) onChangeLink(value);
                }}
                disabled={!row.settingId}
              >
                <SelectTrigger size="sm" className="h-7 border-primary/40 px-1.5 text-[11px] font-semibold text-primary">
                  <Link2 aria-hidden className="size-3.5" />
                  <SelectValue placeholder="Share with…" />
                </SelectTrigger>
                <SelectContent align="end">
                  {linkTargets.map((target) => (
                    <SelectItem key={target.organizationId} value={target.organizationId}>
                      Link to {target.organizationName}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
};

export default PerOrgPrefixSettings;
