import { Plus } from 'lucide-react';

import Button from '@/components/common/button/Button';
import { ButtonSize, ButtonVariant } from '@/components/common/button/button-variants';

interface EmptyCardProps {
  onAdd?: () => void;
  hints?: Record<string, string>;
}

const HINT_LABEL: Record<string, string> = { plotArea: 'plot area', builtUpArea: 'built-up area' };

export function EmptyCard({ onAdd, hints = {} }: EmptyCardProps) {
  const fromLeadForm = Object.entries(hints).map(([key, value]) => `${HINT_LABEL[key] ?? key} ${value}`);
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm text-muted-foreground">
      <span>
        Nothing added yet.
        {fromLeadForm.length > 0 && ` From lead form: ${fromLeadForm.join(', ')}.`}
      </span>
      {onAdd && <Button type="button" variant={ButtonVariant.OUTLINE} size={ButtonSize.SM} startIcon={<Plus />} onClick={onAdd}>Add details</Button>}
    </div>
  );
}
