import { describe, expect, it } from 'vitest';

import { EMPTY_ITEM, ItemType, firstStepWithError, listsFor, toItemPayload, validateItem as validate } from './item-form';
import { TaxTreatmentId } from './tax-settings';
import { SAMPLE_LISTS } from './lists.fixtures';
import { toCreateItemBody, type ItemDetail } from '@/services/purchase';

const validateItem = (values: typeof EMPTY_ITEM) => validate(values, SAMPLE_LISTS);

/** What `listsFor` reads of a saved item. */
const item = {
  type: ItemType.MATERIAL, categoryId: 'category-Electrical', category: 'Electrical', subCategoryId: null, subCategory: null,
  subServiceId: null, subService: null, taxTreatment: 'taxable', gstRate: '18',
} as ItemDetail;
const material = { ...EMPTY_ITEM, category: 'Electrical', name: 'Cable 4 sq mm', unit: 'Metre (m)', gstRate: '18' };

describe('item form rules', () => {
  it('accepts a minimal material', () => expect(validateItem(material)).toEqual({}));

  it('flags a unit left over from another type, whose categories are the same', () => {
    const errors = validateItem({ ...material, unit: 'Kilogram (kg)', type: ItemType.LABOUR });
    expect(errors.category).toBeUndefined();
    expect(errors.unit).toBe('Choose a pay basis');
  });

  it('keeps to the type of a category where an old service still names one', () => {
    const old = { ...SAMPLE_LISTS, categories: SAMPLE_LISTS.categories.map((row) => ({ ...row, type: ItemType.MATERIAL })) };
    expect(validate(material, old)).toEqual({});
    expect(validate({ ...material, type: ItemType.SERVICE, unit: 'Job' }, old)).toEqual({ category: 'Choose a category' });
  });

  it.each(['-1', '1e5', '1.234', 'abc'])('rejects rate %j', (rate) =>
    expect(validateItem({ ...material, rate }).rate).toBe('Enter zero or more, up to 2 decimals'));

  it('checks HSN for material and SAC otherwise', () => {
    expect(validateItem({ ...material, taxCode: '12345' }).taxCode).toBe('HSN must be 4, 6 or 8 digits');
    expect(validateItem({ ...material, type: ItemType.SERVICE, taxCode: '123456' }).taxCode)
      .toBe('SAC must be 6 digits starting with 99');
  });

  it('drops other types’ fields and a removed preferred supplier', () => {
    const payload = toItemPayload({
      ...material, type: ItemType.SERVICE, subCategory: 'Cables & wires', subService: 'Armoured', unit: 'Job', minStock: '5', barcode: '890',
      suppliers: [], preferredSupplier: 'Sample Supplier A', rate: '10.50',
    });
    expect(payload).toStrictEqual({
      type: 'service', category: 'Electrical', subCategory: 'Cables & wires', subService: 'Armoured', name: 'Cable 4 sq mm', unit: 'Job',
      taxTreatment: 'taxable', gstRate: '18', rate: '10.50',
    });
  });

  it('refuses a GST rate, category or TDS type the server does not list', () => {
    expect(validateItem({ ...material, gstRate: '12' }).gstRate).toBe('Choose a GST rate');
    expect(validateItem({ ...material, category: 'Gone' }).category).toBe('Choose a category');
    const service = { ...material, type: ItemType.SERVICE, category: 'Electrical', unit: 'Job', tdsWorkType: 'Other' };
    expect(validateItem(service).tdsWorkType).toBe('Choose a type of work');
  });

  it('caps the lists as the server does', () => {
    const suppliers = Array.from({ length: 51 }, (_, index) => `id-${index}`);
    expect(validateItem({ ...material, type: ItemType.SERVICE, suppliers }).suppliers).toBe('Add at most 50 suppliers');
  });
});

