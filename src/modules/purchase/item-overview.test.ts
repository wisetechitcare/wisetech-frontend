import { describe, expect, it } from 'vitest';

import { EMPTY_ITEM, ItemType, type ItemFormValues } from './item-form';
import { TaxTreatmentId } from './tax-settings';
import { itemSteps, itemSummary } from './item-overview';
import { SAMPLE_LISTS } from './lists.fixtures';

const filled: ItemFormValues = { ...EMPTY_ITEM, category: 'Electrical', name: 'Cable', unit: 'Metre (m)', gstRate: '18' };
const states = (values: ItemFormValues, current: number, errors = {}) =>
  itemSteps(values, errors, current, SAMPLE_LISTS).map(({ status, isDone }) => [status, isDone]);

describe('itemSteps', () => {
  it('counts nothing done in an empty form', () => {
    expect(states(EMPTY_ITEM, 0)).toEqual([['active', false], ['pending', false]]);
  });

  it('counts the filled steps, and suppliers only with something in it', () => {
    expect(states(filled, 0)).toEqual([['active', true], ['completed', true]]);
    const service = { ...filled, type: ItemType.SERVICE, category: 'Electrical', unit: 'Job' };
    expect(states(service, 0)).toEqual([['active', true], ['completed', true], ['pending', false]]);
    expect(states({ ...service, suppliers: ['a'] }, 0)[2]).toEqual(['completed', true]);
  });

  it('marks a step that shows an error', () => {
    expect(states(filled, 1, { name: { message: 'Taken' } })[0]).toEqual(['error', false]);
  });
});

it('itemSummary shows what is filled in', () => {
  const rows = (values: ItemFormValues, code?: string) =>
    Object.fromEntries(itemSummary(values, code, SAMPLE_LISTS).map(({ label, value }) => [label, value]));
  expect(rows(filled)).toMatchObject({ 'Item Name': 'Cable', 'Item Code': 'Automatic', Type: 'Material', 'Base Unit': 'Metre (m)', GST: '18%', Rate: '' });
  expect(rows({ ...filled, taxTreatment: TaxTreatmentId.NON_GST }, 'MAT-00001')).toMatchObject({ 'Item Code': 'MAT-00001', GST: 'Non-GST' });
  expect(rows({ ...filled, type: ItemType.LABOUR, category: 'Electrical' }))
    .toMatchObject({ 'Work Title': 'Cable', Category: 'Electrical', 'Pay Basis': 'Metre (m)', 'Labour Contractors': '' });
});
