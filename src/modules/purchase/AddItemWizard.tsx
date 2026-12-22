import { useEffect, useRef, useState, type FormEvent, type MouseEvent } from 'react';
import { FormProvider, useForm, useWatch, type Path } from 'react-hook-form';

import Button from '@/components/common/button/Button';
import { FullscreenWizardModal } from '@/ds/patterns/fullscreen-wizard';
import { Stepper } from '@/ds/patterns/stepper';
import ItemDetailsStep from './ItemDetailsStep';
import SuppliersStep from './SuppliersStep';
import UnitsTaxStep from './UnitsTaxStep';

import { useDiscardConfirm } from '@app/modules/common/components/ui/useDiscardConfirm';
import { ButtonVariant } from '@/components/common/button/button-variants';
import {
  AMOUNT_MESSAGE,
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

enum FocusTarget {
  FIRST_FIELD = 'input:not([type="hidden"]):not([tabindex="-1"]), textarea, [role="radio"]',
  FIRST_ERROR = '[aria-invalid="true"]',
}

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

  // A new object each time, so asking for the same target twice still moves focus.
  const [focusRequest, setFocusRequest] = useState<{ target: FocusTarget } | null>(null);
  const focusFirstError = () => setFocusRequest({ target: FocusTarget.FIRST_ERROR });
  const showStep = (next: number) => {
    setStep(next);
    setFocusRequest({ target: FocusTarget.FIRST_FIELD });
  };

  useEffect(() => {
    if (!focusRequest) return;
    if (focusRequest.target === FocusTarget.FIRST_FIELD) bodyRef.current?.scrollTo?.(0, 0);
    bodyRef.current?.querySelector<HTMLElement>(focusRequest.target)?.focus();
  }, [focusRequest]);

  // Next validates by hand, so re-check the fields already showing an error as the values change.
  const values = useWatch({ control: form.control });
  useEffect(() => {
    const invalid = Object.keys(form.formState.errors) as Path<ItemFormValues>[];
    if (invalid.length) void form.trigger(invalid);
  }, [values, form]);

  // A number input holding "1e" reports an empty value, which would be dropped without a word.
  const hasHalfTypedNumber = () => {
    const bad = [...(bodyRef.current?.querySelectorAll<HTMLInputElement>('input[type="number"]') ?? [])].filter(
      (input) => input.validity.badInput,
    );
    bad.forEach((input) => form.setError(input.name as Path<ItemFormValues>, { message: AMOUNT_MESSAGE }));
    return bad.length > 0;
  };

  // Next is the form's submit button, so Enter moves forward too.
  const handleNext = async (event: FormEvent) => {
    event.preventDefault();
    if (isLastStep) return;
    const valid = await form.trigger(STEP_FIELDS[step]);
    if (!hasHalfTypedNumber() && valid) showStep(step + 1);
    else focusFirstError();
  };

  // The save buttons appear where Next was, so the second click of a double click must not reach them.
  const save = (afterSave: (values: ItemFormValues) => void) => (event: MouseEvent) => {
    if (event.detail > 1) return;
    void form.handleSubmit(
      async (submitted) => {
        await onSave(toItemPayload(submitted));
        afterSave(submitted);
      },
      (errors) => {
        setStep(firstStepWithError(errors));
        focusFirstError();
      },
    )(event);
  };

  const startNextItem = ({ type, category, subCategory }: ItemFormValues) => {
    form.reset({ ...EMPTY_ITEM, type, category, subCategory });
    showStep(0);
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
              <Stepper steps={STEPS} activeStep={step} onStepClick={showStep} />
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
                <Button type="button" variant={ButtonVariant.OUTLINE} onClick={() => showStep(step - 1)}>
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
