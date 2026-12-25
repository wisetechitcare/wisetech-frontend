// Test helpers: a stand-in for the purchase service behind apiClient's adapter, so the real interceptors run.
import { render, type RenderResult } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AxiosError, type AxiosAdapter, type AxiosResponse, type InternalAxiosRequestConfig } from 'axios';
import type { ReactElement } from 'react';

import { SAMPLE_LISTS } from './lists.fixtures';

import { apiClient } from '@/lib/apiClient';
import type { CreateItemBody, PurchaseLists } from '@/services/purchase';

export interface Reply {
  status: number;
  data?: unknown;
}

type Handler = (config: InternalAxiosRequestConfig) => Reply | Promise<Reply>;

export const SUPPLIERS = [
  { id: 'supplier-a', name: 'Supplier A' },
  { id: 'supplier-b', name: 'Supplier B' },
];

export function fakeServer() {
  const server = {
    saves: [] as { body: CreateItemBody; key: string }[],
    /** New categories and units, as sent. */
    creates: [] as { url: string; body: Record<string, unknown> }[],
    create: ((config) => {
      const body = JSON.parse(config.data);
      const units = config.url?.endsWith('/units');
      const row = { id: `new-${body.name}`, ...body, ...(!units && { parentId: null }) };
      // Like the service, the next read of the lists has it.
      const read = server.lists;
      server.lists = async (next) => {
        const reply = await read(next);
        const data = reply.data as PurchaseLists;
        return {
          ...reply,
          data: units
            ? { ...data, units: [...data.units, row] }
            : { ...data, categories: [...data.categories, row] },
        };
      };
      return { status: 201, data: row };
    }) as Handler,
    uploads: [] as { file: File; type: string }[],
    upload: (() => ({ status: 201, data: { id: 'image-1', code: 'code-1' } })) as Handler,
    searches: [] as string[],
    similarCalls: 0,
    lists: (() => ({ status: 200, data: SAMPLE_LISTS })) as Handler,
    suppliers: (() => ({ status: 200, data: SUPPLIERS })) as Handler,
    similar: (() => ({ status: 200, data: [] })) as Handler,
    listCalls: [] as Record<string, unknown>[],
    items: (() => ({ status: 200, data: { rows: [], total: 0 } })) as Handler,
    /** Edits, deletes and restores, as sent. */
    changes: [] as { method: string; url: string; body: Record<string, unknown> }[],
    detail: (() => ({ status: 404, data: { message: 'This item does not exist' } })) as Handler,
    change: (() => ({ status: 200, data: { id: 'item-1', version: 2 } })) as Handler,
    save: (() => ({ status: 201, data: { id: 'item-1', code: 'MAT-00001' } })) as Handler,
  };
  const route = (config: InternalAxiosRequestConfig) => {
    if (config.url?.endsWith('/lists')) return server.lists(config);
    if (config.method === 'get' && config.url?.endsWith('/suppliers')) {
      server.searches.push(config.params.search);
      return server.suppliers(config);
    }
    if (config.url?.endsWith('/similar')) {
      server.similarCalls += 1;
      return server.similar(config);
    }
    if (/\/(categories|units)$/.test(config.url ?? '')) {
      server.creates.push({ url: config.url ?? '', body: JSON.parse(config.data) });
      return server.create(config);
    }
    if (config.url?.endsWith('/images')) {
      server.uploads.push({ file: config.data, type: String(config.headers['Content-Type']) });
      return server.upload(config);
    }
    const [, one] = config.url?.split('/items/') ?? [];
    if (one && config.method === 'get') return server.detail(config);
    if (one) {
      server.changes.push({ method: config.method ?? '', url: one, body: JSON.parse(config.data ?? '{}') });
      return server.change(config);
    }
    if (config.method === 'get') {
      server.listCalls.push(config.params);
      return server.items(config);
    }
    server.saves.push({ body: JSON.parse(config.data), key: String(config.headers['Idempotency-Key']) });
    return server.save(config);
  };
  const adapter: AxiosAdapter = async (config) => {
    const { status, data } = await route(config);
    // Status 0: no answer at all.
    if (!status) throw new AxiosError('Network Error', 'ERR_NETWORK', config);
    const response: AxiosResponse = { status, data, config, headers: {}, statusText: '' };
    if (status < 300) return response;
    throw new AxiosError('Request failed', 'ERR_BAD_RESPONSE', config, undefined, response);
  };
  apiClient.defaults.adapter = adapter;
  return server;
}

export const renderWithQueries = (element: ReactElement): RenderResult => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}>{element}</QueryClientProvider>);
};
