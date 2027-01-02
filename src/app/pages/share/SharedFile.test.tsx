// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import axios, { AxiosError, type AxiosResponse } from 'axios';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';

import SharedFile from './SharedFile';

import { sharedFileUrl } from '@/services/purchase';

const open = () =>
  render(
    <MemoryRouter initialEntries={['/p/abc']}>
      <Routes>
        <Route path="p/:code" element={<SharedFile />} />
      </Routes>
    </MemoryRouter>,
  );
const failure = (status?: number) =>
  new AxiosError('failed', undefined, undefined, undefined, status ? ({ status } as AxiosResponse) : undefined);

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('SharedFile', () => {
  it('shows the picture and a download under the link’s own code', async () => {
    vi.spyOn(axios, 'get').mockResolvedValue({
      data: { title: 'Cable', fileName: 'Cable.webp', expiresAt: '2027-01-01T00:00:00Z' },
    });
    open();
    expect((await screen.findByRole('img', { name: 'Cable' })).getAttribute('src')).toMatch(/\/purchase\/links\/abc\/file$/);
    expect(screen.getByRole('button', { name: 'Download' })).toBeTruthy();
    expect(sharedFileUrl('abc', { download: true })).toMatch(/\/links\/abc\/file\?download=1$/);
  });

  it('tells a link that ended from a service that did not answer', async () => {
    const get = vi.spyOn(axios, 'get').mockRejectedValue(failure(404));
    open();
    expect(await screen.findByText('This link no longer works')).toBeTruthy();
    cleanup();
    get.mockRejectedValue(failure());
    open();
    expect(await screen.findByText('The image could not be opened')).toBeTruthy();
  });
});
