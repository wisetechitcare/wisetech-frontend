// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import QRCode from 'qrcode';

import ItemLabel from './ItemLabel';
import ItemLabelPanel from './ItemLabelPanel';

import { toast } from '@/ds/ui/sonner';
import * as svgExport from '@utils/svgExport';
import * as webShare from '@utils/webShare';

const ITEM = { id: 'item-1', code: 'EL-0001', name: 'Copper Cable' };
const ADDRESS = `${window.location.origin}/purchase/items/item-1`;

beforeEach(() => {
  vi.spyOn(svgExport, 'svgToPngBlob').mockResolvedValue(new Blob(['png']));
  vi.spyOn(svgExport, 'downloadBlob').mockImplementation(() => undefined);
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

it('holds the address of its own item alone', () => {
  const create = vi.spyOn(QRCode, 'create');
  render(<ItemLabel item={ITEM} />);
  expect(create.mock.calls.map(([text]) => text)).toEqual([ADDRESS]);
});

it('downloads the label under the code and name', async () => {
  render(<ItemLabelPanel item={ITEM} />);
  await userEvent.click(screen.getByRole('button', { name: 'Download' }));
  await waitFor(() => expect(svgExport.downloadBlob).toHaveBeenCalledWith(expect.any(Blob), 'EL-0001-Copper-Cable.png'));
});

it('shares the picture, and where that is not possible downloads it and copies the link', async () => {
  const user = userEvent.setup();
  const shareFile = vi.spyOn(webShare, 'shareFile').mockResolvedValue('dismissed');
  const info = vi.spyOn(toast, 'info');
  render(<ItemLabelPanel item={ITEM} />);
  await user.click(screen.getByRole('button', { name: 'Share' }));
  await waitFor(() => expect(shareFile.mock.calls[0]?.[0].file.name).toBe('EL-0001-Copper-Cable.png'));
  expect(svgExport.downloadBlob).not.toHaveBeenCalled();
  shareFile.mockResolvedValue('unsupported');
  await user.click(screen.getByRole('button', { name: 'Share' }));
  await waitFor(() => expect(info).toHaveBeenCalledWith(expect.stringContaining('link copied')));
  expect(svgExport.downloadBlob).toHaveBeenCalledTimes(1);
  expect(await navigator.clipboard.readText()).toBe(ADDRESS);
});
