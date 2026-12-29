import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';

import { ItemType } from './item-form';
import { ITEMS_KEY } from './usePurchaseLists';
import { ItemSort, ItemStatus, listItems, type ItemListQuery } from '@/services/purchase';

const PAGE_SIZES = [10, 25, 50, 100];
const DEFAULTS = { page: 1, pageSize: 25, sort: ItemSort.UPDATED, order: 'desc' } as const;
/** The longest search the service accepts. */
const MAX_SEARCH = 100;

const oneOf = <T extends string>(values: T[], value: string | null) => values.find((known) => known === value);

/** Anything can be typed into an address, so what is not a choice is the default. */
function readQuery(params: URLSearchParams): ItemListQuery {
  const page = Number(params.get('page'));
  const pageSize = Number(params.get('pageSize'));
  return {
    search: (params.get('search') ?? '').slice(0, MAX_SEARCH),
    type: oneOf(Object.values(ItemType), params.get('type')),
    status: oneOf([ItemStatus.ARCHIVED], params.get('status')),
    page: Number.isInteger(page) && page > 0 && page <= 100_000 ? page : DEFAULTS.page,
    pageSize: PAGE_SIZES.includes(pageSize) ? pageSize : DEFAULTS.pageSize,
    sort: oneOf(Object.values(ItemSort), params.get('sort')) ?? DEFAULTS.sort,
    order: oneOf(['asc', 'desc'], params.get('order')) ?? DEFAULTS.order,
  };
}

/** The page of items that the address asks for, so that Back and a reload keep the search, filter and page. */
export function useItems(supplierId?: string) {
  const [params, setParams] = useSearchParams();
  const query: ItemListQuery = { ...readQuery(params), supplierId };
  const { page, pageSize } = query;

  /** What changes the rows starts again at page 1, unless it names a page. `undefined` is the default. */
  const change = (next: Partial<ItemListQuery>) =>
    setParams(
      (current) => {
        const changed = new URLSearchParams(current);
        for (const [name, value] of Object.entries({ page: undefined, ...next })) {
          if (!value || value === DEFAULTS[name as keyof typeof DEFAULTS]) changed.delete(name);
          else changed.set(name, String(value));
        }
        return changed;
      },
      { replace: true },
    );

  const result = useQuery({
    queryKey: [...ITEMS_KEY, 'list', query],
    queryFn: () => listItems(query),
    // Not from active to archived and back: their buttons differ.
    placeholderData: (previous, previousQuery) =>
      (previousQuery?.queryKey[3] as ItemListQuery | undefined)?.status === query.status ? previous : undefined,
  });

  // A page can be past the end: an old address, or its last item has gone.
  const { data, isPlaceholderData } = result;
  const lastPage = data && Math.max(1, Math.ceil(data.total / pageSize));
  const isPastEnd = !isPlaceholderData && lastPage !== undefined && page > lastPage;
  useEffect(() => {
    if (isPastEnd) change({ page: lastPage });
    // `change` is new on every render and reads nothing that could be stale.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPastEnd, lastPage]);

  return { ...result, query, change };
}
