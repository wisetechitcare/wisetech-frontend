import React, { useEffect, useMemo, useState } from "react";
import { CircleAlert, WalletCards } from "lucide-react";

import { FormDialog } from "@/ds/patterns/form-dialog";
import { Alert, AlertDescription } from "@/ds/ui/alert";
import { Checkbox } from "@/ds/ui/checkbox";
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@/ds/ui/field";
import { Textarea } from "@/ds/ui/textarea";
import { toast } from "@/ds/ui/sonner";

import PaymentPlanStagesTree from "./PaymentPlanStagesTree";
import PlanScopePicker from "./PlanScopePicker";
import { settlePercentages, toPlanStage, type PlanStage } from "./paymentPlanStages";
import { createPaymentPlan, updatePaymentPlan } from "@services/paymentPlan";
import { EVENT_KEYS } from "@constants/eventKeys";
import eventBus from "@utils/EventBus";
import type { PaymentPlan, PaymentPlanStage } from "@models/leads";
import {
  CategoryLike,
  SubCategoryLike,
  buildCategoryNodes,
  scopeFromNodeId,
} from "@utils/categoryScope";
import { getPresetPath, PATH_SEPARATOR } from "@utils/presetTaskHierarchy";
import { apiErrorMessage } from '@utils/apiError';

interface PaymentPlanModalProps {
  show: boolean;
  onClose: () => void;
  onSuccess?: () => void;
  initialData?: PaymentPlan | null;
  isEditing?: boolean;
  categories?: CategoryLike[];
  subCategories?: SubCategoryLike[];
  plans?: PaymentPlan[];
  deliverablesEditable?: boolean;
}

const FORM_ID = "payment-plan-form";

const DEFAULT_STAGES: { name: string; percentage: number }[] = [
  { name: "Design Concept", percentage: 20 },
  { name: "Design Detailing", percentage: 20 },
  { name: "Tendering", percentage: 20 },
  { name: "Procurement, Installation & Commissioning (Part-1)", percentage: 5 },
  { name: "Procurement, Installation & Commissioning (Part-2)", percentage: 5 },
];

