import { useState, type FormEvent, type ReactNode, type RefObject } from 'react';
import { useQueryClient } from '@tanstack/react-query';

import Button from '@/components/common/button/Button';
import { FormDialog } from '@/ds/patterns/form-dialog';
import { Alert, AlertDescription } from '@/ds/ui/alert';
import { toast } from '@/ds/ui/sonner';

import { ButtonVariant } from '@/components/common/button/button-variants';
import { BY_STATUS, NO_ANSWER } from './save-failure';
import { PURCHASE_LISTS_KEY } from './usePurchaseLists';
import type { PurchaseLists } from '@/services/purchase';

export type EntryErrors = Partial<Record<string, string>>;

/** What a dialog for one kind of entry is given by the field that opens it. */
export interface NewEntryProps<T> {
  open: boolean;
  onClose: () => void;
  /** The wrapper of the field: focus returns to its control. */
  fieldRef: RefObject<HTMLDivElement | null>;
  /** Selects the new or existing entry in the field. */
  onChosen: (entry: T) => void;
}

interface NewEntryDialogProps<T> extends NewEntryProps<T> {
  title: string;
  formId: string;
  /** As typed: the offer of an existing entry goes when the name changes. */
  name: string;
  /** Errors found before sending, or none. */
  check: () => EntryErrors | undefined;
  create: () => Promise<T>;
  append: (lists: PurchaseLists, entry: T) => PurchaseLists;
  find: (lists: PurchaseLists, id: string) => T | undefined;
  /** Why an existing entry cannot be used here, if it cannot. */
  refusal?: (entry: T) => string | undefined;
  savedMessage: (entry: T) => string;
  children: (errors: EntryErrors) => ReactNode;
}

interface Taken<T> {
  name: string;
  message: string;
  existing?: T;
}

interface ErrorReply {
  response?: {
    status: number;
    data?: { validationError?: { path: string; message: string }[]; message?: string; existingId?: string };
  };
}

const UNKNOWN = 'Couldn’t save. Your entries are kept. Try again.';
const FORBIDDEN = 'You don’t have permission to add this. Your entries are kept.';

export default function NewEntryDialog<T extends { id: string }>({
  open, onClose, fieldRef, onChosen, title, formId, name, check, create, append, find, refusal, savedMessage, children,
}: NewEntryDialogProps<T>) {
  const queryClient = useQueryClient();
  const [errors, setErrors] = useState<EntryErrors>({});
  const [taken, setTaken] = useState<Taken<T>>();
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const offer = taken?.name === name ? taken : undefined;

  const choose = (entry: T) => {
    onChosen(entry);
    onClose();
  };

  /** Someone else may have just made it, so the lists are read again. */
  const readTaken = async (id: string, message: string) => {
    await queryClient.refetchQueries({ queryKey: PURCHASE_LISTS_KEY });
    const lists = queryClient.getQueryData<PurchaseLists>(PURCHASE_LISTS_KEY);
    const existing = lists && find(lists, id);
    const refused = existing && refusal?.(existing);
    setTaken(refused ? { name, message: `${message}. ${refused}` } : { name, message, existing });
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    // The dialog is drawn inside the wizard's form, so React would hand it this submit too.
    event.stopPropagation();
    if (isSaving) return;
    const found = check();
    setErrors(found ?? {});
    setTaken(undefined);
    if (found) return;

    setIsSaving(true);
    let message = UNKNOWN;
    let isError = true;
    try {
      const entry = await create();
      // A read already on its way may not have the entry, and would take it off the list again.
      await queryClient.cancelQueries({ queryKey: PURCHASE_LISTS_KEY });
      queryClient.setQueryData<PurchaseLists>(PURCHASE_LISTS_KEY, (lists) => lists && append(lists, entry));
      void queryClient.invalidateQueries({ queryKey: PURCHASE_LISTS_KEY });
      message = savedMessage(entry);
      isError = false;
      choose(entry);
    } catch (error) {
      const { response } = (error ?? {}) as ErrorReply;
      const data = response?.data;
      if (response?.status === 409 && data?.existingId && data.message) {
        message = '';
        await readTaken(data.existingId, data.message);
      } else if (response?.status === 422 && data?.validationError?.length) {
        message = '';
        setErrors(Object.fromEntries(data.validationError.map((problem) => [problem.path, problem.message])));
      } else if (!response) {
        message = NO_ANSWER;
      } else if (response.status === 401) {
        // The app's sign-out answers.
        message = '';
      } else {
        message = response.status === 403 ? FORBIDDEN : (BY_STATUS[response.status] ?? UNKNOWN);
      }
    } finally {
      if (!isError) toast.success(message);
      else if (message) toast.error(message);
      setIsSaving(false);
    }
  };

  return (
    <FormDialog
      open={open}
      onOpenChange={(next) => !next && onClose()}
      title={title}
      size="sm"
      dirty={name.trim() !== ''}
      submitting={isSaving}
      finalFocus={() => fieldRef.current?.querySelector('input')}
      footer={(requestClose) => (
        <div className="flex w-full flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button type="button" variant={ButtonVariant.OUTLINE} disabled={isSaving} onClick={requestClose}>
            Cancel
          </Button>
          <Button type="submit" form={formId} loading={isSaving}>
            Save
          </Button>
        </div>
      )}
    >
      <form id={formId} noValidate onSubmit={submit} className="grid gap-4">
        {children(errors)}
        {offer && (
          <Alert variant="warning">
            <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
              {offer.message}
              {offer.existing && (
                <Button type="button" variant={ButtonVariant.OUTLINE} onClick={() => choose(offer.existing as T)}>
                  Use Existing
                </Button>
              )}
            </AlertDescription>
          </Alert>
        )}
      </form>
    </FormDialog>
  );
}