describe('money, tax and stock', () => {
  it('finds nothing wrong with what a material’s form no longer asks for', () => {
    expect(validateItem({
      ...material, minStock: 'abc', otherUnits: [{ unit: 'Gone', factor: '0' }], suppliers: ['A'],
      supplierDetails: [{ supplierId: 'A', name: 'Acme', partCode: '', leadTimeDays: '1.5', minOrderQty: '-1' }],
    })).toEqual({});
  });

  it('takes only the tax the company offers, but a saved item may keep its own', () => {
    const exempt = { ...material, taxTreatment: TaxTreatmentId.EXEMPT, gstRate: '' };
    expect(validateItem(exempt).taxTreatment).toBe('Choose a tax treatment');
    expect(validate(exempt, listsFor(SAMPLE_LISTS, { ...item, taxTreatment: TaxTreatmentId.EXEMPT, gstRate: null }))).toEqual({});
    const old = { ...material, gstRate: '12' };
    expect(validate(old, listsFor(SAMPLE_LISTS, { ...item, taxTreatment: TaxTreatmentId.TAXABLE, gstRate: '12' }))).toEqual({});
  });

  it('sends money and quantities as strings', () => {
    const payload = toItemPayload({ ...material, rate: '12.50', minStock: '4', otherUnits: [{ unit: 'Bag', factor: '50' }] });
    expect([payload.rate, payload.minStock, payload.otherUnits?.[0].factor]).toEqual(['12.50', '4', '50']);
  });

  it('needs a GST rate only when taxable, and sends none otherwise', () => {
    expect(validateItem({ ...material, gstRate: '' }).gstRate).toBe('Choose a GST rate');
    const exempt = { ...material, taxTreatment: TaxTreatmentId.EXEMPT };
    expect(validateItem({ ...exempt, gstRate: '' }).gstRate).toBeUndefined();
    expect(toItemPayload(exempt).gstRate).toBeUndefined();
  });

  it('asks for a GST rate with a treatment of the company’s own only when that has one', () => {
    const own = (id: string, hasRate: boolean) => ({ id, name: id, hasRate, defaultName: null });
    const lists = { ...SAMPLE_LISTS, taxTreatments: [own('duty', true), own('exempt-id', false)] };
    const duty = { ...material, taxTreatment: 'duty' };
    const exempt = { ...material, taxTreatment: 'exempt-id' };
    expect(validate({ ...duty, gstRate: '' }, lists).gstRate).toBe('Choose a GST rate');
    expect(toItemPayload(duty, lists)).toMatchObject({ taxTreatment: 'duty', gstRate: '18' });
    expect(validate({ ...exempt, gstRate: '' }, lists)).toEqual({});
    expect(toItemPayload(exempt, lists).gstRate).toBeUndefined();
  });

  it('drops stock values when stock is not tracked', () => {
    const untracked = { ...material, trackStock: false, minStock: 'abc' };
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
    ['name', 150], ['brand', 60], ['modelNumber', 60], ['size', 60], ['description', 2000], ['barcode', 64],
  ] as const)('limits %s to %i characters', (field, max) => {
    expect(validateItem({ ...material, [field]: 'x'.repeat(max) })[field]).toBeUndefined();
    expect(validateItem({ ...material, [field]: 'x'.repeat(max + 1) })[field]).toBe(`Use ${max} characters or fewer`);
  });

  it('caps amounts', () => {
    expect(validateItem({ ...material, rate: '9999999999.99' }).rate).toBeUndefined();
    expect(validateItem({ ...material, rate: '10000000000' }).rate).toBe('Enter a smaller number');
  });
});

describe('firstStepWithError', () => {
  it('picks the earliest step that holds an error', () => {
    expect(firstStepWithError({ taxCode: {} })).toBe(1);
    expect(firstStepWithError({ taxCode: {}, name: {} })).toBe(0);
  });
});

describe('a material’s categories', () => {
  const errors = (over: Partial<typeof EMPTY_ITEM>, lists = SAMPLE_LISTS) => Object.keys(validate({ ...material, ...over }, lists));

  it('must stand under the choice above', () => {
    expect(errors({ subCategory: 'Cables & wires', subService: 'Armoured' })).toEqual([]);
    expect(errors({ subService: 'Earthing' })).toEqual([]);
    expect(errors({ subCategory: 'Cable trays', subService: 'Armoured' })).toEqual(['subService']);
    expect(errors({ category: 'Plumbing', subCategory: 'Cables & wires' })).toEqual(['subCategory']);
  });

  it('keeps the ones a saved item has, and takes the company type of the same name', () => {
    const old = { ...item, categoryId: 'old', subCategoryId: 'old-sub', subCategory: 'Lighting' };
    const lists = listsFor(SAMPLE_LISTS, old)!;
    const values = { ...material, subCategory: 'Lighting' };
    expect(errors({ subCategory: 'Lighting' }, lists)).toEqual([]);
    expect(toCreateItemBody(toItemPayload(values), lists)).toMatchObject({ categoryId: 'category-Electrical', subCategoryId: 'old-sub' });
    const gone = listsFor(SAMPLE_LISTS, { ...old, category: 'Civil' })!;
    expect(toCreateItemBody(toItemPayload({ ...values, category: 'Civil' }), gone)).toMatchObject({ categoryId: 'old', subCategoryId: 'old-sub' });
  });
});

describe('toCreateItemBody', () => {
  const body = (values: Partial<typeof EMPTY_ITEM>) =>
    toCreateItemBody(toItemPayload({ ...material, ...values }), SAMPLE_LISTS);

  it('sends ids for the category and units, and the suppliers as one list', () => {
    expect(body({
      subCategory: 'Cables & wires', subService: 'Armoured', otherUnits: [{ unit: 'Bag', factor: '50' }], purchaseUnit: 'Bag',
      suppliers: ['a', 'b'], preferredSupplier: 'b',
      supplierDetails: [{ supplierId: 'b', name: 'Beta', partCode: 'P1', leadTimeDays: '', minOrderQty: '' }],
    })).toStrictEqual({
      type: 'material', categoryId: 'category-Electrical', subCategoryId: 'category-Cables & wires', subServiceId: 'category-Armoured', name: 'Cable 4 sq mm',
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

