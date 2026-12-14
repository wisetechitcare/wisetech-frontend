import { ArrowDown, ArrowUp, Copy, Plus, Trash2 } from 'lucide-react';

import { SpecField } from './SpecField';
import Button from '@/components/common/button/Button';
import IconButton from '@/components/common/button/IconButton';
import { ButtonSize, ButtonVariant } from '@/components/common/button/button-variants';

import { rowKey } from './draft';

import type { AreaUnit, DraftRow, FieldErrors, ListDef } from './types';

interface SpecListProps {
  list: ListDef;
  rows: DraftRow[];
  onChange: (rows: DraftRow[]) => void;
  areaUnit: AreaUnit;
  errors: FieldErrors;
}

const MAX_ROWS = 200;

/** One block per entry: a row of fields on a desk screen, a stacked card on a phone. */
export function SpecList({ list, rows, onChange, areaUnit, errors }: SpecListProps) {
  const path = list.path.join('.');
  const blank = (): DraftRow => ({ _key: rowKey(), ...Object.fromEntries(list.fields.map((f) => [f.key, ''])) });
  const move = (from: number, to: number) => {
    const next = [...rows];
    next.splice(to, 0, ...next.splice(from, 1));
    onChange(next);
  };

  return (
    <section className="space-y-3">
      <h4 className="text-sm font-semibold text-foreground">{list.title}</h4>
      {rows.map((row, i) => {
        const name = `${list.itemName} ${i + 1}`;
        return (
          <fieldset key={row._key} className="rounded-xl border border-border p-3">
            <legend className="sr-only">{name}</legend>
            <div className="mb-2 flex items-center justify-between gap-2">
              <span aria-hidden className="text-xs font-medium text-muted-foreground first-letter:uppercase">{name}</span>
              <div className="flex gap-1">
                <IconButton size={ButtonSize.SM} icon={<ArrowUp />} label={`Move ${name} up`} disabled={i === 0} onClick={() => move(i, i - 1)} />
                <IconButton size={ButtonSize.SM} icon={<ArrowDown />} label={`Move ${name} down`} disabled={i === rows.length - 1} onClick={() => move(i, i + 1)} />
                <IconButton size={ButtonSize.SM} icon={<Copy />} label={`Duplicate ${name}`} disabled={rows.length >= MAX_ROWS}
                  onClick={() => onChange([...rows.slice(0, i + 1), { ...row, _key: rowKey() }, ...rows.slice(i + 1)])} />
                <IconButton size={ButtonSize.SM} icon={<Trash2 />} label={`Delete ${name}`} onClick={() => onChange(rows.filter((r) => r !== row))} />
              </div>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {list.fields.map((field) => (
                <div key={field.key} className={field.type === 'notes' ? 'col-span-full' : undefined}>
                  <SpecField
                    field={field}
                    id={`${row._key}-${field.key}`}
                    value={row[field.key] ?? ''}
                    areaUnit={areaUnit}
                    error={errors[`${path}.${i}.${field.key}`]}
                    onChange={(value) => onChange(rows.map((r) => (r === row ? { ...r, [field.key]: value } : r)))}
                  />
                </div>
              ))}
            </div>
          </fieldset>
        );
      })}
      <Button type="button" variant={ButtonVariant.OUTLINE} size={ButtonSize.SM} disabled={rows.length >= MAX_ROWS} onClick={() => onChange([...rows, blank()])}>
        <Plus /> Add {list.itemName}
      </Button>
    </section>
  );
}
