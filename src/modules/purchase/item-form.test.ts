import { describe, expect, it } from 'vitest';

import { EMPTY_ITEM, ItemType, TaxTreatment, firstStepWithError, itemResolver, toItemPayload, validateItem as validate, valuesForType } from './item-form';
import { SAMPLE_LISTS } from './lists.fixtures';
import { toCreateItemBody } from '@/services/purchase';

const validateItem = (values: typeof EMPTY_ITEM) => validate(values, SAMPLE_LISTS);

const material = { ...EMPTY_ITEM, category: 'Electrical', name: 'Cable 4 sq mm', unit: 'Metre (m)', gstRate: '18' };

describe('item form rules', () => {
  it('accepts a minimal material', () => expect(validateItem(material)).toEqual({}));

  it('flags a category and unit left over from another type', () => {
    const errors = validateItem({ ...material, unit: 'Kilogram (kg)', type: ItemType.LABOUR });
    expect(errors.category).toBe('Choose a trade');
    expect(errors.unit).toBe('Choose a pay basis');
  });

  it.each(['-1', '1e5', '1.234', 'abc'])('rejects rate %j', (rate) =>
    expect(validateItem({ ...material, rate }).rate).toBe('Enter zero or more, up to 2 decimals'));

  it('rejects another unit equal to the base unit, and a zero factor', () => {
    const errors = validateItem({ ...material, otherUnits: [{ unit: 'Metre (m)', factor: '0' }] });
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
      type: 'service', category: 'Site Survey', name: 'Cable 4 sq mm', unit: 'Job',
      taxTreatment: 'taxable', gstRate: '18', rate: '10.50',
    });
  });

  it('nests dotted errors for react-hook-form', async () => {
    const result = await itemResolver(
      { ...material, otherUnits: [{ unit: 'Bag', factor: '' }] }, undefined, { fields: {}, shouldUseNativeValidation: false },
    );
    expect(result.errors.otherUnits?.[0]?.factor?.message).toBe('Enter a number greater than 0');
  });

  it('refuses a GST rate, category or TDS type the server does not list', () => {
    expect(validateItem({ ...material, gstRate: '12' }).gstRate).toBe('Choose a GST rate');
    expect(validateItem({ ...material, category: 'Gone' }).category).toBe('Choose a category');
    const service = { ...material, type: ItemType.SERVICE, category: 'Site Survey', unit: 'Job', tdsWorkType: 'Other' };
    expect(validateItem(service).tdsWorkType).toBe('Choose a type of work');
  });

  it('caps the lists as the server does, and the sub-category length', () => {
    const rows = Array.from({ length: 21 }, () => ({ unit: 'Bag', factor: '2' }));
    expect(validateItem({ ...material, otherUnits: rows }).otherUnits).toBe('Add at most 20 other units');
    const suppliers = Array.from({ length: 51 }, (_, index) => `id-${index}`);
    expect(validateItem({ ...material, suppliers }).suppliers).toBe('Add at most 50 suppliers');
    expect(validateItem({ ...material, subCategory: 'x'.repeat(61) }).subCategory).toBe('Use 60 characters or fewer');
  });

  it('words a factor as the server does', () => {
    const factor = (value: string) =>
      validateItem({ ...material, otherUnits: [{ unit: 'Bag', factor: value }] })['otherUnits.0.factor'];
    expect(factor('1e5')).toBe('Enter a number greater than 0');
    expect(factor('1000000000000')).toBe('Enter a smaller number');
  });
});

describe('money, tax and stock', () => {
  it('sends money and quantities as strings', () => {
    const payload = toItemPayload({ ...material, rate: '12.50', minStock: '4', otherUnits: [{ unit: 'Bag', factor: '50' }] });
    expect([payload.rate, payload.minStock, payload.otherUnits?.[0].factor]).toEqual(['12.50', '4', '50']);
  });

  it('needs a GST rate only when taxable, and sends none otherwise', () => {
    expect(validateItem({ ...material, gstRate: '' }).gstRate).toBe('Choose a GST rate');
    const exempt = { ...material, taxTreatment: TaxTreatment.EXEMPT };
    expect(validateItem({ ...exempt, gstRate: '' }).gstRate).toBeUndefined();
    expect(toItemPayload(exempt).gstRate).toBeUndefined();
  });

  it('drops stock values when stock is not tracked', () => {
    const untracked = { ...material, trackStock: false, minStock: 'abc' };
    expect(validateItem(untracked).minStock).toBeUndefined();
    expect(toItemPayload(untracked).minStock).toBeUndefined();
    expect(toItemPayload(untracked).trackStock).toBe(false);
  });

  it('keeps a purchase unit only while the item still has that unit', () => {
    const bags = { ...material, otherUnits: [{ unit: 'Bag', factor: '50' }], purchaseUnit: 'Bag' };
    expect(toItemPayload(bags).purchaseUnit).toBe('Bag');
    expect(toItemPayload({ ...bags, otherUnits: [] }).purchaseUnit).toBeUndefined();
  });

  it('sends details only for chosen suppliers of a material', () => {
    const detail = { supplierId: 'A', name: 'Acme', partCode: ' P-1 ', leadTimeDays: '7', minOrderQty: '10' };
    const values = { ...material, suppliers: ['A'], supplierDetails: [detail, { ...detail, supplierId: 'gone' }] };
    expect(toItemPayload(values).supplierDetails).toEqual([
      { supplierId: 'A', partCode: 'P-1', leadTimeDays: 7, minOrderQty: '10' },
    ]);
  });
});

