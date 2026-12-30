import React, { useEffect, useId, useMemo, useState } from 'react';
import { Layers, UserPlus, Users } from 'lucide-react';

import { FormDialog } from '@/ds/patterns/form-dialog';
import { Button } from '@/ds/ui/button';
import { Field, FieldGroup, FieldLabel } from '@/ds/ui/field';
import { Input } from '@/ds/ui/input';
import { cn } from '@/ds/lib/utils';
import { canDelete } from '@utils/can';

import { FormModalProps, FormSubmitData } from './types';
import { Employee } from '../../types';

function titleForMode(mode: FormModalProps['mode'], levelNumber?: number): string {
  switch (mode) {
    case 'addLevel':
      return `Add Level ${levelNumber || ''}`.trim();
    case 'editLevel':
      return `Edit Level ${levelNumber || ''}`.trim();
    case 'addEmployee':
      return `Add Employee to Level ${levelNumber || ''}`.trim();
    case 'addMultipleEmployees':
      return `Add Employees to Level ${levelNumber || ''}`.trim();
    case 'editEmployee':
      return 'Edit Employee';
    default:
      return 'Form';
  }
}

function submitLabelForMode(mode: FormModalProps['mode']): string {
  switch (mode) {
    case 'addLevel':
    case 'addEmployee':
    case 'addMultipleEmployees':
      return 'Add';
    case 'editLevel':
    case 'editEmployee':
      return 'Submit';
    default:
      return 'Submit';
  }
}

function iconForMode(mode: FormModalProps['mode']) {
  switch (mode) {
    case 'addEmployee':
    case 'editEmployee':
      return <UserPlus aria-hidden />;
    case 'addMultipleEmployees':
      return <Users aria-hidden />;
    default:
      return <Layers aria-hidden />;
  }
}

