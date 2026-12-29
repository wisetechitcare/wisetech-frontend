import React, { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Percent, Plus, RefreshCw, Scissors, Trash2 } from "lucide-react";
import { ConfigSectionCard } from "@app/modules/configuration";
import type { IconSource } from "@/ds/ui/dynamic-icon";
import { FormDialog } from "@/ds/patterns/form-dialog";
import { MasterList, type MasterItem } from "@/ds/patterns/master-list";
import { Checkbox } from "@/ds/ui/checkbox";
import { Field, FieldDescription, FieldLabel } from "@/ds/ui/field";
import { Input } from "@/ds/ui/input";
import { Label } from "@/ds/ui/label";
import { LEGACY_UIKIT } from "@app/theme/tokens";
import { alertDialog, confirmDialog, toast } from "@app/modules/common/components/ui/feedback";
import { canDelete } from "@utils/can";
import {
  getBillingTaxRates, saveGstSlab, deleteGstSlab, saveTdsSection, deleteTdsSection,
  type TaxRateRow, type BillingTaxConfig,
} from "@services/billingConfig";
import { apiErrorMessage } from '@utils/apiError';

/**
 * Billing → Configure: the GST and TDS rate lists.
 *
 * Sits beside the status-label sections because it is the same question — how
 * does this module behave — asked of numbers instead of wording. These ARE rows,
 * so they can be added and deleted, unlike the status codes above.
 */

export const TAX_RATES_KEY = ["billing-tax-rates"];

type Kind = "GST" | "TDS";

interface Draft {
  kind: Kind;
  id?: string;
  name: string;
  rate: string;
  section: string;
  isDefault: boolean;
  isActive: boolean;
  /** Saved as the default: it stays default (and available) until another rate takes it over. */
  locked?: boolean;
}

const emptyDraft = (kind: Kind): Draft => ({
  kind, name: "", rate: "", section: "", isDefault: false, isActive: true,
});

const toDraft = (kind: Kind, row: TaxRateRow): Draft => ({
  kind,
  id: row.id,
  name: row.name,
  rate: String(row.rate),
  section: row.section ?? "",
  isDefault: row.isDefault,
  isActive: row.isActive,
  locked: row.isDefault,
});

/**
 * "Sec. 393", or nothing when the row carries no real section.
 */
export const sectionLabel = (section?: string | null): string | null => {
  const clean = (section ?? "").trim();
  if (!clean || clean === "—" || clean === "-") return null;
  return /^\d/.test(clean) ? `Sec. ${clean}` : clean;
};

/** The line under a rate's name: its section and its percentage. */
const rateCaption = (kind: Kind, row: TaxRateRow): string => {
  const rate = `${row.rate}%`;
  if (kind !== "TDS") return rate;
  const section = sectionLabel(row.section);
  return section ? `${section} · ${rate}` : rate;
};

const GST_COLOUR = LEGACY_UIKIT.color.vivid.blue;
const TDS_COLOUR = LEGACY_UIKIT.color.vivid.amber;
const RETIRED_COLOUR = LEGACY_UIKIT.color.inkFaint;

const RATE_FORM_ID = "billing-tax-rate-edit";

