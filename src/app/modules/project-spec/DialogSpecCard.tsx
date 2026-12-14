import { ReactNode } from 'react';
import { Pencil } from 'lucide-react';

import { DetailCard } from '@app/modules/detail-page/DetailPageComponents';
import { EmptyCard } from './EmptyCard';
import { SpecView } from './SpecView';
import Button from '@/components/common/button/Button';
import { ButtonSize, ButtonVariant } from '@/components/common/button/button-variants';

import { fillCount } from './format';

import type { CardDef, ProjectSpec } from './types';

interface DialogSpecCardProps {
  card: CardDef;
  spec: ProjectSpec;
  icon: ReactNode;
  canEdit: boolean;
  onEdit: () => void;
}

/** A card with lists: read here, edited in a large dialog. */
export function DialogSpecCard({ card, spec, icon, canEdit, onEdit }: DialogSpecCardProps) {
  const { filled, total } = fillCount(card, spec);
  return (
    <DetailCard
      title={card.title}
      subtitle={`${filled} of ${total} filled`}
      icon={icon as never}
      actions={canEdit && filled > 0 ? (
        <Button type="button" variant={ButtonVariant.OUTLINE} size={ButtonSize.SM} aria-label={`Edit ${card.title}`} onClick={onEdit}>
          <Pencil /> Edit
        </Button>
      ) : null}
    >
      {filled ? <SpecView card={card} spec={spec} /> : <EmptyCard onAdd={canEdit ? onEdit : undefined} />}
    </DetailCard>
  );
}
