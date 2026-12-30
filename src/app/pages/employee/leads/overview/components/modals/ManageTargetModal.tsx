import React, { useEffect, useId, useState } from "react";
import { ChevronLeft, ChevronRight, Target } from "lucide-react";
import dayjs from "dayjs";

import { FormDialog } from "@/ds/patterns/form-dialog";
import { Button } from "@/ds/ui/button";
import { Field, FieldGroup, FieldLabel } from "@/ds/ui/field";
import { Input } from "@/ds/ui/input";
import { Spinner } from "@/ds/ui/spinner";

import { getMonthlyTargets, saveMonthlyTargets } from "@services/lead";

interface ManageTargetModalProps {
  show: boolean;
  onHide: () => void;
  onSave: () => void;
  initialYear?: number;
  targetType?: "inquiry" | "received";
}

const months = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const emptyYear = () => new Array(12).fill(0) as number[];

const ManageTargetModal: React.FC<ManageTargetModalProps> = ({
  show,
  onHide,
  onSave,
  initialYear,
  targetType = "inquiry",
}) => {
  const formId = useId();
  const [currentYear, setCurrentYear] = useState(initialYear || dayjs().year());
  const [targetData, setTargetData] = useState<number[]>(emptyYear());
  const [baseline, setBaseline] = useState<number[]>(emptyYear());
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (show && initialYear) setCurrentYear(initialYear);
  }, [show, initialYear]);

  useEffect(() => {
    if (!show) return;
    let cancelled = false;
    const loadTargets = async () => {
      try {
        setLoading(true);
        const data = await getMonthlyTargets(currentYear, targetType);
        if (cancelled) return;
        const next = emptyYear();
        data.forEach((t: { month: number; targetAmount: number | string }) => {
          if (t.month >= 0 && t.month < 12) {
            next[t.month] = Number(t.targetAmount);
          }
        });
        setTargetData(next);
        setBaseline(next);
      } catch (err) {
        console.error(err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    void loadTargets();
    return () => {
      cancelled = true;
    };
  }, [show, currentYear, targetType]);

  const handleInputChange = (index: number, value: string) => {
    const next = [...targetData];
    if (value === "") {
      next[index] = 0;
      setTargetData(next);
      return;
    }
    const val = parseInt(value, 10);
    if (!Number.isNaN(val)) {
      next[index] = val;
      setTargetData(next);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      const formattedTargets = targetData.map((val, idx) => ({
        month: idx,
        targetAmount: val,
      }));
      await saveMonthlyTargets(currentYear, formattedTargets, targetType);
      onSave();
      onHide();
    } catch (err) {
      console.error(err);
      window.alert("Failed to save targets");
    } finally {
      setSaving(false);
    }
  };

  const targetLabel = targetType.charAt(0).toUpperCase() + targetType.slice(1);
  const hasUnsavedChanges = targetData.some((v, i) => v !== baseline[i]);

  return (
    <FormDialog
      open={show}
      onOpenChange={(open) => {
        if (!open) onHide();
      }}
      title={`${targetLabel} Goals Configuration`}
      description={`Set the target number of ${targetType} leads per month for ${currentYear}.`}
      icon={<Target aria-hidden />}
      size="default"
      formId={formId}
      submitLabel={saving ? "Saving…" : `Sync ${targetLabel} Targets`}
      submitting={saving}
      submitDisabled={loading}
      hasUnsavedChanges={hasUnsavedChanges}
      subheader={
        <div className="flex items-center justify-between gap-2">
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label="Previous year"
            disabled={saving || loading}
            onClick={() => setCurrentYear((y) => y - 1)}
          >
            <ChevronLeft aria-hidden />
          </Button>
          <p className="m-0 text-sm font-semibold tabular-nums text-foreground">{currentYear}</p>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label="Next year"
            disabled={saving || loading}
            onClick={() => setCurrentYear((y) => y + 1)}
          >
            <ChevronRight aria-hidden />
          </Button>
        </div>
      }
    >
      <form id={formId} noValidate className="space-y-4" onSubmit={handleSubmit}>
        {loading ? (
          <div className="flex justify-center py-10">
            <Spinner className="size-6" />
          </div>
        ) : (
          <FieldGroup className="grid grid-cols-2 gap-3">
            {months.map((month, index) => (
              <Field key={month}>
                <FieldLabel htmlFor={`target-${index}`} className="text-[10px] uppercase tracking-wide text-muted-foreground">
                  {month}
                </FieldLabel>
                <Input
                  id={`target-${index}`}
                  type="number"
                  inputMode="numeric"
                  min={0}
                  className="[appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                  value={targetData[index] === 0 ? "" : targetData[index]}
                  placeholder="0"
                  disabled={saving}
                  onChange={(e) => handleInputChange(index, e.target.value)}
                />
              </Field>
            ))}
          </FieldGroup>
        )}
      </form>
    </FormDialog>
  );
};

export default ManageTargetModal;
