import { useEffect, useRef, useState, type FormEvent, type MouseEvent } from 'react';
import { useIsMutating, useMutation, useQueryClient } from '@tanstack/react-query';
import { FormProvider, useForm, useWatch, type Path } from 'react-hook-form';
import { Package } from 'lucide-react';

import Button from '@/components/common/button/Button';
import { FullscreenWizardModal } from '@/ds/patterns/fullscreen-wizard';
import { Alert, AlertDescription } from '@/ds/ui/alert';
import { WizardFooterActions } from '@/shared/form-engine/components/EnterpriseWizard/WizardFooterActions';
import { WizardFrame } from '@/shared/form-engine/components/EnterpriseWizard/WizardFrame';
import { SummarySidebar } from '@/shared/form-engine/components/SummarySidebar/SummarySidebar';
import { WizardRail } from '@/shared/form-engine/components/WizardSidebar/WizardSidebar';
import { CrmSection } from '@app/pages/employee/companies/forms/CrmSection';
import ItemDetailsStep from './ItemDetailsStep';
import { IMAGE_UPLOAD_KEY } from './ItemImageField';
import SuppliersStep from './SuppliersStep';
import TaxStep from './TaxStep';

import { useDiscardConfirm } from '@app/modules/common/components/ui/useDiscardConfirm';
import { ButtonVariant } from '@/components/common/button/button-variants';
import {
  AMOUNT_MESSAGE,
  EMPTY_ITEM,
  STEP_FIELDS,
  firstStepWithError,
  itemResolver,
  listsFor,
  toFormValues,
  toItemPayload,
  type ItemFormValues,
} from './item-form';
import { FORM_TEXT, stepsFor, itemSteps, itemSummary } from './item-overview';
import { UNKNOWN_FAILURE, readSaveFailure } from './save-failure';
import { PURCHASE_LISTS_KEY, ITEMS_KEY, usePurchaseLists } from './usePurchaseLists';
import { toast } from '@/ds/ui/sonner';
import { createItem, toCreateItemBody, updateItem, type CreateItemBody, type ItemDetail } from '@/services/purchase';
import { uid } from '@/utils/uid';

export interface AddItemWizardProps {
  show: boolean;
  onClose: () => void;
  initialValues?: Partial<ItemFormValues>;
  /** A saved item, to edit it instead of adding one. */
  item?: ItemDetail;
  /** The parent item, when adding a variant — ensures its categories are in the picker. */
  parentItem?: ItemDetail;
  /** Opens the item again as it is now, after someone else changed it. */
  onReload?: () => void;
  reloading?: boolean;
  /** Back from the first step, to choose another type. */
  onChangeType?: () => void;
}

