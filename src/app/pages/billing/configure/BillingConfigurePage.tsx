import React, { useMemo, useState } from "react";
import { Flag, ListOrdered, RefreshCw } from "lucide-react";
import { canDelete } from "@utils/can";
import { withDeleteSection } from "@app/modules/common/components/ui/DeleteSection";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ConfigPageLayout, ConfigSectionCard,
} from "@app/modules/configuration";
import { confirmDialog } from "@app/modules/common/components/ui/feedback";
import { toast } from "@/ds/ui/sonner";
import { tonePair, type SemanticTone } from "@app/theme/tokens";
import {
  getBillingStatusLabels, saveBillingStatusLabels, resetBillingStatusLabel,
  type BillingLabelEntry, type BillingTone, type BillingStatusColour,
} from "@services/billingConfig";
import PerOrgPrefixSettings from "@app/modules/common/components/PerOrgPrefixSettings";
import { FormDialog } from "@/ds/patterns/form-dialog";
import { MasterList, type MasterItem } from "@/ds/patterns/master-list";
import { ColorPicker, type ColorSwatch } from "@/ds/patterns/pickers";
import { Field, FieldLabel } from "@/ds/ui/field";
import { Input } from "@/ds/ui/input";
import { ToggleGroup, ToggleGroupItem } from "@/ds/ui/toggle-group";
import { BILLING_LABELS_KEY } from "../components/useBillingLabels";
import TaxRateSections from "./TaxRateSections";

/**
 * Bill Stage is long enough to need sub-heads: the proforma's stages, the tax invoice's, and the rest. Read off the
 * code, so a new PROFORMA_… / INVOICE_… code lands in the right place. Every other group is one untitled grid.
 */
const NUMBERING_SERIES = [
  { value: "PROFORMA", label: "Proforma" },
  { value: "INVOICE", label: "Tax Invoice" },
] as const;

const sectionsOf = (groupKey: string, entries: BillingLabelEntry[]) => {
  if (groupKey !== "BILL_STAGE") return [{ title: "", entries }];
  const isProforma = (c: string) => c.startsWith("PROFORMA_") || c === "READY_FOR_PROFORMA";
  const isInvoice = (c: string) => c.startsWith("INVOICE_") || c === "READY_FOR_INVOICE";
  return [
    { title: "Proforma", entries: entries.filter((e) => isProforma(e.code)) },
    { title: "Tax Invoice", entries: entries.filter((e) => isInvoice(e.code)) },
    { title: "Core", entries: entries.filter((e) => !isProforma(e.code) && !isInvoice(e.code)) },
  ].filter((s) => s.entries.length > 0);
};

/**
 * Billing → Configure.
 *
 * Renames and recolours the module's statuses, stages and bill payment statuses.
 * Every Billing chip renders through `BillingStatusBadge`, which reads the same
 * config, so a change here lands on every Billing screen at once.
 *
 * Presented as kit Master List tiles — same job as the old ConfigColorChip grid.
 * Editing happens in a FormDialog on one entry: one edit, one save, no dirty batch.
 */

/** Admin hex (#rgb / #rrggbb) — local so this page never reaches WtColorPicker (MUI). */
const isHexColor = (value: unknown): value is string =>
  typeof value === "string" && /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(value.trim());

/** A stored colour (tone name or hex) as a renderable hex. */
const colourOf = (value: BillingStatusColour): string =>
  isHexColor(value) ? value : tonePair(value as SemanticTone).fg;

const TONE_LABEL: Record<BillingTone, string> = {
  brand: "Brand",
  success: "Green",
  danger: "Red",
  warning: "Amber",
  indigo: "Indigo",
  cyan: "Cyan",
  neutral: "Grey",
};

const STATUS_FORM_ID = "billing-status-edit";

