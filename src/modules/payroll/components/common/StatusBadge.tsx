/** Payroll payment status — thin adapter over the kit Badge. */
import React from 'react';
import { Badge } from '@/ds/ui/badge';

interface StatusBadgeProps {
  status: 'Paid' | 'Partial' | 'No Payment';
}

const toneFor = (status: StatusBadgeProps['status']) => {
  switch (status) {
    case 'Paid':
      return 'success' as const;
    case 'Partial':
      return 'cyan' as const;
    default:
      return 'neutral' as const;
  }
};

const StatusBadge: React.FC<StatusBadgeProps> = ({ status }) => (
  <Badge variant={toneFor(status)}>{status}</Badge>
);

export default React.memo(StatusBadge);