describe('limits', () => {
  it.each([
    ['name', 150], ['brand', 60], ['size', 60], ['finish', 60], ['code', 30], ['description', 2000], ['barcode', 64],
  ] as const)('limits %s to %i characters', (field, max) => {
    expect(validateItem({ ...material, [field]: 'x'.repeat(max) })[field]).toBeUndefined();
    expect(validateItem({ ...material, [field]: 'x'.repeat(max + 1) })[field]).toBe(`Use ${max} characters or fewer`);
  });

  it('allows letters, digits, - and / in a code', () => {
    expect(validateItem({ ...material, code: 'CBL-4/SQ' }).code).toBeUndefined();
    expect(validateItem({ ...material, code: 'CBL 4' }).code).toBe('Use letters, digits, - or /');
  });

  it('rejects codes from the automatic series', () => {
    expect(validateItem({ ...material, code: 'mat-00001' }).code).toBe('This pattern is reserved for automatic codes');
  });

  it('caps amounts and factor precision', () => {
    expect(validateItem({ ...material, rate: '9999999999.99' }).rate).toBeUndefined();
    expect(validateItem({ ...material, rate: '10000000000' }).rate).toBe('Enter a smaller number');
    const factor = (value: string) =>
      validateItem({ ...material, otherUnits: [{ unit: 'Bag', factor: value }] })['otherUnits.0.factor'];
    expect(factor('0.000001')).toBeUndefined();
    expect(factor('0.0000001')).toBe('Use up to 6 decimals');
  });

  it('checks supplier details', () => {
    const errors = validateItem({
      ...material, suppliers: ['A'],
      supplierDetails: [{ supplierId: 'A', name: 'Acme', partCode: '', leadTimeDays: '1.5', minOrderQty: '-1' }],
    });
    expect(errors['supplierDetails.0.leadTimeDays']).toBe('Enter whole days, zero or more');
    expect(errors['supplierDetails.0.minOrderQty']).toBe('Enter zero or more, up to 2 decimals');
  });
});

describe('firstStepWithError', () => {
  it('picks the earliest step that holds an error', () => {
    expect(firstStepWithError({ rate: {} })).toBe(1);
    expect(firstStepWithError({ barcode: {}, name: {} })).toBe(0);
  });
});

describe('toCreateItemBody', () => {
  const body = (values: Partial<typeof EMPTY_ITEM>) =>
    toCreateItemBody(toItemPayload({ ...material, ...values }), SAMPLE_LISTS);

  it('sends ids for the category and units, and the suppliers as one list', () => {
    expect(body({
      subCategory: 'Cables & wires', otherUnits: [{ unit: 'Bag', factor: '50' }], purchaseUnit: 'Bag',
      suppliers: ['a', 'b'], preferredSupplier: 'b',
      supplierDetails: [{ supplierId: 'b', name: 'Beta', partCode: 'P1', leadTimeDays: '', minOrderQty: '' }],
    })).toStrictEqual({
      type: 'material', categoryId: 'category-Electrical', subCategory: 'Cables & wires', name: 'Cable 4 sq mm',
      unitId: 'unit-Metre (m)', purchaseUnitId: 'unit-Bag', otherUnits: [{ unitId: 'unit-Bag', factor: '50' }],
      taxTreatment: 'taxable', gstRate: '18', trackStock: true,
      suppliers: [{ id: 'a', preferred: false }, { id: 'b', preferred: true, partCode: 'P1' }],
    });
  });

  it('sends no minimum stock unless stock is tracked', () => {
    expect(body({ minStock: '4' }).minStock).toBe('4');
    expect(body({ minStock: '4', trackStock: false })).not.toHaveProperty('minStock');
  });
});

describe('valuesForType', () => {
  const material = { ...EMPTY_ITEM, category: 'Electrical', taxCode: '8544', otherUnits: [{ unit: 'Bag', factor: '50' }] };

  it('keeps a unit both types have, with its factors', () => {
    expect(valuesForType({ ...material, unit: 'Metre (m)' }, ItemType.LABOUR, SAMPLE_LISTS))
      .toEqual({ type: 'labour', category: '', subCategory: '', taxCode: '' });
  });

  it('drops a unit only the old type has, and the factors that counted in it', () => {
    expect(valuesForType({ ...material, unit: 'Kilogram (kg)' }, ItemType.LABOUR, SAMPLE_LISTS))
      .toMatchObject({ unit: '', otherUnits: [{ unit: 'Bag', factor: '' }] });
  });

  it('keeps the SAC between service and labour, and changes nothing for the same type', () => {
    expect(valuesForType({ ...EMPTY_ITEM, type: ItemType.SERVICE }, ItemType.LABOUR, SAMPLE_LISTS)).not.toHaveProperty('taxCode');
    expect(valuesForType(material, ItemType.MATERIAL, SAMPLE_LISTS)).toEqual({});
  });
});