const FormModal: React.FC<FormModalProps> = ({
  isOpen,
  onClose,
  mode,
  levelData,
  levelNumber,
  employeeData,
  onSubmit,
  onDelete,
  availableEmployees = [],
}) => {
  const formId = useId();
  const [levelName, setLevelName] = useState('');
  const [selectedEmployee, setSelectedEmployee] = useState<Employee | undefined>();
  const [selectedEmployees, setSelectedEmployees] = useState<Employee[]>([]);
  const [employeeName, setEmployeeName] = useState('');
  const [employeePosition, setEmployeePosition] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    if (mode === 'editLevel' && levelData) {
      setLevelName(levelData.title);
    } else if (mode === 'editEmployee' && employeeData) {
      setEmployeeName(employeeData.name);
      setEmployeePosition(employeeData.position);
    } else {
      setLevelName('');
      setEmployeeName('');
      setEmployeePosition('');
    }
    setSelectedEmployee(undefined);
    setSelectedEmployees([]);
    setSearchQuery('');
  }, [isOpen, mode, levelData, employeeData]);

  const filteredEmployees = useMemo(
    () =>
      availableEmployees.filter((employee) =>
        employee.name.toLowerCase().includes(searchQuery.toLowerCase()),
      ),
    [availableEmployees, searchQuery],
  );

  const handleSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    const data: FormSubmitData = {};

    if (mode === 'addLevel' || mode === 'editLevel') {
      if (!levelName.trim()) return;
      data.levelName = levelName.trim();
    }

    if (mode === 'addEmployee') {
      if (!selectedEmployee) return;
      data.selectedEmployee = selectedEmployee;
    }

    if (mode === 'addMultipleEmployees') {
      if (!selectedEmployees || selectedEmployees.length === 0) return;
      data.selectedEmployees = selectedEmployees;
    }

    if (mode === 'editEmployee') {
      if (!employeeName.trim() || !employeePosition.trim()) return;
      data.employeeName = employeeName.trim();
      data.employeePosition = employeePosition.trim();
    }

    onSubmit(data);
    onClose();
  };

  const handleDelete = () => {
    onDelete?.();
    onClose();
  };

  const isSubmitDisabled = () => {
    if (mode === 'addLevel' || mode === 'editLevel') return !levelName.trim();
    if (mode === 'addEmployee') return !selectedEmployee;
    if (mode === 'addMultipleEmployees') return !selectedEmployees.length;
    if (mode === 'editEmployee') return !employeeName.trim() || !employeePosition.trim();
    return false;
  };

  const hasUnsavedChanges =
    Boolean(levelName.trim()) ||
    Boolean(selectedEmployee) ||
    selectedEmployees.length > 0 ||
    Boolean(employeeName.trim()) ||
    Boolean(employeePosition.trim());

  const showDelete =
    (mode === 'editLevel' || mode === 'editEmployee') &&
    Boolean(onDelete) &&
    canDelete('settings.employeeLevel');

  return (
    <FormDialog
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title={titleForMode(mode, levelNumber)}
      description="Org hierarchy for this team level"
      icon={iconForMode(mode)}
      size="lg"
      formId={formId}
      submitLabel={submitLabelForMode(mode)}
      submitDisabled={isSubmitDisabled()}
      hasUnsavedChanges={hasUnsavedChanges}
      footerStart={
        showDelete ? (
          <Button type="button" variant="outline" onClick={handleDelete}>
            Delete
          </Button>
        ) : null
      }
    >
      <form id={formId} noValidate className="space-y-4" onSubmit={handleSubmit}>
        <FieldGroup>
          {(mode === 'addLevel' || mode === 'editLevel') && (
            <Field>
              <FieldLabel htmlFor={`${formId}-level`}>Level Name</FieldLabel>
              <Input
                id={`${formId}-level`}
                value={levelName}
                onChange={(e) => setLevelName(e.target.value)}
                placeholder="Enter level name"
                autoFocus
              />
            </Field>
          )}

          {(mode === 'addEmployee' || mode === 'addMultipleEmployees') && (
            <>
              <Field>
                <FieldLabel htmlFor={`${formId}-search`}>Choose Employee</FieldLabel>
                <Input
                  id={`${formId}-search`}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search employee…"
                />
              </Field>
              <div
                className={cn(
                  'max-h-96 overflow-y-auto p-1',
                  mode === 'addEmployee'
                    ? 'grid grid-cols-1 gap-2 sm:grid-cols-2 md:grid-cols-3'
                    : 'flex flex-col gap-2',
                )}
              >
                {filteredEmployees.map((employee) => {
                  const isSelected =
                    mode === 'addEmployee'
                      ? selectedEmployee?.id === employee.id
                      : selectedEmployees.some((emp) => emp.id === employee.id);
                  return (
                    <button
                      key={employee.id}
                      type="button"
                      data-wt-control="option"
                      aria-pressed={isSelected}
                      onClick={() => {
                        if (mode === 'addEmployee') {
                          setSelectedEmployee(employee);
                          return;
                        }
                        if (isSelected) {
                          setSelectedEmployees(selectedEmployees.filter((emp) => emp.id !== employee.id));
                        } else {
                          setSelectedEmployees([...selectedEmployees, employee]);
                        }
                      }}
                      className={cn(
                        'flex items-center gap-2 rounded-lg border p-2 text-left transition-colors',
                        isSelected
                          ? 'border-primary bg-primary/5'
                          : 'border-border hover:bg-muted/50',
                      )}
                    >
                      <span
                        aria-hidden
                        className={cn(
                          'flex size-5 shrink-0 items-center justify-center rounded border-2',
                          isSelected ? 'border-primary bg-primary text-primary-foreground' : 'border-muted-foreground/40',
                        )}
                      >
                        {isSelected ? '✓' : null}
                      </span>
                      <span className="min-w-0 flex-1 truncate text-sm font-medium">{employee.name}</span>
                    </button>
                  );
                })}
              </div>
            </>
          )}

          {mode === 'editEmployee' && (
            <>
              <Field>
                <FieldLabel htmlFor={`${formId}-name`}>Employee Name</FieldLabel>
                <Input
                  id={`${formId}-name`}
                  value={employeeName}
                  onChange={(e) => setEmployeeName(e.target.value)}
                  placeholder="Enter employee name"
                  autoFocus
                />
              </Field>
              <Field>
                <FieldLabel htmlFor={`${formId}-position`}>Employee Position</FieldLabel>
                <Input
                  id={`${formId}-position`}
                  value={employeePosition}
                  onChange={(e) => setEmployeePosition(e.target.value)}
                  placeholder="Enter employee position"
                />
              </Field>
            </>
          )}
        </FieldGroup>
      </form>
    </FormDialog>
  );
};

export default FormModal;
