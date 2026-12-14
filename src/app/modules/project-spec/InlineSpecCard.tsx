import { ReactNode, useEffect, useState } from 'react';

import { EditableDetailCard } from '@app/modules/detail-page/EditableDetailCard';
import { ConflictNotice } from './ConflictNotice';
import { EmptyCard } from './EmptyCard';
import { SpecForm } from './SpecForm';
import { SpecView } from './SpecView';

import { changedColumns, rebase, toDraft, validateDraft } from './draft';
import { fillCount } from './format';
import type { SaveSection } from './use-project-spec';

import type { CardDef, Draft, FieldErrors, ProjectSpec } from './types';

interface InlineSpecCardProps {
  card: CardDef;
  spec: ProjectSpec;
  icon: ReactNode;
  canEdit: boolean;
  onSave: SaveSection;
  onReload: () => Promise<ProjectSpec | null>;
  hints?: Record<string, string>;
}

/** Forgets the last attempt's messages when edit mode ends, however it ends. */
function ResetOnClose({ reset }: { reset: () => void }) {
  useEffect(() => () => reset(), []); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}

/** A card of simple fields, edited in place. */
export function InlineSpecCard({ card, spec, icon, canEdit, onSave, onReload, hints }: InlineSpecCardProps) {
  const [errors, setErrors] = useState<FieldErrors>({});
  const [conflict, setConflict] = useState<boolean>(false);
  const { filled, total } = fillCount(card, spec);
  const seed = toDraft(card, spec);

  const save = async ({ fields, base }: { fields: Draft; base: Draft }) => {
    const problems = validateDraft(card, fields, spec);
    setErrors(problems);
    if (Object.keys(problems).length) throw new Error('Check the highlighted fields.');
    const changes = changedColumns(card, base, fields);
    if (!Object.keys(changes).length) return;
    const result = await onSave(card.section, changes);
    if (result.ok) return;
    setConflict(result.conflict);
    setErrors(result.fieldErrors);
    throw new Error(result.conflict ? 'Not saved yet.' : result.message);
  };

  return (
    <EditableDetailCard
      title={card.title}
      subtitle={`${filled} of ${total} filled`}
      icon={icon as never}
      canEdit={canEdit}
      values={{ fields: seed, base: seed }}
      onSave={save}
    >
      {({ editing, draft, set, open }) => {
        if (!editing) {
          return filled
            ? <SpecView card={card} spec={spec} hints={hints} />
            : <EmptyCard onAdd={canEdit ? open : undefined} hints={hints} />;
        }
        const reload = async () => {
          const latest = await onReload();
          if (!latest) return false;
          const next = toDraft(card, latest);
          set({ fields: rebase(card, draft.base, draft.fields, next), base: next });
          return true;
        };
        return (
          <div className="py-2">
            <ResetOnClose reset={() => { setErrors({}); setConflict(false); }} />
            {conflict && <ConflictNotice onReload={reload} />}
            <SpecForm card={card} draft={draft.fields} onChange={(fields) => set({ fields })} areaUnit={spec.areaUnit} errors={errors} />
          </div>
        );
      }}
    </EditableDetailCard>
  );
}
