// @vitest-environment jsdom
import { afterEach, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';

import ItemBarcode from './ItemBarcode';

afterEach(cleanup);

const barsOf = (name: string) => screen.getByRole('img', { name: `Barcode of ${name}` }).querySelector('path')?.getAttribute('d');

it('draws different bars for each item code', () => {
  render(<><ItemBarcode item={{ code: 'EL-0001', name: 'Cable' }} /><ItemBarcode item={{ code: 'EL-0001-A', name: 'Red Cable' }} /></>);
  expect(barsOf('Cable')).toBeTruthy();
  expect(barsOf('Cable')).not.toBe(barsOf('Red Cable'));
});

it('shows only the code when bars cannot hold it', () => {
  render(<ItemBarcode item={{ code: 'तार-1', name: 'Wire' }} />);
  expect(screen.getByText('तार-1')).toBeTruthy();
  expect(screen.queryByRole('img')).toBeNull();
});
