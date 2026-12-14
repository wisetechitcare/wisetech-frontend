import dayjs from 'dayjs';

import { FLOOR_KINDS } from './cards';

import type { AreaUnit, CardDef, FieldDef, ProjectSpec } from './types';

export const AREA_UNIT_LABEL: Record<AreaUnit, string> = { SQFT: 'sq ft', SQM: 'sq m' };

export const unitOf = (field: FieldDef, areaUnit: AreaUnit): string | undefined =>
  field.unit === 'area' ? AREA_UNIT_LABEL[areaUnit] : field.unit;

/** Indian digit grouping: 4,25,000. */
export const formatNumber = (value: number) => value.toLocaleString('en-IN', { maximumFractionDigits: 3 });

export const getAt = (source: unknown, path: string[]): unknown =>
  path.reduce<unknown>((value, key) => (value as Record<string, unknown> | null | undefined)?.[key], source);

export const isFilled = (value: unknown) =>
  value !== null && value !== undefined && value !== '' && !(Array.isArray(value) && value.length === 0);

/** A stored value with its unit and plain labels; empty string when unset. */
export const formatValue = (value: unknown, field: FieldDef, areaUnit: AreaUnit): string => {
  if (!isFilled(value)) return '';
  if (field.type === 'bool') return value === true || value === 'true' ? 'Yes' : 'No';
  const label = (v: unknown) => field.options?.find((o) => o.value === v)?.label ?? String(v);
  if (Array.isArray(value)) return value.map(label).join(', ');
  if (field.type === 'select') return label(value);
  if (field.type === 'date') return dayjs(String(value)).format('DD MMM YYYY');
  if (field.type !== 'number') return String(value);
  const unit = unitOf(field, areaUnit);
  if (!unit) return formatNumber(Number(value));
  return unit === '%' ? `${formatNumber(Number(value))}%` : `${formatNumber(Number(value))} ${unit}`;
};

export const fillCount = (card: CardDef, spec: ProjectSpec) => {
  const values = [
    ...card.groups.flatMap((g) => g.fields.map((f) => getAt(spec, [...g.path, f.key]))),
    ...card.lists.map((l) => getAt(spec, l.path)),
  ];
  return { filled: values.filter(isFilled).length, total: values.length };
};

const NON_STOREY = ['TERRACE', 'OHT', 'LMR'];
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** "2 basements + 1 stilt + 35 typical = 38 floors", from the rows as they are being typed. */
export const floorSummary = (rows: ReadonlyArray<Record<string, unknown>>): string => {
  const totals = FLOOR_KINDS.filter((k) => !NON_STOREY.includes(k.value)).map((k) => ({
    ...k,
    n: rows.reduce((sum, r) => sum + (r.kind === k.value ? Math.max(0, Math.trunc(Number(r.count) || 0)) : 0), 0),
  })).filter((k) => k.n > 0);
  if (!totals.length) return '';
  const part = (k: (typeof totals)[number]) => {
    if (k.value === 'BASEMENT') return plural(k.n, 'basement');
    if (k.value === 'STILT') return plural(k.n, 'stilt');
    if (k.value === 'PODIUM') return plural(k.n, 'podium');
    return `${k.n} ${k.label.toLowerCase()}`;
  };
  return `${totals.map(part).join(' + ')} = ${plural(totals.reduce((sum, k) => sum + k.n, 0), 'floor')}`;
};

/** The short form on the key figure: "2B + S + 35". */
export const floorShort = (spec: ProjectSpec): string => {
  const n = (key: string) => Number(spec[key]) || 0;
  const [basements, stilts, podiums, total] = [n('basementCount'), n('stiltCount'), n('podiumCount'), n('totalFloorCount')];
  const ground = ((spec.floors ?? []) as Array<{ kind: string; count: number }>)
    .reduce((sum, f) => sum + (f.kind === 'GROUND' ? f.count : 0), 0);
  const above = total - basements - stilts - podiums - ground;
  return [
    basements && `${basements}B`,
    ground > 0 && 'G',
    stilts && (stilts > 1 ? `${stilts}S` : 'S'),
    podiums && `${podiums}P`,
    above > 0 && String(above),
  ].filter(Boolean).join(' + ');
};
