import { UserX } from 'lucide-react';

import { FormDialog } from '@/ds/patterns/form-dialog';
import { SectionHeader } from '@/ds/patterns/section-header';
import { Avatar, AvatarFallback } from '@/ds/ui/avatar';
import { Badge } from '@/ds/ui/badge';
import { Item, ItemActions, ItemContent, ItemDescription, ItemGroup, ItemMedia, ItemTitle } from '@/ds/ui/item';

import type { PayrollRunExclusion } from '@modules/payroll/types/payroll.types';

interface PayrollRunExclusionsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** e.g. "October 2026" */
  periodLabel: string;
  configFailures: PayrollRunExclusion[];
  failedEmployees: PayrollRunExclusion[];
}

interface ExclusionGroupProps {
  title: string;
  status: { label: string; variant: 'warning' | 'danger' };
  rows: PayrollRunExclusion[];
}

function ExclusionGroup({ title, status, rows }: ExclusionGroupProps) {
  if (rows.length === 0) return null;
  return (
    <section className="flex flex-col gap-3">
      <SectionHeader as="h3" title={`${title} (${rows.length})`} />
      <ItemGroup>
        {rows.map((row) => (
          <Item key={row.employeeId} role="listitem" variant="outline">
            <ItemMedia>
              <Avatar aria-hidden>
                <AvatarFallback name={row.employeeName} />
              </Avatar>
            </ItemMedia>
            <ItemContent>
              <ItemTitle>{row.employeeCode ? `${row.employeeName} · ${row.employeeCode}` : row.employeeName}</ItemTitle>
              <ItemDescription className="line-clamp-none">{row.reason}</ItemDescription>
            </ItemContent>
            <ItemActions>
              <Badge variant={status.variant} dot>{status.label}</Badge>
            </ItemActions>
          </Item>
        ))}
      </ItemGroup>
    </section>
  );
}

/**
 * The employees a payroll run left out, each with the reason. No salary row was written for them,
 * so they are not paid until the cause is fixed and payroll is generated again.
 */
export default function PayrollRunExclusionsDialog({
  open,
  onOpenChange,
  periodLabel,
  configFailures,
  failedEmployees,
}: PayrollRunExclusionsDialogProps) {
  const total = configFailures.length + failedEmployees.length;
  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      size="lg"
      icon={<UserX />}
      title="Employees not paid in this run"
      description={`${total} employee${total === 1 ? ' has' : 's have'} no salary record for ${periodLabel}. Fix the reason shown, then generate payroll again.`}
    >
      <div className="flex flex-col gap-6">
        <ExclusionGroup
          title="Needs set-up"
          status={{ label: 'Needs set-up', variant: 'warning' }}
          rows={configFailures}
        />
        <ExclusionGroup
          title="Could not be calculated"
          status={{ label: 'Failed', variant: 'danger' }}
          rows={failedEmployees}
        />
      </div>
    </FormDialog>
  );
}
