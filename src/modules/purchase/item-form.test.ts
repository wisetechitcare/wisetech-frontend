import { describe, expect, it } from 'vitest';

import { EMPTY_ITEM, ItemType, firstStepWithError, itemResolver, toItemPayload, validateItem } from './item-form';
import { gstRatesOn } from './sample-lists';

const material = { ...EMPTY_ITEM, category: 'Electrical', name: 'Cable 4 sq mm', unit: 'Mtr', gstRate: '18' };

describe('item form rules', () => {
  it('accepts a minimal material', () => expect(validateItem(material)).toEqual({}));

  it('flags a category and unit left over from another type', () => {
    const errors = validateItem({ ...material, unit: 'Kg', type: ItemType.LABOUR });
    expect(errors.category).toBe('Choose a trade');
    expect(errors.unit).toBe('Choose a pay basis');
  });

  it.each(['-1', '1e5', '1.234', 'abc'])('rejects rate %j', (rate) =>
    expect(validateItem({ ...material, rate }).rate).toBe('Enter zero or more, up to 2 decimals'));

  it('rejects another unit equal to the base unit, and a zero factor', () => {
    const errors = validateItem({ ...material, otherUnits: [{ unit: 'Mtr', factor: '0' }] });
    expect(errors['otherUnits.0.unit']).toBe('This unit is already used');
    expect(errors['otherUnits.0.factor']).toBe('Enter a number greater than 0');
  });

  it('checks HSN for material and SAC otherwise', () => {
    expect(validateItem({ ...material, taxCode: '12345' }).taxCode).toBe('HSN must be 4, 6 or 8 digits');
    expect(validateItem({ ...material, type: ItemType.SERVICE, taxCode: '123456' }).taxCode)
      .toBe('SAC must be 6 digits starting with 99');
  });

  it('drops other types’ fields and a removed preferred supplier', () => {
    const payload = toItemPayload({
      ...material, type: ItemType.SERVICE, category: 'Site Survey', unit: 'Job', minStock: '5', barcode: '890',
      suppliers: [], preferredSupplier: 'Sample Supplier A', rate: '10.50',
    });
    expect(payload).toStrictEqual({
      type: 'service', category: 'Site Survey', name: 'Cable 4 sq mm', unit: 'Job', gstRate: 18, rate: 10.5,
    });
  });

  it('nests dotted errors for react-hook-form', async () => {
    const result = await itemResolver(
      { ...material, otherUnits: [{ unit: 'Bag', factor: '' }] }, undefined, { fields: {}, shouldUseNativeValidation: false },
    );
    expect(result.errors.otherUnits?.[0]?.factor?.message).toBe('Enter a number greater than 0');
  });

  it('has no GST rates before the first set starts', () => {
    expect(gstRatesOn('2025-09-21')).toEqual([]);
    expect(gstRatesOn('2025-09-22')).toEqual(['0', '5', '18', '40']);
  });
});

describe('firstStepWithError', () => {
  it('picks the earliest step that holds an error', () => {
    expect(firstStepWithError({ rate: {} })).toBe(1);
    expect(firstStepWithError({ barcode: {}, name: {} })).toBe(0);
  });
});
