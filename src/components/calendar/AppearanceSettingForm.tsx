import { Form, Formik } from "formik";
import { ChevronRight } from "lucide-react";
import { useState } from "react";
import * as Yup from "yup";

import { KIT_HEX_SWATCHES, WtColorPicker } from "@/app/modules/common/components/ui/WtColorPicker";
import Button from "@/components/common/button/Button";
import IconPickerModal from "@/components/common/icon-picker/IconPickerModal";
import { FormDialog } from "@/ds/patterns/form-dialog";
import { DynamicIcon } from "@/ds/ui/dynamic-icon";
import { Field, FieldDescription, FieldGroup, FieldLabel, FieldTitle } from "@/ds/ui/field";
import { Input } from "@/ds/ui/input";
import { toast } from "@/ds/ui/sonner";
import { Switch } from "@/ds/ui/switch";

import { ButtonVariant } from "@/components/common/button/button-variants";
import { APPEARANCE_DEFAULTS } from "@/lib/constants/calendar/appearance-defaults";
import { type Appearance, resolveAppearance } from "@/lib/utils/calendar/appearance-setting";
import { savedIconCaption } from "@/lib/utils/common/saved-icon";
import { createNewConfiguration, updateConfigurationById } from "@/services/company";
import { apiErrorMessage } from "@/utils/apiError";

export interface SavedSetting extends Appearance {
  id: string | null;
}

interface AppearanceSettingFormProps {
  onClose: () => void;
  onSaved: (setting: SavedSetting) => void;
  /** The fields offered are the ones it has a default for in `APPEARANCE_DEFAULTS`. */
  module: string;
  title: string;
  setting: SavedSetting;
}

const FORM_ID = "appearance-setting-form";
const validationSchema = Yup.object({ color: Yup.string() });

/** Edits one module of a calendar's appearance and saves it. */
export function AppearanceSettingForm({ onClose, onSaved, module, title, setting }: AppearanceSettingFormProps) {
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [isPickingIcon, setIsPickingIcon] = useState<boolean>(false);
  const defaults = APPEARANCE_DEFAULTS[module] ?? {};
  const canHide = defaults.enabled !== undefined;

  const handleSubmit = async ({ enabled, color, icon, label }: Appearance) => {
    let message = `Could not save ${title.toLowerCase()}. Please try again.`;
    let isError = true;
    let id = setting.id;
    setIsSubmitting(true);
    try {
      // A colour left at its default is saved empty, so the calendar keeps following the default
      // (the company's birthday colour).
      const configuration = { enabled, color: color === defaults.color ? "" : color, icon, label: label.trim() };
      if (id) {
        await updateConfigurationById(id, { module, configuration });
      } else {
        id = (await createNewConfiguration({ module, configuration }))?.data?.configuration?.id || null;
      }
      isError = false;
      message = `${title} saved`;
      onSaved({ id, ...resolveAppearance(module, { [module]: configuration }) });
    } catch (error) {
      message = apiErrorMessage(error, message);
    } finally {
      if (isError) {
        toast.error(message);
      } else {
        toast.success(message);
      }
      setIsSubmitting(false);
    }
  };

  return (
    <Formik<Appearance> initialValues={setting} validationSchema={validationSchema} onSubmit={handleSubmit} enableReinitialize>
      {(form) => {
        const isShown = !canHide || form.values.enabled;
        return (
          <>
            <FormDialog
              open
              onOpenChange={(isOpen) => !isOpen && onClose()}
              title={title}
              formId={FORM_ID}
              submitLabel="Save"
              submitting={isSubmitting}
              dirty={form.dirty}
            >
              <Form id={FORM_ID} noValidate>
                <FieldGroup className="gap-6 pt-2">
                  {canHide && (
                    <Field orientation="horizontal">
                      <Switch
                        id={`${FORM_ID}-enabled`}
                        checked={form.values.enabled}
                        disabled={isSubmitting}
                        onCheckedChange={(checked) => void form.setFieldValue("enabled", checked === true)}
                      />
                      <FieldLabel htmlFor={`${FORM_ID}-enabled`}>Show on the calendar</FieldLabel>
                    </Field>
                  )}

                  {defaults.label !== undefined && (
                    <Field>
                      <FieldLabel htmlFor={`${FORM_ID}-label`}>Name in the legend</FieldLabel>
                      <Input
                        id={`${FORM_ID}-label`}
                        name="label"
                        value={form.values.label}
                        placeholder={defaults.label}
                        onChange={form.handleChange}
                        disabled={isSubmitting}
                      />
                      <FieldDescription>
                        Leave it empty to keep &ldquo;{defaults.label}&rdquo;. It sits in the calendar's legend, so short wins.
                      </FieldDescription>
                    </Field>
                  )}

                  {isShown && defaults.color !== undefined && (
                    <WtColorPicker
                      label="Colour"
                      palette={KIT_HEX_SWATCHES}
                      value={form.values.color}
                      onChange={(color) => void form.setFieldValue("color", color)}
                      disabled={isSubmitting}
                      variant="row"
                    />
                  )}

                  {isShown && defaults.icon !== undefined && (
                    <Field>
                      <FieldTitle>Icon</FieldTitle>
                      <Button
                        type="button"
                        variant={ButtonVariant.OUTLINE}
                        className="w-full justify-start"
                        onClick={() => setIsPickingIcon(true)}
                        startIcon={<DynamicIcon name={form.values.icon} className="size-5 text-primary" />}
                        endIcon={<ChevronRight aria-hidden />}
                      >
                        {form.values.icon === defaults.icon ? "Default icon" : savedIconCaption(form.values.icon)}
                      </Button>
                    </Field>
                  )}
                </FieldGroup>
              </Form>
            </FormDialog>

            <IconPickerModal
              show={isPickingIcon}
              onHide={() => setIsPickingIcon(false)}
              value={form.values.icon}
              onSelect={(icon) => void form.setFieldValue("icon", icon)}
            />
          </>
        );
      }}
    </Formik>
  );
}