enum FocusTarget {
  FIRST_FIELD = 'input:not([type="hidden"]):not([tabindex="-1"]):not(:disabled), textarea, [role="radio"]',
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

export default function AddItemWizard({ show, onClose, initialValues, item, parentItem, onReload, reloading, onChangeType }: AddItemWizardProps) {
  const lists = usePurchaseLists();
  const ownLists = listsFor(lists.data, item ?? parentItem);
  const form = useForm<ItemFormValues, typeof lists.data>({
    defaultValues: item ? toFormValues(item) : { ...EMPTY_ITEM, ...initialValues },
    resolver: itemResolver,
    context: ownLists,
  });
  const queryClient = useQueryClient();
  const { mutateAsync } = useMutation({
    mutationFn: async ({ body, key }: { body: CreateItemBody; key: string }) => {
      if (!item) return `Item saved as ${(await createItem(body, key)).code}`;
      // The version stands in for the key: a second send of the same change is refused.
      await updateItem(item.id, item.version, body);
      return 'Changes saved';
    },
  });
  // One key per filled form: a retry sends it again, so one item is made however often Add is pressed.
  const keyRef = useRef<string>('');
  const [alreadySaved, setAlreadySaved] = useState<string>('');
  const [conflict, setConflict] = useState<string>('');
  const { isDirty, isSubmitting } = form.formState;
  // Saving now would leave the picture out without a word.
  const uploading = useIsMutating({ mutationKey: IMAGE_UPLOAD_KEY }) > 0;
  const [step, setStep] = useState<number>(0);
  const bodyRef = useRef<HTMLElement>(null);
  const discard = useDiscardConfirm(() => isDirty, onClose, { title: item ? 'Discard your changes?' : 'Discard this item?' });
  const changeType = useDiscardConfirm(() => isDirty, () => onChangeType?.(), {
    title: 'Go back and discard this item?',
    message: 'The details you entered will be lost.',
  });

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

  // Continue validates by hand, so re-check the fields already showing an error as the values change.
  const values = useWatch({ control: form.control }) as ItemFormValues;
  const text = FORM_TEXT[values.type];
  const steps = stepsFor(values.type);
  const isLastStep = step === steps.length - 1;
  const title = `${item ? 'Edit' : 'Add'} ${text.title}`;
  useEffect(() => {
    const invalid = clientErrorPaths(form.formState.errors) as Path<ItemFormValues>[];
    if (invalid.length) void form.trigger(invalid);
  }, [values, form]);

  // A number input holding "1e" reports an empty value, which would be dropped without a word.
  const hasHalfTypedNumber = () => {
    const bad = [...(bodyRef.current?.querySelectorAll<HTMLInputElement>('input[type="number"]') ?? [])].filter(
      (input) => input.validity.badInput,
    );
    bad.forEach((input) =>
      form.setError(input.name as Path<ItemFormValues>, { message: AMOUNT_MESSAGE }));
    return bad.length > 0;
  };

  /** Back and the step list: leaving a step takes its inputs away, half-typed ones with them. */
  const goToStep = (next: number) => {
    if (hasHalfTypedNumber()) focusFirstError();
    else showStep(next);
  };

  // Save & Continue is the form's submit button, so Enter moves forward too.
  const handleNext = async (event: FormEvent) => {
    event.preventDefault();
    if (isLastStep) return;
    const valid = await form.trigger(STEP_FIELDS[step]);
    if (!hasHalfTypedNumber() && valid) showStep(step + 1);
    else focusFirstError();
  };

  const submit = async (submitted: ItemFormValues, afterSave: (values: ItemFormValues) => void) => {
    if (!ownLists) return;
    const body = toCreateItemBody(toItemPayload(submitted, ownLists), ownLists);
    keyRef.current ||= uid();
    setAlreadySaved('');
    setConflict('');
    let message = UNKNOWN_FAILURE;
    let isError = true;
    try {
      message = await mutateAsync({ body, key: keyRef.current });
      isError = false;
      keyRef.current = '';
      void queryClient.invalidateQueries({ queryKey: ITEMS_KEY });
      // They hold the next item's code.
      void queryClient.invalidateQueries({ queryKey: PURCHASE_LISTS_KEY });
      afterSave(submitted);
    } catch (error) {
      const failure = readSaveFailure(error, body, submitted);
      message = failure.message;
      if (failure.alreadySaved) {
        keyRef.current = '';
        setAlreadySaved(failure.message);
        void queryClient.invalidateQueries({ queryKey: ITEMS_KEY });
        // It stays above the buttons; a toast would repeat it over them.
        message = '';
      }
      if (failure.conflict) {
        setConflict(failure.message);
        void queryClient.invalidateQueries({ queryKey: ITEMS_KEY });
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

  // The save button appears where Save & Continue was, so the second click of a double click must not reach them.
  const save = (afterSave: (values: ItemFormValues) => void) => (event: MouseEvent) => {
    if (event.detail > 1) return;
    if (hasHalfTypedNumber()) {
      focusFirstError();
      return;
    }
    if (item && !isDirty) {
      onClose();
      return;
    }
    void form.handleSubmit(
      (submitted) => submit(submitted, afterSave),
      (errors) => {
        setStep(firstStepWithError(errors));
        focusFirstError();
      },
    )(event);
  };

  const startNextItem = ({ type, category, subCategory, subService, parent, ownNumber }: ItemFormValues) => {
    // The next variant starts like the first one did.
    form.reset({ ...EMPTY_ITEM, ...(parent && initialValues), type, category, subCategory, subService, parent, ownNumber });
    showStep(0);
  };

  return (
    <>
      <FullscreenWizardModal
        show={show}
        onClose={discard.requestClose}
        closeLabel={`Close ${title}`}
        closeDisabled={isSubmitting}
      >
        <FormProvider {...form}>
          <form noValidate onSubmit={handleNext} className="h-full min-h-0">
            <WizardFrame
              module="purchase-item"
              icon={<Package className="size-6 md:size-8" />}
              headerTitle={title}
              headerSub={`${item ? `${item.code} · Update details` : 'Details'}, ${steps[2] ? `units, tax and ${steps[2].label.toLowerCase()}` : 'units and tax'}`}
              rail={
                <WizardRail
                  title={text.short}
                  steps={itemSteps(values, form.formState.errors, step, ownLists)}
                  onStepClick={isSubmitting ? undefined : goToStep}
                />
              }
              canvasRef={bodyRef}
              // What is being saved must not change: a success drops later edits.
              canvasInert={isSubmitting}
              stepIndex={step}
              stepCount={steps.length}
              title={steps[step].title}
              subtitle={steps[step].subtitle}
              summaryTitle={`${text.short} Summary`}
              summary={<SummarySidebar title={`${text.short} Summary`} rows={itemSummary(values, item?.code, ownLists)} />}
              notice={
                <>
                  {uploading && (
                    <p role="status" className="m-0 shrink-0 px-4 py-2 text-right text-sm text-muted-foreground sm:px-8">
                      Uploading the image. You can save when it is done.
                    </p>
                  )}
                  {alreadySaved && (
                    <Alert variant="warning" className="rounded-none px-4 sm:px-8">
                      <AlertDescription>{alreadySaved}</AlertDescription>
                    </Alert>
                  )}
                  {conflict && (
                    <Alert variant="warning" className="rounded-none px-4 sm:px-8">
                      <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
                        {conflict}. Reload to see the item as it is now. What you typed here will be lost.
                        <Button type="button" variant={ButtonVariant.OUTLINE} loading={reloading} onClick={onReload}>
                          Reload
                        </Button>
                      </AlertDescription>
                    </Alert>
                  )}
                </>
              }
              footer={
                <WizardFooterActions
                  isSubmitting={isSubmitting}
                  onCancel={discard.requestClose}
                  onDirectSave={save(item ? onClose : startNextItem)}
                  directSaveLabel={item ? 'Save Changes' : 'Save and Add Another'}
                  directSaveDisabled={uploading}
                  onBack={step === 0 ? changeType.requestClose : () => goToStep(step - 1)}
                  backDisabled={step === 0 && !onChangeType}
                  onNext={isLastStep ? save(onClose) : undefined}
                  nextLabel={isLastStep ? (item ? `Save ${text.short}` : text.add) : 'Save & Continue'}
                  nextDisabled={isLastStep && uploading}
                />
              }
            >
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
              <CrmSection title={steps[step].title}>
                {step === 0 && <ItemDetailsStep item={item ?? parentItem} />}
                {step === 1 && <TaxStep item={item} />}
                {step === 2 && <SuppliersStep />}
              </CrmSection>
            </WizardFrame>
          </form>
        </FormProvider>
      </FullscreenWizardModal>
      {discard.dialog}
      {changeType.dialog}
    </>
  );
}