const PaymentPlanModal: React.FC<PaymentPlanModalProps> = ({
  show,
  onClose,
  onSuccess,
  initialData,
  isEditing = false,
  categories = [],
  subCategories = [],
  plans = [],
  deliverablesEditable = false,
}) => {
  const [description, setDescription] = useState("");
  const [isDefault, setIsDefault] = useState(false);
  const [scopeNodeIds, setScopeNodeIds] = useState<string[]>([]);
  const [rows, setRows] = useState<PlanStage[]>([]);
  const [stageNumberingFormatId, setStageNumberingFormatId] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState<boolean>(false);

  useEffect(() => {
    if (!show) return;
    setError(null);
    setHasUnsavedChanges(false);
    if (isEditing && initialData) {
      setDescription(initialData.description || "");
      setIsDefault(!!initialData.isDefault);
      setScopeNodeIds((initialData.scopes ?? []).map((s) => s.subCategoryId || s.categoryId));
      setStageNumberingFormatId(initialData.stageNumberingFormatId ?? "");
      setRows(
        (initialData.stages || [])
          .slice()
          .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
          .map((s) => toPlanStage(s.name, s.percentage, s.id, s._count?.deliverables)),
      );
    } else {
      setDescription("");
      setIsDefault(false);
      setScopeNodeIds([]);
      setStageNumberingFormatId("");
      setRows(DEFAULT_STAGES.map((s) => toPlanStage(s.name, s.percentage)));
    }
  }, [show, isEditing, initialData]);

  const markDirty = () => setHasUnsavedChanges(true);

  const categoryNodes = useMemo(
    () => buildCategoryNodes(categories, subCategories),
    [categories, subCategories],
  );
  const pathOf = (nodeId: string) => getPresetPath(categoryNodes, nodeId).join(PATH_SEPARATOR);

  const takenBy = useMemo(() => {
    const map = new Map<string, string>();
    for (const plan of plans) {
      if (!plan.id || plan.id === initialData?.id || plan.isActive === false) continue;
      for (const s of plan.scopes ?? []) {
        map.set(s.subCategoryId || s.categoryId, plan.name || "another plan");
      }
    }
    return map;
  }, [plans, initialData?.id]);

  const claimedIds = scopeNodeIds.filter((id) => takenBy.has(id));
  const hasEmptyName = rows.some((r) => !r.name.trim());
  const canSave = scopeNodeIds.length > 0 && claimedIds.length === 0 && rows.length > 0 && !hasEmptyName;
  const defaultLocked = Boolean(isEditing && initialData?.isDefault);

  const handleSave = async () => {
    setError(null);

    if (scopeNodeIds.length === 0) {
      setError("Pick the project category this plan bills.");
      return;
    }
    if (claimedIds.length) {
      const lines = claimedIds.map((id) => `${pathOf(id)} is already in “${takenBy.get(id)}”`);
      setError(
        `${lines.join("; ")}. A project type can belong to only one payment plan — remove ${claimedIds.length === 1 ? "it" : "them"} to save.`,
      );
      return;
    }
    if (rows.length === 0) {
      setError("Add at least one payment stage.");
      return;
    }
    if (hasEmptyName) {
      setError("Every stage needs a name.");
      return;
    }

    const split = settlePercentages(rows);
    const stages: PaymentPlanStage[] = rows.map((r, idx) => ({
      ...(r.id ? { id: r.id } : {}),
      name: r.name.trim(),
      percentage: split[idx],
      sortOrder: idx,
    }));

    const scopes = scopeNodeIds
      .map((id) => scopeFromNodeId(id, subCategories))
      .filter((s): s is NonNullable<typeof s> => !!s)
      .map((s) => ({ categoryId: s.categoryId, subCategoryId: s.subCategoryId }));

    const payload: PaymentPlan = {
      description: description.trim() || null,
      isDefault,
      isActive: true,
      stages,
      scopes,
      stageNumberingFormatId: stageNumberingFormatId || null,
    };

    setIsSubmitting(true);
    try {
      if (isEditing && initialData?.id) {
        await updatePaymentPlan(initialData.id, payload);
        toast.success("Payment plan updated");
        eventBus.emit(EVENT_KEYS.paymentPlanUpdated, { id: initialData.id });
      } else {
        const res = await createPaymentPlan(payload);
        toast.success("Payment plan created");
        eventBus.emit(EVENT_KEYS.paymentPlanCreated, { id: res?.paymentPlan?.id || "created" });
      }
      onSuccess?.();
      onClose();
    } catch (err: any) {
      setError(
        apiErrorMessage(err, `Failed to ${isEditing ? "update" : "create"} the payment plan.`),
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!show) return null;

  return (
    <FormDialog
      open={show}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title={`${isEditing ? "Edit" : "New"} Payment Plan`}
      description="Fee split for one or more project categories"
      icon={<WalletCards aria-hidden />}
      size="lg"
      formId={FORM_ID}
      submitLabel={isSubmitting ? "Saving…" : isEditing ? "Update Plan" : "Save Plan"}
      submitting={isSubmitting}
      submitDisabled={!canSave}
      hasUnsavedChanges={hasUnsavedChanges}
    >
      <form
        id={FORM_ID}
        noValidate
        className="space-y-5"
        onSubmit={(e) => {
          e.preventDefault();
          void handleSave();
        }}
      >
        {error ? (
          <Alert variant="danger">
            <CircleAlert aria-hidden />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        ) : null}

        <FieldGroup>
          <Field>
            <FieldLabel>
              Project Categories <span className="text-destructive">*</span>
            </FieldLabel>
            <div className="flex flex-col gap-4 md:flex-row md:items-center">
              <div className="min-w-0 flex-1">
                <PlanScopePicker
                  categories={categories}
                  subCategories={subCategories}
                  value={scopeNodeIds}
                  onChange={(next) => {
                    setScopeNodeIds(next);
                    markDirty();
                  }}
                  takenBy={takenBy}
                  hasError={claimedIds.length > 0}
                />
              </div>
              <Field orientation="horizontal" className="shrink-0">
                <Checkbox
                  id="payment-plan-is-default"
                  checked={isDefault}
                  disabled={defaultLocked || isSubmitting}
                  title={
                    defaultLocked
                      ? "This is the default. To change it, set another one as the default instead."
                      : undefined
                  }
                  onCheckedChange={(checked) => {
                    setIsDefault(checked === true);
                    markDirty();
                  }}
                />
                <FieldLabel htmlFor="payment-plan-is-default" className="font-normal">
                  Set as default plan
                </FieldLabel>
              </Field>
            </div>
            <FieldDescription>
              {scopeNodeIds.length
                ? `This is the fee split for ${scopeNodeIds.map(pathOf).join("; ")}.`
                : "Pick one or more categories — a whole category, or just a subcategory. A project type can be in only one plan."}
            </FieldDescription>
          </Field>

          <Field>
            <FieldLabel htmlFor="payment-plan-description">Description</FieldLabel>
            <Textarea
              id="payment-plan-description"
              rows={2}
              value={description}
              disabled={isSubmitting}
              onChange={(e) => {
                setDescription(e.target.value);
                markDirty();
              }}
              placeholder="Optional — a short note about when to use this plan"
            />
          </Field>
        </FieldGroup>

        <div className="border-t border-dashed border-border pt-5">
          <PaymentPlanStagesTree
            stages={rows}
            onChange={(next) => {
              setRows(next);
              markDirty();
            }}
            showDeliverables={deliverablesEditable}
            stageNumberingFormatId={stageNumberingFormatId}
            onStageNumberingFormatChange={(next) => {
              setStageNumberingFormatId(next);
              markDirty();
            }}
          />
        </div>
      </form>
    </FormDialog>
  );
};

export default PaymentPlanModal;
