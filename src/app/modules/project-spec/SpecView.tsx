import { DetailRow } from '@app/modules/detail-page/DetailPageComponents';

import { formatNumber, formatValue, getAt, isFilled } from './format';

import type { AreaUnit, CardDef, ListDef, ProjectSpec } from './types';

interface SpecViewProps {
  card: CardDef;
  spec: ProjectSpec;
  /** Shown beside an empty field, e.g. what the lead form holds. */
  hints?: Record<string, string>;
}

const DASH = '—';

function ListRows({ list, rows, areaUnit }: { list: ListDef; rows: Record<string, unknown>[]; areaUnit: AreaUnit }) {
  return (
    <div className="mt-3">
      <h4 className="text-xs font-semibold text-muted-foreground uppercase">{list.title}</h4>
      <ul className="divide-y divide-border">
        {rows.map((row, i) => {
          const [head, ...rest] = list.fields.filter((f) => isFilled(row[f.key]));
          const levels = [row.level_from ?? row.from_level, row.level_to ?? row.to_level].filter(isFilled).join('–');
          const count = list.fields.some((f) => f.key === 'count') && isFilled(row.count) ? ` ×${formatNumber(Number(row.count))}` : '';
          const details = rest
            .filter((f) => !['count', 'level_from', 'level_to', 'from_level', 'to_level'].includes(f.key))
            .map((f) => `${f.label}: ${formatValue(row[f.key], f, areaUnit)}`);
          return (
            <li key={i} className="py-2 text-sm">
              <div className="flex gap-3 font-medium text-foreground">
                {levels && <span className="shrink-0 tabular-nums">{levels}</span>}
                <span>{head ? formatValue(row[head.key], head, areaUnit) : DASH}{count}</span>
              </div>
              {details.length > 0 && <div className="break-words text-muted-foreground">{details.join(' · ')}</div>}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function SpecView({ card, spec, hints = {} }: SpecViewProps) {
  return (
    <>
      {card.groups.map((group) => {
        const rows = group.fields.map((field) => ({ field, value: getAt(spec, [...group.path, field.key]) }));
        // A titled block with nothing in it is left out rather than shown as a column of dashes.
        if (group.title && !rows.some((r) => isFilled(r.value))) return null;
        return (
          <div key={group.title ?? group.path.join('.')}>
            {group.title && <h4 className="mt-3 text-xs font-semibold text-muted-foreground uppercase">{group.title}</h4>}
            {rows.map(({ field, value }, i) => (
              <DetailRow
                key={field.key}
                label={field.label}
                value={formatValue(value, field, spec.areaUnit)
                  || (hints[field.key] ? <span className="text-muted-foreground">From lead form: {hints[field.key]}</span> : DASH)}
                isLast={i === rows.length - 1}
              />
            ))}
          </div>
        );
      })}
      {card.lists.map((list) => {
        const rows = (getAt(spec, list.path) ?? []) as Record<string, unknown>[];
        return rows.length ? <ListRows key={list.path.join('.')} list={list} rows={rows} areaUnit={spec.areaUnit} /> : null;
      })}
    </>
  );
}