const TaxRateSections: React.FC = () => {
  const queryClient = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: TAX_RATES_KEY,
    queryFn: getBillingTaxRates,
    staleTime: 5 * 60 * 1000,
  });

  const [draft, setDraft] = useState<Draft | null>(null);
  const patch = (partial: Partial<Draft>) => setDraft((d) => (d ? { ...d, ...partial } : d));

  const applyList = (kind: Kind, rows: TaxRateRow[]) => {
    queryClient.setQueryData<BillingTaxConfig>(TAX_RATES_KEY, (prev) => ({
      gstSlabs: kind === "GST" ? rows : prev?.gstSlabs ?? [],
      tdsSections: kind === "TDS" ? rows : prev?.tdsSections ?? [],
    }));
    setDraft(null);
  };

  const save = useMutation({
    mutationFn: async (next: Draft) => {
      const input = {
        id: next.id,
        name: next.name.trim(),
        rate: Number(next.rate),
        section: next.kind === "TDS" ? next.section.trim() : undefined,
        isDefault: next.isDefault,
        isActive: next.isActive,
      };
      return {
        kind: next.kind,
        rows: next.kind === "GST" ? await saveGstSlab(input) : await saveTdsSection(input),
      };
    },
    onSuccess: ({ kind, rows }) => {
      applyList(kind, rows);
      toast({ icon: "success", title: draft?.id ? "Rate updated" : "Rate created" });
    },
    onError: (error: { response?: { data?: { message?: string } } }) =>
      toast({ icon: "error", title: apiErrorMessage(error, "Could not save the rate") }),
  });

  const remove = useMutation({
    mutationFn: async ({ kind, id }: { kind: Kind; id: string }) => ({
      kind,
      rows: kind === "GST" ? await deleteGstSlab(id) : await deleteTdsSection(id),
    }),
    onSuccess: ({ kind, rows }) => {
      applyList(kind, rows);
      toast({ icon: "success", title: "Rate removed" });
    },
    onError: (error: { response?: { data?: { message?: string } } }) =>
      toast({ icon: "error", title: apiErrorMessage(error, "Could not remove the rate") }),
  });

  const confirmDelete = async (kind: Kind, row: TaxRateRow) => {
    if (row.isDefault) {
      await alertDialog({
        icon: "info",
        title: "Make another rate the default first",
        text: `"${row.name}" is the default. Open another rate and set that as the default, then you can delete this one.`,
      });
      return;
    }
    if (row.billCount > 0) {
      const retire = await confirmDialog({
        icon: "warning",
        title: `Retire "${row.name}"?`,
        text: `${row.billCount} bill(s) already use this rate. Retiring hides it from the bill form; issued bills keep their figures.`,
        confirmText: "Retire",
      });
      if (retire) save.mutate({ ...toDraft(kind, row), isActive: false, isDefault: false });
      return;
    }
    const confirmed = await confirmDialog({
      icon: "warning",
      title: `Delete "${row.name}"?`,
      text: "No bills were raised on this rate, so nothing in the history depends on it.",
      confirmText: "Delete",
      danger: true,
    });
    if (confirmed) remove.mutate({ kind, id: row.id });
  };

  const busy = save.isPending || remove.isPending;

  const rowsById = useMemo(() => {
    const map = new Map<string, { kind: Kind; row: TaxRateRow }>();
    for (const row of data?.gstSlabs ?? []) map.set(row.id, { kind: "GST", row });
    for (const row of data?.tdsSections ?? []) map.set(row.id, { kind: "TDS", row });
    return map;
  }, [data?.gstSlabs, data?.tdsSections]);

  const section = (
    kind: Kind,
    title: string,
    description: string,
    rows: TaxRateRow[],
    colour: string,
    icon: IconSource,
    iconColor: "blue" | "amber",
  ) => {
    const items: MasterItem[] = rows.map((row) => ({
      id: row.id,
      name: row.name,
      tone: row.isActive ? colour : RETIRED_COLOUR,
      caption: rateCaption(kind, row),
      badge: row.isDefault ? "Default" : row.isActive ? undefined : "Retired",
    }));

    return (
      <ConfigSectionCard
        title={title}
        description={description}
        icon={icon}
        iconColor={iconColor}
        loading={isLoading}
        badge={{ label: `${rows.length}` }}
        primaryAction={{
          label: kind === "GST" ? "New Slab" : "New Section",
          icon: Plus,
          onClick: () => setDraft(emptyDraft(kind)),
          disabled: busy,
        }}
      >
        <MasterList
          label={title}
          layout="grid"
          busy={busy}
          items={items}
          onEdit={(item) => {
            const hit = rowsById.get(item.id);
            if (hit) setDraft(toDraft(hit.kind, hit.row));
          }}
          onDelete={!canDelete("billing.configure") ? undefined : (item) => {
            const hit = rowsById.get(item.id);
            if (!hit) return;
            if (!hit.row.isActive) {
              save.mutate({ ...toDraft(hit.kind, hit.row), isActive: true });
              return;
            }
            void confirmDelete(hit.kind, hit.row);
          }}
          deleteIcon={(item) => {
            const hit = rowsById.get(item.id);
            return hit && !hit.row.isActive ? <RefreshCw aria-hidden /> : <Trash2 aria-hidden />;
          }}
          deleteLabel={(item) => {
            const hit = rowsById.get(item.id);
            if (!hit) return `Delete ${item.name}`;
            if (!hit.row.isActive) return `Restore ${hit.row.name} to the bill form`;
            if (hit.row.isDefault) return "The default — make another one the default first";
            if (hit.row.billCount > 0) return `${hit.row.billCount} bill(s) use this — retire it instead`;
            return `Delete ${hit.row.name}`;
          }}
        />
      </ConfigSectionCard>
    );
  };

  const rate = Number(draft?.rate);
  const rateValid = draft ? Number.isFinite(rate) && rate >= 0 && rate <= 100 : false;
  const canSave =
    !!draft
    && draft.name.trim().length > 0
    && rateValid
    && (draft.kind === "GST" || draft.section.trim().length > 0)
    && !busy;

  const dialogTitle = draft?.id
    ? draft.kind === "GST" ? "Edit GST Slab" : "Edit TDS Section"
    : draft?.kind === "GST" ? "New GST Slab" : "New TDS Section";

  return (
    <>
      {section(
        "GST", "GST Slabs",
        "The rate charged on top of a bill and paid over to the government. A bill picks one; the default is what a new bill starts on.",
        data?.gstSlabs ?? [], GST_COLOUR, Percent, "blue",
      )}

      {section(
        "TDS", "TDS Sections",
        "Tax the client withholds from your bill under the Income Tax Act. It lowers what actually reaches the bank, and each bill tracks whether the client deposited it.",
        data?.tdsSections ?? [], TDS_COLOUR, Scissors, "amber",
      )}

      <FormDialog
        open={draft !== null}
        onOpenChange={(open) => { if (!open && !busy) setDraft(null); }}
        title={dialogTitle}
        size="sm"
        formId={RATE_FORM_ID}
        submitLabel={save.isPending ? "Saving…" : draft?.id ? "Update" : "Create"}
        submitting={save.isPending}
        submitDisabled={!canSave}
        hasUnsavedChanges={!!draft}
      >
        {draft && (
          <form
            id={RATE_FORM_ID}
            noValidate
            className="space-y-6 p-6"
            onSubmit={(event) => {
              event.preventDefault();
              if (canSave) save.mutate(draft);
            }}
          >
            <Field>
              <FieldLabel htmlFor="tax-rate-name">Name</FieldLabel>
              <Input
                id="tax-rate-name"
                required
                value={draft.name}
                disabled={busy}
                placeholder={
                  draft.kind === "GST"
                    ? "GST 18% — Professional services"
                    : "194J — Professional / technical fees"
                }
                onChange={(event) => patch({ name: event.target.value })}
              />
            </Field>

            {draft.kind === "TDS" && (
              <Field>
                <FieldLabel htmlFor="tax-rate-section">Section</FieldLabel>
                <Input
                  id="tax-rate-section"
                  required
                  value={draft.section}
                  disabled={busy}
                  placeholder="194J"
                  onChange={(event) => patch({ section: event.target.value })}
                />
                <FieldDescription>Printed on the TDS certificate you chase from the client.</FieldDescription>
              </Field>
            )}

            <Field>
              <FieldLabel htmlFor="tax-rate-pct">Rate (%)</FieldLabel>
              <Input
                id="tax-rate-pct"
                required
                type="number"
                value={draft.rate}
                disabled={busy}
                placeholder={draft.kind === "GST" ? "18" : "10"}
                aria-invalid={draft.rate !== "" && !rateValid ? true : undefined}
                onChange={(event) => patch({ rate: event.target.value })}
              />
              <FieldDescription>
                {draft.rate !== "" && !rateValid
                  ? "Enter a percentage between 0 and 100."
                  : draft.kind === "GST"
                    ? "Added to the deliverable value. The CGST/SGST or IGST split is decided per bill from the two GST numbers."
                    : "Calculated on the taxable value, not on the GST — that is what the law requires."}
              </FieldDescription>
            </Field>

            <div className="flex flex-col gap-4">
              <div className="flex items-start gap-3">
                <Checkbox
                  id="tax-rate-default"
                  checked={draft.isDefault}
                  disabled={busy || !draft.isActive || draft.locked}
                  onCheckedChange={(checked) => patch({ isDefault: checked === true })}
                />
                <div className="grid gap-1.5">
                  <Label htmlFor="tax-rate-default">
                    {draft.kind === "GST" ? "Set as Default Slab" : "Set as Default Section"}
                  </Label>
                  <p className="text-sm text-muted-foreground">
                    {draft.locked
                      ? "This is the default. To change it, open another one and set that as the default instead."
                      : "What a new bill starts on. Only one can hold it — turning it on takes it off whichever has it now. A retired rate cannot be the default."}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Checkbox
                  id="tax-rate-active"
                  checked={draft.isActive}
                  disabled={busy || draft.locked}
                  onCheckedChange={(checked) => {
                    const isActive = checked === true;
                    patch({ isActive, isDefault: isActive && draft.isDefault });
                  }}
                />
                <div className="grid gap-1.5">
                  <Label htmlFor="tax-rate-active">Available on the bill form</Label>
                  <p className="text-sm text-muted-foreground">
                    Turn this off to retire a rate. Bills already raised on it keep their figures — nothing here is retroactive.
                  </p>
                </div>
              </div>
            </div>
          </form>
        )}
      </FormDialog>
    </>
  );
};

export default TaxRateSections;
