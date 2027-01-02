import { useState, type FormEvent } from 'react';
import { useQueryClient } from '@tanstack/react-query';

import Button from '@/components/common/button/Button';
import Input from '@/components/form/input/Input';
import { FormDialog } from '@/ds/patterns/form-dialog';

import { ButtonVariant } from '@/components/common/button/button-variants';
import { readSettingsFailure } from './save-failure';
import { PURCHASE_LISTS_KEY } from './usePurchaseLists';
import { toast } from '@/ds/ui/sonner';
import { saveDepartmentCode, type Department } from '@/services/purchase';

const FORM_ID = 'department-code';
const CODE_LENGTH = 2;

interface DepartmentCodeDialogProps {
  department: Department;
  onClose: () => void;
}

/** The two letters that start the codes of one category's items. */
export default function DepartmentCodeDialog({ department, onClose }: DepartmentCodeDialogProps) {
  const queryClient = useQueryClient();
  const [code, setCode] = useState<string>(department.code);
  const [error, setError] = useState<string>('');
  const [isSaving, setIsSaving] = useState<boolean>(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (isSaving) return;
    if (code.length !== CODE_LENGTH) return setError('Enter two letters');
    setIsSaving(true);
    let message = '';
    let isError = true;
    try {
      await saveDepartmentCode(department.id, code);
      await queryClient.invalidateQueries({ queryKey: PURCHASE_LISTS_KEY });
      message = `${department.name} items will start with ${code}`;
      isError = false;
      onClose();
    } catch (failure) {
      message = readSettingsFailure(failure);
    } finally {
      if (!isError) toast.success(message);
      else if (message) toast.error(message);
      setIsSaving(false);
    }
  };

  return (
    <FormDialog
      open
      onOpenChange={(next) => !next && onClose()}
      title={`Code of ${department.name}`}
      size="sm"
      dirty={code !== department.code}
      submitting={isSaving}
      footer={(requestClose) => (
        <div className="flex w-full flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button type="button" variant={ButtonVariant.OUTLINE} disabled={isSaving} onClick={requestClose}>Cancel</Button>
          <Button type="submit" form={FORM_ID} loading={isSaving}>Save</Button>
        </div>
      )}
    >
      <form id={FORM_ID} noValidate onSubmit={submit}>
        <Input
          id="department-code-letters"
          label="Department Code"
          required
          autoComplete="off"
          maxLength={CODE_LENGTH}
          value={code}
          onChange={(event) => {
            setCode(event.target.value.toUpperCase().replace(/[^A-Z]/g, ''));
            setError('');
          }}
          error={!!error}
          hint={error || `The first item will be ${code || 'XX'}-0001. The code can’t be changed after that.`}
        />
      </form>
    </FormDialog>
  );
}
