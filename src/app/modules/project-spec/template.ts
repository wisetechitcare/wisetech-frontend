import { CARDS } from './cards';
import { getAt } from './format';

import type { CardDef, ProjectSpec } from './types';

/** Everything a template can tick on one card: each field and each list, by its dotted path. */
export const cardItems = (card: CardDef) => [
  ...card.groups.flatMap((g) => g.fields.map((f) =>
    ({ value: [...g.path, f.key].join('.'), label: g.title ? `${g.title}: ${f.label}` : f.label }))),
  ...card.lists.map((l) => ({ value: l.path.join('.'), label: l.title })),
];

/** The card with only the items `keep` accepts, or null when it has none left. */
export const filterCard = (card: CardDef, keep: (path: string[]) => boolean): CardDef | null => {
  const groups = card.groups
    .map((g) => ({ ...g, fields: g.fields.filter((f) => keep([...g.path, f.key])) }))
    .filter((g) => g.fields.length);
  const lists = card.lists.filter((l) => keep(l.path));
  return groups.length || lists.length ? { ...card, groups, lists } : null;
};

const isFilled = (value: unknown) =>
  Array.isArray(value) ? value.length > 0 : value !== null && value !== undefined && value !== '';

/** A template's items, plus anything already filled in: switching templates never hides data. */
export const visibleCards = (spec: ProjectSpec): CardDef[] => {
  const ticked = spec.template && new Set(spec.template.fields);
  if (!ticked) return CARDS;
  return CARDS.flatMap((card) => filterCard(card, (path) => ticked.has(path.join('.')) || isFilled(getAt(spec, path))) ?? []);
};