const BillingConfigurePage: React.FC = () => {
  const queryClient = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: BILLING_LABELS_KEY,
    queryFn: getBillingStatusLabels,
    staleTime: Infinity,
  });

  const [series, setSeries] = useState<"PROFORMA" | "INVOICE">("PROFORMA");

  /** The entry being edited, plus its in-dialog draft. Null when closed. */
  const [editing, setEditing] = useState<BillingLabelEntry | null>(null);
  const [label, setLabel] = useState("");
  const [tone, setTone] = useState<BillingStatusColour>("neutral");
  const openEditor = (entry: BillingLabelEntry) => {
    setEditing(entry);
    setLabel(entry.label);
    setTone(entry.tone);
  };

  const onSaved = (message: string) => (fresh: Awaited<ReturnType<typeof getBillingStatusLabels>>) => {
    queryClient.setQueryData(BILLING_LABELS_KEY, fresh);
    setEditing(null);
    toast.success(message);
  };

  const save = useMutation({
    mutationFn: () => saveBillingStatusLabels([{ code: editing!.code, label, tone }]),
    onSuccess: onSaved("Billing label updated"),
    onError: () => toast.error("Could not save the billing label"),
  });

  const reset = useMutation({
    mutationFn: (code: string) => resetBillingStatusLabel(code),
    onSuccess: onSaved("Restored to the default"),
    onError: () => toast.error("Could not restore the default"),
  });

  const confirmReset = async (entry: BillingLabelEntry) => {
    if (!entry.isCustomised) {
      toast.info(`${entry.label} is already at its default`);
      return;
    }
    const confirmed = await confirmDialog({
      icon: "warning",
      title: "Restore the default?",
      text: `"${entry.label}" goes back to the label and colour Billing shipped with. The status stays — it is part of the workflow and cannot be removed.`,
      confirmText: "Restore Default",
    });
    if (confirmed) reset.mutate(entry.code);
  };

  const busy = save.isPending || reset.isPending;
  const canSave = label.trim().length > 0 && !busy;
  const labelDirty = !!editing && (label !== editing.label || tone !== editing.tone);

  const swatches: ColorSwatch[] = useMemo(
    () => (data?.tones ?? []).map((t) => ({
      value: t,
      color: tonePair(t).fg,
      label: TONE_LABEL[t as BillingTone] ?? t,
    })),
    [data?.tones],
  );

  const entryByCode = useMemo(() => {
    const map = new Map<string, BillingLabelEntry>();
    for (const group of data?.groups ?? []) {
      for (const entry of group.entries) map.set(entry.code, entry);
    }
    return map;
  }, [data?.groups]);

  const toItems = (entries: BillingLabelEntry[]): MasterItem[] =>
    entries.map((entry) => ({
      id: entry.code,
      name: entry.label,
      tone: colourOf(entry.tone),
      caption: entry.code,
    }));

  return (
    <ConfigPageLayout>
      <div className="flex flex-col gap-4">
        <ConfigSectionCard
          title="Document Numbering"
          description="The prefix each organization's proformas and tax invoices carry. The year and the running number are added automatically — WT/PI/26-27/0001 — and the count restarts at 1 each April. The two are separate series and never share a running number."
          icon={ListOrdered}
          iconColor="blue"
          headerRight={
            <ToggleGroup
              aria-label="Numbering series"
              variant="outline"
              size="sm"
              spacing={0}
              value={[series]}
              onValueChange={(next) => {
                const value = next[0];
                if (value === "PROFORMA" || value === "INVOICE") setSeries(value);
              }}
            >
              {NUMBERING_SERIES.map((option) => (
                <ToggleGroupItem key={option.value} value={option.value}>
                  {option.label}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          }
        >
          <PerOrgPrefixSettings
            key={series}
            typeLabel={series === "PROFORMA" ? "Proforma" : "Tax Invoice"}
            typeValue={series}
          />
        </ConfigSectionCard>

        {(data?.groups ?? []).map((group) => (
          <ConfigSectionCard
            key={group.key}
            title={group.title}
            description={group.description}
            icon={Flag}
            iconColor="blue"
            loading={isLoading}
            badge={{ label: `${group.entries.length}` }}
          >
            {sectionsOf(group.key, group.entries).map((section) => (
              <React.Fragment key={section.title || group.key}>
                {section.title && (
                  <p className="heading-case mt-3 text-xs font-semibold text-muted-foreground">
                    {section.title}
                  </p>
                )}
                <MasterList
                  label={section.title || group.title}
                  layout="grid"
                  busy={busy}
                  items={toItems(section.entries)}
                  onEdit={(item) => {
                    const entry = entryByCode.get(item.id);
                    if (entry) openEditor(entry);
                  }}
                  onDelete={canDelete("billing.configure") ? (item) => {
                    const entry = entryByCode.get(item.id);
                    if (entry) void confirmReset(entry);
                  } : undefined}
                  deleteIcon={<RefreshCw aria-hidden />}
                  deleteLabel={(item) => `Restore ${item.id} to its default label and colour`}
                />
              </React.Fragment>
            ))}
          </ConfigSectionCard>
        ))}

        <TaxRateSections />
      </div>

      <FormDialog
        open={editing !== null}
        onOpenChange={(open) => { if (!open && !busy) setEditing(null); }}
        title="Edit Status"
        size="sm"
        formId={STATUS_FORM_ID}
        submitLabel={save.isPending ? "Updating…" : "Update"}
        submitting={save.isPending}
        submitDisabled={!canSave}
        hasUnsavedChanges={labelDirty}
      >
        <form
          id={STATUS_FORM_ID}
          noValidate
          className="space-y-6 p-6"
          onSubmit={(event) => {
            event.preventDefault();
            if (canSave) save.mutate();
          }}
        >
          <Field>
            <FieldLabel htmlFor="billing-status-name">Status Name</FieldLabel>
            <Input
              id="billing-status-name"
              required
              value={label}
              placeholder="Enter status name"
              disabled={busy}
              onChange={(event) => setLabel(event.target.value)}
            />
          </Field>

          <ColorPicker
            label="Status colour"
            value={tone}
            palette={swatches}
            onChange={setTone}
          />
        </form>
      </FormDialog>
    </ConfigPageLayout>
  );
};

export default withDeleteSection("billing.configure", BillingConfigurePage);
