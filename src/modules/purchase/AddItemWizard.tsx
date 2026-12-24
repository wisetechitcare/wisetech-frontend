import { useEffect, useRef, useState, type FormEvent, type MouseEvent } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { FormProvider, useForm, useWatch, type Path } from 'react-hook-form';

import Button from '@/components/common/button/Button';
import { FullscreenWizardModal } from '@/ds/patterns/fullscreen-wizard';
import { Stepper } from '@/ds/patterns/stepper';
import { Alert, AlertDescription } from '@/ds/ui/alert';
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
} from './item-form';
import { UNKNOWN_FAILURE, readSaveFailure } from './save-failure';
import { PURCHASE_LISTS_KEY, SIMILAR_ITEMS_KEY, usePurchaseLists } from './usePurchaseLists';
import { toast } from '@/ds/ui/sonner';
import { createItem, toCreateItemBody, type CreateItemBody } from '@/services/purchase';
import { uid } from '@/utils/uid';

export interface AddItemWizardProps {
  show: boolean;
  onClose: () => void;
  initialValues?: Partial<ItemFormValues>;
}

const STEPS = [{ label: 'Item' }, { label: 'Units & Tax' }, { label: 'Suppliers' }];

enum FocusTarget {
  FIRST_FIELD = 'input:not([type="hidden"]):not([tabindex="-1"]), textarea, [role="radio"]',
  FIRST_ERROR = '[aria-invalid="true"]',
}

/** The fields holding an error of the form's own; a server's stays until its own field changes. */
const clientErrorPaths = (errors: object, prefix = ''): string[] =>
  Object.entries(errors).flatMap(([key, value]) => {
    if (!value) return [];
    // An array's own error sits under `root`.
    const path = key === 'root' ? prefix.slice(0, -1) : `${prefix}${key}`;
    if (!('message' in value)) return clientErrorPaths(value, `${path}.`);
    return 'type' in value && value.type === 'server' ? [] : [path];
  });

export default function AddItemWizard({ show, onClose, initialValues }: AddItemWizardProps) {
  const lists = usePurchaseLists();
  const form = useForm<ItemFormValues, typeof lists.data>({
    defaultValues: { ...EMPTY_ITEM, ...initialValues },
    resolver: itemResolver,
    context: lists.data,
  });
  const queryClient = useQueryClient();
  const { mutateAsync } = useMutation({
    mutationFn: ({ body, key }: { body: CreateItemBody; key: string }) => createItem(body, key),
  });
  // One key per filled form: a retry sends it again, so one item is made however often Add is pressed.
  const keyRef = useRef<string>('');
  const [alreadySaved, setAlreadySaved] = useState<string>('');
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

  // Only after a save ends: the fields cannot take focus while it runs.
  const focused = useRef<object | null>(null);
  useEffect(() => {
    if (!focusRequest || isSubmitting || focused.current === focusRequest) return;
    focused.current = focusRequest;
    if (focusRequest.target === FocusTarget.FIRST_FIELD) bodyRef.current?.scrollTo?.(0, 0);
    bodyRef.current?.querySelector<HTMLElement>(focusRequest.target)?.focus();
  }, [focusRequest, isSubmitting]);

  // Next validates by hand, so re-check the fields already showing an error as the values change.
  const values = useWatch({ control: form.control });
  useEffect(() => {
    const invalid = clientErrorPaths(form.formState.errors) as Path<ItemFormValues>[];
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

  const submit = async (submitted: ItemFormValues, afterSave: (values: ItemFormValues) => void) => {
    if (!lists.data) return;
    const body = toCreateItemBody(toItemPayload(submitted), lists.data);
    keyRef.current ||= uid();
    setAlreadySaved('');
    let message = UNKNOWN_FAILURE;
    let isError = true;
    try {
      const { code } = await mutateAsync({ body, key: keyRef.current });
      message = `Item saved as ${code}`;
      isError = false;
      keyRef.current = '';
      // A save can add a sub-category.
      void queryClient.invalidateQueries({ queryKey: PURCHASE_LISTS_KEY });
      void queryClient.invalidateQueries({ queryKey: SIMILAR_ITEMS_KEY });
      afterSave(submitted);
    } catch (error) {
      const failure = readSaveFailure(error, body, submitted);
      message = failure.message;
      if (failure.alreadySaved) {
        keyRef.current = '';
        setAlreadySaved(failure.message);
        void queryClient.invalidateQueries({ queryKey: SIMILAR_ITEMS_KEY });
        // It stays above the buttons; a toast would repeat it over them.
        message = '';
      }
      if (failure.problems.length) {
        failure.problems.forEach((problem) =>
          form.setError(problem.path as Path<ItemFormValues>, { type: 'server', message: problem.message }),
        );
        setStep(firstStepWithError(Object.fromEntries(failure.problems.map(({ path }) => [path.split('.')[0], true]))));
        focusFirstError();
        // A refused category or unit may have been removed since the lists were read.
        void queryClient.invalidateQueries({ queryKey: PURCHASE_LISTS_KEY });
      }
    } finally {
      if (!isError) toast.success(message);
      else if (message) toast.error(message);
    }
  };

  // The save buttons appear where Next was, so the second click of a double click must not reach them.
  const save = (afterSave: (values: ItemFormValues) => void) => (event: MouseEvent) => {
    if (event.detail > 1) return;
    void form.handleSubmit(
      (submitted) => submit(submitted, afterSave),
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
      <FullscreenWizardModal
        show={show}
        onClose={discard.requestClose}
        closeLabel="Close Add Item"
        closeDisabled={isSubmitting}
      >
        <FormProvider {...form}>
          <form noValidate onSubmit={handleNext} className="flex h-full min-h-0 flex-col">
            <header className="flex min-h-23 shrink-0 items-center bg-primary pr-16 pl-4 text-primary-foreground sm:pl-8">
              <h2 className="text-lg font-semibold uppercase">Add Item</h2>
            </header>
            <div className="shrink-0 border-b border-border px-4 py-3 sm:px-8">
              <Stepper steps={STEPS} activeStep={step} onStepClick={isSubmitting ? undefined : showStep} />
            </div>

            {/* What is being saved must not change: a success drops later edits. */}
            <div ref={bodyRef} inert={isSubmitting} className="min-h-0 flex-1 overflow-y-auto px-4 py-6 sm:px-8">
              <div className="mx-auto max-w-5xl">
                {lists.isError && (
                  <Alert variant="danger" className="mb-4">
                    <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
                      Couldn’t load categories and units. What you typed is kept.
                      <Button
                        type="button"
                        variant={ButtonVariant.OUTLINE}
                        loading={lists.isFetching}
                        onClick={() => void lists.refetch()}
                      >
                        Retry
                      </Button>
                    </AlertDescription>
                  </Alert>
                )}
                {step === 0 && <ItemDetailsStep />}
                {step === 1 && <UnitsTaxStep />}
                {step === 2 && <SuppliersStep />}
              </div>
            </div>

            {alreadySaved && (
              <Alert variant="warning" className="rounded-none px-4 sm:px-8">
                <AlertDescription>{alreadySaved}</AlertDescription>
              </Alert>
            )}

            <footer className="flex shrink-0 flex-wrap justify-end gap-2 border-t border-border px-4 py-3 sm:px-8">
              <Button
                type="button"
                variant={ButtonVariant.GHOST}
                disabled={isSubmitting}
                onClick={discard.requestClose}
              >
                Cancel
              </Button>
              {step > 0 && (
                <Button
                  type="button"
                  variant={ButtonVariant.OUTLINE}
                  disabled={isSubmitting}
                  onClick={() => showStep(step - 1)}
                >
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
