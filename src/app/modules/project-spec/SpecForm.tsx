import { useId } from 'react';

import { SpecField } from './SpecField';
import { SpecList } from './SpecList';

import { floorSummary, getAt } from './format';

import type { AreaUnit, CardDef, Draft, DraftRow, DraftValue, FieldErrors } from './types';

interface SpecFormProps {
  card: CardDef;
  draft: Draft;
  onChange: (draft: Draft) => void;
  areaUnit: AreaUnit;
  errors: FieldErrors;
}

const setIn = (draft: Draft, [head, ...rest]: string[], value: DraftValue): Draft => ({
  ...draft,
  [head]: rest.length ? setIn((draft[head] ?? {}) as Draft, rest, value) : value,
});

export function SpecForm({ card, draft, onChange, areaUnit, errors }: SpecFormProps) {
  const formId = useId();
  const floors = card.section === 'structure' ? floorSummary((draft.floors ?? []) as DraftRow[]) : '';

  return (
    <div className="space-y-5">
      {card.groups.map((group) => (
        <section key={group.title ?? group.path.join('.')} className="space-y-3">
          {group.title && <h4 className="text-sm font-semibold text-foreground">{group.title}</h4>}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {group.fields.map((field) => {
              const path = [...group.path, field.key];
              const key = path.join('.');
              return (
                <div key={key} className={field.type === 'notes' || field.type === 'multi' ? 'col-span-full' : undefined}>
                  <SpecField
                    field={field}
                    id={`${formId}-${key}`}
                    value={(getAt(draft, path) ?? '') as string | string[]}
                    areaUnit={areaUnit}
                    error={errors[key]}
                    onChange={(value) => onChange(setIn(draft, path, value))}
                  />
                </div>
              );
            })}
          </div>
        </section>
      ))}
      {card.lists.map((list) => (
        <div key={list.path.join('.')} className="space-y-2">
          {card.section === 'structure' && (
            <p aria-live="polite" className="text-sm font-medium text-foreground">{floors}</p>
          )}
          <SpecList
            list={list}
            rows={(getAt(draft, list.path) ?? []) as DraftRow[]}
            areaUnit={areaUnit}
            errors={errors}
            onChange={(rows) => onChange(setIn(draft, list.path, rows))}
          />
        </div>
      ))}
    </div>
  );
}
