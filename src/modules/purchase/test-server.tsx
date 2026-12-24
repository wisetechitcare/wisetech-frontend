// Test helpers: a stand-in for the purchase service behind apiClient's adapter, so the real interceptors run.
import { render, type RenderResult } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AxiosError, type AxiosAdapter, type AxiosResponse, type InternalAxiosRequestConfig } from 'axios';
import type { ReactElement } from 'react';

import { SAMPLE_LISTS } from './lists.fixtures';

import { apiClient } from '@/lib/apiClient';
import type { CreateItemBody } from '@/services/purchase';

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
    searches: [] as string[],
    similarCalls: 0,
    lists: (() => ({ status: 200, data: SAMPLE_LISTS })) as Handler,
    suppliers: (() => ({ status: 200, data: SUPPLIERS })) as Handler,
    similar: (() => ({ status: 200, data: [] })) as Handler,
    save: (() => ({ status: 201, data: { id: 'item-1', code: 'MAT-00001' } })) as Handler,
  };
  const route = (config: InternalAxiosRequestConfig) => {
    if (config.url?.endsWith('/lists')) return server.lists(config);
    if (config.url?.endsWith('/suppliers')) {
      server.searches.push(config.params.search);
      return server.suppliers(config);
    }
    if (config.url?.endsWith('/similar')) {
      server.similarCalls += 1;
      return server.similar(config);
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
