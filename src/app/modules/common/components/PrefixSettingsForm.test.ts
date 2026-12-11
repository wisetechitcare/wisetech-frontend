// @vitest-environment jsdom
/**
 * Every prefix row belongs to an organization. The form without an organization picker edits the
 * tenant root's own row (the server says which organization that is); it never looks for an
 * ownerless "default" row, because there is none to edit.
 */
import { describe, test, expect } from 'vitest';
import { prefixRowFor, type PrefixSetting } from './PrefixSettingsForm';

const row = (id: string, identifier: string, organizationId: string | null): PrefixSetting => ({
  id, identifier, organizationId, prefix: id, year: '2026-04-01',
});

const SETTINGS = [
  row('ownerless', 'COMPANY', null),
  row('root-company', 'COMPANY', 'root'),
  row('child-company', 'COMPANY', 'child'),
  row('root-project', 'PROJECT', 'root'),
];

describe('prefixRowFor', () => {
  test('picks the given organization\'s row for the identifier', () => {
    expect(prefixRowFor(SETTINGS, 'COMPANY', 'root')?.id).toBe('root-company');
    expect(prefixRowFor(SETTINGS, 'COMPANY', 'child')?.id).toBe('child-company');
  });

  test('an organization with no row for the identifier has nothing configured yet', () => {
    expect(prefixRowFor(SETTINGS, 'PROJECT', 'child')).toBeNull();
  });

  test('without an organization it finds nothing, never the ownerless row', () => {
    expect(prefixRowFor(SETTINGS, 'COMPANY', undefined)).toBeNull();
    expect(prefixRowFor(SETTINGS, 'COMPANY', '')).toBeNull();
  });
});
