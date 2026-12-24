import { keepPreviousData, useQuery } from '@tanstack/react-query';

import type { ItemType } from './item-form';

import { useDebouncedValue } from '@/ds/hooks/use-debounced-value';
import { findSimilarItems, getPurchaseLists, searchSuppliers } from '@/services/purchase';

export const PURCHASE_LISTS_KEY = ['purchase', 'lists'] as const;

const TYPING_PAUSE_MS = 300;
/** The service's limits for a similar-name search. */
const MIN_SIMILAR_NAME = 3;
const MAX_SIMILAR_NAME = 150;

export const toOptions = (values: string[]) => values.map((value) => ({ value, label: value }));

export const usePurchaseLists = () => useQuery({ queryKey: PURCHASE_LISTS_KEY, queryFn: getPurchaseLists });

export function useSupplierSearch(search: string) {
  const term = useDebouncedValue(search.trim(), TYPING_PAUSE_MS);
  return useQuery({
    queryKey: ['purchase', 'suppliers', term],
    queryFn: () => searchSuppliers(term),
    placeholderData: keepPreviousData,
    staleTime: 30_000,
    // A retry would only spend the person's search allowance.
    retry: false,
  });
}

/** A warning only, so a failure shows nothing. */
export function useSimilarItems(type: ItemType, name: string) {
  const term = useDebouncedValue(name.trim(), TYPING_PAUSE_MS);
  const enabled = term.length >= MIN_SIMILAR_NAME && term.length <= MAX_SIMILAR_NAME;
  const { data } = useQuery({
    queryKey: ['purchase', 'similar', type, term],
    queryFn: () => findSimilarItems(type, term),
    enabled,
    staleTime: 30_000,
    retry: false,
  });
  return enabled ? (data ?? []) : [];
}
