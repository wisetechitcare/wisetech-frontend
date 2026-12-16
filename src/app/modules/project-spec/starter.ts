import { newId } from './values';

import type { SpecHeading, SpecItemType } from './types';

type Row = [label: string, type: SpecItemType, unitOrChoices?: string];

/** A starting list to edit, so nobody has to type everything from nothing. */
const STARTER: Array<[title: string, rows: Row[]]> = [
  ['Plot & area', [['Plot area', 'number', 'sq ft'], ['Built-up area', 'number', 'sq ft'], ['Carpet area', 'number', 'sq ft'],
    ['Road width', 'number', 'm'], ['Soil', 'select', 'Clay, Sand, Murrum, Black cotton, Soft rock, Hard rock']]],
  ['Building & floors', [['Floors', 'text'], ['Building height', 'number', 'm'], ['Floor to floor height', 'number', 'm'],
    ['Slab system', 'select', 'RCC, PT, Flat slab, Steel']]],
  ['Parking', [['Parking type', 'multi', 'Stilt, Basement, Podium, Surface, MLCP, Stack, Mechanical'], ['Car parking', 'number'], ['Two-wheeler parking', 'number']]],
  ['Lifts', [['Passenger lifts', 'number'], ['Fire lifts', 'number'], ['Service lifts', 'number']]],
];

export const starterHeadings = (): SpecHeading[] => STARTER.map(([title, rows]) => ({
  id: newId(),
  title,
  items: rows.map(([label, type, extra]) => {
    const list = type === 'select' || type === 'multi';
    return { id: newId(), label, type, unit: list ? '' : extra ?? '', options: list ? (extra ?? '').split(', ') : [] };
  }),
}));
