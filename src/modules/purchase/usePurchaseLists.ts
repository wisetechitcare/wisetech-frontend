import { useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';

import { withLevels } from './item-categories';
import { withTaxSettings } from './tax-settings';
import type { ItemType } from './item-form';

import { useDebouncedValue } from '@/ds/hooks/use-debounced-value';
import { findSimilarItems, getPurchaseLists, searchSuppliers, type PurchaseLists } from '@/services/purchase';

export const PURCHASE_LISTS_KEY = ['purchase', 'lists'] as const;
/** The start of every query that a saved item changes: the list and the similar names. */
export const ITEMS_KEY = ['purchase', 'items'] as const;

/** Under a field that is settled when the item is made. */
export const FIXED_HINT = 'Can’t be changed after the item is added';

const TYPING_PAUSE_MS = 300;
/** The service's limits for a similar-name search. */
const MIN_SIMILAR_NAME = 3;
const MAX_SIMILAR_NAME = 150;

export const toOptions = (values: string[]) => values.map((value) => ({ value, label: value }));

/** Short: a company type added in Companies is announced to nobody. */
const LISTS_STALE_MS = 30_000;

/** For a purchase service from before the levels and the named treatments. */
const withDefaults = (lists: PurchaseLists) => withTaxSettings({ ...lists, categories: withLevels(lists.categories) });

export const usePurchaseLists = () =>
  useQuery({ queryKey: PURCHASE_LISTS_KEY, queryFn: getPurchaseLists, select: withDefaults, staleTime: LISTS_STALE_MS });

export interface LinkedCategory {
  id: string;
  name: string;
}

/** Only the companies linked to the item's category, the closest first in `categories`, until all are asked for. */
export function useSupplierSearch(search: string, categories: LinkedCategory[] = []) {
  const [isWide, setIsWide] = useState<boolean>(false);
  const [linkedId, setLinkedId] = useState<string | null>(null);
  const ids = categories.map(({ id }) => id);
  const term = useDebouncedValue(search.trim(), TYPING_PAUSE_MS);
  const query = useQuery({
    queryKey: ['purchase', 'suppliers', term, ids, isWide],
    queryFn: () => searchSuppliers(term, isWide ? [] : ids),
    placeholderData: keepPreviousData,
    staleTime: 30_000,
    // A retry would only spend the person's search allowance.
    retry: false,
  });
  // The answer to the search before stays until the next one, and that may have been to all companies.
  const categoryId = isWide ? linkedId : (query.data?.categoryId ?? (query.isPlaceholderData ? linkedId : null));
  return {
    isError: query.isError,
    error: query.error,
    companies: query.data?.rows ?? [],
    // The pause before the search counts as searching too.
    searching: query.isFetching || term !== search.trim(),
    scope: {
      /** That companies are linked to. */
      linked: categories.find(({ id }) => id === categoryId),
      /** Nothing is linked to the item's category, so every company is offered. */
      isUnlinked: ids.length > 0 && !isWide && !query.isPlaceholderData && query.data?.categoryId === null,
      isWide,
      setIsWide: (wide: boolean) => {
        setLinkedId(categoryId);
        setIsWide(wide);
      },
    },
  };
}

/** A warning only, so a failure shows nothing. */
export function useSimilarItems(type: ItemType, name: string) {
  const term = useDebouncedValue(name.trim(), TYPING_PAUSE_MS);
  const enabled = term.length >= MIN_SIMILAR_NAME && term.length <= MAX_SIMILAR_NAME;
  const { data } = useQuery({
    queryKey: [...ITEMS_KEY, 'similar', type, term],
    queryFn: () => findSimilarItems(type, term),
    enabled,
    staleTime: 30_000,
    retry: false,
  });
  return enabled ? (data ?? []) : [];
}
