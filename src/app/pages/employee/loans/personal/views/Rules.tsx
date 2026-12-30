import { canDelete } from "@utils/can";
import { safeJsonParse } from "@utils/safeJson";
import { Pencil, Scale, Trash2 } from "lucide-react";
import {
  fetchConfiguration,
  updateConfigurationById,
  createNewConfiguration,
} from "@services/company";
import { useEffect, useId, useState } from "react";
import * as Yup from "yup";
import { Card, CardContent, CardHeader, CardTitle } from "@/ds/ui/card";
import { Formik } from "formik";
import { successConfirmation } from "@utils/modal";
import { LOAN_KEY } from "@constants/configurations-key";
import { hasPermission } from "@utils/authAbac";
import {
  permissionConstToUseWithHasPermission,
  resourceNameMapWithCamelCase,
} from "@constants/statistics";
import { FormDialog } from "@/ds/patterns/form-dialog";
import { Button } from "@/ds/ui/button";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/ds/ui/field";
import { Input } from "@/ds/ui/input";
import { Textarea } from "@/ds/ui/textarea";

const loanSchema = Yup.object({
  name: Yup.string().required().label("Rule"),
  details: Yup.string().required().label("Details"),
});

const LoanRules = ({ fromAdmin = false }: { fromAdmin?: boolean }) => {
  const formId = useId();
  const [configuration, setConfiguration] = useState<Record<string, { details?: string }>>({});
  const [loading, setLoading] = useState(false);
  const [editMode, setEditMode] = useState(false);
  const [show, setShow] = useState(false);
  const [ruleId, setRuleId] = useState("");
  const [oldValue, setOldValue] = useState<{ name: string | undefined; details: string }>({
    name: undefined,
    details: "",
  });
  const [initialState, setInitialState] = useState({ name: "", details: "" });

  const handleClose = () => {
    setShow(false);
    setEditMode(false);
  };

  const handleEdit = (rule: { name: string; value: { details?: string } }) => {
    setInitialState({
      name: rule.name,
      details: rule.value.details || "",
    });
    setEditMode(true);
    setOldValue({ name: rule.name, details: rule.value.details || "" });
    setShow(true);
  };

  const handleDelete = async (rule: { name: string }) => {
    const config = { ...configuration };
    delete config[rule.name];

    const payload = {
      module: LOAN_KEY,
      configuration: config,
    };

    await updateConfigurationById(ruleId, payload);
    successConfirmation("Loan rule deleted.");
    fetchLoanConfiguration();
  };

  const handleNew = () => {
    setEditMode(false);
    setInitialState({ name: "", details: "" });
    setOldValue({ name: undefined, details: "" });
    setShow(true);
  };

  const handleSubmit = async (values: { name: string; details: string }) => {
    const config: Record<string, { details?: string }> = { ...configuration };

    if (oldValue.name !== undefined && oldValue.name !== values.name) {
      delete config[oldValue.name];
    }

    config[values.name] = {
      details: values.details,
    };

    const payload = {
      module: LOAN_KEY,
      configuration: config,
    };

    try {
      setLoading(true);
      if (ruleId) {
        await updateConfigurationById(ruleId, payload);
      } else {
        await createNewConfiguration(payload);
      }
      successConfirmation(editMode ? "Loan rule updated." : "Loan rule created.");
      fetchLoanConfiguration();
      setShow(false);
      setEditMode(false);
    } finally {
      setLoading(false);
    }
  };

  async function fetchLoanConfiguration() {
    const {
      data: { configuration: configRow },
    } = await fetchConfiguration(LOAN_KEY);

    const configData =
      typeof configRow?.configuration === "string"
        ? safeJsonParse(configRow.configuration)
        : configRow?.configuration;

    setConfiguration(configData || {});
    setRuleId(configRow?.id);
  }

  useEffect(() => {
    fetchLoanConfiguration();
  }, []);

  return (
    <>
      <Card variant="panel" className="h-full gap-0 py-0">
        <CardHeader className="px-6 pt-6 pb-2">
          <CardTitle>Loan Rules</CardTitle>
        </CardHeader>
        <CardContent className="flex h-full flex-col px-6 pb-6 pt-2">
          <ul className="min-h-0 flex-1 divide-y divide-border">
            {Object.entries(configuration).map(([name, value]) => (
              <li
                key={name}
                className="flex flex-wrap items-start justify-between gap-2 py-3"
              >
                <strong className="text-base font-semibold">{name}</strong>
                <span className="flex flex-wrap items-center justify-end gap-1 text-sm">
                  {value.details}
                  {fromAdmin &&
                    hasPermission(
                      resourceNameMapWithCamelCase.loan,
                      permissionConstToUseWithHasPermission.editOthers,
                    ) && (
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        type="button"
                        aria-label="Edit"
                        onClick={() => handleEdit({ name, value })}
                      >
                        <Pencil aria-hidden className="size-4" />
                      </Button>
                    )}
                  {fromAdmin && canDelete("finance.loans") && (
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      type="button"
                      aria-label="Delete"
                      onClick={() => handleDelete({ name })}
                    >
                      <Trash2 aria-hidden className="size-4" />
                    </Button>
                  )}
                </span>
              </li>
            ))}
          </ul>
          {hasPermission(
            resourceNameMapWithCamelCase.loan,
            permissionConstToUseWithHasPermission.readOthers,
          ) &&
            hasPermission(
              resourceNameMapWithCamelCase.loan,
              permissionConstToUseWithHasPermission.create,
            ) && (
              <div className="mt-3 flex justify-start">
                <Button onClick={handleNew}>Add Loan Rule</Button>
              </div>
            )}
        </CardContent>
      </Card>

      <Formik
        initialValues={initialState}
        onSubmit={handleSubmit}
        validationSchema={loanSchema}
        enableReinitialize
      >
        {(fk) => (
          <FormDialog
            open={show}
            onOpenChange={(open) => {
              if (!open) handleClose();
            }}
            title={editMode ? "Edit Loan Rule" : "New Loan Rule"}
            description="Policy text shown with loan applications"
            icon={<Scale aria-hidden />}
            size="sm"
            formId={formId}
            submitLabel={loading ? "Saving…" : "Save Changes"}
            submitting={loading}
            submitDisabled={!fk.isValid}
            hasUnsavedChanges={fk.dirty}
          >
            <form
              id={formId}
              noValidate
              className="space-y-4"
              onSubmit={fk.handleSubmit}
            >
              <FieldGroup>
                <Field data-invalid={fk.touched.name && fk.errors.name ? true : undefined}>
                  <FieldLabel htmlFor={`${formId}-name`}>
                    Rule <span className="text-destructive">*</span>
                  </FieldLabel>
                  <Input
                    id={`${formId}-name`}
                    name="name"
                    value={fk.values.name}
                    onChange={fk.handleChange}
                    onBlur={fk.handleBlur}
                    disabled={loading}
                  />
                  {fk.touched.name && fk.errors.name ? (
                    <FieldError>{String(fk.errors.name)}</FieldError>
                  ) : null}
                </Field>
                <Field data-invalid={fk.touched.details && fk.errors.details ? true : undefined}>
                  <FieldLabel htmlFor={`${formId}-details`}>
                    Details <span className="text-destructive">*</span>
                  </FieldLabel>
                  <Textarea
                    id={`${formId}-details`}
                    name="details"
                    rows={3}
                    value={fk.values.details}
                    onChange={fk.handleChange}
                    onBlur={fk.handleBlur}
                    disabled={loading}
                  />
                  {fk.touched.details && fk.errors.details ? (
                    <FieldError>{String(fk.errors.details)}</FieldError>
                  ) : null}
                </Field>
              </FieldGroup>
            </form>
          </FormDialog>
        )}
      </Formik>
    </>
  );
};

export default LoanRules;
