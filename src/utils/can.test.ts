import { describe, expect, it } from 'vitest';

import { can, sectionForKey } from './can';

import { store } from '@redux/store';
import { fetchAuthzCapabilities } from '@redux/slices/authz';
import { DEFAULT_TENANT_PACKS } from '@constants/entitlements';

const admin = (access: Record<string, { read: boolean; write: boolean }>) =>
  store.dispatch(
    fetchAuthzCapabilities.fulfilled(
      { tier: 'ADMIN', access, keys: ['*.*.all'], records: {}, deniedTabs: [], packs: DEFAULT_TENANT_PACKS },
      '',
    ),
  );

describe('purchase.items keys', () => {
  it('is a section, as on the server', () => {
    expect(sectionForKey('purchase.items', 'all')).toBe('purchase.items');
  });

  it('follows the section, not the keys an Admin holds', () => {
    admin({});
    expect(can('purchase.items.view.all')).toBe(false);
    admin({ 'purchase.items': { read: true, write: false } });
    expect(can('purchase.items.view.all')).toBe(true);
    expect(can('purchase.items.create.all')).toBe(false);
    admin({ 'purchase.items': { read: true, write: true } });
    expect(can('purchase.items.create.all')).toBe(true);
    expect(can('purchase.items.delete.all')).toBe(false);
  });
});
