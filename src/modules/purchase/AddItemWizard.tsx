import { useRef, useState, type FormEvent } from 'react';
import { FormProvider, useForm } from 'react-hook-form';

import Button from '@/components/common/button/Button';
import { FullscreenWizardModal } from '@/ds/patterns/fullscreen-wizard';
import { Stepper } from '@/ds/patterns/stepper';
import ItemDetailsStep from './ItemDetailsStep';
import SuppliersStep from './SuppliersStep';
import UnitsTaxStep from './UnitsTaxStep';

import { useDiscardConfirm } from '@app/modules/common/components/ui/useDiscardConfirm';
import { ButtonVariant } from '@/components/common/button/button-variants';
import {
  EMPTY_ITEM,
  STEP_FIELDS,
  firstStepWithError,
  itemResolver,
  toItemPayload,
  type ItemFormValues,
  type ItemPayload,
} from './item-form';

export interface AddItemWizardProps {
  show: boolean;
  onClose: () => void;
  onSave: (item: ItemPayload) => void | Promise<void>;
  initialValues?: Partial<ItemFormValues>;
}

const STEPS = [{ label: 'Item' }, { label: 'Units & Tax' }, { label: 'Suppliers' }];

export default function AddItemWizard({ show, onClose, onSave, initialValues }: AddItemWizardProps) {
  const form = useForm<ItemFormValues>({
    defaultValues: { ...EMPTY_ITEM, ...initialValues },
    resolver: itemResolver,
  });
  const { isDirty, isSubmitting } = form.formState;
  const [step, setStep] = useState<number>(0);
  const bodyRef = useRef<HTMLDivElement>(null);
  const discard = useDiscardConfirm(() => isDirty, onClose, { title: 'Discard this item?' });
  const isLastStep = step === STEPS.length - 1;

  const focusFirstError = () =>
    requestAnimationFrame(() => bodyRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());

  // Next is the form's submit button, so Enter moves forward too.
  const handleNext = async (event: FormEvent) => {
    event.preventDefault();
    if (isLastStep) return;
    if (await form.trigger(STEP_FIELDS[step])) setStep(step + 1);
    else focusFirstError();
  };

  const save = (afterSave: (values: ItemFormValues) => void) =>
    form.handleSubmit(
      async (values) => {
        await onSave(toItemPayload(values));
        afterSave(values);
      },
      (errors) => {
        setStep(firstStepWithError(errors));
        focusFirstError();
      },
    );

  const startNextItem = ({ type, category, subCategory }: ItemFormValues) => {
    form.reset({ ...EMPTY_ITEM, type, category, subCategory });
    setStep(0);
  };

  return (
    <>
      <FullscreenWizardModal show={show} onClose={discard.requestClose} closeLabel="Close Add Item">
        <FormProvider {...form}>
          <form noValidate onSubmit={handleNext} className="flex h-full min-h-0 flex-col">
            <header className="flex min-h-23 shrink-0 items-center bg-primary pr-16 pl-4 text-primary-foreground sm:pl-8">
              <h2 className="text-lg font-semibold uppercase">Add Item</h2>
            </header>
            <div className="shrink-0 border-b border-border px-4 py-3 sm:px-8">
              <Stepper steps={STEPS} activeStep={step} onStepClick={setStep} />
            </div>

            <div ref={bodyRef} className="min-h-0 flex-1 overflow-y-auto px-4 py-6 sm:px-8">
              <div className="mx-auto max-w-5xl">
                {step === 0 && <ItemDetailsStep />}
                {step === 1 && <UnitsTaxStep />}
                {step === 2 && <SuppliersStep />}
              </div>
            </div>

            <footer className="flex shrink-0 flex-wrap justify-end gap-2 border-t border-border px-4 py-3 sm:px-8">
              <Button type="button" variant={ButtonVariant.GHOST} onClick={discard.requestClose}>
                Cancel
              </Button>
              {step > 0 && (
                <Button type="button" variant={ButtonVariant.OUTLINE} onClick={() => setStep(step - 1)}>
                  Back
                </Button>
              )}
              {isLastStep ? (
                <>
                  <Button
                    key="save-another"
                    type="button"
                    variant={ButtonVariant.OUTLINE}
                    loading={isSubmitting}
                    onClick={save(startNextItem)}
                  >
                    Save and Add Another
                  </Button>
                  <Button key="save" type="button" loading={isSubmitting} onClick={save(onClose)}>
                    Add Item
                  </Button>
                </>
              ) : (
                <Button key="next" type="submit">
                  Next
                </Button>
              )}
            </footer>
          </form>
        </FormProvider>
      </FullscreenWizardModal>
      {discard.dialog}
    </>
  );
}
